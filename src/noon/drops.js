// The water that hangs in the air at midday, where in the morning gold hung: clear drops in rows from cup to cup, two long threads of them in the winds, and those we carry, like pearls under our beak. The rules and what becomes of them are the gold's (trail.js); only they are drops, and hold the creek upside down.
import * as THREE from 'three'
import { GOLD } from '../gold.js'
import { lerp, seeded, smooth, sub } from '../maths.js'
import { Trail } from '../trail.js'
import { rain } from '../water.js'

const MOST = 120, BIG = 0.62, WIND = 0.8, LEAST = [6.5, 3.2]      // at once; cm: the radius of one in a row, and of one in the wind; CSS pixels: no smaller in the picture, in the row that leads on from here and in all others. A real drop in the sun is the brightest point in a forest, so the row that leads is drawn like that (`lead` in water.js)
const EDGE = [[-3, -0.448], [-2.6, -0.465], [-2.2, -0.510], [-1.8, -0.581], [-1.4, -0.688], [-1, -0.826]]      // the upper edge of our beak, from its tip to where the picture ends

export class Drops extends Trail {
  static tint = 'mix(vec3(1.05, 1.28, 1.36), vec3(1.55, 1.62, 1.58), own)'
  static balls = false
  constructor(shared, stage) {
    super(shared, stage); const { lens } = stage, r = seeded(5)
    this.drops = rain(shared, lens, new Float32Array(4 * MOST), { order: 6, cells: stage.quality.detail > 0.6 ? 4 : 2, more: { iLead: new Float32Array(4 * MOST) }, lead: 'iLead.x' }); this.leads = this.drops.geometry.attributes.iLead.setUsage(THREE.DynamicDrawUsage); this.drops.geometry.instanceCount = 0; this.drops.visible = false; lens.fine.add(this.drops)
    this.took = new Map(); this.pearls = Array.from({ length: GOLD.full }, (_, k) => { const z = -2.72 + 0.112 * k, i = Math.max(0, EDGE.findIndex((_, n) => n < EDGE.length - 1 && z <= EDGE[n + 1][0])), [a, b] = [EDGE[i], EDGE[i + 1]], big = lerp(0.042, 0.062, r()); return { at: new THREE.Vector3((k % 2 ? 1 : -1) * lerp(0.01, 0.045, r()), lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0])) - lerp(0.10, 0.20, (z + 3) / 2) - 0.4 * big, z), big, since: 9 } }); this.held = 0; this.p = new THREE.Vector3()
  }
  update(dt, story, events, stage) {
    super.update(dt, story, events, stage)
    const { own, slots, drops } = this, list = drops.userData.list, eye = stage.camera.position, beak = own.uBeak.value, t = own.uOwn.value, px = 1 / stage.scaleAt(1), step = dt * story.pace, self = stage.parts.find((p) => p.dust && p.veil); let n = 0
    const put = (x, y, z, r, lead = 0) => { if (n < MOST && r > 1e-3) { this.leads.setX(n, lead); list.setXYZW(n++, x, y, z, r) } }, far = (x, y, z) => Math.sqrt((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2)
    if (self) self.dust.visible = false
    // those in rows. since: -1 while one hangs there, then the seconds since we took it, in which it flies to our beak
    slots.forEach((q, s) => {
      const row = own.uRow.value[s]; if (row.y <= 0) return
      for (let j = 1; j < q.since.length - 1; j++) {
        const i = s * q.since.length + j, g = own.uPoint.value[i], since = g.w; if (since < -1.5 || since > 0.2) continue; const come = smooth(0, 0.32, row.x - 0.07 * (j - 1)), k = smooth(0, 0.2, since)
        let { x, y, z } = g; if (since < 0) { x += 0.25 * Math.sin(0.9 * t + 1.7 * i); y += 0.3 * Math.sin(1.3 * t + 2.9 * i); z += 0.25 * Math.sin(0.7 * t + 4.1 * i) } else { const p = own.uPull.value[i]; x = eye.x + lerp(p.x, beak.x - eye.x, k); y = eye.y + lerp(p.y, beak.y - eye.y, k); z = eye.z + lerp(p.z, beak.z - eye.z, k) }
        put(x, y, z, Math.max(BIG, lerp(LEAST[1], LEAST[0], smooth(0.4, 1, row.z)) * px * far(x, y, z)) * come * row.y * (1 - 0.85 * k), lerp(0.3, 1, smooth(0.4, 0.9, row.z)) * (1 - k))
      }
    })
    // those in the winds
    for (const [w, thread] of (story.threads ?? []).entries()) for (const [k, d] of thread.entries()) {
      const id = w * 100 + k; if (!d.taken) this.took.delete(id); else if (!this.took.has(id)) this.took.set(id, { since: 0, pull: sub(d.at, eye.toArray()) })
      const was = this.took.get(id); if (was && (was.since += step) > 0.2) continue
      if (was) { const q = smooth(0, 0.2, was.since); put(eye.x + lerp(was.pull[0], beak.x - eye.x, q), eye.y + lerp(was.pull[1], beak.y - eye.y, q), eye.z + lerp(was.pull[2], beak.z - eye.z, q), WIND * (1 - 0.85 * q)); continue }
      const [x, y, z] = d.at, a = far(x, y, z); if (a < 420) put(x + 0.3 * Math.sin(1.1 * t + k), y + 0.35 * Math.sin(0.8 * t + 2.3 * k), z, Math.max(WIND, LEAST[1] * px * a) * smooth(420, 300, a), 0.8)
    }
    // and those we carry
    if (self) for (const [k, p] of this.pearls.entries()) { if (k >= story.load) { p.since = 0; continue } p.since += step; this.p.copy(p.at).applyMatrix4(self.scene.matrixWorld); const wide = smooth(0, 0.18, p.since) * (1 + 0.35 * Math.exp(-6 * p.since) * Math.sin(26 * p.since)); put(this.p.x, this.p.y, this.p.z, p.big * self.far * wide) }
    drops.geometry.instanceCount = n; drops.visible = n > 0; for (const q of [list, this.leads]) { q.clearUpdateRanges(); q.addUpdateRange(0, 4 * n); q.needsUpdate = true }
  }
  film() { super.film(); this.drops.visible = false }
}
