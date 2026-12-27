// The picture: the forest, everything that lives in it, the light at the place where we are, and the lens.
// A world is a room of this stage: a light, a forest and parts of its own. While we fly through one, the next can be made ready beside it (ready), and then takes its place (enter).
import * as THREE from 'three'
import { aroundTexture } from './around.js'
import { Flowers } from './flowers.js'
import { Forest } from './forest.js'
import { Lens } from './lens.js'
import { indoors, shine } from './light.js'
import { grab, grabJSON } from './load.js'
import { Self, wear } from './self.js'
import { noiseCube } from './models.js'
import { loadShapes } from './plants.js'
import { CURTAIN, REGION, loadSet, openness, plantTexture } from './set.js'
import { SunMap } from './sunmap.js'
import { clamp, lerp, smooth, toward } from './maths.js'
import { Pace } from './pace.js'

const LEVELS = {
  high: { samples: 4, steps: 14, taps: 48, map: 4096, detail: 1, pixels: 3.3e6, first: 2.1e6 },
  middle: { samples: 4, steps: 10, taps: 32, map: 4096, detail: 0.8, pixels: 2.1e6, first: 1.5e6 },
  low: { samples: 0, steps: 6, taps: 16, map: 2048, detail: 0.5, pixels: 0.95e6, first: 0.95e6 },
}

const MOOD = ['air', 'reach', 'mist', 'soft', 'reveal', 'face', 'chase', 'hang']
const RED = new THREE.Vector3(1, 0.36, 0.13)
const ROOM = ['world', 'shared', 'lit', 'indoor', 'sun', 'last', 'places', 'forest', 'parts', 'casters', 'solid', 'clear', 'rest']      // what each world has for itself

export class Stage {
  static async open(canvas, base, world) {
    const stage = new Stage(canvas, base, world), curve = grab(base + 'colour.bin'); stage.shapes = loadShapes(base); await stage.plant()
    stage.lens.passes.last.uniforms.uCurve.value = cube(new Uint8Array(await curve)); return stage
  }

  /** What needs no file: the light, the lens and their programs, which are made while the forest is on its way. */
  constructor(canvas, base, world) {
    this.canvas = canvas; this.base = base; this.keeps = new THREE.Vector3()
    const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700
    this.level = new URLSearchParams(location.search).get('quality') ?? (small ? 'low' : 'high')
    this.quality = { ...(LEVELS[this.level] ?? LEVELS.high) }
    if (devicePixelRatio > 1.4) this.quality.samples = Math.min(2, this.quality.samples)      // where pixels are small, two looks an edge are enough
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    renderer.autoClear = false
    this.camera = new THREE.PerspectiveCamera(45.7476, 16 / 9, 0.4, 3000)
    this.common = {                                          // the same in all worlds
      uWorld: { value: 0 }, uDoor: { value: 0 }, uNear: { value: 1 }, uNoise: { value: noiseCube() }, uBehind: { value: null }, uScreen: { value: new THREE.Vector2() }, uPixel: { value: 0.001 }, uGlow: { value: 1 }, uWave: { value: new THREE.Vector4(0, 0, 0, -1) }, uLamp: { value: new THREE.Vector4(0, 0, 0, 8100) },
      uAmbientLow: { value: new THREE.Vector3(...REGION.low) }, uAmbientSize: { value: new THREE.Vector3(...REGION.high.map((v, k) => v - REGION.low[k])) },
    }
    this.found(world); this.lens = new Lens(renderer, this.shared, this.quality); this.slow = true
    this.pacer = new Pace(Math.min(1, Math.sqrt(this.quality.first / Math.min(this.quality.pixels, innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2)))); this.undrawn = 0
    this.size(); addEventListener('resize', () => this.size())
    // a browser may take the graphics chip away and give it back: everything returns by itself but the pictures that are painted only once
    this.lost = false
    const { passes: { last: end, ...passes }, scene, world: copy, a } = this.lens; for (const t of [this.sun.target, this.last.target, scene, copy, a]) { renderer.setRenderTarget(t); renderer.clear() }      // pictures that others look into have to be there
    this.turn = Promise.all([this.prepare(a, ...Object.values(passes).map((p) => p.scene)), this.prepare(null, end.scene)])
    canvas.addEventListener('webglcontextlost', () => { this.lost = true })
    canvas.addEventListener('webglcontextrestored', async () => { this.lost = false; this.lens.fresh = true; for (const room of [this, this.beside]) await room?.repaint(); this.changed = true })
  }

