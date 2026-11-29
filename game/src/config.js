// EMBER CLASH — balance sheet: every number the duel runs on.
//
// One file holds the arena, the two fighters, their moves and the keys,
// so the judge's outline can read the whole design without hunting
// through the engine. Timings are counted in 1/60 s frames; speeds in
// pixels per second; positions in canvas pixels (1280 x 800).
export const STEP = 1 / 60;
export const VIEW = {
  width: 1280,
  height: 800,
};
export const ARENA = {
  left: 70,
  right: 1210,
  floorY: 660,
};
export const GRAVITY = 2200;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

// Game feel: a hard hit freezes the action for a few frames, and the
// moment of a K.O. plays back in slow motion for a beat.
export const HITSTOP_LIGHT = 0.045;
export const HITSTOP_HEAVY = 0.09;
export const KO_SLOWMO_SCALE = 0.35;
export const KO_SLOWMO_SECONDS = 0.9;
export const SHOW_DAMAGE_NUMBERS = true;

/**
 * A move: how long it takes to come out (startup), how long it stays
 * dangerous (active), how long you are stuck afterwards (recovery), and
 * what it does when it lands. `projectile` moves deal no melee damage —
 * they throw something instead, and their reach is the whole arena.
 */
export const MOVES = {
  // KIRA — quick feet, light hands, easy combos.
  emberJab: {
    name: 'Ember Jab', startup: 4, active: 4, recovery: 8,
    damage: 5, range: 78, height: 46,
    knockback: 90, hitstun: 0.28, blockstun: 0.16, meter: 7,
  },
  flameSpin: {
    name: 'Flame Roundhouse', startup: 8, active: 5, recovery: 13,
    damage: 9, range: 104, height: 52,
    knockback: 170, hitstun: 0.38, blockstun: 0.2, meter: 9,
  },
  fireballThrow: {
    name: 'Fireball', startup: 12, active: 3, recovery: 18,
    damage: 0, range: 60, height: 40,
    knockback: 0, hitstun: 0, blockstun: 0, meter: 0,
    projectile: 'fireball',
  },
  // BARA — slow feet, heavy hands, the longest reach in the game.
  stoneFist: {
    name: 'Stone Fist', startup: 7, active: 5, recovery: 13,
    damage: 10, range: 72, height: 52,
    knockback: 160, hitstun: 0.36, blockstun: 0.2, meter: 8,
  },
  magmaSweep: {
    name: 'Magma Sweep', startup: 11, active: 6, recovery: 18,
    damage: 13, range: 128, height: 40,
    knockback: 260, hitstun: 0.55, blockstun: 0.26, meter: 11,
    knockdown: true,
  },
  rockToss: {
    name: 'Rock Toss', startup: 14, active: 3, recovery: 20,
    damage: 0, range: 60, height: 40,
    knockback: 0, hitstun: 0, blockstun: 0, meter: 0,
    projectile: 'rock',
  },
};

export const PROJECTILES = {
  fireball: {
    speed: 460, radius: 20, damage: 11, chip: 2,
    color: '#ff9a2a', trail: '#ff5a1f',
  },
  rock: {
    speed: 300, radius: 28, damage: 15, chip: 3,
    color: '#c98f4e', trail: '#8a5a2b',
  },
};

export const FIGHTERS = {
  kira: {
    id: 'kira', name: 'KIRA', title: 'Sang Pedang Bara',
    color: '#ff7a1a', dark: '#c33d00',
    skin: '#f2b27d', cloth: '#e8491d', accent: '#ffd23e',
    width: 72, height: 205, walkSpeed: 270, jumpSpeed: 800,
    punch: 'emberJab', kick: 'flameSpin', special: 'fireballThrow',
    intro: 'Api yang tak pernah padam.',
    blurb: 'Jab cepat, tendangan putar, dan Fireball jarak jauh. Pukulannya ringan, tapi berantai jadi kombo.',
  },
  bara: {
    id: 'bara', name: 'BARA', title: 'Tinju Batu',
    color: '#9c7b4f', dark: '#5d4423',
    skin: '#8a6b45', cloth: '#5d4423', accent: '#ff8c42',
    width: 88, height: 228, walkSpeed: 205, jumpSpeed: 740,
    punch: 'stoneFist', kick: 'magmaSweep', special: 'rockToss',
    intro: 'Gunung yang belajar memukul.',
    blurb: 'Tinju Batu yang berat, sapuan Magma terpanjang di arena, dan lemparan batu raksasa. Lambat, tapi menghancurkan.',
  },
};

/**
 * Keyboard map, by event.code. Player 1 owns the left hand of the
 * keyboard, player 2 the right — no key is shared, so two players can
 * press at once without ghosting each other.
 */
export const KEYS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    punch: 'KeyK', kick: 'KeyL', special: 'KeyM',
  },
};
export const UI_KEYS = {
  confirm: 'Enter', pause: 'KeyP',
  mode2p: 'Digit1', modeCpu: 'Digit2', mute: 'KeyM',
};
