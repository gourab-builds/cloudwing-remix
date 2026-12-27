// The tree of the race and its neighbours (tree.js) as one sees them: bark with moss and lichen on it, leaves that glow when the low sun stands behind them, moss that hangs from the limbs and beards that swing in the wind. What grows on it besides, ferns and bromeliads and orchids, are plants of the forest and stand in the set.
import * as THREE from 'three'
import { turnBy } from '../glsl.js'
import { skin } from '../skin.js'
import { SEEN, colours } from './sky.js'
import { GATE, WOOD, foliage, hangings, lianas, outside, roots, spaces, spray, sweep } from './tree.js'

const KINDS = 3, NEAR = [110, 330]          // so many sprays differ from each other; cm: closer than that a branch is drawn with all its corners, closer than that with fewer, and beyond every leaf is two triangles
const ROW = 341                             // sprays a row in the picture that says where they are, three points each
const attribute = (list, n, Type = Float32Array, unit = false) => new THREE.BufferAttribute(new Type(list), n, unit), byte = (v) => Math.round(127 * v)

const BARK = {
  vertexHead: /* glsl */ `in vec4 aBark; out vec4 vBark; uniform vec3 cameraPosition; uniform float uPixel;`,
  // no rope gets thinner than a point and a half of the picture, or it would break up into dots
  vertex: /* glsl */ `vBark = aBark; at.xyz += n * max(0.0, 0.72 * uPixel * distance(cameraPosition, at.xyz) - aBark.x);`,
  sheet: /* glsl */ `
in vec4 vBark; uniform float uWorld, uPixel;
${SEEN}
float up, thick;
/** p: the place; o: the same place on the limb drawn out straight, z along it. x: how high the skin stands out here, in cm; y: how much of it is moss; z: how much light gets down there; w: how deep a crack is. */
vec4 rind(vec3 p, vec3 o, float fine) {
  vec3 q = (o + 1.6 * (vec3(grain(p + 31.0, 0.11), grain(p + 47.0, 0.11), grain(p + 59.0, 0.11)) - 0.5)) * vec3(1.0, 1.0, 0.24); float size = mix(3.4, 1.7, sqrt(thick));      // bark runs along the limb; on thin wood it is finer
  float a = abs(2.0 * grain(q + 1.7, 0.30 * size) - 1.0), b = abs(2.0 * grain(q + 9.1, 0.78 * size) - 1.0), c = grain(q + 4.3, 2.3 * size), across = abs(2.0 * grain(o * vec3(1.0, 1.0, 1.9) + 13.0, 0.10 * size) - 1.0);
  float ridge = smoothstep(0.03, 0.46, a) * (0.62 + 0.38 * smoothstep(0.02, 0.40, b)) * (0.80 + 0.20 * smoothstep(0.0, 0.16, across)), bark = mix(0.10, 1.15, thick) * ridge + 0.13 * fine * (c - 0.5);
  float drips = grain(p - vec3(0.0, p.y * 0.72, 0.0) + 21.0, 0.16) - 0.5, grown = 0.50 * up + 0.62 * vData.w + 0.62 * drips + 0.26 * (grain(p, 0.055) - 0.5) + 0.10 * (0.5 - ridge) + 0.20 * (grain(p + 77.0, 0.55) - 0.5), m = smoothstep(0.43, 0.55, grown + 0.16 * (grain(p + 7.0, 2.6) - 0.5)), lies = smoothstep(0.36, 0.66, grown);
  float cushion = grain(p + 5.0, 0.36), tuft = grain(p + 2.0, 1.5), tips = grain(p + 2.0, 5.2), hair = grain(p, 12.0), moss = 1.5 * mix(0.35, 1.0, thick) * smoothstep(0.2, 0.8, cushion) + 0.26 * (tuft - 0.5) + fine * (0.13 * (tips - 0.5) + 0.05 * (hair - 0.5));
  return vec4(mix(bark, 0.4 * bark + 0.2 + moss, lies), m, mix(0.22 + 0.78 * ridge, 0.20 + 0.52 * smoothstep(0.15, 0.80, cushion) + 0.34 * tuft + 0.45 * fine * (tips - 0.42), m), ridge);
}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float deep = sunk(vAt); if (deep > 0.72 + 0.26 * hash(gl_FragCoord.xy)) discard;
  float dist = length(cameraPosition - vAt), fine = smoothstep(240.0, 40.0, dist); vec3 o = vBark.yzw, g = n; up = n.y; thick = clamp((vBark.x - 0.8) / 14.0, 0.0, 1.0);
  vec4 h = rind(vHere, o, fine); if (dist < 900.0) { n = bump(vAt, n, h.x, rind(vHere + dFdx(vAt), o + dFdx(o), fine).x, rind(vHere + dFdy(vAt), o + dFdy(o), fine).x); n = normalize(mix(g, n, mix(0.92, 0.55, h.y))); }
  float tone = grain(vHere + 13.0, 0.085), low = h.z, grey = grain(vHere + 71.0, 0.13), edges = cells(vHere + 3.0, 0.24) + 0.42 * (grain(vHere, 1.1) - 0.5) + 0.20 * (grain(vHere, 3.6) - 0.5), lichen = smoothstep(0.44, 0.50, edges) * (1.0 - h.y) * smoothstep(0.42, 0.62, grain(vHere + 40.0, 0.045)) * smoothstep(0.1, 0.4, vBark.x / 10.0);
  vec3 bark = mix(vec3(0.030, 0.019, 0.012), mix(vec3(0.200, 0.138, 0.092), vec3(0.260, 0.228, 0.185), smoothstep(0.4, 0.7, grey)), clamp(low, 0.0, 1.0)) * mix(0.72, 1.22, tone) * (1.0 + 0.55 * fine * (grain(o * vec3(1.0, 1.0, 0.18) + 17.0, 5.0) - 0.5)); bark = mix(bark, bark * vec3(0.55, 0.78, 0.36), 0.7 * smoothstep(0.45, 0.70, grain(vHere + 90.0, 0.06)));      // green algae where it stays damp
  bark = mix(bark, mix(vec3(0.30, 0.36, 0.28), vec3(0.50, 0.50, 0.40), grain(vHere, 0.7)) * (0.70 + 0.5 * grain(vHere, 5.0)), 0.85 * lichen);
  vec3 moss = mix(vec3(0.010, 0.020, 0.004), mix(vec3(0.044, 0.086, 0.019), vec3(0.092, 0.110, 0.030), smoothstep(0.50, 0.78, grain(vHere + 60.0, 0.050) + 0.25 * (grain(vHere, 1.5) - 0.5))), clamp(low, 0.0, 1.15));
  vec3 front = mix(bark, moss, h.y), trans = vec3(0.235, 0.275, 0.050) * (0.45 + 0.7 * low) * h.y; SKY *= mix(0.50, 1.05, clamp(low, 0.0, 1.0)); SPEC *= mix(0.45, 0.0, h.y);
  float slant = 1.0 - abs(dot(g, v)), back = pow(max(-dot(v, SUN), 0.0), 2.0); vec3 glow = SUN_RGB * SUN_E * h.y * sunAt(vAt + g * 0.9 + SUN * 1.2) * (pow(slant, 3.0) * back * vec3(0.092, 0.098, 0.020) + 0.10 * pow(slant, 2.0) * max(dot(g, SUN), 0.0) * moss);      // the outermost moss stands against the light and lets it through
  if (deep > 0.0) { front *= 1.0 - deep; trans *= 1.0 - deep; SKY *= 1.0 - deep; SPEC *= 1.0 - deep; glow = glow * (1.0 - deep) + beyond(-v) * deep; AWAY = mix(1.0, 1.0 / (gl_FragCoord.w * 2250.0), deep); }
  return Sheet(front, trans, 0.42 * h.y, mix(0.72, 0.95, h.y), 0.0, 0.3, glow);
}`,
}
const SPRAY = /* glsl */ `
in float iWho; uniform highp sampler2D uSprays; uniform float uWorld; ${turnBy}
/** Where a corner of a spray is in the wind. wood: 1 for its stem; along: how far it is along its leaf. */
vec3 swing(vec3 p, vec3 n, float wood, float along, vec4 at, float own) {
  float beat = own * 41.0, gust = 0.5 + 0.5 * sin(uWorld * 0.55 + at.x * 0.011 + at.z * 0.008), sway = (0.012 + 0.045 * gust) * sin(uWorld * (1.5 + 0.8 * fract(own)) + beat);
  return p + vec3(0.8 * sway * -p.z, sway * -p.z * cos(beat), 0.0) + n * (1.0 - wood) * along * 0.34 * (0.25 + gust) * sin(uWorld * (5.0 + 3.0 * fract(own)) + beat + 1.7 * p.z);
}
#define WHO ivec2 spot = ivec2(int(iWho) % ${ROW} * 3, int(iWho) / ${ROW}); vec4 iAt = texelFetch(uSprays, spot, 0), iTurn = texelFetch(uSprays, spot + ivec2(1, 0), 0); float iOwn = texelFetch(uSprays, spot + ivec2(2, 0), 0).x;`
const LEAF = {
  vertexHead: `${SPRAY}\nflat out float vOwn;`,
  vertex: /* glsl */ `WHO p = swing(p, n, aData.w, aData.y, iAt, iOwn); vHere = p; vOwn = iOwn; at = vec4(iAt.xyz + turnBy(iTurn, p * iAt.w), 1.0); n = turnBy(iTurn, n);`,
  sheet: /* glsl */ `
flat in float vOwn; uniform float uWorld, uPixel;
${SEEN}
Sheet leaf(bool under, vec3 v) {
  if (vData.w > 0.5) return Sheet(vec3(0.085, 0.060, 0.030), vec3(0.0), 0.0, 0.7, 0.0, 0.3, vec3(0.0));
  float own = fract(vOwn), young = step(1.0, vOwn), u = vData.x, s = vData.y, age = clamp(max(vData.z * (0.35 + 0.75 * fract(own * 7.3)), young * (0.55 + 0.5 * vData.z)), 0.0, 1.0), px = fwidth(s) * 7.5, rib = smoothstep(0.13 + fwidth(u), 0.02, abs(u)), w = fract(s * 7.5 - abs(u) * 1.7), side = smoothstep(0.16, 0.0, min(w, 1.0 - w)) * (1.0 - abs(u)) * smoothstep(0.5, 0.15, px), blot = grain(vHere + 30.0 * own, 0.8), g = grain(vHere, 7.0);
  vec3 old = mix(vec3(0.022, 0.050, 0.009), vec3(0.052, 0.082, 0.014), clamp(own + 0.6 * (blot - 0.5), 0.0, 1.0)), front = mix(old, vec3(0.150, 0.050, 0.016), age), trans = mix(mix(vec3(0.160, 0.290, 0.016), vec3(0.360, 0.410, 0.022), own), mix(vec3(0.780, 0.300, 0.040), vec3(0.720, 0.120, 0.040), fract(own * 3.7)), age);
  trans *= (0.80 + 0.40 * blot) * (1.0 - 0.45 * side) * (1.0 - 0.60 * rib); front = mix(front, vec3(0.16, 0.18, 0.06), 0.55 * rib + 0.18 * side) * (0.85 + 0.3 * g); if (under) front = mix(front * 1.5, vec3(0.10, 0.12, 0.06), 0.35);
  return Sheet(front, trans, 0.46, under ? 0.6 : 0.36, 0.0, 0.3, vec3(0.0));
}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float deep = sunk(vAt); if (deep > 0.72 + 0.26 * hash(gl_FragCoord.xy)) discard; Sheet s = leaf(under, v);
  if (deep > 0.0) { s.front *= 1.0 - deep; s.trans *= 1.0 - deep; SKY *= 1.0 - deep; SPEC *= 1.0 - deep; s.glow = beyond(-v) * deep; AWAY = mix(1.0, 1.0 / (gl_FragCoord.w * 2250.0), deep); }
  return s;
}`,
}
/** The leaves in the picture that the sun takes. */
const SHADE = [`precision highp float; precision highp int; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, normal; in vec4 aData;\n${SPRAY}\nvoid main() { WHO gl_Position = projectionMatrix * viewMatrix * vec4(iAt.xyz + turnBy(iTurn, position * iAt.w), 1.0); }`, 'precision highp float; out vec4 colour; void main() { colour = vec4(1.0); }']

