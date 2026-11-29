// Fighter: one state machine runs movement, attacks, blocking, damage
// and the AI pilot. Every timing comes from the move tables in config.js,
// so tuning the game means editing numbers, never this file's logic.
// The step is split in two: the state machine decides what the fighter
// wants to do, the physics moves it and keeps it inside the arena.
import { ARENA, FIGHTERS, GRAVITY, MAX_HP, MAX_METER, MOVES, SPECIAL_COST, STEP } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  ATTACK: 'attack',
  BLOCK: 'block',
  HIT: 'hit',
  DOWN: 'down',
  KO: 'ko',
  WIN: 'win',
};

export function makeFighter(defId, x, facing) {
  const def = FIGHTERS[defId];
  return {
    def,
    x, y: ARENA.floorY,
    vx: 0, vy: 0,
    facing,
    state: STATE.IDLE,
    stateTime: 0,
    hp: MAX_HP,
    meter: 0,
    move: null,
    moveFrame: 0,
    moveHitDone: false,
    onGround: true,
    blocking: false,
    combo: 0,
    comboTimer: 0,
    wins: 0,
    walkPhase: 0,
    flash: 0,
    hitstunLeft: 0,
    tookDamageThisRound: false,
    ai: null,
  };
}

/** The body box other attacks test against (shorter while knocked down). */
export function hurtboxOf(f) {
  const h = f.state === STATE.DOWN ? f.def.height * 0.45 : f.def.height;
  return { x: f.x - f.def.width / 2, y: f.y - h, w: f.def.width, h };
}

/** The striking box while the current move is in its active frames. */
export function attackBoxOf(f) {
  if (f.state !== STATE.ATTACK || !f.move) return null;
  const frame = f.moveFrame;
  if (frame < f.move.startup) return null;
  if (frame >= f.move.startup + f.move.active) return null;
  const reach = f.move.range;
  return {
    x: f.facing === 1 ? f.x + f.def.width / 2 - 6 : f.x - f.def.width / 2 - reach + 6,
    y: f.y - f.def.height * 0.72, w: reach, h: f.move.height,
  };
}

function beginMove(f, moveKey) {
  f.move = MOVES[moveKey];
  f.state = STATE.ATTACK;
  f.stateTime = 0;
  f.moveFrame = 0;
  f.moveHitDone = false;
  f.vx = 0;
}

export function canAct(f) {
  return f.state === STATE.IDLE || f.state === STATE.WALK || f.state === STATE.JUMP;
}

/**
 * Land a hit on `f`. Returns { result, amount } where result is
 * 'hit' | 'blocked' | 'ko' and amount is the HP actually lost —
 * the renderer turns it into a floating damage number.
 */
export function applyHit(f, move, attacker) {
  if (f.state === STATE.KO || f.state === STATE.DOWN) return { result: 'hit', amount: 0 };
  const isBlocking = f.blocking && f.onGround && f.state !== STATE.HIT;
  if (isBlocking) {
    const chip = move.chip ?? 1;
    f.hp = Math.max(1, f.hp - chip); // chip can never kill on block
    f.meter = Math.min(MAX_METER, f.meter + 3);
    f.state = STATE.BLOCK;
    f.stateTime = 0;
    f.vx = attacker.facing * 60;
    return { result: 'blocked', amount: chip };
  }
  f.hp = Math.max(0, f.hp - move.damage);
  f.tookDamageThisRound = true;
  f.meter = Math.min(MAX_METER, f.meter + 4);
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meter);
  attacker.combo += 1;
  attacker.comboTimer = 1.2;
  f.flash = 0.12;
  f.vx = attacker.facing * move.knockback;
  if (f.hp <= 0) {
    f.state = STATE.KO;
    f.stateTime = 0;
    f.vy = -260;
    return { result: 'ko', amount: move.damage };
  }
  if (move.knockdown) {
    f.state = STATE.DOWN;
    f.stateTime = 0;
  } else {
    f.state = STATE.HIT;
    f.stateTime = 0;
    f.hitstunLeft = move.hitstun;
  }
  return { result: 'hit', amount: move.damage };
}

