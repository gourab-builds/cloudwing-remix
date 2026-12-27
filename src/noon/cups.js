// The cups of the bromeliads: a well between the leaves, darker the deeper one looks. Dry until we bring water, then it rises in them, rings run over it, and it stays. Clear for whoever hangs over it, a small mirror from afar, and as wide as the leaves round it let it be.
import * as THREE from 'three'
import { EXACT, light, surface } from '../glsl.js'
import { TAU, add, cross, dot, scale, sub, unit } from '../maths.js'
import { film, skin } from '../skin.js'

export const RISES = 1.5                             // seconds until it is full
const ROUND = 72                                     // points of a shore
/** What is up in a cup, and the two ways aside from which the recipe counts its shore. */
export const frame = (flower) => { const side = [0.31, 0.2, 1], up = unit(flower.slice(4, 7)), a = unit(sub(side, scale(up, dot(side, up)))); return [up, a, cross(up, a)] }

const VERTEX = /* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform float uWorld; uniform vec2 uCups[CUPS]; in vec3 position; in vec4 mid, up; out vec3 vAt; out float vOut; flat out vec4 vMid, vUp; flat out vec3 vFull;
void main() {
  // position: a point of its shore when it is full; mid: its middle, and how wide it is; up: its axis, and which cup it is; uCups: since when each has water, and how much of a stir there is
  vec2 own = uCups[int(up.w)]; float age = uWorld - own.x, full = clamp(age / ${RISES.toFixed(1)}, 0.0, 1.0); full = 1.0 - (1.0 - full) * (1.0 - full); vFull = mid.xyz; vOut = distance(position, mid.xyz) < 1e-3 ? 0.0 : 1.0;
  #ifdef SHADE
  full = 1.0; age = 1.0;
  #endif
  vMid = vec4(mid.xyz - up.xyz * mid.w * 1.5 * (1.0 - full), mid.w); vUp = vec4(up.xyz, exp(-max(age, 0.0) * 0.75) + own.y); vAt = vMid.xyz + (position - mid.xyz) * mix(0.75, 1.0, full); gl_Position = age < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`
const HEAD = /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform mat4 viewMatrix; uniform sampler2D uBehind; uniform vec2 uScreen; uniform float uNear, uWorld; in vec3 vAt; in float vOut; flat in vec4 vMid, vUp; flat in vec3 vFull; out vec4 colour;
// What we see behind this point of it, and how much light finds its way down there: less the deeper in the well.
vec3 behind(vec2 uv) { return cameraPosition + (vAt - cameraPosition) * textureLod(uBehind, uv, 0.0).a * gl_FragCoord.w; }
vec3 gloom(vec3 p) { vec3 o = p - vFull; float h = -dot(o, vUp.xyz), r = length(o + vUp.xyz * h) / vMid.w; h = clamp(h / vMid.w, 0.0, 1.3); return exp(-vec3(1.15, 1.60, 1.50) * h * h * smoothstep(1.9, 1.2, r)); }`
const DARK = `${HEAD}
void main() { float near = smoothstep(70.0, 30.0, distance(cameraPosition, vAt)) * smoothstep(1.0, 0.8, vOut); colour = vec4(mix(vec3(1.0), gloom(behind(gl_FragCoord.xy / uScreen)), near), 1.0); }`
const FRAGMENT = /* glsl */ `${HEAD}
${light}
${surface}
${film}
void main() {
  vec3 up = vUp.xyz, v = cameraPosition - vAt, o = vAt - vMid.xyz; float away = length(v), r = length(o), stir = vUp.w, near = smoothstep(22.0, 9.0, away), clear = smoothstep(70.0, 30.0, away); v /= away; o /= max(r, 1e-3);
  vec2 uv = gl_FragCoord.xy / uScreen; float deep = textureLod(uBehind, uv, 0.0).a - 1.0 / gl_FragCoord.w, rim = 1.0 - smoothstep(0.0, 0.16, deep), ends = smoothstep(1.0, 0.86, vOut), shore = smoothstep(0.0, mix(0.10, 0.22, clear), deep) * ends;      // it climbs a little where it meets a leaf, and ends there without a line
  // rings: many while it rises, a few when something touches it, and hardly any when it rests
  float ring = 0.34 * stir * sin(r * 15.0 - uWorld * 21.0) * smoothstep(1.4, 0.5, r / vMid.w) + 0.05 * (grain(vec3(vAt.xz * 2.2, uWorld * 0.7), 1.0) - 0.5); vec3 n = normalize(up + o * (ring - mix(0.55, 0.15, near) * rim)); if (dot(n, v) < 0.02) n = normalize(n + v * 0.3);
  vec2 off = (mat3(viewMatrix) * n).xy * 0.012; float sunny = sunAt(vAt + up * 0.4), sky = openness(vAt), f = fresnel(max(dot(n, v), 0.02), 1.333); vec3 shade = mix(vec3(1.0), gloom(behind(uv)), clear);
  vec3 under = textureLod(uBehind, uv + off, 1.0).rgb * shade * mix(vec3(0.62, 0.80, 0.74), exp(-vec3(0.26, 0.17, 0.23) * clamp(deep, 0.6, 14.0)), clear) + vec3(0.010, 0.030, 0.026) * mix(1.0, 0.06, clear) * (SUN_RGB * SUN_E * 0.25 * sunny + skyOn(up) * sky), image = around(reflect(-v, n), 0.08) * mix(0.45, 2.2, sky);
  float sun = ggx(max(dot(n, normalize(v + SUN)), 0.0), 0.10); vec3 water = mix(under, image, clamp(f * mix(mix(5.0, 3.2, clear), 1.2, near) + mix(0.16, 0.07 * (1.0 - near), clear) + mix(0.5, 0.3, near) * abs(ring), 0.0, 1.0)) + SUN_RGB * SUN_E * min(sun * f * 0.35, 3.0) * max(sunny, 0.12) + image * 0.35 * (1.0 - clear) * rim * rim;
  // where it is deep a piece of the sky lies in it, between the leaves that hang over it; the rings pull it about
  vec3 m = reflect(-v, n); vec2 q = m.xz / max(m.y, 0.25) * mix(11.0, 4.0, near); float gap = smoothstep(0.47, 0.57, 0.74 * grain(vec3(q + vMid.xz * 0.37, 3.0), 1.0) + 0.26 * grain(vec3(q * 2.9, 5.0), 1.0)); water += vec3(0.19, 0.23, 0.26) * mix(1.0, 0.55, near) * gap * smoothstep(0.25, 1.1, deep) * clear;
  colour = vec4(mix(textureLod(uBehind, uv, 0.0).rgb * shade * mix(1.0, 0.82, ends), water, shore), mix(1.0, gl_FragCoord.w, uNear));      // the leaf it has just wetted is darker
}`
/** What one sees where the leaves grow together: wine red, and nearly black in the middle. */
const WELL = { vertexHead: 'in float deep; out float vDeep;', vertex: 'vDeep = deep;', sheet: /* glsl */ `in float vDeep;
Sheet sheet(bool under, inout vec3 n, vec3 v) { vec3 c = mix(vec3(0.60, 0.026, 0.040), vec3(0.34, 0.018, 0.026), vDeep) * (0.8 + 0.4 * grain(vHere, 5.0)); SPEC *= 0.3; return Sheet(c, c * 0.5, 0.2, 0.5, 0.0, 0.0, vec3(0.0)); }` }

