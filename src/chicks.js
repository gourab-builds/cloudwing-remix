// The two little ones in our nest. Blind and nearly bare they sleep with their heads on the rim; as soon as something comes near they stretch up, beaks wide open, and sway. With every meal they have more feathers.
// They are part of the nest's one shape (nest.js): here is how they are made, how the graphics chip moves them, and what they do.
import { NEST } from './home.js'
import { TAU, add, clamp, cross, lerp, scale, seeded, smooth, toward, unit } from './maths.js'

export const CHICK = 9, BEAK = 10
// where each sits in the hollow, and where it looks: to the side from which we come. Side by side, so that we see both
const SEATS = [[0.00, -1.30, 0.52], [0.10, -1.30, -0.52]], FRONT = [unit([-1, 0, 0.28]), unit([-1, 0, -0.28])], ASLEEP = [[-0.42, 0.66], [-0.16, -0.80]]
// how wide it is at which height, as it stands upright: belly, neck, head
const SHAPE = [[0, 0.001], [0.03, 0.26], [0.16, 0.48], [0.38, 0.55], [0.60, 0.49], [0.80, 0.31], [1.00, 0.175], [1.25, 0.148], [1.42, 0.185], [1.58, 0.300], [1.74, 0.362], [1.90, 0.335], [2.03, 0.225], [2.09, 0.170]]
const TOP = 2.09, EYE = 1.80, NAPE = 1.42, HINGE = 2.05, LONG = 0.62
const vec = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(', ')})`

/** Adds both of them to what the loom has already. aWhen says which one it is: number, or the one after it. */
export function brood(loom, number) {
  const { put, thread, bell } = loom, UP = [0, 1, 0]
  SEATS.forEach((seat, who) => {
    const front = FRONT[who], side = cross(UP, front), when = [number + who, 0], at = (x, y, z) => add(seat, add(add(scale(side, x), [0, y, 0]), scale(front, z))), way = (x, y, z) => unit(add(add(scale(side, x), [0, y, 0]), scale(front, z))), none = [0, 0, 0, 0], r = seeded(31 + who)
    // skin: aData.y the height, z how far it lies to the front (1) or the back (-1), w how much of it is eye
    const rows = 54, round = 30, first = loom.at.length / 3, wide = (y) => { let i = 0; while (i < SHAPE.length - 2 && SHAPE[i + 1][0] < y) i++; const [a, b] = [SHAPE[i], SHAPE[i + 1]], u = smooth(0, 1, clamp((y - a[0]) / (b[0] - a[0]))); return lerp(a[1], b[1], 0.5 * (u + clamp((y - a[0]) / (b[0] - a[0])))) }
    for (let i = 0; i < rows; i++) for (let k = 0; k < round; k++) {
      const y = TOP * (i / (rows - 1)) ** 0.92, a = (k / round) * TAU, s = Math.sin(a), c = Math.cos(a), eye = Math.exp(-(((y - EYE) / 0.125) ** 2) - ((c - 0.30) / 0.46) ** 4 - ((Math.abs(s) - 0.95) / 0.34) ** 4), full = Math.exp(-(((y - 0.34) / 0.24) ** 2)) * clamp(c), R = wide(y) * (1 + 0.06 * full) + 0.070 * eye, slope = (wide(y + 0.01) - wide(y - 0.01)) / 0.02
      put(at(s * R, y, c * R * lerp(1, 1.10, smooth(1.3, 1.6, y))), way(s, -slope, c), [CHICK, y, c, eye], none, when)
    }
    loom.grid(first, rows, round, true)
    // the beak: two halves that open at the hinge. aData.y along it, z inside (1) or outside (0), w the upper (1) or the lower half (-1); and the throat, which is deep inside (2)
    for (const jaw of [1, -1]) for (const inner of [0, 1]) {
      const n = 10, m = 9, from = loom.at.length / 3
      for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const s = i / (n - 1), a = (k / (m - 1) - 0.5) * Math.PI, w = (0.190 * (1 - s) ** 0.70 + 0.010) * (inner ? 0.88 : 1), deep = 0.62 * w; put(at(Math.sin(a) * w, HINGE + s * LONG * (inner ? 0.97 : 1), -jaw * Math.cos(a) * deep), way(Math.sin(a) * (inner ? -1 : 1), inner ? 0 : 0.25, -jaw * Math.cos(a) * (inner ? -1.6 : 1.6)), [BEAK, s, inner, jaw], none, when) }
      loom.grid(from, n, m)
    }
    const n = 5, m = 14, from = loom.at.length / 3; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const u = i / (n - 1), a = (k / m) * TAU, R = 0.180 * (1 - u) + 0.002; put(at(Math.sin(a) * R, HINGE + 0.03 - 0.17 * u, Math.cos(a) * R), way(-Math.sin(a), 0.8, -Math.cos(a)), [BEAK, u, 2, 0], none, when) }
    loom.grid(from, n, m, true)
    // two rows of down along the back, and a few on the crown
    for (let i = 0; i < 150; i++) {
      const crown = i > 99, y = crown ? lerp(1.52, 1.96, r()) : lerp(0.22, 1.50, (i >> 1) / 50), a = Math.PI + (crown ? 2.6 * (r() - 0.5) : (i % 2 ? 1 : -1) * (0.55 + 0.35 * r())), R = wide(y), p = at(Math.sin(a) * R, y, Math.cos(a) * R), go = add(way(Math.sin(a), 0.25, Math.cos(a)), [0.35 * bell(), 0.25 * bell(), 0.35 * bell()]), long = lerp(0.22, 0.46, r()) * (crown ? 0.75 : 1)
      thread([0, 0.33, 0.67, 1].map((u) => add(p, add(scale(go, u * long), [0, -0.30 * u * u * long, 0]))), 5, { wide: (u) => lerp(0.0080, 0.0028, u), tone: 0.30 + 0.40 * r(), own: p, gift: number + who })
    }
  })
}

/** Moves a point of a little one, and a direction there, from how it was made, upright and with a closed beak, to how it is now. uReach: how far each has stretched, then how wide each beak is open; uLean: where each leans, longer for further. */
export const moves = /* glsl */ `
uniform float uHatched; uniform vec4 uReach, uLean;
const vec3 SEATS[2] = vec3[2](${SEATS.map(vec).join(', ')}), FRONT[2] = vec3[2](${FRONT.map(vec).join(', ')});
vec3 about(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
void chick(inout vec3 p, inout vec3 way, int who, float jaw) {
  float reach = uReach[who], open = uReach[who + 2]; vec2 lean = who == 0 ? uLean.xy : uLean.zw; vec3 q = p - SEATS[who], up = vec3(0.0, 1.0, 0.0);
  if (jaw != 0.0) { vec3 side = cross(up, FRONT[who]), hinge = vec3(0.0, ${HINGE.toFixed(3)}, 0.0) + FRONT[who] * jaw * -0.06; float a = -jaw * open * (jaw > 0.0 ? 0.46 : 0.78); q = hinge + about(q - hinge, side, a); way = about(way, side, a); }
  float h = q.y, by = length(lean); q.y = min(h, 0.80) + (clamp(h, 0.80, ${NAPE}) - 0.80) * mix(0.50, 1.0, reach) + max(h - ${NAPE}, 0.0);
  if (by > 1e-3) { vec3 axis = cross(up, vec3(lean.x, 0.0, lean.y) / by), foot = vec3(0.0, 0.42, 0.0); float a = by * smoothstep(0.42, 1.45, h); q = foot + about(q - foot, axis, a); way = about(way, axis, a); }
  p = SEATS[who] + q * uHatched;
}`

/** What they look like. uGrown: 0 bare, 1 in feathers. */
export const skins = /* glsl */ `
  if (what == ${CHICK}) {
    float h = vData.y, front = vData.z, eye = vData.w, s = grain(vHere, 20.0), fine = cells(vHere, 26.0), head = smoothstep(${(NAPE - 0.04).toFixed(3)}, ${(NAPE + 0.18).toFixed(3)}, h);
    vec3 c = mix(vec3(0.105, 0.078, 0.082), vec3(0.42, 0.265, 0.215), smoothstep(-0.30, 0.70, front) * (1.0 - 0.70 * head)); c *= mix(0.78, 1.14, s) * mix(0.82, 1.06, fine);
    c = mix(c, vec3(0.036, 0.036, 0.058), smoothstep(0.15, 0.65, eye) * 0.92); c = mix(c, vec3(0.36, 0.27, 0.23), smoothstep(0.70, 0.95, eye) * smoothstep(0.014, 0.005, abs(h - ${EYE} - 0.05 * (front - 0.3))));      // the closed lid
    if (uGrown > 0.0) {      // the feathers come through: first quills, then green scales with pale edges
      float t = cells(vHere * vec3(1.0, 0.75, 1.0), 21.0), on = smoothstep(1.02 - uGrown, 1.22 - uGrown, 0.62 + 0.38 * s - 0.30 * smoothstep(0.2, 0.9, front)) * (1.0 - smoothstep(0.2, 0.5, eye)); vec3 green = mix(vec3(0.020, 0.17, 0.055), vec3(0.10, 0.36, 0.065), s), f = mix(vec3(0.17, 0.17, 0.09), green * 0.45, smoothstep(0.62, 0.36, t));
      f = mix(f, vec3(0.52, 0.50, 0.44), smoothstep(0.2, 0.8, front) * (1.0 - head)); c = mix(c, f, on); METAL = green * on * smoothstep(0.66, 0.30, t) * (1.0 - smoothstep(0.2, 0.8, front) * (1.0 - head)) * 0.7; PLATES = 0.42; n = normalize(n + 0.45 * on * (t - 0.34) * v);
    }
    SPEC = 0.6; return Sheet(c, c * vec3(1.7, 0.85, 0.72), 0.24, 0.46, 0.35, 0.25, vec3(0.0));
  }
  if (what == ${BEAK}) {
    float s = vData.y; if (vData.z > 1.5) { vec3 c = mix(vec3(0.95, 0.20, 0.050), vec3(0.42, 0.020, 0.020), s); SKY *= mix(0.9, 0.35, s); return Sheet(c, c, 0.45, 0.35, 0.8, 0.2, vec3(0.0)); }
    if (vData.z > 0.5) { vec3 c = mix(vec3(0.98, 0.33, 0.050), vec3(1.0, 0.56, 0.11), smoothstep(0.0, 0.8, s)); return Sheet(c, c * vec3(1.0, 0.8, 0.5), 0.55, 0.35, 0.7, 0.2, vec3(0.0)); }
    vec3 c = mix(vec3(0.95, 0.62, 0.16), vec3(0.16, 0.105, 0.080), smoothstep(0.03, 0.50, s)) * mix(0.9, 1.05, grain(vHere, 20.0)); return Sheet(c, c * vec3(1.0, 0.7, 0.4), 0.40, 0.45, 0.4, 0.2, vec3(0.0));
  }`

/** What they do. */
export class Brood {
  constructor(own) { this.own = own; this.t = 0; this.each = [0, 1].map(() => ({ up: 0, v: 0, open: 0, ate: -9 })) }
  /** to: where our eye is, in the nest's own axes. far: how far, in cm. */
  update(dt, story, events, to, far) {
    const { nest: { hatched, flown, meals }, bites, mode, visit } = story, { uHatched, uReach, uLean, uGrown } = this.own, there = hatched && !flown; uHatched.value = there ? 1 : 0; if (!there) return
    this.t += dt; const { t, each } = this, hungry = bites < NEST.bites && far < 75, now = mode === 'sip' && visit?.kind === 'nest' && story.deep ? bites % 2 : -1, us = unit([to.x, 0, to.z])
    uGrown.value = clamp((meals - (bites >= NEST.bites ? 1 : 0)) / 2)      // overnight, not while we look on
    for (const e of events) if (e.name === 'fed') each[(e.n + 1) % 2].ate = t
    each.forEach((c, k) => {
      const since = t - c.ate, gulps = since < 0.75, aim = hungry ? (gulps ? 0.62 + 0.10 * Math.sin(since * 19) : 1 + 0.07 * Math.sin(t * (8.3 + 1.9 * k) + 2 * k)) : far < 30 ? 0.10 + 0.05 * Math.sin(t * 1.7 + k) : 0.04 * Math.sin(t * 1.9 + 2 * k)
      c.v += ((aim - c.up) * 130 - 12 * c.v) * dt; c.up += c.v * dt
      c.open = lerp(c.open, hungry && !gulps ? (now === k ? 0.62 + 0.16 * Math.sin(t * 31) : 0.94 + 0.06 * Math.sin(t * 11 + k)) : 0, toward(gulps ? 22 : 12, dt))
      const on = clamp(c.up), sway = hungry ? 0.10 * Math.sin(t * (5.1 + k) + 1.7 * k) : 0, lean = [0, 1].map((i) => lerp(ASLEEP[k][i], 0.34 * us[2 * i] + (i ? sway : -0.4 * sway), smooth(0, 1, on)))
      uReach.value.setComponent(k, c.up); uReach.value.setComponent(k + 2, c.open); uLean.value.setComponent(2 * k, lean[0]); uLean.value.setComponent(2 * k + 1, lean[1])
    })
  }
}
