// The evening sky above the treetops: a sea of clouds with mountains in it, and the sun that goes down behind it. Its picture (tools/sky.mjs) says only how much of the sun and how much of the sky every place sends us; what colour these two have is mixed in here. So the same
// clouds turn from gold to red to violet while the sun sinks.
import * as THREE from 'three'
import { EXACT, hash } from '../glsl.js'
import { bathe } from '../light.js'
import { clamp, smooth, toward } from '../maths.js'
import { loadMap } from '../models.js'

/** Where the sun is as we see it: lower than its light comes from, and further to the middle, so that we fly out towards it. */
export const SUNSET = { across: -17, up: 3.4 }
const SKY = { high: 'uHigh', mid: 'uMid', rim: 'uRim', away: 'uAway', fire: 'uFire', shade: 'uCloud', ball: 'uDiscs' }
const radians = (d) => (d * Math.PI) / 180
export const way = ({ across, up }) => [Math.sin(radians(across)) * Math.cos(radians(up)), Math.sin(radians(up)), -Math.cos(radians(across)) * Math.cos(radians(up))]

/** The picture is finest where we look most: ahead, and at the edge of the sky. Across it goes once round. */
export const PICTURE = /* glsl */ `
vec2 toPicture(vec3 d) { float a = atan(d.x, -d.z) / 3.14159265, e = (asin(clamp(d.y, -1.0, 1.0)) * 57.29578 - 7.0) / 53.0, s = sign(a), t = sign(e); a = abs(a); e = min(abs(e), 1.0);
  float x = a / 0.42, y = e / 0.40; for (int k = 0; k < 5; k++) { x -= (0.42 * x + 0.58 * x * x * x - a) / (0.42 + 1.74 * x * x); y -= (0.40 * y + 0.60 * y * y * y - e) / (0.40 + 1.80 * y * y); }
  return vec2(s * x, t * y) * 0.5 + 0.5; }
vec3 fromPicture(vec2 uv) { vec2 w = uv * 2.0 - 1.0; float a = (0.42 * w.x + 0.58 * w.x * w.x * w.x) * 3.14159265, e = radians(7.0 + 53.0 * (0.40 * w.y + 0.60 * w.y * w.y * w.y)); return vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e)); }
`

/** Three moments of the evening: gold when the race begins, red in the middle of it, violet when the sun touches the clouds. sky: the colours up there, and how high the sun stands;  light: what is otherwise in the light of the world (../light.js). */
export const HOURS = [
  { sky: { high: [0.105, 0.170, 0.300], mid: [0.46, 0.42, 0.40], rim: [1.55, 0.86, 0.32], away: [0.50, 0.42, 0.42], fire: [1.90, 1.10, 0.44], shade: [0.205, 0.215, 0.275], ball: [26, 18, 8.4], up: 10.5 },
    light: { rgb: [1.0, 0.70, 0.36], strength: 7.4, up: [0.250, 0.262, 0.215], down: [0.190, 0.150, 0.100], along: [0.09, 0.04, 0.01], silver: [0.42, 0.37, 0.30], lamp: [0.90, 0.90, 0.80], far: [0.060, 0.046, 0.026], glow: [0.40, 0.25, 0.08], air: [0.0125, 0.0165, 0.0135], beam: [2.60, 1.38, 0.38], mist: [0.044, 0.040, 0.034], gleam: [0.215, 0.135, 0.056], shaft: [1.0, 0.66, 0.28], haze: [1.0, 0.70, 0.34], wing: [3, 2.3, 1.5] } },
  { sky: { high: [0.060, 0.090, 0.205], mid: [0.44, 0.27, 0.29], rim: [1.45, 0.52, 0.15], away: [0.36, 0.25, 0.31], fire: [1.85, 0.72, 0.24], shade: [0.140, 0.128, 0.205], ball: [20, 9.0, 2.6], up: 5.0 },
    light: { rgb: [1.0, 0.45, 0.17], strength: 6.0, up: [0.185, 0.165, 0.200], down: [0.175, 0.115, 0.110], along: [0.10, 0.035, 0.01], silver: [0.37, 0.26, 0.25], lamp: [0.86, 0.74, 0.72], far: [0.050, 0.032, 0.030], glow: [0.38, 0.15, 0.045], air: [0.0125, 0.0115, 0.0135], beam: [2.35, 0.84, 0.22], mist: [0.042, 0.030, 0.034], gleam: [0.200, 0.088, 0.036], shaft: [1.0, 0.45, 0.17], haze: [1.0, 0.48, 0.20], wing: [2.7, 1.8, 1.3] } },
  { sky: { high: [0.026, 0.036, 0.112], mid: [0.235, 0.120, 0.225], rim: [1.10, 0.29, 0.13], away: [0.165, 0.115, 0.205], fire: [1.35, 0.36, 0.22], shade: [0.082, 0.066, 0.138], ball: [13, 4.0, 1.3], up: 0.9 },
    light: { rgb: [1.0, 0.29, 0.16], strength: 3.6, up: [0.110, 0.090, 0.170], down: [0.125, 0.072, 0.105], along: [0.075, 0.022, 0.02], silver: [0.25, 0.16, 0.22], lamp: [0.70, 0.60, 0.74], far: [0.030, 0.018, 0.030], glow: [0.25, 0.070, 0.050], air: [0.0095, 0.0075, 0.0135], beam: [1.45, 0.38, 0.20], mist: [0.030, 0.019, 0.032], gleam: [0.130, 0.042, 0.032], shaft: [1.0, 0.32, 0.18], haze: [0.9, 0.32, 0.22], wing: [2.0, 1.2, 1.2] } },
]

