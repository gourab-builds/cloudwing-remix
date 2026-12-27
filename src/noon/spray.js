// What rises where water falls: fine drops thrown up, and a mist that stands over them. In the mist of the great fall stands a rainbow, for whoever has the sun behind them: every speck of it shows the one colour that belongs to its angle from the sun.
import * as THREE from 'three'
import { grains } from '../dust.js'
import { EXACT, hash, light, surface } from '../glsl.js'
import { add, lerp, scale, seeded } from '../maths.js'
import { film } from '../skin.js'
import { FALLS, STEPS } from './bed.js'

/** Where water comes down: the middle, along its foot, away from the wall, half as wide, how strong. */
export const FEET = [...FALLS.map((f) => { const side = [f.out[2], 0, -f.out[0]]; return { id: f.id, at: add([f.at[0], f.to, f.at[2]], scale(f.out, 13)), side, out: f.out, half: f.wide / 2, power: Math.min(1, (f.at[1] - f.to) / 150) } }), ...STEPS.map((s) => ({ id: 'step', at: [(s.x[0] + s.x[1]) / 2, s.to, s.z + 5], side: [1, 0, 0], out: [0, 0, 1], half: 0.7 * (s.x[1] - s.x[0]) / 2, power: 0.12 }))]
const PUFFS = { great: 12, far: 9, bright: 9, last: 8, left: 6, step: 2 }, DROPS = { great: 200, far: 90, bright: 130, last: 170, left: 90, step: 30 }

