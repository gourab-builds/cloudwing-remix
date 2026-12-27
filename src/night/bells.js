// What the bells of the night have and those of the morning do without, because nobody hangs before them: five tips that curl back, and five pale anthers deep in the tube.
// The forest draws them so (forest.js), and the tool that plants the garden measures them so (tools/compose/kit.mjs): the free air is true to the last tip.
import { TAU } from '../maths.js'
import { stout } from './stems.js'

const FOOT = { trumpet_kit_open: [7, -21.5], trumpet_kit_half: [5.8, -22.4] }      // where a petal begins to curl: cm from the axis, and how high
const TIPS = [1, 0.72, 1.12, 0.86, 1.04], LONG = 6.3, CURL = 1.75                  // no tip curls quite like the next one; cm from there to its end; how far it turns, in radians
export const isBell = (name) => name in FOOT

/** The places and normals of a bell, the tips curled back. As in plants.bin: shares of extent and of 127; u runs once round the bell from 0 to a half. */
export function curl(name, extent, position, normal, uv) {
  const [r0, y0] = FOOT[name], cm = extent / 32767, p = position.slice(), n = normal.slice()
  for (let i = 0; i < p.length; i += 4) {
    const x = p[i] * cm, y = p[i + 1] * cm, z = p[i + 2] * cm, r = Math.hypot(x, z), far = Math.hypot(r - r0, y - y0); if (r <= r0 || y > y0 + 2) continue
    const k = (uv[i / 2] / 65535) * 10 - 0.28, much = (0.5 + 0.5 * Math.cos(TAU * k)) ** 2 * TIPS[(Math.round(k) + 5) % 5] * Math.min(1, far / LONG), a = CURL * much; if (a < 0.01) continue
    const way = Math.atan2(y - y0, r - r0) + a / 2, long = (far * (1 + 0.3 * much) * Math.sin(a / 2)) / (a / 2), R = r0 + long * Math.cos(way), nr = (n[i] * x + n[i + 2] * z) / r, c = Math.cos(a), s = Math.sin(a), out = nr * c - n[i + 1] * s - nr      // an arc: the end of it has turned twice as far as the line that leads there
    p[i] = (x / r) * R / cm; p[i + 1] = (y0 + long * Math.sin(way)) / cm; p[i + 2] = (z / r) * R / cm; n[i + 1] = nr * s + n[i + 1] * c; n[i] += (x / r) * out; n[i + 2] += (z / r) * out
  }
  return { position: p, normal: n }
}

// cm behind the hook and from the axis, how thick, how bright. A thread comes from the wall of the tube, and at its end hangs an anther: two halves with a seam between them, round at both ends, the brighter the nearer to the mouth
const round = (y, long, r, lean, thick, dark, light) => Array.from({ length: 9 }, (_, k) => { const t = -Math.cos((k / 8) * Math.PI); return [y - t * long, r + t * lean, thick * Math.sqrt(1 - t ** 4) + 0.008, dark + (light - dark) * (0.5 + 0.5 * t)] })
const THREAD = [[-6.5, 2.5, 0.075, 0.06], [-9, 1.95, 0.07, 0.12], [-12.3, 1.35, 0.075, 0.26]], ANTHER = round(-14.1, 2.1, 1.44, 0.14, 0.39, 0.22, 0.95), PISTIL = [[-8, 0.2, 0.09, 0.1], [-13, 0.24, 0.09, 0.3], [-17.1, 0.3, 0.1, 0.5], ...round(-17.7, 0.62, 0.3, 0, 0.31, 0.6, 0.95)]
/** The finest shape of a bell with its anthers and the pistil among them: tubes of so many sides. */
export function anthers({ index, ...arrays }, extent) {
  const more = { position: [], normal: [], uv: [], aFront: [], aThrough: [] }, tri = []; let made = arrays.position.length / 4
  const tube = (rows, a, sides, seam = 0, blue = 0.24) => {      // blue: how much of it is in the colour. Little of it is pollen, for which the forest draws grains (forest.js)
    const most = Math.max(...rows.map((r) => r[2])), lean = 0.09 * Math.sin(a * 7), out = [Math.cos(a + lean), Math.sin(a + lean)], side = [-out[1], out[0]], wide = stout(most / extent)
    rows.forEach(([y, r, thick, bright], j) => {
      const [y1, , t1] = rows[Math.min(rows.length - 1, j + 1)], [y0, , t0] = rows[Math.max(0, j - 1)], slope = (t1 - t0) / (y0 - y1 || 1)      // it runs downwards: thicker below means that the skin looks up
      for (let k = 0; k < sides; k++) {
        const b = (k / sides) * TAU, c = Math.cos(b), s = Math.sin(b), l = Math.hypot(1, slope), deep = seam * Math.max(0, Math.cos(2 * b)) ** 6 * (thick / most) ** 3, light = bright * (1 - 1.8 * deep)
        const x = out[0] * (r + thick * (1 - deep) * c) + side[0] * thick * 0.8 * s, z = out[1] * (r + thick * (1 - deep) * c) + side[1] * thick * 0.8 * s
        more.position.push(...[x, y, z].map((v) => (v / extent) * 32767), 0); more.normal.push(...[(out[0] * c + side[0] * s) / l, slope / l, (out[1] * c + side[1] * s) / l].map((v) => v * 127), 7); more.uv.push(wide, 0)
        more.aFront.push(...[light, light * 0.8, light * blue].map((v) => 255 * Math.sqrt(v)), 255 * 0.22); more.aThrough.push(...[0.5, 0.42, 0.25].map((v) => 255 * Math.sqrt(v * light)), 255 * 0.7)
        if (j) { const p = made + (j - 1) * sides, q = made + j * sides, m = (k + 1) % sides; tri.push(p + k, p + m, q + k, p + m, q + m, q + k) }
      }
    })
    made += rows.length * sides
  }
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.4; tube(THREAD, a, 6); tube(ANTHER, a, 16, 0.3) } tube(PISTIL, 1.1, 16, 0.24, 0.5)
  const both = (a, b) => { const all = new a.constructor(a.length + b.length); all.set(a); all.set(b.map(Math.round), a.length); return all }
  return { ...Object.fromEntries(Object.entries(arrays).map(([k, a]) => [k, both(a, more[k])])), index: (made > 65535 ? Uint32Array : Uint16Array).from([...index, ...tri]) }
}