/** The state machine: timers, stuns, movement input and attack starts. */
function stepState(f, input, dt) {
  if (f.state === STATE.ATTACK) {
    f.moveFrame += 1;
    const total = f.move.startup + f.move.active + f.move.recovery;
    if (f.moveFrame >= total) {
      f.move = null;
      f.state = STATE.IDLE;
      f.stateTime = 0;
    }
    return;
  }
  if (f.state === STATE.HIT) {
    f.hitstunLeft -= dt;
    if (f.hitstunLeft <= 0) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
    }
    return;
  }
  if (f.state === STATE.BLOCK) {
    if (f.stateTime > 0.22 || !input.block) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
    }
    return;
  }
  if (f.state === STATE.DOWN) {
    if (f.stateTime > 0.85) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
    }
    return;
  }
  if (f.state === STATE.KO || f.state === STATE.WIN) return;
  // Idle / walk / jump: read movement and attacks.
  f.blocking = input.block && f.onGround;
  if (f.blocking) {
    f.vx = 0;
    f.state = STATE.BLOCK;
    f.stateTime = 0;
    return;
  }
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (!f.onGround) {
    // Air control: steer the jump, slower than on the ground.
    f.vx = dir * f.def.walkSpeed * 0.75;
  } else if (dir !== 0) {
    f.vx = dir * f.def.walkSpeed;
    f.state = STATE.WALK;
    f.walkPhase += dt * 11;
  } else {
    f.vx = 0;
    if (f.onGround) f.state = STATE.IDLE;
  }
  if (input.jump && f.onGround) {
    f.vy = -f.def.jumpSpeed;
    f.onGround = false;
    f.state = STATE.JUMP;
  }
  if (input.punch) beginMove(f, f.def.punch);
  else if (input.kick) beginMove(f, f.def.kick);
  else if (input.special && f.meter >= SPECIAL_COST) {
    f.meter -= SPECIAL_COST;
    beginMove(f, f.def.special);
  }
}

/** Gravity, the floor, the arena walls, and not passing through the foe. */
function stepPhysics(f, dt, opponent) {
  if (!f.onGround || f.vy !== 0) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= ARENA.floorY) {
      f.y = ARENA.floorY;
      f.vy = 0;
      f.onGround = true;
      if (f.state === STATE.JUMP) {
        f.state = STATE.IDLE;
        f.stateTime = 0;
      }
    }
  }
  f.x += f.vx * dt;
  const half = f.def.width / 2;
  f.x = Math.max(ARENA.left + half, Math.min(ARENA.right - half, f.x));
  // Fighters cannot pass through each other.
  const minGap = (f.def.width + opponent.def.width) / 2 - 6;
  const dx = f.x - opponent.x;
  if (Math.abs(dx) < minGap && Math.abs(f.y - opponent.y) < 120) {
    f.x = opponent.x + (dx >= 0 ? minGap : -minGap);
    f.x = Math.max(ARENA.left + half, Math.min(ARENA.right - half, f.x));
  }
}

export function stepFighter(f, input, dt, opponent) {
  f.stateTime += dt;
  if (f.flash > 0) f.flash -= dt;
  if (f.comboTimer > 0) {
    f.comboTimer -= dt;
    if (f.comboTimer <= 0) f.combo = 0;
  }
  // Always face the opponent while still standing.
  if (f.state !== STATE.KO && f.state !== STATE.DOWN) {
    f.facing = opponent.x >= f.x ? 1 : -1;
  }
  stepState(f, input, dt);
  stepPhysics(f, dt, opponent);
}

// ---- AI pilot: walks in, attacks in range, blocks sometimes, and ----
// ---- backs off to breathe when it is nearly beaten.               ----
export function makePilot(rng, aggression) {
  return {
    rng, aggression, think: 0,
    plan: { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false },
  };
}

function clearPlan(p) {
  p.left = false; p.right = false; p.jump = false; p.block = false;
  p.punch = false; p.kick = false; p.special = false;
}

export function pilotInput(pilot, self, foe, dt) {
  pilot.think -= dt;
  const p = pilot.plan;
  if (pilot.think <= 0) {
    pilot.think = 0.18 + pilot.rng.next() * 0.22;
    const dist = Math.abs(foe.x - self.x);
    const toward = foe.x > self.x ? 'right' : 'left';
    const away = foe.x > self.x ? 'left' : 'right';
    clearPlan(p);
    const roll = pilot.rng.next();
    const scared = self.hp <= 25 && pilot.rng.next() < 0.45;
    if (scared && dist < 200) {
      // Hurt and cornered: back off, maybe block, look for space.
      p[away] = true;
      if (roll < 0.3) p.block = true;
    } else if (dist > 260) {
      p[toward] = true;
      if (roll < 0.12) p.jump = true; // jump-in from far away
    } else if (dist > 105) {
      p[toward] = true;
      if (roll < pilot.aggression * 0.5) p.kick = true;
    } else if (roll < 0.16) {
      p.block = true;
    } else if (roll < 0.16 + pilot.aggression * 0.45) {
      p.punch = true;
    } else if (roll < 0.16 + pilot.aggression * 0.75) {
      p.kick = true;
    } else if (self.meter >= SPECIAL_COST && roll < 0.9) {
      p.special = true;
    } else {
      p[toward] = true;
    }
    if (foe.state === STATE.ATTACK && pilot.rng.next() < 0.3) {
      p.block = true;
      p.punch = false;
      p.kick = false;
    }
  }
  // Edge-triggered presses fire once: consume them after one read.
  const out = { ...p };
  p.jump = false; p.punch = false; p.kick = false; p.special = false;
  return out;
}

export { STEP };
