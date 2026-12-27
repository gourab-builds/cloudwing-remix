// The light that things throw round them in the night, as one coarse picture in three dimensions over the whole forest: for every cell of 10 cm how much of it there is, and the way to where most of it comes from.
// The light chunk in glsl.js reads it (thrown), so everything that is lit by the moon is lit by lanterns and mushrooms as well.
import * as THREE from 'three'
import { REGION } from '../set.js'

const CELL = 10, { low } = REGION, [NX, NY, NZ] = REGION.high.map((v, k) => Math.round((v - low[k]) / CELL)), ALL = NX * NY * NZ, toHalf = THREE.DataUtils.toHalfFloat

/** The first and the last cell between two places along one way. The outermost ones stay dark: beyond them the picture goes on as they are. */
const first = (v, k) => Math.max(1, Math.ceil((v - low[k]) / CELL - 0.5)), last = (v, k, n) => Math.min(n - 2, Math.floor((v - low[k]) / CELL - 0.5))

/** One for each world, whoever asks first. */
const all = new WeakMap()
export const glowOf = (shared) => { if (!all.has(shared)) all.set(shared, new Glow(shared)); return all.get(shared) }

class Glow {
  constructor(shared) {
    const data = new Uint16Array(ALL * 2 * 4), picture = () => Object.assign(new THREE.Data3DTexture(data, NX, NY, NZ * 2), { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
    this.data = data; this.from = picture(); this.seen = picture(); this.seen.needsUpdate = true; shared.uGlowing.value = this.seen      // from never gets to the graphics chip: parts of the other are renewed out of it
    this.sum = new Float32Array(ALL * 2 * 4)                   // first the fireflies' light, behind it the mushrooms': the ways to where it comes from, each as long as that light is strong, and how strong they are together
    this.boxes = [0, 1].map(() => new THREE.Box3().makeEmpty()); this.to = new THREE.Vector3()
  }

  /**
   * How bright a thing shines from now on: 0 is dark. of: { at, cool, soft, reach, aim, more }: its place; cool: how strong it is if its light is that of mushrooms; how many cm it is wide, and where its light has ended;
   * aim and more: a way into which it throws so many times more.
   */
  shine(of, level) {
    const by = (level - (of.had ?? 0)) * (of.cool ?? 1); if (!by) return
    of.had = level; const { at, soft, reach, aim, more = 0 } = of, x = at[0], y = at[1], z = at[2], s2 = soft * soft, r2 = reach * reach, { sum } = this, half = of.cool ? ALL : 0
    const i0 = first(x - reach, 0), i1 = last(x + reach, 0, NX), j0 = first(y - reach, 1), j1 = last(y + reach, 1, NY), k0 = first(z - reach, 2), k1 = last(z + reach, 2, NZ)
    if (i0 > i1 || j0 > j1 || k0 > k1) return
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x - (low[0] + (i + 0.5) * CELL), dy = y - (low[1] + (j + 0.5) * CELL), dz = z - (low[2] + (k + 0.5) * CELL), d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r2) continue
      const end = 1 - d2 / r2; let w = by * end * end * s2 / (d2 + s2)
      if (more) { const c = Math.max(0, -(dx * aim[0] + dy * aim[1] + dz * aim[2])) / Math.sqrt(d2 + 1); w *= 1 + more * c * c }
      const a = (half + i + NX * (j + NY * k)) * 4, far = w / Math.sqrt(d2 + 0.3 * s2); sum[a] += far * dx; sum[a + 1] += far * dy; sum[a + 2] += far * dz; sum[a + 3] += w
    }
    const { min, max } = this.boxes[of.cool ? 1 : 0]; min.x = Math.min(min.x, i0); min.y = Math.min(min.y, j0); min.z = Math.min(min.z, k0); max.x = Math.max(max.x, i1 + 1); max.y = Math.max(max.y, j1 + 1); max.z = Math.max(max.z, k1 + 1)
  }

  /** Hands on what has changed. Of the strength it is the square root: so lights keep their round shape between two cells. The way is as long as that, so that a dark cell has no say in it, and one look gets both. */
  show(renderer) {
    const { boxes, sum, data, to } = this
    for (let part = 0; part < 2; part++) {
      const box = boxes[part], { min, max } = box; if (max.x < min.x) continue
      min.z += part * NZ; max.z += part * NZ
      for (let k = min.z; k < max.z; k++) for (let j = min.y; j < max.y; j++) for (let i = min.x; i < max.x; i++) {
        const a = (i + NX * (j + NY * k)) * 4, r = Math.sqrt(Math.max(sum[a + 3], 0)), by = r > 0.004 ? 1 / r : 0; data[a] = toHalf(sum[a] * by); data[a + 1] = toHalf(sum[a + 1] * by); data[a + 2] = toHalf(sum[a + 2] * by); data[a + 3] = toHalf(r)
      }
      renderer.copyTextureToTexture(this.from, this.seen, box, to.copy(min)); box.makeEmpty()
    }
  }
}