/** The way round a shore, soft: where a leaf ends and the next stands farther out the water does not turn a corner. */
function soft(shore) { const n = shore.length, at = (k) => shore[((k % n) + n) % n], mean = shore.map((v, k) => 0.5 * v + 0.25 * (at(k - 1) + at(k + 1))), m = (k) => mean[((k % n) + n) % n]; return Array.from({ length: ROUND }, (_, i) => { const u = (i / ROUND) * n, k = Math.floor(u), t = u - k, [a, b, c, d] = [m(k - 1), m(k), m(k + 1), m(k + 2)]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))) }) }

export class Cups {
  static async open(base, places, shared) { return new Cups(places, shared) }
  constructor({ flowers, pools, wells }, shared) {
    const sheet = { position: [], mid: [], up: [], index: [] }, well = { position: [], normal: [], deep: [], index: [] }, geometry = ({ index, ...lists }, sizes) => { const g = new THREE.BufferGeometry(); for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(lists[name]), size)); g.setIndex(index); return g }
    for (const [k, [x, y, z, wide, ...shore]] of pools.entries()) {
      const [up, a, b] = frame(flowers[k]), mid = [x, y, z], round = (i) => { const t = (i / ROUND) * TAU; return add(scale(a, Math.cos(t)), scale(b, Math.sin(t))) }, first = sheet.position.length / 3
      sheet.position.push(...mid, ...soft(shore).flatMap((r, i) => add(mid, scale(round(i), r)))); for (let i = 0; i <= ROUND; i++) { sheet.mid.push(...mid, wide); sheet.up.push(...up, k); if (i < ROUND) sheet.index.push(first, first + 1 + i, first + 1 + ((i + 1) % ROUND)) }
      const rings = wells[k], from = well.position.length / 3, n = ROUND / 3
      for (const [j, [p, q, h, r]] of rings.entries()) for (let i = 0; i < n; i++) { const w = round(3 * i); well.position.push(...add(add(mid, add(scale(a, p), scale(b, q))), add(scale(up, h), scale(w, r)))); well.normal.push(...unit(sub(up, scale(w, j < 2 ? 0.7 : 0)))); well.deep.push(j / (rings.length - 1)); const c = from + j * n + i, d = from + j * n + ((i + 1) % n); if (j < rings.length - 1) well.index.push(c, c + n, d, d, c + n, d + n) }
    }
    this.cups = pools.map(() => new THREE.Vector2(1e9, 0)); this.ids = pools.map((_, k) => `f${k}`); const g = geometry(sheet, { position: 3, mid: 4, up: 4 }), own = { ...shared, uCups: { value: this.cups } }
    const put = (scene, geo, material, order = 0) => { const m = new THREE.Mesh(geo, material); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }, sees = (fragmentShader, defines = {}, more = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader, uniforms: own, defines: { CUPS: pools.length, ...defines }, side: THREE.DoubleSide, ...more })
    this.scene = new THREE.Scene(); put(this.scene, geometry(well, { position: 3, normal: 3, deep: 1 }), skin(shared, WELL, null, null, { keep: [0.1, 0.1, 0.1] }))
    this.clear = new THREE.Scene(); put(this.clear, g, sees(DARK, { SHADE: '' }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 1); this.mesh = put(this.clear, g, sees(FRAGMENT), 2); this.mesh.visible = false
  }
  update(dt, { woken, mode, visit, deep }) {
    if (!woken) return; const drinks = mode === 'sip' && deep && visit?.kind === 'cup' ? visit.id : null; this.mesh.visible = woken.size > 0
    for (const [k, id] of this.ids.entries()) { const own = this.cups[k]; own.x = woken.get(id)?.wet ?? 1e9; own.y = id === drinks ? 0.5 : Math.max(0, own.y - 1.2 * dt) }
  }
}
