// What a foot, a frog or a lizard throws up when it hits the water: a ring that runs outwards, and drops. Whoever makes one says where, and how hard (0 to 1); there is room for so many at a time.
import * as THREE from 'three'
import { grains } from '../dust.js'
import { EXACT, hash, light, surface } from '../glsl.js'
import { TAU, seeded } from '../maths.js'
import { film } from '../skin.js'
import { level } from './bed.js'

const MANY = 36, DROPS = 13, LASTS = 1.3      // splashes at a time, drops in each, and the seconds until its ring is gone
const RING = [/* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uSplash[${MANY}], uHard[${MANY}]; in vec2 corner; out vec3 vAt; out vec2 vP; flat out vec3 vOwn;
void main() { vec4 s = uSplash[gl_InstanceID], h = uHard[gl_InstanceID]; float t = s.w, far = mix(5.0, 19.0, h.x) * (1.0 - exp(-2.6 * t)) + 1.2; vP = corner * 1.25; vOwn = vec3(t, h.x, h.y); vAt = s.xyz + vec3(corner.x, 0.0, corner.y) * far * 1.25 + vec3(0.0, 0.12, 0.0); gl_Position = t < 0.0 || t > ${LASTS.toFixed(1)} ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`, /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform float uNear; in vec3 vAt; in vec2 vP; flat in vec3 vOwn; out vec4 colour;
${light}
${surface}
${film}
${hash}
void main() {
  float r = length(vP), t = vOwn.x, a = atan(vP.y, vP.x), torn = 0.10 * (grain(vec3(vP * 3.0, vOwn.z * 9.0 + 1.5 * t), 2.6) - 0.5), wave = r - 1.0 - torn, edge = smoothstep(0.16, 0.0, abs(wave)), second = smoothstep(0.12, 0.0, abs(r - 0.66 - 0.6 * torn)), foam = smoothstep(0.55, 0.0, r) * smoothstep(0.45, 0.70, grain(vec3(vAt.xz, vOwn.z * 5.0), 2.4) + 0.25 * vOwn.y) * smoothstep(0.7, 0.05, t), k = (0.75 * edge + 0.32 * second) * pow(1.0 - t / ${LASTS.toFixed(1)}, 1.6) * mix(0.45, 1.0, vOwn.y) + 0.85 * foam * vOwn.y; if (k < 0.01) discard;
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vec3(vP.x / max(r, 0.1) * 0.7 * sign(wave), 1.0, vP.y / max(r, 0.1) * 0.7 * sign(wave))); float sun = sunAt(vAt + vec3(0.0, 1.0, 0.0)), glint = pow(max(dot(n, normalize(v + SUN)), 0.0), 60.0);
  vec3 c = skyOn(n) * (0.45 + 0.5 * foam) + SUN_RGB * SUN_E * sun * (0.10 * foam + 0.55 * glint + 0.012); colour = vec4(c * k, k); colour.rgb += (hash(gl_FragCoord.xy) - 0.5) * 0.003;
}`]

export class Splashes {
  static async open(base, places, shared, stage) { return new Splashes(shared, stage) }
  constructor(shared, { lens }) {
    const list = (f) => ({ value: Array.from({ length: MANY }, f) }), uniforms = { uSplash: list(() => new THREE.Vector4(0, -999, 0, 9)), uHard: list(() => new THREE.Vector4()) }, r = seeded(17), rows = []; Object.assign(this, { all: uniforms.uSplash.value, hard: uniforms.uHard.value, next: 0, splashes: true, any: r })
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = MANY
    this.rings = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: RING[0], fragmentShader: RING[1], uniforms: { ...shared, ...uniforms }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.rings.frustumCulled = false; this.rings.renderOrder = 2; this.clear = new THREE.Scene(); this.clear.add(this.rings)
    for (let k = 0; k < MANY; k++) for (let i = 0; i < DROPS; i++) { const a = TAU * r(), out = 0.25 + 0.75 * r(); rows.push([k, Math.cos(a) * out, 0.55 + 0.75 * r(), Math.sin(a) * out, 0.035 + 0.085 * r() ** 2, r(), 0, 0, 0, 0, 0, 0]) }
    this.drops = grains(shared, lens, rows, { head: `uniform vec4 uSplash[${MANY}], uHard[${MANY}];`, uniforms, move: /* glsl */ `
  vec4 place = uSplash[int(iA.x + 0.5)], hard = uHard[int(iA.x + 0.5)]; float t = place.w; if (t < 0.0 || t > 0.75) return;
  vec3 go = vec3(iA.y * mix(26.0, 62.0, hard.x), iA.z * mix(48.0, 128.0, hard.x), iA.w * mix(26.0, 62.0, hard.x)) + vec3(hard.z, 0.0, hard.w), p = place.xyz + go * t - vec3(0.0, 260.0 * t * t, 0.0); if (p.y < place.y - 0.2) return;
  from = p; to = p + (go - vec3(0.0, 520.0 * t, 0.0)) / 220.0; r = max(iB.x * mix(0.7, 1.4, hard.x), 0.8 * uPixel * distance(p, cameraPosition)); solid = 0.75; tint = vec3(0.80, 0.87, 0.90) * mix(1.4, 1.0, sunAt(p));` }); (lens.fine ??= new THREE.Scene()).add(this.drops); this.live = 0
  }
  /** One at a place on the water; go: whither it is thrown, cm a second in x and z. */
  at([x, , z], hard, go = [0, 0]) { const k = this.next++ % MANY; this.all[k].set(x, level(z), z, 0); this.hard[k].set(hard, this.any(), go[0], go[1]); this.live = LASTS + 0.1 }
  update(dt, story) { const step = dt * story.pace; this.live -= step; this.rings.visible = this.drops.visible = this.live > 0; if (this.live > 0) for (const s of this.all) s.w += step }
}
