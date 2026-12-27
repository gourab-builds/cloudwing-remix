// The great one that flies ahead of us: the blue morpho by day, a white moth by night (night/moth.js). The rules say where it is (Guide in encounters.js); here it has its body, beats its wings and shows them.
import * as THREE from 'three'
import { facing, lerp, smooth, toward } from './maths.js'
import { assemble, loadMap, loadModels } from './models.js'
import { GREAT, body, mane } from './morpho.js'
import { skin } from './skin.js'

/** The pose of the wings at a point of the beat: down is quicker than up, and the tips lag. Degrees, and the bend of the wing. */
function beat(phase, depth = 1) {
  const p = phase - Math.floor(phase), a = p < 0.42 ? p / 0.42 : 1 + (p - 0.42) / 0.58, s = Math.sin(Math.PI * a) * depth
  return { lift: 24 + 54 * depth * Math.cos(Math.PI * a), bend: 0.75 * s, sweep: 5 * s, twist: -5 * s }
}

export class Leader {
  static async load(base) { const [models, map, relief] = await Promise.all([loadModels(base, ['morpho']), ...['morpho_wing.jpg', 'morpho_relief.jpg'].map((name) => loadMap(base + name, [false, false]))]); return { model: models.morpho, map, relief } }

  /** look: what it is dressed in, a kind for skin(). */
  constructor({ model, map, relief }, shared, look = GREAT) {
    const u = (value) => ({ value }); this.scene = new THREE.Group()
    // wings, body and the hairs at the wings' roots are one shader
    const great = () => skin(shared, look, { ...model.geos.find((g) => g.look === 'morpho_wing') }, null, { spec: 0.1, keep: [0.42, 0.42, 0.42], defines: { PLUMAGE: '' }, uniforms: { uMap: u(map), uRelief: u(relief) } })
    this.guide = assemble(model, (look) => (look === 'morpho_wing' ? great() : null))
    this.right = this.guide.node('wing_R'); this.left = this.guide.node('wing_L'); this.root = this.right.position.x; this.wings = this.guide.meshes().filter((m) => m.name === 'morpho_wing')
    const coat = great(), hang = (node, fur) => { const m = new THREE.Mesh(fur.geometry, coat); m.userData = fur; node.add(m); return m }, fur = body(), locks = mane(); coat.uniforms.uExtent.value = 1; coat.uniforms.uUv.value.set(0, 0, 1, 1)
    this.fur = [hang(this.guide.root.children[0], fur), hang(this.right, locks), hang(this.left, locks)]; this.guide.root.traverse((m) => { m.frustumCulled = false })
    this.scene.add(this.guide.root); this.phase = 0; this.turn = new THREE.Quaternion()
  }

  /** The further away, the fewer hairs: they never get thinner than a point, so all of them together would be a cloud of dust. */
  hairs(far) { for (const m of this.fur) { const { solid, all } = m.userData; m.geometry.setDrawRange(0, solid + 9 * Math.round(((all - solid) / 9) * Math.min(1, (9 / far) ** 1.5))) } }

  pose(at, turn, phase, depth, flat = 0) {
    const { root } = this.guide, b = beat(phase, depth), d = Math.PI / 180, lift = lerp(b.lift, 5, flat) * d, s = lerp(b.sweep, 0, flat) * d, t = lerp(b.twist, 0, flat) * d
    root.position.fromArray(at); root.quaternion.copy(turn)
    this.right.rotation.set(t, s, lift, 'YZX'); this.left.rotation.set(t, -s, -lift, 'YZX'); this.right.position.x = this.root - 0.2 * flat; this.left.position.x = 0.2 * flat - this.root
    for (const m of this.wings) m.material.uniforms.uMorph.value = b.bend * (1 - flat)
  }

  /** own: seconds of the bird's own clock. */
  update(own, story, { camera, lens }) {
    const { guide } = story, [x, y, z] = guide.way, at = new THREE.Vector3(...guide.at), far = at.distanceTo(camera.position)
    this.guide.root.visible = story.running && far > 5; this.hairs(far)
    // when it has opened its wings it comes so near for a second that there is nothing else, and the eye follows it
    const near = guide.open > 0 ? smooth(0.95, 1.45, guide.show) * (1 - smooth(2.35, 3.0, guide.show)) * (guide.off ? 1 - smooth(0, 0.2, guide.gone) : 1) : 0; if (near > 0) { const by = lerp(far, Math.min(far, 5.6), near), to = camera.getWorldDirection(new THREE.Vector3()); at.sub(camera.position).normalize().lerp(to, 0.85 * near).normalize().multiplyScalar(by).add(camera.position); lens.glass.uFocus.value = lerp(lens.glass.uFocus.value, by, near); lens.glass.uOpening.value *= 1 - 0.8 * near }
    this.phase += own * lerp(6.2, 1.4, guide.open)
    // while it opens its wings before us, its back is turned to us and its head is up
    const flying = facing(Math.atan2(x, -z), 0.30 + 0.6 * Math.asin(Math.max(-1, Math.min(1, y))), 0.25 * Math.sin(guide.t * 1.7)), shown = facing(Math.atan2(at.x - camera.position.x, camera.position.z - at.z) + 0.10 * Math.sin(guide.t * 1.9), 1.28, 0.08)
    const to = new THREE.Quaternion(...flying), up = new THREE.Vector3(0, 1, 0).applyQuaternion(to), eye = camera.position.clone().sub(at).normalize()
    // it leans its back towards us, the further away the more: seen from behind, wings that lie flat would be a dark line, and it has to be the first thing one sees ahead
    to.premultiply(new THREE.Quaternion().setFromUnitVectors(up, up.clone().addScaledVector(eye, lerp(0.35, 1.5, smooth(12, 60, far))).normalize())).slerp(new THREE.Quaternion(...shown), smooth(0, 1, guide.open)); this.turn.slerp(to, toward(9, own))
    this.pose(at.toArray(), this.turn, this.phase, 1, guide.open * (0.85 + 0.15 * Math.sin(guide.t * 5)))
  }
}

/** The one that flies ahead, for worlds in which it is alone. */
export class Ahead {
  static look = GREAT
  static async open(base, places, shared) { return new this(await Leader.load(base), shared) }
  constructor(given, shared) { this.leader = new Leader(given, shared, this.constructor.look); this.scene = this.leader.scene }
  update(dt, story, events, stage) { this.leader.update(dt * story.pace, story, stage) }
}
