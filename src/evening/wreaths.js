// The wreaths of the race: twisted vines with leaves and blossoms of mandevilla, hung from the canopy on two stems of their own; the small golden ones are of its cousin allamanda. Only the next few are there. Each grows from above when its turn comes, and its buds, rolled up
// like umbrellas, open one after the other; whoever flies through takes the petals along. The shape of a blossom is reckoned in the shader, from how far it is open. The rules (rules.js) say where they hang and what became of them.
import * as THREE from 'three'
import { turnBy } from '../glsl.js'
import { TAU, add, clamp, cross, lerp, scale, seeded, smooth, toward, unit } from '../maths.js'
import { skin } from '../skin.js'

const RING = 17, OPEN = 15, AHEAD = 8, MOST = 20, NEAR = 135          // cm: the middle of the ring, and the opening it was made for; so many are there before us, and at once with those that are gone; cm: from where on fewer corners do
const GROWS = 1.15, FLIES = 1.7                                       // seconds until one is in full bloom, and that its petals fly
const PETAL = 0, LEAF = 1, VINE = 2

/** One wreath in the axes in which it hangs: x to the side, y up, z the way we fly through it, so it is looked at from -z. fine: near by. */
function shape(random, fine) {
  const at = [], data = [], root = [], turn = [], when = [], index = [], bell = () => random() + random() + random() - 1.5
  const put = (p, d, r, t, w) => { at.push(...p); data.push(...d); root.push(...r); turn.push(...t); when.push(...w); return at.length / 3 - 1 }
  const faces = (from, rows, wide, round = false) => { for (let i = 0; i < rows - 1; i++) for (let k = 0; k < (round ? wide : wide - 1); k++) { const a = from + i * wide + k, b = from + i * wide + ((k + 1) % wide); index.push(a, b, a + wide, b, b + wide, a + wide) } }
  const facing = (z, about) => { const x = unit(cross(Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x), c = Math.cos(about), s = Math.sin(about), X = add(scale(x, c), scale(y, s)), Y = cross(z, X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...Y), new THREE.Vector3(...z))).toArray() }
  const ring = (a, r = RING) => [Math.sin(a) * r, Math.cos(a) * r, 0], late = (a) => Math.abs(((a / TAU + 0.5) % 1 + 1) % 1 - 0.5) * 2      // from the top, on both sides at once
  // three stems wound round each other. For a tube: root is its middle line, position the way out from it
  const tube = (n, m, line, wide, w) => { const first = at.length / 3; for (let i = 0; i < n; i++) { const s = i / (n - 1), a = line(Math.max(0, s - 0.004)), b = line(Math.min(1, s + 0.004)), go = unit(add(b, scale(a, -1))), x = unit(cross(go, [0.02, 0.1, 1])), y = cross(go, x), own = random(); for (let k = 0; k < m; k++) { const q = (k / m) * TAU; put(scale(add(scale(x, Math.cos(q)), scale(y, Math.sin(q))), wide(s)), [VINE, k / m, s, own], [...line(s), 1], [0, 0, 0, 1], w(s)) } } faces(first, n, m, true) }
  for (let j = 0; j < 3; j++) { const q = (j / 3) * TAU, lumps = random() * TAU; tube(fine ? 110 : 46, fine ? 6 : 4, (s) => { const a = s * TAU, w = 5 * a + q, r = 0.62 + 0.22 * Math.sin(3 * a + lumps); return add(ring(a + 0.012 * Math.sin(9 * a + q), RING + r * Math.cos(w) + 0.35 * Math.sin(2 * a + 1)), [0, 0, r * Math.sin(w)]) }, () => lerp(0.24, 0.36, j / 2), (s) => [0.62 * late(s * TAU), 0, 0, 0]) }
  // the two stems it hangs on. Their height is in y from 0 to 1, for it is another one for each; w of the root: 2
  for (const side of [-1, 1]) { const q = random() * TAU; const first = at.length / 3, n = fine ? 40 : 18, m = 4; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const s = i / (n - 1), a = (k / m) * TAU, wind = 0.5 * Math.sin(17 * s + q); put([0.20 * Math.cos(a), 0, 0.20 * Math.sin(a)], [VINE, k / m, 9 * s, 0.4], [side * lerp(4.6, 9.5, s) + wind, s, 0.6 * Math.cos(15 * s + q) + side * 0.3, 2], [0, 0, 0, 1], [0, 0, 0, 0]) } faces(first, n, m, true) }
  // leaves: they stand off to all sides, but never into the opening
  const leaf = (base, go, face, long, w, hung = 1) => { const n = fine ? 6 : 3, first = at.length / 3, own = random(), t = facing(unit(face), 0), z = unit(face), side = unit(cross(go, z)); for (let i = 0; i < n; i++) for (const u of [-1, 0, 1]) { const s = i / (n - 1), wide = 0.21 * long * Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * s ** 0.82)) ** 0.85; put(add(add(scale(go, s * long), scale(side, u * wide)), scale(z, 0.16 * long * Math.sin(2.4 * s) - 0.35 * long * s * s + 0.25 * Math.abs(u) * wide)), [LEAF, u, s, own], [...base, hung], t, w) } faces(first, n, 3) }
  for (let i = 0; i < 104; i++) { const a = ((i + 0.8 * random()) / 104) * TAU, out = ring(a, 1), inward = i % 5 === 0, way = unit(add(add(scale(out, inward ? -0.12 : 0.35 + 0.9 * random()), scale(ring(a + Math.PI / 2, 1), inward ? (random() < 0.5 ? 1 : -1) : 1.3 * bell())), [0, -0.25, 0.7 * bell()])); leaf(add(ring(a, RING + 0.3), [0, 0, 0.5 * bell()]), way, add(scale(out, 0.35), [0.4 * bell(), 0.4 + 0.3 * bell(), -0.9]), inward ? lerp(2.0, 3.0, random()) : lerp(2.8, 6.2, random() ** 1.4), [0.62 * late(a) + 0.10, 0, 0, 0]) }
  for (let i = 0; i < 14; i++) { const s = random(), side = i % 2 ? 1 : -1, a = random() * TAU; leaf([side * lerp(4.6, 9.5, s), s, side * 0.3], unit([Math.cos(a), -0.35, Math.sin(a)]), [0.2 * bell(), 1, -0.5], lerp(2.6, 4.2, random()), [0, 0, 0, 0], 2) }
  // blossoms in bunches, turned to whoever comes; between them buds that stay buds
  const across = fine ? 5 : 3, along = fine ? 10 : 6
  for (let i = 0; i < 44; i++) {
    const bud = i % 5 === 3, a = ((i + 0.85 * bell()) / 44) * TAU, out = ring(a, 1), size = bud ? lerp(0.45, 0.7, random()) : lerp(0.72, 1.30, random() ** 1.3), z = unit(add(scale(out, bud ? 0.9 : 0.42 + 0.45 * bell()), [0.42 * bell(), 0.42 * bell(), bud ? -0.6 : -1])), foot = add(ring(a, RING + 0.5 + 0.9 * random()), scale(z, -1.1)), t = facing(z, random() * TAU), order = bud ? 0 : 0.35 + 0.42 * late(a) + 0.20 * random(), seed = random()
    for (let j = 0; j < 5; j++) { const first = at.length / 3; for (let r = 0; r < along; r++) for (let k = 0; k < across; k++) { const s = r / (along - 1), u = (k / (across - 1)) * 2 - 1; put([0, 0, 0], [PETAL, u, s, seed], [...foot, size], t, [order, seed, j, bud ? 1 : 0]) } faces(first, along, across) }
  }
  const g = new THREE.InstancedBufferGeometry(); for (const [k, a, n] of [['position', at, 3], ['normal', at, 3], ['aData', data, 4], ['aRoot', root, 4], ['aTurn', turn, 4], ['aWhen', when, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n))
  for (const k of ['iAt', 'iTurn', 'iState']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(4 * MOST), 4).setUsage(THREE.DynamicDrawUsage))
  g.setIndex(index); g.instanceCount = 0; return g
}