  /** What is painted only once, painted again. */
  async repaint() { if (this.forest) this.shadows(); for (const p of this.parts) await p.settle?.(this) }

  /** The empty room of a world: its light, and the pictures its sun will take. */
  found(world) {
    const { quality, renderer } = this, light = shine(world.light), way = light.uSun.value.toArray(), sun = new SunMap(way, Math.min(quality.map, renderer.capabilities.maxTextureSize)), last = new SunMap(way, quality.map / 2, CURTAIN, 0)
    Object.assign(this, { world, sun, last, lit: light, indoor: 1, parts: [], casters: [], solid: new THREE.Scene(), clear: new THREE.Scene() })
    this.shared = { ...this.common, ...light, uSunMap: { value: sun.target.depthTexture }, uSunMatrix: { value: sun.matrix }, uLastMap: { value: last.target.depthTexture }, uLastMatrix: { value: last.matrix }, uDoors: { value: null }, uNudge: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 0, -1)) }, uAmbient: { value: null }, uOpen: { value: 1 }, uAround: { value: aroundTexture(world.light) }, uPortrait: { value: empty() }, uEyes: { value: new THREE.Vector4() }, uPetals: { value: null }, uBell: { value: null } }
    Object.assign(this.shared, { uGlowing: { value: null }, uGlows: { value: new THREE.Vector4() }, uLampSoft: { value: 0 }, uBells: { value: null }, uLit: { value: null }, uRests: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) } })      // what glows in the night (night/); other worlds leave it at that
  }

  /** Its forest. */
  async plant() {
    const { world, shared } = this, from = this.base + world.from, places = this.places = await grabJSON(from + 'places.json'), [set, look] = await Promise.all([loadSet(from, places, world.parts.flatMap((P) => P.plants ?? [])), this.shapes]), open = openness(set)
    shared.uDoors.value = set.doors.map((q) => new THREE.Vector4(...q)); shared.uAmbient.value = open; shared.uOpen.value = 1 / open.userData.usual
    this.forest = new Forest(set, look, plantTexture(set, look.shapes.map((s) => s.extent)), shared, this.quality.detail > 0.6); this.solid.add(this.forest.scene)
  }

  /** Another world, made ready beside this one while the page goes on. told(share): how far that is. */
  async ready(world, told) {
    const next = this.beside = Object.create(this), lens = next.lens = Object.create(this.lens); lens.fine = new THREE.Scene(); lens.front = new THREE.Scene(); next.told = told; next.turn = null; next.found(world)
    for (const t of [next.sun.target, next.last.target]) { this.renderer.setRenderTarget(t); this.renderer.clear() } this.renderer.setRenderTarget(null)
    await next.plant(); await next.wake(); await next.furnish(); return next
  }
  /** Into the world that ready() has made. What only the one before it had on the graphics chip is given back. seconds: so long the hours take to pass, from the light we come from to the light that is there. */
  enter(next, seconds = 0) {
    if (next.world.light?.within) indoors(next.lit, next.world.light.within, 1)      // we are in its first flower
    const { lens, common, lit: was, mood } = this, sets = was.uDusk.value !== next.lit.uDusk.value, old = Object.fromEntries(ROOM.map((k) => [k, this[k]])), scenes = [old.solid, old.clear, lens.fine, lens.front]
    for (const k of ROOM) this[k] = next[k]
    this.beside = null
    lens.fine = next.lens.fine; lens.front = next.lens.front; lens.fresh = true; this.changed = true
    for (const { uniforms } of Object.values(lens.passes)) for (const k of Object.keys(uniforms)) if (k in this.shared && !(k in common)) uniforms[k] = this.shared[k]
    free(old, scenes, this); this.hours = seconds && { t: 0, seconds, mood, light: Object.entries(this.lit).filter(([k]) => k !== 'uSun').map(([k, { value }]) => ({ now: this.lit[k], from: was[k].value, to: value.clone?.() ?? value, red: sets && k === 'uSunRgb' })) }
  }
  /** One more moment of the hours that pass: how far they are, 0 to 1. Between day and night the sun is red for a while. */
  pass(dt) {
    const h = this.hours, u = smooth(0, 1, (h.t += dt) / h.seconds)
    for (const { now, from, to, red } of h.light) if (to.isVector3 || to.isVector2) { now.value.lerpVectors(from, to, u); if (red) now.value.lerp(RED, 3 * u * (1 - u)) } else now.value = lerp(from, to, u)
    if (u >= 1) this.hours = null; return u
  }

  /** A world made ready that nobody went to. */
  forget(next) { if (this.beside === next) this.beside = null; free(next, [next.solid, next.clear, next.lens.fine, next.lens.front], this) }

  /** Other feathers for us (looks.js); then our face in the drops of this world is painted again. now: at once, not within a second. */
  wear(id, now = false) { wear(id, now); return Promise.all(this.parts.map((p) => p.portray?.(this))) }

  add(part) { this.parts.push(part); if (part.scene) this.solid.add(part.scene); if (part.clear) this.clear.add(part.clear); if (part.casts) this.casters.push(...[part.casts === true ? part.scene : part.casts].flat()) }

  /** The flower we wake up in, and we ourselves: enough for the first picture. The rest is called at the same time, because on a first visit programs take longer to make than files to arrive, but steps back while the first picture is being made ready. */
  async wake() {
    const { base, places, shared, lens, forest } = this, first = Promise.all([Flowers.open(base, places, shared, this), Self.open(base, shared)])
    let made = 0; const { parts } = this.world; this.rest = parts.map(async (P) => { const part = await P.open(base, places, shared, this); await this.turn; await this.prepare(lens.scene, part.scene, part.clear); this.told?.(++made / (parts.length + 2)); return part })      // told: how much of the forest is ready; the last steps in furnish() count as two parts
    for (const r of this.rest) r.catch(() => {})              // whoever waits for them in furnish() hears of it
    const [flowers, self] = await first, sun = new THREE.Scene(); sun.add(new THREE.Mesh(forest.scene.children[0].geometry, forest.depthMaterial)); lens.front.add(self.front)
    await (this.turn = Promise.all([this.turn, this.prepare(lens.scene, forest.scene, flowers.scene, self.scene), this.prepare(this.sun.target, sun), this.prepare(lens.a, self.front)]))
    this.add(flowers); this.add(self); this.shadows()
  }

  /** Everything else that lives in the forest arrives while the player reads the first line. */
  async furnish() {
    const { lens } = this, rest = await Promise.all(this.rest); await this.prepare(lens.a, lens.fine, lens.front)
    for (const part of rest) await part.settle?.(this)
    for (const part of rest) this.add(part)
    lens.whole = true; this.shadows()
  }

  /** Make everything in these scenes ready to be drawn while the page goes on: first the programs, side by side, then every thing once into a single point of a picture of the same kind, because a driver finishes a program only at its first use. */
  async prepare(into, ...scenes) {
    const { renderer, camera } = this, gl = renderer.getContext(), known = new Set(), all = scenes.filter(Boolean), things = []
    const drawn = () => new Promise((yes) => {
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), ask = () => { if (!gl.isContextLost() && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(ask, 3); gl.deleteSync(f); yes() }
      gl.flush(); setTimeout(ask)
    })
    const point = (on) => { if (into) { into.scissorTest = on; into.scissor.set(0, 0, ...(on ? [1, 1] : [into.width, into.height])) } else { renderer.setScissorTest(on); renderer.setScissor(0, 0, 1, 1) } }
    const glows = this.world.parts.some((P) => P.glows)       // the code for light that things throw is only in the programs of a world that has some: even unused it would cost the morning a fifth of a millisecond
    for (const s of all) s.traverse((o) => { if (!o.material) return; things.push(o); if (glows) (o.material.defines ??= {}).GLOWS = '' })
    await Promise.all([...all.map((s) => renderer.compileAsync(s, camera)), ...things.map((o) => o.userData.within && this.prepare(...o.userData.within))])      // within: a picture the thing draws for itself
    let since = performance.now(), n = 0
    for (const o of things) {
      const g = o.geometry, { visible, frustumCulled } = o, none = g.instanceCount === 0, kind = o.material.uuid + Object.keys(g.attributes)
      o.visible = true; o.frustumCulled = false; if (none) g.instanceCount = 1
      point(true); renderer.setRenderTarget(into); renderer.render(o, camera); point(false); renderer.setRenderTarget(null)
      o.visible = visible; o.frustumCulled = frustumCulled; if (none) g.instanceCount = 0
      const fresh = !known.has(kind); known.add(kind)
      if ((fresh && this.slow) || ++n >= 12 || performance.now() - since > 6) { const t = performance.now(); await drawn(); since = performance.now(); if (fresh) this.slow = since - t > 25; n = 0 }      // a driver that knows the programs from an earlier visit takes many at a time
    }
  }

  /** The sun's picture is taken again when something new stands in its way. */
  shadows() {
    const { forest, sun, renderer } = this
    forest.all(2, 1); this.last.draw(renderer, [[forest.scene, forest.depthMaterial]]); forest.all(2); this.solid.updateMatrixWorld(true)      // the third of four levels: half the time and a quarter less memory than the second, and the same picture
    const own = [[forest.scene, forest.depthMaterial]]
    for (const g of this.casters) own.push([g, g.userData.shade ?? (this.shade ??= new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, vertexShader: 'precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; out vec4 colour; void main() { colour = vec4(1.0); }' }))])
    const beads = []; for (const g of this.casters) g.traverse((m) => { if (m.visible && (m.userData.copies || m.isPoints)) { m.visible = false; beads.push(m) } })
    sun.draw(renderer, own)
    for (const m of beads) m.visible = true
  }

  size() {
    const w = innerWidth, h = innerHeight, { canvas, lens } = this, sharp = Math.min(devicePixelRatio, 2, Math.sqrt(this.quality.pixels / (w * h))), most = [w, h].map((n) => Math.round(n * sharp)), [W, H] = most.map((n) => Math.round(n * this.pacer.share)), other = canvas.width !== most[0] || canvas.height !== most[1]
    if (W === lens.w && H === lens.h && !other) return
    // A canvas that gets another size makes the browser wait for every picture still under way, up to 80 ms. So it always has the size of the sharpest picture; a less sharp one fills
    // its lower left corner, and the page stretches that corner over the window, less the outermost line, which would mix with the emptiness beside it.
    if (other) this.renderer.setSize(...most, false)
    this.renderer.setViewport(0, 0, W, H); lens.size(W, H); [canvas.style.width, canvas.style.height] = [[most[0], W], [most[1], H]].map(([all, part]) => (part < all ? `${(100 * all) / (part - 1)}%` : ''))
    this.common.uBehind.value = lens.world.texture; this.common.uScreen.value.set(W, H)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.changed = lens.fresh = true
    // the film shows 74 degrees across; an upright phone keeps at least 52
    this.field = Math.max(45.7476, (Math.atan(Math.tan((52 * Math.PI) / 360) / this.camera.aspect) * 360) / Math.PI); this.fieldOfView()
  }

  fieldOfView() {
    const fov = this.field * (this.wide ?? 1)
    if (Math.abs(fov - this.camera.fov) < 1e-3 && this.pixels === this.lens.h) return
    this.camera.fov = fov; this.pixels = this.lens.h; this.camera.updateProjectionMatrix(); this.shared.uPixel.value = (2 * Math.tan((fov * Math.PI) / 360)) / this.lens.h      // cm a pixel at one cm
  }

  /** Keep the picture smooth. While things are still being made ready its speed says nothing. */
  /** dt: seconds since the last picture, uncut. */
  pace(dt) { if (this.lens.whole && this.pacer.step(dt)) this.size() }

  rayAt([x, y]) { return new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(this.camera.position).normalize().toArray() }

  /** Half of the picture's width, as an angle. */
  get half() { return Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect) }
  /** Where a place in the forest stands in the picture, in CSS pixels, and how far away it is. behind: it is not in front of us. */
  spot(p) {
    const v = new THREE.Vector3(...p), far = v.distanceTo(this.camera.position); v.project(this.camera)
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, far, behind: v.z > 1 }
  }
  /** How many CSS pixels a cm is at this distance. */
  scaleAt(far) { return innerHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360) / far }

  update(dt, story, events, calm) {
    const { camera, shared, lens } = this, v = story.view(calm), jump = camera.position.distanceTo(new THREE.Vector3(...v.eye)) > 60
    camera.position.fromArray(v.eye); camera.quaternion.fromArray(v.quat); camera.updateMatrixWorld()
    shared.uWorld.value = story.world; shared.uDoor.value = story.door
    lens.glass.uFocus.value = v.focus
    // blur is the disc of something far away as a share of the picture's width; the opening that makes it is blur * focus * width / focal length
    lens.glass.uOpening.value = v.blur * v.focus * 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect
    const was = this.hours?.mood, u = was ? this.pass(dt) : 1, mood = this.mood = { exposure: v.exposure + (this.world.light?.within?.exposure ?? 0) * this.indoor }; for (const k of MOOD) mood[k] = story.light(k)
    if (was) for (const k of Object.keys(mood)) mood[k] = lerp(was[k], mood[k], u)
    this.light(mood)
    if (jump) lens.fresh = true
    if (lens.whole) this.forest.refine(3, this.quality.detail)
    const gone = this.undrawn += dt                          // a slow picture comes after several steps
    lens.passes.pupil.uniforms.uQuick.value.set(toward(1.4, gone), toward(4, gone))      // the eye opens slowly and closes fast
    lens.passes.smear.uniforms.uShutter.value = calm * 0.5 * Math.min(1, 1 / 24 / gone)      // open for half the time between two pictures, as in the film, and never longer than there
    lens.passes.smear.uniforms.uOwn.value = this.world.own ?? 0
    const last = lens.passes.last.uniforms; last.uFade.value = story.dark; last.uWet.value = calm ? story.wet : 0; last.uFaint.value += (clamp(story.mode === 'faint' ? 1 : story.thirst / 4) - last.uFaint.value) * toward(5, dt); last.uWorldly.value = story.clock
    // a zip opens the view a little, and stopping closes it again; what holds our eyes draws it near, slowly
    const flies = story.mode === 'zip' || story.mode === 'thrown', now = this.wide ?? 1, wide = (1 + 0.085 * calm * smooth(90, 420, flies ? story.bird.speed : 0)) * (1 - calm * story.draws); this.wide = lerp(now, wide, toward(story.draws ? 2.2 : wide < now ? 9 : flies ? 16 : 5, dt)); this.fieldOfView()
    const { gloom } = story, dark = last.uGloom.value; if (gloom) { const { x, y, z } = this.keeps.fromArray(gloom[0]).applyMatrix4(camera.matrixWorldInverse), half = Math.tan((camera.fov * Math.PI) / 360), out = Math.max(-z * half, Math.abs(x) / camera.aspect, Math.abs(y)); dark.set(x / out, y / out, gloom[1]) } else dark.z = 0      // what stays lit is where that place is in the picture, or at the edge beyond which it is
    for (const p of this.parts) p.update(dt, story, events, this)
    this.inside(dt, story)
  }

  /** Inside of a flower one sees which hour it is (within, in the light of a world). On the way out its light goes over into that of the forest, and back again on the way in. */
  inside(dt, { mode }) {
    const within = this.world.light?.within, to = mode === 'inside' || mode === 'dives' ? 1 : 0, was = this.indoor; if (!within || this.hours || !(was || to)) return
    this.indoor = Math.abs(to - was) < 0.004 ? to : was + (to - was) * toward(3, dt); indoors(this.lit, within, this.indoor)
  }

  light({ air, reach, mist, soft, exposure, ...shares }) {
    const { camera, shared, lens } = this, lamp = new THREE.Vector3(22, 34, 62).applyQuaternion(camera.quaternion).add(camera.position), a = lens.air
    shared.uLamp.value.set(...lamp, 8100 * soft); shared.uGlow.value = air
    a.uAir.value = air; a.uReach.value = reach; a.uMist.value = mist; lens.passes.last.uniforms.uExposure.value = 2 ** (0.5 + exposure)
    let n = 0
    for (const [k, share] of [['reveal', shares.reveal], ['reveal_mist', shares.reveal * 0.035], ['face', shares.face], ['chase', shares.chase], ['hang', shares.hang]]) for (const s of this.places.shafts[k]) if (share > 0.001 && n < 14) { a.uShaft.value[n].set(...s.at, s.radius_cm); a.uShaftLight.value[n++] = s.strength * share }
    a.uShafts.value = n
  }

  draw() {
    this.undrawn = 0; if (this.lost) return
    const { renderer, lens, camera, forest } = this
    const detail = this.quality.detail * this.pacer.detail; forest.choose(camera, 1400, detail); for (const p of this.parts) p.choose?.(camera, detail)
    renderer.setRenderTarget(lens.scene); renderer.setClearColor(0x000000, 0); renderer.clear()
    renderer.render(this.solid, camera)
    if (this.clear.children.some((o) => o.visible)) { lens.keep(camera); renderer.render(this.clear, camera) }
    lens.finish(camera)
  }

  // ---------------------------------------------------------------- for comparing with the film
  async loadFilm() { this.filmed = await fetch('./film.json').then((r) => r.json()) }
  film(k) {
    const f = this.filmed.frames[k], { camera, shared, lens } = this
    camera.position.fromArray(f.eye); camera.quaternion.fromArray(f.quat); camera.updateMatrixWorld(); shared.uWorld.value = f.world; shared.uDoor.value = clamp((k - 420) / 2)
    lens.glass.uFocus.value = f.focus; lens.glass.uOpening.value = 2.4 / f.fstop / 100; lens.passes.smear.uniforms.uShutter.value = 0
    for (const p of this.parts) p.film?.(k, f, this)
    this.light({ air: f.boost, reach: f.reach, mist: f.mist, soft: f.soft, exposure: f.exposure, reveal: f.reveal, face: f.face, chase: f.chase, hang: f.hang })
  }
  look(eye, yaw, pitch, focus = 9, fstop = 0.12, exposure = 0) {
    const { camera, lens } = this
    camera.position.fromArray(eye); camera.rotation.set(pitch, -yaw, 0, 'YXZ'); camera.updateMatrixWorld()
    lens.glass.uFocus.value = focus; lens.glass.uOpening.value = 2.4 / fstop / 100; lens.passes.smear.uniforms.uShutter.value = 0
    this.light({ air: 1, reach: 520, mist: 0.8, soft: 1, exposure, reveal: 0, face: 0, chase: 0, hang: 0 })
  }
}