const HANGS = {
  // iAt: root and length; iOut: the way out of the limb and half its width; iOwn: a number of its own, and 1 for a beard
  vertexHead: /* glsl */ `in vec4 iAt, iOut; in vec2 iOwn; uniform vec3 cameraPosition; uniform float uWorld, uPixel; flat out vec2 vOwn; out float vAlong;`,
  vertex: /* glsl */ `
  float s = p.y, e = 0.04, beat = iOwn.x * 37.0, gust = 0.5 + 0.5 * sin(uWorld * 0.55 + iAt.x * 0.011 + iAt.z * 0.008), drop = iAt.w, stand = min(0.30 * drop, 2.4); vec2 wind = (0.05 + 0.16 * gust) * vec2(sin(uWorld * (1.1 + 0.5 * iOwn.x) + 0.06 * iAt.x), 0.7 * sin(uWorld * (0.9 + 0.4 * iOwn.x) + 0.05 * iAt.z + 1.0)) + 0.10 * vec2(sin(beat), cos(beat * 1.7));
  #define HANG(t) (iAt.xyz + iOut.xyz * stand * sin(1.5 * t) + vec3(wind.x * drop * t * t, -drop * t * (0.75 + 0.25 * t), wind.y * drop * t * t) + 0.035 * drop * vec3(sin(9.0 * t + beat), 0.0, cos(8.0 * t + beat)) * t)
  vec3 here = HANG(s), way = normalize(HANG(s + e) - here), to = cameraPosition - here, side = normalize(cross(way, to)); float wide = max(iOut.w * (1.0 - 0.82 * s) * (iOwn.y > 0.5 ? 1.0 : 1.0 + 0.45 * sin(s * drop * 2.6 + beat)), 0.50 * uPixel * length(to));
  at = vec4(here + side * p.x * wide, 1.0); vHere = here; n = normalize(normalize(to) + 0.75 * p.x * side + 0.5 * iOut.xyz); vOwn = iOwn; vAlong = s;`,
  sheet: /* glsl */ `
flat in vec2 vOwn; in float vAlong;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  n = normalize(vNormal); float g = grain(vHere, 3.0); vec3 moss = mix(vec3(0.050, 0.070, 0.010), mix(vec3(0.150, 0.190, 0.024), vec3(0.230, 0.180, 0.042), vOwn.x), clamp(vAlong + 0.5 * (g - 0.5), 0.0, 1.0)), beard = vec3(0.300, 0.335, 0.245) * mix(0.75, 1.15, vOwn.x);
  vec3 c = vOwn.y > 0.5 ? beard : moss; SKY *= mix(0.65, 1.0, vAlong);
  return Sheet(c, (vOwn.y > 0.5 ? vec3(0.62, 0.62, 0.40) : vec3(0.48, 0.50, 0.060)) * (0.7 + 0.6 * g), 0.55, 0.8, 0.0, 0.3, vec3(0.0));
}`,
}