const LOOK = {
  // iAt: where it hangs, and its size. iState: how far it has grown; seconds since we flew through it, or -1; its colour (0 white and pink to 1 crimson, 2 gold); a number of its own
  vertexHead: /* glsl */ `uniform vec3 cameraPosition; uniform float uTime, uPixel; in vec4 aRoot, aTurn, aWhen, iAt, iTurn, iState; flat out float vTone, vTight;
${turnBy}
// a place on petal number j: u across, s along it, o how far the blossom is open. First the five are one tube, then each goes its way; while it is shut they are rolled around each other
vec3 petal(float u, float s, float j, float o) {
  float a = j * 1.2566371, mouth = mix(0.26, 0.56, o); if (s < 0.34) { float p = s / 0.34; return vec3(vec2(cos(a + u * 0.6283185), sin(a + u * 0.6283185)) * mix(0.11, mouth, p * p * (1.6 - 0.6 * p)), 2.1 * p); }
  float q = (s - 0.34) / 0.66, lean = mix(0.05, 1.42, o), r = mouth + 2.25 * q * sin(lean), wide = (0.36 + 2.05 * q * (1.0 - 0.52 * q * q)) * sqrt(max(1.0 - pow(q, 7.0), 0.0)); r *= 1.0 - 0.86 * q * (1.0 - o);
  float w = a + (u * wide * 0.62 + 0.55 * q * q * o) / max(r, 0.42) + 2.6 * q * (1.0 - o), z = 2.1 + 2.25 * q * cos(lean) * mix(0.82, 1.0, o) + o * (0.16 * u * q - 0.42 * q * q + 0.05 * sin(6.0 * u + 2.0 * j) * q);
  return vec3(vec2(cos(w), sin(w)) * r, z);
}`,
  vertex: /* glsl */ `
  int what = int(aData.x + 0.5); float size = iAt.w, on = clamp((iState.x * 1.28 - aWhen.x) / 0.28, 0.0, 1.0), high = (178.0 - iAt.y) / size - ${RING.toFixed(1)}, since = iState.y; on = on * on * (3.0 - 2.0 * on); vTone = iState.z; vTight = aWhen.w; vec3 root = aRoot.xyz, fly = vec3(0.0); float turnBack = 0.0, shrink = 1.0;
  if (aRoot.w == 2.0) root = vec3(root.x, ${RING.toFixed(1)} + root.y * high, root.z);
  if (what == ${PETAL}) {
    float o = aWhen.w > 0.5 ? 0.0 : on, j = aWhen.z, e = 0.02; float s = since >= 0.0 ? max(aData.z, 0.35) : aData.z; vec3 a = petal(aData.y, s, j, o), b = petal(aData.y + e, s, j, o) - a, c = petal(aData.y, s + e, j, o) - a; n = normalize(cross(b, c)); float big = aRoot.w * (iState.z > 1.5 ? 1.3 : 1.0) * mix(smoothstep(0.0, 0.5, on), smoothstep(0.55, 0.95, iState.x), step(0.5, aWhen.w));
    if (since >= 0.0 && aWhen.w < 0.5) {      // torn off, each petal turns about itself, is carried along with us, and sinks
      float x = fract(aWhen.y * 7.13 + j * 0.37), y = fract(aWhen.y * 3.7 + j * 0.61), t = since, spin = t * (4.0 + 7.0 * x) * (y > 0.5 ? 1.0 : -1.0); vec3 mid = petal(0.0, 0.66, j, o), axis = normalize(vec3(x - 0.5, y - 0.5, 0.6)); a = mid + turnBy(vec4(axis * sin(0.5 * spin), cos(0.5 * spin)), a - mid); n = turnBy(vec4(axis * sin(0.5 * spin), cos(0.5 * spin)), n);
      fly = (1.0 - exp(-2.3 * t)) / 2.3 * (vec3(0.0, 0.0, 1.0) * (90.0 + 210.0 * x * x) + vec3(cos(j * 2.1 + aWhen.y * 30.0), sin(j * 2.1 + aWhen.y * 30.0), 0.0) * (18.0 + 42.0 * y)); shrink = smoothstep(${FLIES.toFixed(1)}, 0.8, t); a = mid + (a - mid) * shrink;
    } else if (since >= 0.0) big *= smoothstep(0.5, 0.1, since);
    p = root + turnBy(aTurn, a * big); n = turnBy(aTurn, n);
  } else if (what == ${LEAF}) { float k = aRoot.w == 2.0 ? smoothstep(0.0, 0.25, iState.x - 0.12 * (1.0 - aRoot.y)) : on; p = root + p * k / (aRoot.w == 2.0 ? size : 1.0); vec3 side = turnBy(aTurn, vec3(1.0, 0.0, 0.0)); n = normalize(turnBy(aTurn, vec3(0.0, 0.0, 1.0)) + 0.45 * aData.y * side); }
  else { float k = aRoot.w == 2.0 ? smoothstep(0.0, 0.06, iState.x - 0.20 * (1.0 - aRoot.y)) : on; n = normalize(p); float thick = aRoot.w == 2.0 ? 1.0 : size; p *= max(1.0, 0.6 * uPixel * distance(iAt.xyz + turnBy(iTurn, root * size), cameraPosition) / (thick * max(length(p), 1e-3))); p = root + p * k * thick / size; }      // never thinner than a point of the picture, or it falls apart into dots
  float swing = (1.0 - (aRoot.w == 2.0 ? aRoot.y : 0.0)) * 0.55; p.xz += swing * vec2(sin(uTime * 1.7 + iState.w * 40.0), sin(uTime * 1.3 + iState.w * 70.0));
  vHere = p; n = turnBy(iTurn, n); vec3 mid = turnBy(iTurn, root * size + fly) + iAt.xyz; at.xyz = mid + turnBy(iTurn, (p - root) * size); if (since >= 0.0 && what == ${PETAL}) { mid.y -= 26.0 * since * since; at.xyz = mid + (at.xyz - mid - vec3(0.0, 26.0 * since * since, 0.0)) * smoothstep(5.0, 19.0, distance(mid, cameraPosition)); }      // none comes so near that it covers our eyes`,
  sheet: /* glsl */ `flat in float vTone, vTight; uniform float uGilt, uTime;      // uGilt: while we dash all of them are gold
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  int what = int(vData.x + 0.5); float own = vData.w, far = distance(vAt, cameraPosition), shows = smoothstep(40.0, 190.0, far);
  if (what == ${PETAL}) {
    float u = vData.y, s = vData.z, q = clamp((s - 0.34) / 0.66, 0.0, 1.0), px = fwidth(u * 9.0), rays = (0.5 + 0.5 * sin(u * 28.0 + 3.0 * grain(vHere, 1.2))) * smoothstep(1.2, 0.3, px), soft = grain(vHere + own * 7.0, 1.6), throat = smoothstep(0.42, 0.02, q); n = normalize(n + 0.16 * (grain(vHere, 9.0) - 0.5) * v);
    vec3 gold = mix(mix(vec3(0.93, 0.56, 0.012), vec3(0.98, 0.72, 0.06), q), vec3(0.80, 0.26, 0.004), 0.75 * throat), c = gold, t = gold * vec3(1.05, 0.86, 0.35); float green = max(smoothstep(0.16, 0.03, s), vTight * smoothstep(0.62, 0.22, s)), gilt = smoothstep(0.0, 1.0, uGilt * 1.7 - 0.7 * own);
    if (vTone < 1.5) { float red = clamp(0.20 + 0.80 * vTone + 0.35 * (soft - 0.5), 0.0, 1.0); vec3 rim = mix(vec3(0.95, 0.62, 0.70), vec3(0.72, 0.022, 0.085), red); c = mix(mix(vec3(0.96, 0.90, 0.86), rim, 0.55 * red), rim, smoothstep(0.25, 0.95, q + 0.35 * u * u)); c = mix(c, vec3(0.94, 0.62, 0.12), 0.85 * throat); t = mix(c * mix(vec3(1.0, 0.72, 0.70), vec3(1.0, 0.45, 0.42), red), t, gilt); c = mix(c, gold, gilt); }
    c = mix(c, vec3(0.20, 0.30, 0.075), green); t = mix(t, vec3(0.34, 0.44, 0.06), green); c *= mix(1.0, 0.80, 0.55 * rays); SKY *= mix(0.45, 1.0, smoothstep(0.1, 0.5, q));
    return Sheet(c, t, 0.46, 0.58, 0.12, 0.22, c * (mix(0.035, 0.16, shows) + gilt * (0.12 + 0.55 * pow(0.5 + 0.5 * sin(uTime * 11.0 + own * 40.0 + 2.0 * u), 6.0))));      // the further away, the more it shines by itself: it has to be seen from the wreath before
  }
  if (what == ${LEAF}) { float u = vData.y, s = vData.z, rib = smoothstep(0.10, 0.02, abs(u)), side = 0.5 + 0.5 * sin((s * 1.0 - 0.35 * abs(u)) * 62.0); vec3 c = mix(vec3(0.060, 0.150, 0.024), vec3(0.185, 0.330, 0.055), clamp(own + 0.3 * (grain(vHere, 2.0) - 0.5), 0.0, 1.0)); c = mix(c, vec3(0.22, 0.32, 0.10), 0.55 * rib) * mix(0.92, 1.06, side); if (under) c = mix(c, vec3(0.16, 0.22, 0.10), 0.5); return Sheet(c, c * vec3(1.9, 1.9, 0.5), 0.40, 0.34, under ? 0.05 : 0.55, 0.3, vec3(0.0)); }
  float g = grain(vHere * vec3(1.0, 1.0, 1.0), 3.0), bark = 0.5 + 0.5 * sin(vData.y * 37.7 + 6.0 * g); vec3 c = mix(vec3(0.085, 0.055, 0.030), vec3(0.205, 0.165, 0.085), clamp(0.6 * bark + 0.7 * (g - 0.3), 0.0, 1.0)); c = mix(c, vec3(0.10, 0.15, 0.035), smoothstep(0.55, 0.8, grain(vHere + 4.0, 0.8))); return Sheet(c, c * vec3(1.2, 1.1, 0.5), 0.12, 0.72, 0.10, 0.3, vec3(0.0));
}`,
}

