// The water of the creek: three pools one above the other, the steps between them, and four falls. It is looked through and looked into: what lies under it is the picture of the solid world bent by its waves, what it mirrors is searched for in that same picture.
import * as THREE from 'three'
import { EXACT, hash, light, surface } from '../glsl.js'

import { film } from '../skin.js'
import { FALLS, HALL, POOLS, STEPS, middle, wide } from './bed.js'
import { LEVEL } from './stones.js'

const attribute = (list, n) => new THREE.BufferAttribute(new Float32Array(list), n), PULL = 981, FIRST = 30, SPREAD = 26      // cm/s: how fast the water goes over a brim, and how fast it leaves the wall
const vec = (v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`
/** Where the falls stand, for whatever wants to know: their brims, which way they look, and how far down they reach. */
const STAND = /* glsl */ `
const int MANY = ${FALLS.length}; const vec3 BRIM[MANY] = vec3[MANY](${FALLS.map((f) => vec(f.at)).join(', ')}), WAY[MANY] = vec3[MANY](${FALLS.map((f) => vec(f.out)).join(', ')}); const vec2 REACH[MANY] = vec2[MANY](${FALLS.map((f) => `vec2(${(f.wide / 2).toFixed(1)}, ${f.to.toFixed(1)})`).join(', ')});
/** How near p is to where a fall comes down: 1 there, 0 far from it. */
float landing(vec3 p) { float s = 0.0; for (int k = 0; k < MANY; k++) { vec3 d = p - BRIM[k]; float across = dot(d, vec3(WAY[k].z, 0.0, -WAY[k].x)), on = dot(d, WAY[k]) - ${((SPREAD * 0.55)).toFixed(1)}; if (abs(p.y - REACH[k].y) > 9.0) continue; vec2 o = vec2(max(abs(across) - REACH[k].x, 0.0), max(abs(on) - 4.0, 0.0)); s = max(s, exp(-length(o) / 17.0)); } return s; }`

const head = /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uBehind; uniform vec2 uScreen; uniform float uNear, uDoor; in vec3 vAt; out vec4 colour;
${light}
${surface}
${film}
${hash}
${LEVEL}
${STAND}`

const SURFACE = /* glsl */ `${head}
/** The waves: how steep the water stands here, to the right and along. They run down the creek. */
vec2 waves(vec2 p, float far, float wild) {
  vec2 s = vec2(0.0); const float E = 0.35; float t = uWorld;
  for (int k = 0; k < 3; k++) { float many = k == 0 ? 0.085 : k == 1 ? 0.23 : 0.62, high = k == 0 ? 1.9 : k == 1 ? 0.75 : 0.24 * smoothstep(420.0, 60.0, far), fast = k == 0 ? 17.0 : k == 1 ? 23.0 : 12.0; vec3 q = vec3(p.x, p.y - fast * t, 0.0) * vec3(many * 1.25, many, 1.0); q.z = t * (k == 0 ? 0.5 : k == 1 ? 0.9 : 1.6) + float(k) * 5.0; float e = E / many * 0.5; float a = grain(q, 1.0); s += high * (1.0 + 2.2 * wild) * vec2(grain(q + vec3(e * many * 1.25, 0.0, 0.0), 1.0) - a, grain(q + vec3(0.0, e * many, 0.0), 1.0) - a) / e; }
  return s;
}
/** What stands in the direction r from p, as far as it is in the picture; w: how surely. */
vec4 mirrored(vec3 p, vec3 r, float jitter) {
  float d = 2.0 + 3.0 * jitter, was = 0.0; vec4 from = projectionMatrix * viewMatrix * vec4(p, 1.0), way = projectionMatrix * viewMatrix * vec4(r, 0.0);
  for (int k = 0; k < 18; k++) {
    vec4 c = from + way * d; if (c.w < 0.5) break; vec2 uv = c.xy / c.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float there = textureLod(uBehind, uv, 0.0).a;
    if (c.w > there && c.w < there + 8.0 + 0.9 * (d - was)) {
      float a = was, b = d; for (int j = 0; j < 4; j++) { float m = 0.5 * (a + b); vec4 q = from + way * m; if (q.w > textureLod(uBehind, q.xy / q.w * 0.5 + 0.5, 0.0).a) b = m; else a = m; }
      vec4 q = from + way * b; uv = q.xy / q.w * 0.5 + 0.5; vec2 edge = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(1.0), vec2(0.92), uv); return vec4(textureLod(uBehind, uv, 0.6).rgb, edge.x * edge.y);
    }
    was = d; d *= 1.30;
  }
  return vec4(0.0);
}
void main() {
  vec3 to = cameraPosition - vAt, v = normalize(to); float far = length(to), deepAt = 1.0 / gl_FragCoord.w; vec2 uv = gl_FragCoord.xy / uScreen;
  float falls = landing(vAt), step_ = 0.0; ${STEPS.map((s) => `step_ = max(step_, smoothstep(26.0, 3.0, vAt.z - ${s.z.toFixed(1)}) * step(${s.z.toFixed(1)}, vAt.z) * (0.35 + 0.9 * grain(vec3(vAt.x, 2.0, 0.4 * uWorld), 0.09)));`).join(' ')}
  float wild = clamp(1.6 * falls + step_, 0.0, 1.6); vec2 s = waves(vAt.xz, far, wild) * mix(1.0, 0.45, smoothstep(150.0, 700.0, far));
  for (int k = 0; k < MANY; k++) { vec3 d = vAt - BRIM[k]; if (abs(vAt.y - REACH[k].y) > 9.0) continue; vec2 o = d.xz - WAY[k].xz * 12.0; float l = length(o) + 1e-3; s += 0.16 * o / l * sin(l * 0.62 - uWorld * 9.0) * exp(-l / 62.0) * smoothstep(8.0, 26.0, l); }      // rings run out from where a fall comes down
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y)); float c = max(dot(n, v), 0.02);
  float behind = texture(uBehind, uv).a, thick = max(behind - deepAt, 0.0) / deepAt * far; vec2 off = (mat3(viewMatrix) * vec3(n.x, 0.0, n.z)).xy * min(thick, 22.0) * 0.36 / deepAt * vec2(projectionMatrix[0][0], projectionMatrix[1][1]); vec2 at = uv + off;
  float other = textureLod(uBehind, at, 0.0).a; if (other < deepAt) at = uv; else thick = max(other - deepAt, 0.0) / deepAt * far;
  // a clear creek: red goes first, and in the deep there is a green of its own
  float sunny = sunAt(vAt + vec3(0.0, 0.6, 0.0)), sky = openness(vAt); vec3 under = textureLod(uBehind, at, clamp(thick * 0.03, 0.0, 2.0)).rgb * exp(-thick * vec3(0.022, 0.0095, 0.0130)), own = vec3(0.010, 0.026, 0.021) * (SUN_RGB * SUN_E * 0.30 * sunny + skyOn(vec3(0.0, 1.0, 0.0)) * sky) * (1.0 - exp(-0.030 * thick)); under += own;
  vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.01; r = normalize(r); vec4 m = mirrored(vAt, r, dither(gl_FragCoord.xy)); vec3 round = around(r, 0.28) * mix(0.8, 1.6, smoothstep(0.1, 0.8, r.y)) * sky;
  for (int k = 0; k < MANY; k++) { float down = dot(r, WAY[k]); if (down > -0.02) continue; float d = dot(BRIM[k] - vAt, WAY[k]) / down; vec3 h = vAt + r * d - BRIM[k]; float across = abs(dot(h, vec3(WAY[k].z, 0.0, -WAY[k].x))); round = mix(round, vec3(0.62, 0.70, 0.72) * (0.35 + sky), 0.75 * smoothstep(REACH[k].x + 3.0, REACH[k].x - 5.0, across) * step(h.y, 0.0) * step(0.0, d)); }      // the falls are not in that picture yet
  vec3 image = mix(round, m.rgb, m.a); float f = fresnel(c, 1.333);
  // the sun itself is far smaller than a wave: it breaks into sparks on ripples finer than those we see
  vec2 fine2 = far < 420.0 ? 0.34 * vec2(grain(vec3(vAt.x, vAt.z - 14.0 * uWorld, 1.9 * uWorld), 2.3) - 0.5, grain(vec3(vAt.z - 14.0 * uWorld, vAt.x, 1.9 * uWorld + 7.0), 2.3) - 0.5) : vec2(0.0); float a = 0.030 + 0.0005 * far, nh = max(dot(normalize(n + vec3(fine2.x, 0.0, fine2.y)), normalize(v + SUN)), 0.0); vec3 glint = SUN_RGB * SUN_E * sunny * min(ggx(nh, a) * f * 0.30, 7.0);
  // foam: where water comes down, along stones, and carried along from there in islands that dissolve
  vec2 drift = vec2(vAt.x + 3.0 * sin(vAt.z * 0.06 + 0.4 * uWorld), vAt.z - 15.0 * uWorld); float bubbles = cells(vec3(drift * 1.0, 0.35 * uWorld).xzy, 0.55), fine = cells(vec3(drift * 1.0, 9.0 + 0.5 * uWorld).xzy, 1.7), rim = smoothstep(2.4, 0.2, thick) * smoothstep(0.35, 0.62, grain(vec3(drift, 0.3 * uWorld).xzy, 0.32)), froth = clamp(1.25 * falls + 0.85 * step_ + 0.50 * rim - 0.18, 0.0, 1.0);
  float foam = smoothstep(0.0, 0.42, froth - 0.85 * mix(bubbles, fine, 0.4)) * (0.55 + 0.45 * smoothstep(0.55, 0.15, fine)); vec3 white = vec3(0.80, 0.84, 0.82) * (SUN_RGB * SUN_E * 0.30 * sunny * max(SUN.y, 0.0) + skyOn(n) * sky * 0.9);
  vec3 col = mix(mix(under, image, f), white, foam) + glint * (1.0 - foam); colour = vec4(mix(textureLod(uBehind, uv, 0.0).rgb, col, smoothstep(0.0, 0.5, thick)), mix(1.0, gl_FragCoord.w, uNear));
}`

const SHEET = [/* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform float uWorld, uDoor; uniform highp sampler3D uNoise; in vec4 position, aBrim; in vec3 aWay; out vec3 vAt; out vec4 vRun; flat out float vKind;
// position: across, seconds since the brim, how wide the fall is, kind; aBrim: the brim here, and how far down it goes; aWay: which way it looks
void main() {
  float x = position.x, t = position.y, s = uWorld - t, h = t < 0.0 ? 0.0 : ${FIRST}.0 * 0.4 * t + ${(PULL / 2).toFixed(1)} * t * t, lump = texture(uNoise, vec3(x * 0.012, s * 0.10, position.w * 0.3)).r - 0.5; vec3 side = vec3(aWay.z, 0.0, -aWay.x);
  vec3 p = aBrim.xyz + aWay * (${SPREAD}.0 * t * (1.0 + 0.9 * lump) + 0.8) + side * lump * 16.0 * t; p.y -= min(h, aBrim.w); p.y += t < 0.0 ? 0.25 - 2.0 * t * t : 0.25;
  vRun = vec4(x, s, h, aBrim.w); vKind = position.w; vAt = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`, /* glsl */ `${head}
in vec4 vRun; flat in float vKind;
float strands(vec2 p) { return 0.40 * grain(vec3(p.x, p.y * 0.55, 1.0 + vKind), 0.30) + 0.34 * grain(vec3(p.x, p.y * 0.42, 5.0 + vKind), 1.05) + 0.26 * grain(vec3(p.x, p.y * 0.30, 9.0 + vKind), 3.1); }
void main() {
  // the water keeps what it was when it left the brim: every lump runs down with it and is drawn out longer and longer
  float x = vRun.x, h = vRun.z, down = h / vRun.w, low = vKind > 7.5 ? 1.0 : 0.0; vec2 p = vec2(x, vRun.y * mix(46.0, 24.0, low)); float a = strands(p), tear = smoothstep(0.0, 260.0, h);
  float edge = vKind < 7.5 ? smoothstep(0.0, 0.10, 0.5 - abs(x) / ${'vWide'} + 0.10 * (grain(vec3(x * 0.2, h * 0.02 - uWorld, 2.0), 1.0) - 0.5)) : 1.0, dense = smoothstep(0.40 + 0.09 * tear, 0.60 + 0.10 * tear, a + 0.10) * edge;
  if (vKind > 7.5) dense *= smoothstep(0.42, 0.60, grain(vec3(x, 3.0 * vKind, 0.05 * uWorld), 0.055) + 0.06);      // over the ledges it goes in tongues
  if (vKind > 1.5 && vKind < 2.5) { float gap = smoothstep(${'0.0'}, 1.0, uDoor) * 24.0, o = length(vec2(x, (vAt.y - 24.0) * 0.8)); dense *= mix(1.0, smoothstep(gap - 9.0, gap + 3.0, o + 6.0 * (a - 0.5)), step(0.001, uDoor)); }      // the last one opens before us
  if (dense < 0.03) discard;
  vec3 v = normalize(cameraPosition - vAt); vec2 uv = gl_FragCoord.xy / uScreen; float e = strands(p + vec2(0.35, 0.0)) - a, g = strands(p + vec2(0.0, 1.2)) - a; vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), v)), n = normalize(v + side * e * 5.0 + vec3(0.0, 1.0, 0.0) * g * 2.0);
  float sunny = sunAt(vAt + v * 2.0 + SUN * 3.0), sky = openness(vAt), c = dot(-v, SUN), hue = 0.13 + 0.42 * pow(max(c, 0.0), 3.0) + 0.10 * max(-c, 0.0), rib = smoothstep(0.34, 0.66, a);
  vec3 white = vec3(0.86, 0.92, 0.95) * (SUN_RGB * SUN_E * hue * sunny + (skyOn(n) * 1.05 + 0.03) * sky) * mix(0.30, 1.25, rib), through = textureLod(uBehind, uv + 0.018 * vec2(dot(n, side), n.y), 1.5).rgb, clearly = mix(through * vec3(0.90, 0.97, 0.96), around(reflect(-v, n), 0.2) * sky, 0.05 + 0.5 * pow(1.0 - abs(dot(n, v)), 3.0));
  float milk = smoothstep(0.10, 0.85, dense) * mix(0.62, 0.92, tear) * mix(1.0, 0.75, low); vec3 col = mix(clearly, white, milk) + SUN_RGB * SUN_E * sunny * min(0.10 * ggx(max(dot(n, normalize(v + SUN)), 0.0), 0.16), 2.0);
  colour = vec4(mix(textureLod(uBehind, uv, 0.0).rgb, col, smoothstep(0.03, 0.30, dense)), mix(1.0, gl_FragCoord.w, uNear));
}`]

export class Water {
  static async open(base, places, shared) { return new Water(shared) }
  constructor(shared) {
    this.clear = new THREE.Scene(); const put = (mesh, order) => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; this.clear.add(mesh); return mesh }, material = (vertexShader, fragmentShader, more = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { ...shared }, ...more })
    put(new THREE.Mesh(pools(), material(`${EXACT} uniform mat4 viewMatrix, projectionMatrix; in vec3 position; out vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, SURFACE)), 0)
    put(new THREE.Mesh(sheets(), material(SHEET[0].replace('flat out float vKind;', 'flat out float vKind, vWide;').replace('vKind = position.w;', 'vKind = position.w; vWide = position.z;'), SHEET[1].replace('flat in float vKind;', 'flat in float vKind, vWide;'), { side: THREE.DoubleSide })), 1)
  }
  update() {}
}

/** The three pools as sheets, a little wider than the creek: its banks and stones stand in them. */
function pools() {
  const at = [], index = []; for (const [k, [from, y]] of POOLS.entries()) {
    const to = POOLS[k + 1]?.[0] ?? -1290, rows = []; for (let z = from; z > to; z -= 40) rows.push(z); rows.push(to)
    for (const [i, z] of rows.entries()) { const n = at.length / 3, m = middle(z), w = Math.min(195, (z < -900 ? HALL.wide[0] + 10 : wide(z)) + 30); at.push(m - w, y, z, m + w, y, z); if (i) index.push(n - 2, n - 1, n, n - 1, n + 1, n) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', attribute(at, 3)); g.setIndex(index); return g
}
/** Everything that falls, as one shape. */
function sheets() {
  const at = [], brim = [], way = [], index = []
  const fall = (kind, a, side, out, half, deep, step) => {
    const T = (-FIRST * 0.4 + Math.sqrt((FIRST * 0.4) ** 2 + 2 * PULL * deep)) / PULL, rows = Math.max(6, Math.ceil(deep / 7)), before = 3, cols = Math.ceil((2 * half) / step), n = at.length / 4
    for (let j = -before; j <= rows; j++) for (let i = 0; i <= cols; i++) { const x = -half + (2 * half * i) / cols; at.push(x, j < 0 ? 0.2 * j : T * Math.sqrt(j / rows) * 1.01, 2 * half, kind);      // it comes from behind the brim
  brim.push(a[0] + side[0] * x, a[1], a[2] + side[2] * x, deep); way.push(...out); if (i && j > -before) { const q = n + (j + before) * (cols + 1) + i; index.push(q - cols - 2, q - cols - 1, q - 1, q - cols - 1, q, q - 1) } }
  }
  for (const [k, f] of FALLS.entries()) fall(k, f.at, [f.out[2], 0, -f.out[0]], f.out, f.wide / 2, f.at[1] - f.to, 5)
  for (const [k, s] of STEPS.entries()) fall(8 + k, [(s.x[0] + s.x[1]) / 2, s.from + 0.1, s.z + 1.5], [1, 0, 0], [0, 0, 1], (s.x[1] - s.x[0]) / 2, s.from - s.to, 4)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', attribute(at, 4)); g.setAttribute('aBrim', attribute(brim, 4)); g.setAttribute('aWay', attribute(way, 3)); g.setIndex(index); return g
}