const MIST = [/* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uWorld; in vec2 corner; in vec4 iAt, iOwn; in vec3 iGo; out vec3 vAt; out vec2 vP; flat out vec4 vOwn; flat out vec3 vMid;
void main() {
  // iAt: where it rises, and its radius; iOwn: a number of its own, how thick, how much of a rainbow, how many seconds it lives; iGo: where it drifts, cm a second
  float t = fract(uWorld / iOwn.w + iOwn.x), r = iAt.w * mix(0.62, 1.15, t); vec3 c = iAt.xyz + iGo * t * iOwn.w, to = normalize(cameraPosition - c), x = normalize(cross(vec3(0.0, 1.0, 0.0), to)), y = cross(to, x);
  vP = corner; vAt = c + (x * corner.x + y * corner.y) * r; vMid = c; vOwn = vec4(iOwn.x, iOwn.y * smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.45, t), iOwn.z, r); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`, /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform vec2 uScreen; uniform float uNear, uWorld; uniform sampler2D uBehind; in vec3 vAt; in vec2 vP; flat in vec4 vOwn; flat in vec3 vMid; out vec4 colour;
${light}
${surface}
${film}
${hash}
/** The colours of the bow: x runs from its inner edge, violet, to its outer one, red. */
vec3 bow(float x) { vec3 q = vec3(x - 0.80, x - 0.50, x - 0.20) / vec3(0.26, 0.21, 0.22); return exp(-q * q) + vec3(0.30, 0.0, 0.0) * exp(-pow((x - 0.06) / 0.12, 2.0)); }
void main() {
  float q = dot(vP, vP); if (q > 1.0) discard; vec3 to = vAt - cameraPosition; float d = length(to); vec3 v = to / d; float behind = texture(uBehind, gl_FragCoord.xy / uScreen).a, here = 1.0 / gl_FragCoord.w;
  float lumps = 0.78 * grain(vAt * 0.5 - vec3(0.0, 9.0 * uWorld, 0.0) + vOwn.x * 30.0, 0.16) + 0.22 * grain(vAt - vec3(0.0, 16.0 * uWorld, 0.0) + vOwn.x * 50.0, 0.42), a = vOwn.y * pow(1.0 - q, 1.5) * smoothstep(0.12, 0.92, lumps + 0.10) * smoothstep(0.0, 0.7 * vOwn.w, behind - here) * smoothstep(7.0, 34.0, d); if (a < 0.003) discard;
  float sun = 0.5 * (sunAt(vMid) + sunAt(vAt)), c = dot(v, SUN), ahead = 0.11 + 0.75 * pow(max(c, 0.0), 6.0), angle = degrees(acos(clamp(-c, -1.0, 1.0)));
  vec3 white = SUN_RGB * SUN_E * ahead * max(sun, 0.16) + skyOn(vec3(0.0, 1.0, 0.0)) * 0.55 * openness(vAt), rain = vOwn.z * sun * SUN_RGB * SUN_E * (0.30 * bow((angle - 39.6) / 3.6) * step(37.0, angle) + 0.018 * smoothstep(40.6, 34.0, angle));      // inside the bow the mist is a little brighter than outside
  colour = vec4(white * a + rain * smoothstep(0.0, 0.10, a), mix(1.0, gl_FragCoord.w, uNear)); colour.a = a; colour.rgb += (hash(gl_FragCoord.xy) - 0.5) * 0.004;
}`]

export class Spray {
  static async open(base, places, shared, stage) { return new Spray(shared, stage) }
  constructor(shared, { lens, quality }) {
    const r = seeded(63), any = (a, b) => lerp(a, b, r()), many = (n) => Math.max(1, Math.round(n * quality.detail)), own = { iAt: [], iOwn: [], iGo: [] }, rows = []
    for (const f of FEET) {
      const on = (u, o, up) => add(f.at, add(scale(f.side, u * f.half), add(scale(f.out, o), [0, up, 0])))
      for (let k = 0; k < many(PUFFS[f.id]); k++) { const wide = any(0.8, 1.25) * lerp(16, 38, f.power); own.iAt.push(...on(any(-1, 1), any(2, 16), any(-2, 6)), wide); own.iOwn.push(r(), any(0.10, 0.20) * lerp(0.7, 1.35, f.power), f.id === 'great' ? 1 : 0, any(3.5, 7)); own.iGo.push(...add(scale(f.out, any(3, 9)), [any(-2, 2), any(2, 9) * (0.4 + f.power), any(-2, 2)])) }
      for (let k = 0; k < many(DROPS[f.id]); k++) { const go = add(scale(f.out, any(-6, 34)), add(scale(f.side, any(-20, 20)), [0, any(30, 95) * (0.35 + 0.75 * f.power), 0])); rows.push([...on(any(-1, 1), any(-2, 5), 0), any(0.03, 0.10), ...go, r(), 0, 0, 0, 0]) }
    }
    // the great fall's bow needs something to stand in that is always there
    for (const [x, y, z, wide] of [[108, -14, -216, 64], [96, 2, -230, 58], [122, 16, -222, 60], [80, 0, -196, 60]]) { own.iAt.push(x, y, z, wide); own.iOwn.push(r(), 0.075, 1, 9); own.iGo.push(-0.6, 1.2, 0.8) }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, n] of [['iAt', 4], ['iOwn', 4], ['iGo', 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(own[k]), n)); g.instanceCount = own.iAt.length / 4
    const mist = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: MIST[0], fragmentShader: MIST[1], uniforms: { ...shared }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); mist.frustumCulled = false; mist.renderOrder = 3; this.clear = new THREE.Scene(); this.clear.add(mist)
    this.drops = grains(shared, lens, rows, { move: /* glsl */ `
  float life = iB.y * 2.0 / 520.0, t = fract(uWorld / life + iB.w) * life; vec3 p = iA.xyz + iB.xyz * t - vec3(0.0, 260.0 * t * t, 0.0), go = iB.xyz - vec3(0.0, 520.0 * t, 0.0); from = p; to = p + go / 210.0; r = max(iA.w, 0.8 * uPixel * distance(p, cameraPosition)); solid = 0.7; tint = vec3(0.80, 0.86, 0.88) * mix(1.4, 1.0, sunAt(p));` }); (lens.fine ??= new THREE.Scene()).add(this.drops)
  }
  update() {}
}
