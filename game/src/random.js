// Seeded randomness (mulberry32): one stream of dice for the whole game.
// Pass the same seed and the same inputs replay the exact same fight,
// which is what makes the screenshots reproducible. The generator is a
// small closure: `state` is the only mutable piece, everything else is
// derived from it.
export function createRandom(seed) {
  let state = seed >>> 0;

  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    /** Float in [min, max). */
    between(min, max) {
      return min + next() * (max - min);
    },
    /** Integer in [min, max], both ends included. */
    intBetween(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    /** One element of a list, uniformly. */
    choice(list) {
      return list[Math.floor(next() * list.length)];
    },
    /** True with probability p (0..1). */
    chance(p) {
      return next() < p;
    },
  };
}