/** What the sky looks like in a direction. Whoever uses it declares uNoise, uWorld and uPixel. */
export const SEEN = /* glsl */ `uniform sampler2D uDome; uniform vec3 uBall, uHigh, uMid, uRim, uAway, uFire, uCloud, uDiscs;
${PICTURE}${hash}
vec3 heaven(vec3 d) {
  float e = max(d.y, 0.0), r = degrees(acos(clamp(dot(d, uBall), -1.0, 1.0))), side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uBall.xz));
  vec3 rim = mix(uAway, uRim, 0.16 * side + 0.84 * pow(side, 7.0)), s = mix(rim, uMid, 1.0 - exp(-e * 7.0)); s = mix(s, uHigh, 1.0 - exp(-2.6 * e * e - 0.9 * e));
  return s + uRim * (0.55 * exp(-r / 5.0) + 0.24 * exp(-r / 16.0)) * exp(-e * 1.6);
}
vec3 pictured(vec3 d) { vec2 at = toPicture(d); return textureLod(uDome, vec2(at.x, 1.0 - at.y), log2(max(uPixel * 1552.0, 1.0))).rgb; }
vec3 beyond(vec3 d) {
  float r = degrees(acos(clamp(dot(d, uBall), -1.0, 1.0)));
  float down = max(-d.y, 0.0), past = max(smoothstep(0.50, 0.70, down), smoothstep(0.66, 0.85, d.y)); vec3 p = pictured(d);
  if (past > 0.0) { vec2 q = d.xz / abs(d.y) * vec2(0.45, 0.21) + (d.y < 0.0 ? vec2(-2.2, 0.47) : vec2(0.5, 0.66)); p = mix(p, pictured(vec3(sin(q.x) * cos(q.y), sign(d.y) * sin(q.y), -cos(q.x) * cos(q.y))), past); }      // it does not reach further than 46 degrees down and 60 up: under us lie clouds from behind us, where no tree stands, over us some from ahead
  p += (hash(gl_FragCoord.xy) - 0.5) / 255.0;      // a picture has 255 steps, a sky has none
  float lit = 4.0 * p.r * p.r, soft = p.g * p.g; vec3 c = heaven(d) + uDiscs * (1.0 - smoothstep(0.86, 0.96, r));
  // wisps drift by over the clouds; these themselves stand still, or the trees among them would show double
  if (down > 0.01) { vec2 q = d.xz / down; float w = smoothstep(0.50, 0.86, 0.62 * texture(uNoise, vec3(q * 0.016 + uWorld * vec2(0.0012, 0.0005), 0.31)).r + 0.38 * texture(uNoise, vec3(q * 0.052 + uWorld * vec2(0.0021, 0.0011), 0.67)).r) * smoothstep(0.07, 0.20, down) * smoothstep(0.75, 0.35, down) * 0.55; lit = mix(lit, 0.42, w); soft = mix(soft, 0.72, w); p.b *= 1.0 - w; }
  float leaf = smoothstep(0.24, 0.13, soft / max(1.0 - p.b, 0.04));      // what is so dark is no cloud but forest
  return c * p.b + uFire * lit * mix(vec3(1.0), vec3(0.58, 0.86, 0.34), leaf) + uCloud * soft * mix(vec3(1.0), vec3(0.74, 1.22, 0.56), leaf);
}
/** How deep a place is down in the sea of clouds: 0 above it, 1 where nothing is to be seen any more. */
float sunk(vec3 p) { return p.y > -110.0 ? 0.0 : smoothstep(-165.0, -330.0, p.y + 170.0 * (texture(uNoise, vec3(p.xz * 0.0013 + uWorld * vec2(0.0007, 0.0005), p.y * 0.0009)).r - 0.5) + 60.0 * (texture(uNoise, vec3(p.xz * 0.0041 - uWorld * 0.0011, p.y * 0.0040)).r - 0.5)); }
`
const look = {
  vertexShader: /* glsl */ `${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; in vec3 position; out vec3 vWay;
void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 2250.0, 1.0); }`,
  fragmentShader: /* glsl */ `${EXACT} uniform highp sampler3D uNoise; uniform float uWorld, uPixel; in vec3 vWay; out vec4 colour;
${SEEN}
void main() { colour = vec4(beyond(normalize(vWay)), gl_FragCoord.w); }`,
}

