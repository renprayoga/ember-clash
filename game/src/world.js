// Match: rounds, timer, projectiles, particles, hitstop and hit resolution.
// The world owns no DOM — it steps in fixed 1/60 s slices and returns the
// events the renderer and the sound synth consume each step. Hitstop freezes
// the fighters for a few frames after a hard hit; floaters carry the damage
// numbers the renderer draws.
import { ARENA, HITSTOP_HEAVY, HITSTOP_LIGHT, MAX_HP, PROJECTILES, ROUND_TIME, ROUNDS_TO_WIN, SHOW_DAMAGE_NUMBERS, STEP, VIEW } from './config.js';
import { makeFighter, attackBoxOf, hurtboxOf, stepFighter, applyHit, STATE } from './fighter.js';
import { createRandom } from './random.js';

export const PHASE = {
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};
export const EVENT = {
  HIT: 'hit',
  BLOCK: 'block',
  KO: 'ko',
  ROUND: 'round',
  SPECIAL: 'special',
  CLASH: 'clash',
  PERFECT: 'perfect',
};

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function makeWorld(seed, mode) {
  const rng = createRandom(seed);
  const world = {
    rng, mode, // '2p' | 'cpu'
    fighters: [makeFighter('kira', 420, 1), makeFighter('bara', 860, -1)],
    phase: PHASE.INTRO, phaseTime: 0, round: 1, timer: ROUND_TIME,
    projectiles: [], particles: [], floaters: [], embers: [],
    shake: 0, hitstop: 0, events: [],
    winner: null, matchWinner: null,
    banner: 'ROUND 1', subBanner: 'KIRA vs BARA',
    time: 0, stats: { hits: 0, blocks: 0, specials: 0, clashes: 0 },
  };
  for (let i = 0; i < 46; i += 1) {
    world.embers.push({
      x: rng.between(0, VIEW.width), y: rng.between(0, VIEW.height),
      s: rng.between(1, 3.4), v: rng.between(12, 42),
      drift: rng.between(-14, 14), a: rng.between(0.25, 0.8),
    });
  }
  return world;
}

export function startMatch(world) {
  world.fighters = [makeFighter('kira', 420, 1), makeFighter('bara', 860, -1)];
  world.round = 1;
  world.projectiles = [];
  world.particles = [];
  world.floaters = [];
  world.winner = null;
  world.matchWinner = null;
  startRound(world);
}

function startRound(world) {
  const [a, b] = world.fighters;
  world.phase = PHASE.INTRO;
  world.phaseTime = 0;
  world.timer = ROUND_TIME;
  world.projectiles = [];
  world.floaters = [];
  for (const f of [a, b]) {
    f.x = f === a ? 420 : 860;
    f.y = ARENA.floorY;
    f.vx = 0; f.vy = 0;
    f.hp = MAX_HP;
    f.meter = Math.min(f.meter, 50);
    f.state = STATE.IDLE;
    f.move = null;
    f.combo = 0;
    f.tookDamageThisRound = false;
  }
  world.banner = `ROUND ${world.round}`;
  world.subBanner = `${a.def.name} vs ${b.def.name}`;
  world.events.push({ type: EVENT.ROUND, text: world.banner });
}

function finishRound(world, winner, reason) {
  const loser = world.fighters.find((f) => f !== winner);
  world.phase = PHASE.ROUND_END;
  world.phaseTime = 0;
  world.winner = winner;
  winner.wins += 1;
  winner.state = STATE.WIN;
  winner.stateTime = 0;
  if (loser.state !== STATE.KO) {
    loser.state = STATE.KO;
    loser.stateTime = 0;
  }
  const perfect = !winner.tookDamageThisRound;
  world.banner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
  world.subBanner = perfect
    ? `PERFECT! ${winner.def.name} takes Round ${world.round} untouched`
    : `${winner.def.name} takes Round ${world.round}`;
  world.events.push({ type: EVENT.KO, text: world.banner });
  if (perfect) world.events.push({ type: EVENT.PERFECT, text: 'PERFECT!' });
  spawnBurst(world, loser.x, loser.y - 90, loser.def.color, 26);
  world.shake = 14;
  if (winner.wins < ROUNDS_TO_WIN) return;
  world.phase = PHASE.MATCH_END;
  world.matchWinner = winner;
  world.banner = `${winner.def.name} WINS!`;
  world.subBanner = perfect
    ? `PERFECT MATCH — ${winner.def.title}, Champion of the Volcano`
    : `${winner.def.title} — Champion of the Volcano`;
  spawnBurst(world, winner.x, winner.y - 110, '#ffd23e', 40);
}

