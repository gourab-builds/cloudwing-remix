// How the floor of the forest lies: rises and hollows are those of the film's own ground (foliage.py). Apart from its picture (floor.js), so that the tools can plant on it.
import { lerp } from './maths.js'

export const hash = (x, y, k) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) & 0xffffff) / 0xffffff }
/** The film's noise (src/veins.py), number for number: that is why the drifts are the film's. */
export function noise(x, y, k = 0) {
  const X = Math.floor(x), Y = Math.floor(y), s = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = s(x - X), v = s(y - Y)
  return lerp(lerp(hash(X, Y, k), hash(X + 1, Y, k), u), lerp(hash(X, Y + 1, k), hash(X + 1, Y + 1, k), u), v) * 2 - 1
}

const LOW = -135                                            // where the film's trunks stand
/** How high it lies at x, z in a forest with this way through it: beside the way it rises. */
export const ground = (path) => (x, z) => LOW + 15 * noise(x / 130, -z / 130, 2) + 5 * noise(x / 37, -z / 37, 3) + 0.17 * Math.max(Math.min(...path.map((p) => Math.hypot(p[0] - x, p[2] - z))) - 80, 0)