const KNOWN = new WeakMap()
/** The colours of the sky in this world, the same for all who ask. */
export function colours(shared, base) {
  if (!KNOWN.has(shared)) { const u = Object.fromEntries([...Object.values(SKY), 'uBall'].map((n) => [n, { value: new THREE.Vector3() }])); KNOWN.set(shared, loadMap(base + 'evening/sky.jpg', [true, false]).then((sky) => ({ ...u, uDome: { value: sky } }))) }
  return KNOWN.get(shared)
}

const mixed = (a, b, u) => (Array.isArray(a) ? a.map((v, k) => v + (b[k] - v) * u) : a + (b - a) * u)
/** The numbers of one kind at a moment: 0 when the race begins, 1 when the sun touches the clouds. */
export function hour(u, kind) { const x = clamp(u) * (HOURS.length - 1), i = Math.min(Math.floor(x), HOURS.length - 2), [a, b] = [HOURS[i][kind], HOURS[i + 1][kind]]; return Object.fromEntries(Object.keys(a).map((k) => [k, mixed(a[k], b[k], x - i)])) }

export class Heaven {
  static async open(base, places, shared) { return new this(shared, await colours(shared, base)) }
  constructor(shared, u) {
    this.u = u; this.lit = shared; this.late = 0
    this.scene = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { ...shared, ...u }, ...look })); this.scene.frustumCulled = false; this.scene.renderOrder = 9; this.sinks(0)
  }
  /** The sun goes down: u from 0 to 1. */
  sinks(u) { const { up, ...h } = hour(u, 'sky'), l = hour(u, 'light'); for (const k of Object.keys(h)) this.u[SKY[k]].value.fromArray(h[k]); this.u.uBall.value.fromArray(way({ across: SUNSET.across, up })); this.shown = u; if (this.lit.uSunRgb) bathe(this.lit, l) }
  update(dt, story, events, stage) {
    if (stage.hours) return                                  // the light of the world we come from is still passing
    const u = smooth(0, 1, story.s / story.course.end), late = (this.late = u < this.late - 0.5 ? u : Math.max(this.late, u)); if (Math.abs(late - this.shown) > 1e-4) this.sinks(this.shown + (late - this.shown) * (Math.abs(late - this.shown) > 0.5 ? 1 : toward(1.5, dt)))
  }
}
