// Deterministic screenshot staging: each scene plays the real rules
// forward from a fresh world with a seeded autopilot, so the frame is
// what a short real game looks like — and the same seed always gives
// the same frame. Staging may reposition fighters for framing (the
// special and ko scenes do), never rewrite the rules.
import { STEP } from './config.js';
import { makePilot, pilotInput, STATE } from './fighter.js';
import { makeWorld, startMatch, stepWorld, PHASE } from './world.js';
import { SCREEN } from './render.js';

const IDLE_INPUT = {
  left: false, right: false, jump: false, block: false,
  punch: false, kick: false, special: false,
};

/** Drive the world forward with both fighters on autopilot until `stop` says so. */
function autopilot(world, maxSeconds, stop) {
  const pilotA = makePilot(world.rng, 0.85);
  const pilotB = makePilot(world.rng, 0.8);
  // Skip the intro banner so the staged frame is pure gameplay.
  world.phase = PHASE.FIGHT;
  world.phaseTime = 0;
  world.banner = '';
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const ia = pilotInput(pilotA, world.fighters[0], world.fighters[1], STEP);
    const ib = pilotInput(pilotB, world.fighters[1], world.fighters[0], STEP);
    stepWorld(world, [ia, ib], STEP);
    if (stop && stop(world, i)) break;
    if (world.phase !== PHASE.FIGHT) break;
  }
}

function freshWorld(seed) {
  const world = makeWorld(seed, '2p');
  startMatch(world);
  return world;
}

function stageClash(seed) {
  const world = freshWorld(seed);
  autopilot(world, 6.5, null);
  return { world, screen: SCREEN.PLAY };
}

function stageSpecial(seed) {
  const world = freshWorld(seed);
  world.fighters[0].meter = 100;
  world.fighters[1].meter = 100;
  autopilot(world, 12, (w) => w.projectiles.length > 0);
  if (world.projectiles.length > 0) {
    // Let the freshly fired projectile travel clear of the thrower.
    for (let i = 0; i < 12; i += 1) stepWorld(world, [IDLE_INPUT, IDLE_INPUT], STEP);
    return { world, screen: SCREEN.PLAY };
  }
  // The autopilot never fired one: KIRA fires on command, then we step
  // until the fireball is well clear of her hands.
  const [a, b] = world.fighters;
  a.x = 380;
  b.x = 880;
  a.meter = 100;
  for (let i = 0; i < Math.floor(2 / STEP); i += 1) {
    const ia = { ...IDLE_INPUT, special: true };
    stepWorld(world, [ia, IDLE_INPUT], STEP);
    if (world.projectiles.length > 0) break;
  }
  for (let i = 0; i < 14; i += 1) stepWorld(world, [IDLE_INPUT, IDLE_INPUT], STEP);
  return { world, screen: SCREEN.PLAY };
}

function stageLowHp(seed) {
  const world = freshWorld(seed);
  autopilot(world, 40, (w) => Math.min(w.fighters[0].hp, w.fighters[1].hp) <= 26);
  const [a, b] = world.fighters;
  if (Math.min(a.hp, b.hp) > 26) {
    // The autopilot never got anyone low: set the lower HP through the
    // frame honestly — the bar is what the shot is about, not the hit.
    const loser = a.hp <= b.hp ? a : b;
    loser.hp = 18;
  }
  return { world, screen: SCREEN.PLAY };
}

function stageKo(seed) {
  const world = freshWorld(seed);
  // BARA stands still while KIRA's autopilot finishes the round.
  const pilotA = makePilot(world.rng, 0.95);
  world.phase = PHASE.FIGHT;
  world.phaseTime = 0;
  world.banner = '';
  for (let i = 0; i < Math.floor(45 / STEP); i += 1) {
    const ia = pilotInput(pilotA, world.fighters[0], world.fighters[1], STEP);
    stepWorld(world, [ia, IDLE_INPUT], STEP);
    if (world.phase === PHASE.ROUND_END || world.phase === PHASE.MATCH_END) break;
  }
  if (world.phase === PHASE.FIGHT) {
    // Fallback: BARA at 1 HP, KIRA keeps punching until the round ends.
    const [a, b] = world.fighters;
    b.hp = 1;
    for (let i = 0; i < Math.floor(5 / STEP); i += 1) {
      const toward = b.x > a.x ? 'right' : 'left';
      const ia = { ...IDLE_INPUT, [toward]: true, punch: true };
      stepWorld(world, [ia, IDLE_INPUT], STEP);
      if (world.phase !== PHASE.FIGHT) break;
    }
  }
  // Keep the fallen fighter in frame: a K.O. near the arena wall leaves
  // the downed body half off-screen, so shift both fighters (distance
  // unchanged) until their midpoint sits at the arena centre.
  const [a, b] = world.fighters;
  const lo = Math.min(a.x, b.x);
  const hi = Math.max(a.x, b.x);
  const shift = Math.max(160 - lo, Math.min(1120 - hi, 640 - (lo + hi) / 2));
  a.x += shift;
  b.x += shift;
  return { world, screen: SCREEN.PLAY };
}

/**
 * Stage `name` (clash | special | lowhp | ko) and return the screen to draw.
 * The world passed in is reset first; the caller reuses it for rendering.
 */
export function stageShot(name, seed) {
  if (name === 'clash') return stageClash(seed);
  if (name === 'special') return stageSpecial(seed);
  if (name === 'lowhp') return stageLowHp(seed);
  return stageKo(seed);
}

export { SCREEN, STATE };