export function spawnBurst(world, x, y, color, n) {
  for (let i = 0; i < n; i += 1) {
    const angle = world.rng.between(0, Math.PI * 2);
    const speed = world.rng.between(60, 420);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: world.rng.between(0.25, 0.7),
      max: 0.7,
      size: world.rng.between(2, 6),
      color,
    });
  }
}

function spawnFloater(world, x, y, text, color) {
  if (!SHOW_DAMAGE_NUMBERS) return;
  // Floaters rise above the combo counter, so the two never collide.
  world.floaters.push({ x, y, text, color, life: 1.0, max: 1.0 });
}

/** One landed melee hit: sparks, shake, a freeze-frame and a number. */
function landHit(world, attacker, defender, move, box) {
  const { result, amount } = applyHit(defender, move, attacker);
  world.stats.hits += 1;
  if (result === 'blocked') world.stats.blocks += 1;
  const sparkColor = result === 'blocked' ? '#9fd8ff' : '#ffd23e';
  spawnBurst(
    world,
    box.x + (attacker.facing === 1 ? box.w : 0), box.y + box.h / 2,
    sparkColor, result === 'blocked' ? 8 : 16,
  );
  if (amount > 0) {
    spawnFloater(world, defender.x, defender.y - defender.def.height - 56, `-${amount}`, sparkColor);
  }
  world.shake = Math.max(world.shake, result === 'blocked' ? 3 : 7);
  world.hitstop = Math.max(world.hitstop, move.knockdown ? HITSTOP_HEAVY : HITSTOP_LIGHT);
  world.events.push({ type: result === 'blocked' ? EVENT.BLOCK : EVENT.HIT, text: move.name });
  if (result === 'ko') finishRound(world, attacker, 'ko');
}

/**
 * Both attacks landing on the same step is a clash: white sparks,
 * a freeze-frame, no damage to either side. Returns true when it fired.
 */
function tryClash(world, a, b) {
  const boxA = attackBoxOf(a);
  const boxB = attackBoxOf(b);
  if (!boxA || !boxB) return false;
  if (a.moveHitDone || b.moveHitDone) return false;
  if (!a.move || !b.move) return false;
  if (a.move.projectile || b.move.projectile) return false;
  if (!boxesOverlap(boxA, hurtboxOf(b))) return false;
  if (!boxesOverlap(boxB, hurtboxOf(a))) return false;
  a.moveHitDone = true;
  b.moveHitDone = true;
  world.stats.clashes += 1;
  const cx = (a.x + b.x) / 2;
  const cy = Math.min(a.y, b.y) - 120;
  spawnBurst(world, cx, cy, '#ffffff', 20);
  world.shake = Math.max(world.shake, 6);
  world.hitstop = Math.max(world.hitstop, HITSTOP_HEAVY);
  world.events.push({ type: EVENT.CLASH, text: 'CLASH!' });
  return true;
}

function resolveMelee(world) {
  const [a, b] = world.fighters;
  if (tryClash(world, a, b)) return;
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    const box = attackBoxOf(attacker);
    if (!box || attacker.moveHitDone) continue;
    const move = attacker.move;
    // A projectile fires on its active frames whatever the distance —
    // its range is the whole arena, not the melee hitbox.
    if (move.projectile) {
      attacker.moveHitDone = true;
      const kind = PROJECTILES[move.projectile];
      world.projectiles.push({
        kind: move.projectile,
        x: attacker.x + attacker.facing * 50,
        y: attacker.y - attacker.def.height * 0.62,
        vx: attacker.facing * kind.speed, r: kind.radius, owner: attacker,
      });
      world.stats.specials += 1;
      world.events.push({ type: EVENT.SPECIAL, text: move.name });
      continue;
    }
    if (!boxesOverlap(box, hurtboxOf(defender))) continue;
    attacker.moveHitDone = true;
    landHit(world, attacker, defender, move, box);
  }
}

