// How the wood lies under one who sits on it, felt once, at the start, from the shapes the forest is made of: where each foot goes, how it has to be turned, how far its toes have to bend. It holds at any place; where there is no wood it says so.
import { clamp } from '../maths.js'

export const NET = 21, HALF = 10, NONE = -30      // a net of knots, a cm apart, so many to each side of the middle; NONE: there is no wood below

/** Heights in cm above post.at, on the net, as one stands there: x to the right, z behind. Grass and ferns that grow on the wood do not count. */
export function ground({ set: { plants }, shapes, wood }, { at: [X, Y, Z], yaw }) {
  const H = new Float32Array(NET * NET).fill(NONE), cos = Math.cos(yaw), sin = Math.sin(yaw), P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < plants.n; i++) {
    const kit = plants.kit[i]; if (!wood[kit]) continue
    const [a, b, c, w] = plants.turn.subarray(i * 4, i * 4 + 4), [ox, oy, oz] = plants.at.subarray(i * 3, i * 3 + 3), put = (out, x, y, z) => {
      const p = 2 * (b * z - c * y), q = 2 * (c * x - a * z), r = 2 * (a * y - b * x), u = x + w * p + b * r - c * q + ox - X, v = z + w * r + a * q - b * p + oz - Z; out[0] = u * cos + v * sin; out[1] = y + w * q + c * p - a * r + oy - Y; out[2] = v * cos - u * sin; return out
    }, k = plants.scale[i]
    if (!wood[kit].some(([x, y, z]) => Math.hypot(...put(P[0], x * k, y * k, z * k)) < 3 * HALF)) continue      // the forest knows sixty places on the wood of each
    const { extent, attributes: { position: { array: at }, aFront: { array: front } }, levels: [{ array: index }] } = shapes[kit], s = (extent * k) / 32767
    for (let t = 0; t < index.length; t += 3) {
      if (front[index[t] * 4 + 3] > 9 || front[index[t + 1] * 4 + 3] > 9 || front[index[t + 2] * 4 + 3] > 9) continue      // a leaf: light goes through it
      for (let e = 0; e < 3; e++) { const j = index[t + e] * 4; put(P[e], at[j] * s, at[j + 1] * s, at[j + 2] * s) }
      const [[ax, ay, az], [bx, by, bz], [dx, dy, dz]] = P, area = (bx - ax) * (dz - az) - (dx - ax) * (bz - az); if (Math.min(ay, by, dy) > 5 || Math.max(ay, by, dy) < -14 || Math.abs(area) < 1e-9) continue
      for (let g = Math.max(-HALF, Math.ceil(Math.min(ax, bx, dx))); g <= Math.min(HALF, Math.max(ax, bx, dx)); g++) for (let h = Math.max(-HALF, Math.ceil(Math.min(az, bz, dz))); h <= Math.min(HALF, Math.max(az, bz, dz)); h++) {
        const u = ((g - ax) * (dz - az) - (dx - ax) * (h - az)) / area, v = ((bx - ax) * (h - az) - (g - ax) * (bz - az)) / area; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue
        const y = ay + u * (by - ay) + v * (dy - ay), n = (h + HALF) * NET + g + HALF; if (y < 5 && y > H[n]) H[n] = y
      }
    }
  }
  return H
}

/** How high the wood is at any place of the net. */
export function height(H, x, z) {
  const u = clamp(x + HALF, 0, NET - 1.001), v = clamp(z + HALF, 0, NET - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; let sum = 0, all = 0
  for (const [n, w] of [[j * NET + i, (1 - f) * (1 - g)], [j * NET + i + 1, f * (1 - g)], [(j + 1) * NET + i, (1 - f) * g], [(j + 1) * NET + i + 1, f * g]]) if (H[n] > NONE) { sum += H[n] * w; all += w }
  return all > 0.25 ? sum / all : NONE
}

/** A foot that would stand at x, z with its toes `ahead` and `behind` cm from its middle: it is set down on the crest, where the wood falls away as much in front as behind, at most a stride from there. z: where; y: how high; roll, nod: how it lies; front, back: how far its toes bend down. null: nothing to stand on. */
export function step(H, x, z, ahead = 3.1, behind = 2.9) {
  let best = 9, at = null
  for (let d = -2; d <= 2.5; d += 0.25) { const y = height(H, x, z + d), f = height(H, x, z + d - ahead), b = height(H, x, z + d + behind), cost = 0.5 * Math.abs(f - b) + 0.35 * Math.max(0, 2 * y - f - b) + 0.45 * Math.abs(d); if (y > NONE && cost < best) { best = cost; at = z + d } }
  if (at === null) return null
  const mean = (a, b) => (height(H, x + a - 0.9, at + b) + height(H, x + a + 0.9, at + b)) / 2, y = (mean(0, -1) + mean(0, 1)) / 2, nod = clamp(Math.atan((mean(0, -1.4) - mean(0, 1.4)) / 2.8), -0.6, 0.6), slope = Math.tan(nod)
  const bends = (far, sign) => clamp(Math.atan((y + sign * far * slope - Math.max(mean(0, -sign * far), y - 9)) / (far - 0.5)), -0.3, 1)
  return { z: at, y, roll: clamp(Math.atan((height(H, x + 1.3, at) - height(H, x - 1.3, at)) / 2.6), -0.5, 0.5), nod, front: bends(ahead, 1), back: bends(behind, -1) }
}
