// The two that grew up in our nest, as one sees them: green above, pale below, and curious. Where they are and what they look at stands in young.js.
import * as THREE from 'three'
import { Colibri, Poise } from './colibri.js'
import { add, dot, scale, smooth, sub, toward, unit } from './maths.js'
import { YOUNG } from './young.js'

export class Pair {
  static async open(base, places, shared) { return new this(shared) }
  constructor(shared) { this.scene = new THREE.Group(); this.clear = new THREE.Group(); this.birds = [0.25, 0.8].map((own) => { const look = new Colibri(shared, 'young', YOUNG.long); this.scene.add(look.solid); this.clear.add(look.clear); return { look, poise: new Poise(own), clear: 0 } }); this.scene.visible = this.clear.visible = false }

  update(dt, { young, visit, rate }, events, { camera, lens }) {
    const on = (this.scene.visible = this.clear.visible = Boolean(young?.each[0].at)), step = dt * rate; this.way = camera.getWorldDirection(this.way ?? new THREE.Vector3()); if (!on) { for (const b of this.birds) b.poise.at = null; this.faces(0, lens.glass, null); return }
    const eye = camera.position.toArray(), us = add(eye, [0, -2, 0]); if (!step && this.birds[0].poise.at) return
    young.each.forEach((y, k) => {
      const { look, poise: p } = this.birds[k], t = p.age, at = add(y.at, [0.5 * Math.sin(1.9 * t + 4 * k), 0.4 * Math.sin(2.7 * t + k), 0.5 * Math.cos(1.6 * t + 2 * k)]), what = y.eyes === 'flower' && visit?.mouth ? visit.mouth : y.eyes === 'other' ? young.each[1 - k].at : us
      p.moves(at, step); const [x, , z] = unit(sub(what, at)); p.lies(p.fast > 45 ? unit(p.v) : [x, 0, z], p.upright, step, 9); p.looks(what, p.fast > 45 ? 0.3 : 1, step, () => 1.2 + 3 * Math.abs(Math.sin(7.3 * t))); p.shows(look)
    })
    this.faces(dt, lens.glass, eye)
  }

  /** What we look at is sharp, and yet they keep their faces: eyes and beak are so small that they would be gone in the blur. Not while we drink: then all but the tip of our beak is far away. */
  faces(dt, { uAlso: { value: also }, uFocus }, eye) {
    this.birds.forEach((b, k) => {
      const { at, ahead, fast } = b.poise, far = at && eye ? dot(sub(add(at, scale(ahead, 0.2 * YOUNG.long)), eye), this.way.toArray()) : 0
      b.clear = far > 8 ? b.clear + (smooth(9, 18, uFocus.value) * smooth(200, 60, fast) - b.clear) * toward(5, dt) : 0; also.setComponent(k, far > 8 ? 1 / far : 0); also.setComponent(2 + k, 1 / Math.max(b.clear * b.clear, 1e-6))
    })
  }
}