function stepProjectiles(world, dt) {
  for (const p of world.projectiles) {
    p.x += p.vx * dt;
    const kind = PROJECTILES[p.kind];
    world.particles.push({
      x: p.x, y: p.y, vx: -p.vx * 0.08, vy: world.rng.between(-30, 30),
      life: 0.3, max: 0.3, size: 3, color: kind.trail,
    });
    const target = world.fighters.find((f) => f !== p.owner);
    const hitBox = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
    if (!boxesOverlap(hitBox, hurtboxOf(target))) {
      if (p.x < ARENA.left - 40 || p.x > ARENA.right + 40) p.dead = true;
      continue;
    }
    const { result, amount } = applyHit(target, {
      damage: kind.damage, chip: kind.chip, knockback: 200,
      hitstun: 0.4, blockstun: 0.2, meter: 8, knockdown: false,
    }, p.owner);
    if (result === 'blocked') world.stats.blocks += 1;
    spawnBurst(world, p.x, p.y, kind.color, 14);
    if (amount > 0) {
      const sparkColor = result === 'blocked' ? '#9fd8ff' : '#ffd23e';
      spawnFloater(world, target.x, target.y - target.def.height - 56, `-${amount}`, sparkColor);
    }
    world.events.push({ type: result === 'blocked' ? EVENT.BLOCK : EVENT.HIT, text: kind.damage });
    p.dead = true;
    if (result === 'ko') finishRound(world, p.owner, 'ko');
  }
  world.projectiles = world.projectiles.filter((p) => !p.dead);
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) {
    f.y -= 55 * dt;
    f.life -= dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const e of world.embers) {
    e.y -= e.v * dt;
    e.x += e.drift * dt;
    if (e.y < -10) {
      e.y = VIEW.height + 10;
      e.x = world.rng.between(0, VIEW.width);
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 40 * dt);
}

const IDLE = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };

/** ROUND 1 / FIGHT! banner, then the fight begins. */
function stepIntro(world, dt) {
  world.phaseTime += dt;
  if (world.phaseTime > 0.55) world.banner = 'FIGHT!';
  if (world.phaseTime > 1.15) {
    world.phase = PHASE.FIGHT;
    world.phaseTime = 0;
  }
}

/** The fight itself: fighters, melee, projectiles, and the clock. */
function stepFight(world, inputs, dt) {
  world.phaseTime += dt;
  world.timer -= dt;
  const [a, b] = world.fighters;
  stepFighter(a, inputs[0], dt, b);
  stepFighter(b, inputs[1], dt, a);
  resolveMelee(world);
  stepProjectiles(world, dt);
  if (world.phase !== PHASE.FIGHT) return;
  if (world.timer > 0) return;
  world.timer = 0;
  const winner = a.hp === b.hp ? (a.x < b.x ? a : b) : (a.hp > b.hp ? a : b);
  finishRound(world, winner, 'time');
}

/** After a round: the loser stays down, then the next round starts. */
function stepRoundEnd(world, dt) {
  world.phaseTime += dt;
  const [a, b] = world.fighters;
  if (a.state !== STATE.KO && a.state !== STATE.WIN) stepFighter(a, IDLE, dt, b);
  if (b.state !== STATE.KO && b.state !== STATE.WIN) stepFighter(b, IDLE, dt, a);
  stepProjectiles(world, dt);
  if (world.phaseTime <= 2.2) return;
  if (world.matchWinner) {
    world.phase = PHASE.MATCH_END;
    world.phaseTime = 0;
    return;
  }
  world.round += 1;
  startRound(world);
}

/** Advance the world one fixed step. `inputs` = [p1Input, p2Input]. */
export function stepWorld(world, inputs, dt = STEP) {
  world.time += dt;
  // Hitstop freezes the fighters (and projectiles) for a few frames —
  // the embers and particles keep drifting, so the freeze reads as impact.
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    stepParticles(world, dt);
    return world.events.splice(0);
  }
  if (world.phase === PHASE.INTRO) stepIntro(world, dt);
  else if (world.phase === PHASE.FIGHT) stepFight(world, inputs, dt);
  else if (world.phase === PHASE.ROUND_END) stepRoundEnd(world, dt);
  else if (world.phase === PHASE.MATCH_END) {
    world.phaseTime += dt;
    stepProjectiles(world, dt);
  }
  stepParticles(world, dt);
  return world.events.splice(0);
}

export { STEP };