/** Gives back what a room had on the graphics chip. What the next one draws as well stays: the shapes of the plants, their maps, and what is common to all worlds. */
function free({ shared, sun, last, parts, forest: was }, scenes, { shared: now, forest, solid, clear, lens }) {
  const stays = new Set(), each = (roots, geometry, picture) => {
    const look = (m) => { for (const u of Object.values(m?.uniforms ?? {})) for (const v of Array.isArray(u.value) ? u.value : [u.value]) if (v?.isTexture) picture(v) }
    for (const s of roots) s.traverse((o) => { if (o.userData.within) { each([o.userData.within[1]], geometry, picture); if (geometry !== keep) o.userData.within[0].dispose() } for (const g of new Set([o.geometry, ...(o.userData.shapes ?? [])])) if (g) geometry(g); for (const m of [o.material].flat()) if (m) { look(m); if (geometry !== keep) m.dispose() } })
  }, keep = (g) => { for (const a of [g.index, ...Object.values(g.attributes)]) stays.add(a) }
  each([solid, clear, lens.fine, lens.front], keep, (t) => stays.add(t)); for (const s of forest.shapes) for (const a of [...Object.values(s.attributes), ...s.levels]) stays.add(a); for (const u of Object.values(now)) if (u.value?.isTexture) stays.add(u.value)
  each(scenes, (g) => { if (stays.has(g.index)) g.index = null; for (const [k, a] of Object.entries(g.attributes)) if (stays.has(a)) g.deleteAttribute(k); g.dispose() }, (t) => { if (!stays.has(t) && !t.isRenderTargetTexture && !t.isDepthTexture) t.dispose() })
  for (const u of Object.values(shared)) if (u.value?.isTexture && !stays.has(u.value) && !u.value.isRenderTargetTexture && !u.value.isDepthTexture) u.value.dispose()
  for (const t of [sun.target, last.target]) { t.depthTexture.dispose(); t.dispose() }
  was.depthMaterial.dispose()      // it draws the sun's picture and is on no mesh for longer than that
  for (const p of parts) p.free?.()
}

/** A picture with nothing in it, until someone paints one. */
function empty() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t }

/** The film's colours as a cube: 40 steps of light in each direction, 16 stops wide. */
function cube(bytes, n = 40) {
  const data = new Uint8Array(n ** 3 * 4)
  for (let i = 0; i < n ** 3; i++) data.set([bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2], 255], i * 4)
  const t = new THREE.Data3DTexture(data, n, n, n)
  t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}