export class Wreaths {
  static async open(base, places, shared) { return new Wreaths(shared) }

  constructor(shared) {
    const own = this.own = { uTime: { value: 0 }, uGilt: { value: 0 } }; this.scene = new THREE.Group(); this.all = []; this.turn = new THREE.Quaternion(); this.axes = new THREE.Matrix4()
    const material = skin(shared, LOOK, { attributes: { aData: true } }, null, { uniforms: own, keep: [0.30, 0.30, 0.30] }); this.meshes = [true, false].map((fine) => { const m = new THREE.Mesh(shape(seeded(21), fine), material); m.frustumCulled = false; this.scene.add(m); return m })
  }

  /** Those of this flight, each with its turn. */
  hang({ wreaths, course }) {
    const { axes, turn } = this, one = (at, out, r, tone, k, golden) => { const z = new THREE.Vector3(...unit(out)), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); axes.makeBasis(x, y, z); turn.setFromRotationMatrix(axes); return { k, at, turn: turn.toArray(), size: (r + RING - OPEN) / RING, tone, golden, own: (k * 0.618 + (golden ? 0.3 : 0)) % 1, grown: 0, since: -1, wait: k < AHEAD ? 0.25 + 0.13 * k : 0 } }      // wait: the first ones open one after the other, every later one as soon as it is among the next
    this.of = wreaths; this.all = wreaths.flatMap((w) => [one(w.at, w.out, w.r, w.lap / Math.max(1, course.laps - 1), w.k, false), ...(w.gold ? [one(w.gold.at, w.out, w.gold.r, 2, w.k, true)] : [])])
  }

  update(dt, story, events, { camera }) {
    if (this.of !== story.wreaths) this.hang(story)
    const step = dt * story.pace, eye = camera.position, count = [0, 0], { uTime, uGilt } = this.own, golden = story.rush > 0 ? 1 : 0; uTime.value += step; uGilt.value += (golden - uGilt.value) * toward(golden ? 10 : 2.4, step)
    for (const e of events) if (e.name === 'wreath') for (const w of this.all) if (w.k === e.k && w.golden === Boolean(e.golden)) w.since = 0
    for (const w of this.all) {
      if (w.k < story.k - 6 || w.k > story.k + AHEAD + 1) continue
      const here = w.k >= story.k && w.k < story.k + AHEAD && !story.done; if (here && w.wait > 0) { w.wait -= step; continue }
      w.grown = clamp(w.grown + (here ? step / GROWS : w.since >= 0 ? -step / FLIES : -step / 0.8)); if (w.since >= 0) w.since += step; if (w.grown <= 0) continue
      const far = Math.hypot(w.at[0] - eye.x, w.at[1] - eye.y, w.at[2] - eye.z), m = far < NEAR ? 0 : 1, i = count[m]; if (i === MOST) continue; count[m]++
      const { iAt, iTurn, iState } = this.meshes[m].geometry.attributes; iAt.setXYZW(i, w.at[0], w.at[1], w.at[2], w.size); iTurn.setXYZW(i, w.turn[0], w.turn[1], w.turn[2], w.turn[3]); iState.setXYZW(i, w.since >= 0 ? Math.max(w.grown, 0.999 * smooth(0.5, 0, w.since)) : w.grown, w.since, w.tone, w.own)
    }
    this.meshes.forEach((m, k) => { m.visible = count[k] > 0; m.geometry.instanceCount = count[k]; if (count[k]) for (const n of ['iAt', 'iTurn', 'iState']) m.geometry.attributes[n].needsUpdate = true })
  }
}
