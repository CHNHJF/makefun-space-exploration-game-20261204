// Farlight Survey — seeded random numbers. The star system, the belt and the
// starfield are all built from one seed, so the same seed always deals the
// same sky. Screenshots and playtests can rely on it; the game never rolls
// dice at load time outside this module.
export function createRandom(seed) {
  // mulberry32: small, fast, and good enough for scattering rocks and stars.
  let a = seed >>> 0;
  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    // One element of an array, uniformly.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // Angle in radians, anywhere on the circle.
    angle() {
      return next() * Math.PI * 2;
    },
  };
}