/** Lets the page go on whenever it has been kept waiting for some milliseconds. */
const steps = async (work) => { for (let t = performance.now(); ;) { const { value, done } = work.next(); if (done) return value; if (performance.now() - t > 6) { await new Promise((yes) => setTimeout(yes)); t = performance.now() } } }

export class Treetops {
  static async open(base, places, shared) {
    const sky = await colours(shared, base), free = outside(spaces()), leaves = await steps(foliage(free)), hanging = await steps(hangings(free)), wood = await steps(timber(leaves.twigs, [...GATE, ...roots(), ...lianas(free)]))
    return new Treetops({ ...shared, ...sky }, leaves, hanging, wood)
  }
  constructor(shared, { sprays, groups }, hanging, wood) {
    this.scene = new THREE.Group(); this.frustum = new THREE.Frustum(); this.seen = new THREE.Matrix4(); this.ball = new THREE.Sphere()
    const put = (mesh, into = this.scene) => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; into.add(mesh); return mesh }, shade = new THREE.Scene(), dark = new THREE.Scene(); this.casts = [shade, dark]
    put(new THREE.Mesh(wood, skin(shared, BARK, wood, null, { side: THREE.FrontSide }))); put(new THREE.Mesh(wood), shade)

    // where each spray is; the sprays of one branch and one kind stand one after the other
    const rows = Math.ceil(sprays.length / ROW), data = new Float32Array(rows * ROW * 12); sprays.forEach((m, i) => { data.set([...m.at, m.size], i * 12); data.set(m.turn, i * 12 + 4); data[i * 12 + 8] = m.own })
    const where = new THREE.DataTexture(data, ROW * 3, rows, THREE.RGBAFormat, THREE.FloatType); where.needsUpdate = true; const uniforms = { uSprays: { value: where } }, look = skin(shared, LEAF, { attributes: { aData: true } }, null, { uniforms })
    this.order = new Float32Array(sprays.length); this.groups = groups; let n = 0; const many = Array(KINDS).fill(0)
    for (const g of groups) { g.of = []; for (let k = 0; k < KINDS; k++) { const from = n; for (let i = g.from; i < g.to; i++) if (i % KINDS === k) this.order[n++] = i; g.of.push([from, n]); many[k] += n - from } }
    const shape = (k, fine, most) => { const s = spray(k, fine), q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', attribute(s.at.flat(), 3)); q.setAttribute('normal', attribute(s.n.flat(), 3)); q.setAttribute('aData', attribute(s.data.flat(), 4)); q.setIndex(s.index); q.setAttribute('iWho', new THREE.InstancedBufferAttribute(most.call ? new Float32Array(most()) : most, 1)); q.instanceCount = 0; return q }
    this.draws = [2, 1, 0].map((fine) => many.map((most, k) => { const q = shape(k, fine, new Float32Array(most)), mesh = put(new THREE.Mesh(q, look)); q.attributes.iWho.setUsage(THREE.DynamicDrawUsage); return { mesh, list: q.attributes.iWho, n: 0 } }))
    const cast = shape(0, 0, this.order.slice()); cast.instanceCount = sprays.length; dark.userData.shade = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, uniforms: { ...uniforms, uWorld: shared.uWorld }, vertexShader: SHADE[0], fragmentShader: SHADE[1] }); put(new THREE.Mesh(cast), dark)

    // what hangs
    const strip = [], ends = []; for (let i = 0; i < 6; i++) { strip.push(-1, i / 5, 0, 1, i / 5, 0); if (i) ends.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i) }
    const f = new THREE.InstancedBufferGeometry(), each = (of, n) => new THREE.InstancedBufferAttribute(new Float32Array(hanging.flatMap(of)), n); f.setAttribute('position', attribute(strip, 3)); f.setAttribute('normal', attribute(strip.map(() => 0), 3)); f.setIndex(ends); f.instanceCount = hanging.length
    f.setAttribute('iAt', each((h) => [...h.at, h.long], 4)); f.setAttribute('iOut', each((h) => [...h.out, h.wide], 4)); f.setAttribute('iOwn', each((h) => [h.own, h.kind], 2)); put(new THREE.Mesh(f, skin(shared, HANGS, null, null, {})))
  }
  update() {}
  /** Which branches are in the picture, and how closely each is drawn. */
  choose(camera, detail = 1) {
    const { frustum, ball, draws, order } = this, eye = camera.position; frustum.setFromProjectionMatrix(this.seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const level of draws) for (const d of level) d.n = 0
    for (const { mid, r, of } of this.groups) {
      ball.center.set(...mid); ball.radius = r; if (!frustum.intersectsSphere(ball)) continue; const far = ball.center.distanceTo(eye) - r, level = draws[far < NEAR[0] * detail ? 0 : far < NEAR[1] * detail ? 1 : 2]
      for (let k = 0; k < KINDS; k++) { const d = level[k], { array } = d.list; for (let i = of[k][0]; i < of[k][1]; i++) array[d.n++] = order[i] }
    }
    for (const level of draws) for (const { mesh, list, n } of level) { mesh.visible = n > 0; mesh.geometry.instanceCount = n; if (n) { list.clearUpdateRanges(); list.addUpdateRange(0, n); list.needsUpdate = true } }
  }
  free() { for (const { userData, children } of this.casts) { userData.shade?.dispose(); for (const { geometry } of children) geometry.dispose() } }
}

/** All wood as one shape. */
function* timber(twigs, thin) {
  const all = []; let many = 0, faces = 0
  const take = (limb, k, how, moss) => { const m = sweep(limb, k, how); all.push({ ...m, k, moss, from: many }); many += m.at.length / 3; faces += m.index.length }
  for (const [k, w] of WOOD.entries()) { const thick = Math.max(...w.line.map((p) => (p[1] > -150 ? p[3] : 0))); take(w, k, w.far ? { step: 16, sides: 14 } : { step: (p) => (p[1] < -170 ? 24 : thick > 24 ? 4.8 : thick > 12 ? 3.8 : 3.2), sides: thick > 24 ? 56 : thick > 12 ? 32 : 20 }, w.moss); yield }
  for (const [k, w] of thin.entries()) { take(w, 100 + k, { step: (p) => (p[1] < -170 ? 30 : 7), sides: w.line[0][3] > 1 ? 10 : 6 }, w.moss); if (k % 8 === 7) yield }
  for (const [k, line] of twigs.entries()) { take({ line }, 200 + k, { step: 15, sides: line[0][3] > 0.6 ? 5 : 3 }, 0.25); if (k % 60 === 59) yield }
  const at = new Float32Array(many * 3), n = new Int8Array(many * 4), data = new Int8Array(many * 4), bark = new Float32Array(many * 4), index = new (many > 65535 ? Uint32Array : Uint16Array)(faces); let t = 0
  for (const [l, m] of all.entries()) {
    at.set(m.at, m.from * 3); bark.set(m.more, m.from * 4); for (const i of m.index) index[t++] = i + m.from
    for (let i = 0, a = 0, b = m.from * 4; a < m.at.length; i++, a += 3, b += 4) { for (let c = 0; c < 3; c++) { n[b + c] = byte(m.n[a + c]); data[b + c] = byte(m.lie[a + c]) } data[b + 3] = byte(m.moss); bark[b + 3] = m.more[i * 4 + 3] + 37 * m.k }
    all[l] = null; if (l % 40 === 39) yield
  }
  const g = new THREE.BufferGeometry(), put = (name, list, size, unit) => g.setAttribute(name, new THREE.BufferAttribute(list, size, unit)); put('position', at, 3); put('normal', n, 4, true); put('aData', data, 4, true); put('aBark', bark, 4); g.setIndex(new THREE.BufferAttribute(index, 1)); return g
}
