// How the swallows fly (their picture is in swallows.js). Every wreath brings some along: they shoot past our head, fly ahead of us for a moment, and are off through the leaves to the others, which wheel outside the crown, always where we fly to. When the race is over they
// draw a hummingbird into the sky above the clouds (drawing.js), and it beats its wings.
import { add, clamp, cross, lerp, scale, seeded, smooth, toward, unit } from '../maths.js'
import { drawing, posed } from './drawing.js'

export const MOST = 250                                       // so many there are at most
/** The room outside which they wheel: the crown with its leaves; and how far from there. */
const CROWN = { low: [-330, -1120], high: [330, 330] }, OUTSIDE = 190
/** The picture: from where it is seen and how far away; in which direction (degrees across and up) and how large (cm for its unit) on a wide and on a narrow screen; seconds for one beat of its wings; and how much larger the swallows in it are. */
export const PICTURE = { from: [4, 24, -1007], far: 1900, wide: [-20, 11.2, 288], slim: [-14, 20, 280], beats: 3.4, size: 2.3 }

export class Swarm {
  constructor(where) {
    this.where = { ...PICTURE, ...where }; this.places = drawing(MOST); this.random = seeded(5); this.half = 0; this.spot = [0, 0]; this.way = [0, 0, 0]
    const r = this.random; this.birds = Array.from({ length: MOST }, () => ({ at: [0, 0, 0], v: [0, 0, 0], dir: [0, 0, -1], up: [0, 1, 0], own: [r(), r(), r(), r()], phase: 6.3 * r(), size: 0.86 + 0.26 * r(), t: 0, set: 0, work: 1, run: -1, since: 0 })); this.gone()
  }
  gone() { this.many = 0; this.due = 0; this.wait = 0; this.heart = null; this.t = 0; this.draws = -1 }

  /** Where the picture stands: on a narrow screen higher and nearer to the middle. */
  stands(half) {
    this.half = half; const { from, far, wide, slim } = this.where, k = smooth(0.64, 0.46, half), [across, up, unit_] = wide.map((v, i) => lerp(v, slim[i], k)), [a, e] = [across, up].map((v) => (v * Math.PI) / 180), out = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
    this.right = unit(cross(out, [0, 1, 0])); this.above = cross(this.right, out); this.middle = add(from, scale(out, far)); this.unit = unit_
  }

  /** One more: from behind us past our head, more of them above it than below. */
  launch({ s, done, bird: { ahead } }, eye) {
    const b = this.birds[this.many], r = this.random; if (!b) return
    const a = lerp(-0.2, 1.2, r()) * Math.PI, side = unit(cross(ahead, [0, 1, 0])), up = cross(side, ahead), out = add(scale(side, Math.cos(a)), scale(up, Math.sin(a))), wide = lerp(24, 40, r())
    this.many++; b.t = b.set = b.since = 0; b.work = 1; b.up = [0, 1, 0]; b.dir = [...ahead]; b.lane = [Math.cos(a), Math.sin(a), wide]; b.fast = lerp(240, 370, r()); b.leads = lerp(0.8, 1.5, r()); b.run = done ? -1 : s - lerp(40, 100, r())
    b.at = add(eye, add(scale(ahead, -lerp(40, 100, r())), scale(out, wide))); b.v = add(scale(ahead, lerp(520, 760, r())), scale(out, lerp(40, 150, r())))
  }

  /** One moment further. eye: where our eyes are. */
  step(dt, story, events, eye) {
    const step = dt * story.pace, { ahead } = story.bird
    for (const e of events) if (e.name === 'begin') this.gone(); else if (e.name === 'sent') this.due += e.n
    if (story.sent === 0 && this.many) this.gone()
    for (this.wait -= step; this.due > 0 && this.wait <= 0; this.due--) { this.wait = Math.max(this.wait, -step) + (story.done ? 0.03 : 0.07); this.launch(story, eye) }
    if (!this.many || !step) return
    if (story.half !== this.half) this.stands(story.half)
    this.t += step; this.draws = story.done ? Math.max(0, this.draws) + step : -1
    // where they wheel: ahead of us, outside the crown
    const h = unit([ahead[0], 0.12, ahead[2]]), exit = Math.min(...[0, 2].map((k, i) => (Math.abs(h[k]) < 1e-3 ? Infinity : ((h[k] > 0 ? CROWN.high : CROWN.low)[i] - eye[k]) / h[k]))), goal = add(eye, scale(h, Math.max(exit, 60) + OUTSIDE)), soft = toward(1.5, step)
    goal[1] = clamp(goal[1] + 90, 40, 330); this.heart = this.heart ? this.heart.map((v, k) => v + (goal[k] - v) * soft) : goal
    for (let i = 0; i < this.many; i++) { const b = this.birds[i]; b.t += step; if (b.run >= 0) this.leads(b, story, step); else this.flies(b, this.places[i], step) }
  }

  /** Just come: round our head, wherever beside the way we are, a moment ahead of us along the middle of it, wider and wider, and it is off. */
  leads(b, { course, v, off }, dt) {
    b.run += (v + b.fast * (1 - 0.4 * clamp(b.t))) * dt; const [x, y, wide] = b.lane, far = wide + 14 * b.t, ours = smooth(1.4, 0.5, b.t), at = course.beside(b.run, [off[0] * ours + x * far, off[1] * ours + y * far]), k = toward(14, dt)
    for (let i = 0; i < 3; i++) { const had = b.v[i]; b.v[i] += ((at[i] - b.at[i]) / dt - had) * k; b.at[i] += b.v[i] * dt }
    this.looks(b, b.v, 0, 1, dt); if (b.t > b.leads || b.run > course.length - 40) b.run = -1
  }

  /** One of the others, one moment further: it is drawn to its place like something on a soft spring, never faster than it can fly. Nothing new is made here, there are many of them. */
  flies(b, place, dt) {
    const { t, heart: c, middle: m, right, above, spot, where, unit: u } = this, [q, r, s, own] = b.own, since = this.draws - 0.12 - 0.9 * own, more = b.t < 0.8 ? 1 : 0; let gx, gy, gz, stiff = 3, calm = 0; b.set += ((since > 0 ? 1 : 0) - b.set) * toward(1.2, dt); b.since += dt
    if (since < 0) {      // in the swarm: a cloud that rolls, and now stretches, now closes up
      const a = (1.9 + 0.5 * own) * t + 6.283 * q, long = 1 + 0.42 * Math.sin(0.43 * t), far = 0.45 + 0.55 * Math.sqrt(s); gx = c[0] + far * 210 * long * Math.sin(a); gy = c[1] + 74 * (1.3 - 0.4 * long) * Math.sin(1.31 * a + 6.283 * r) + 30 * Math.sin(0.6 * t + 2.5 * Math.sin(a)); gz = c[2] + far * 150 * Math.cos(a)
    } else {
      posed(place, this.draws / where.beats, spot); const a = (3.1 + 1.4 * q) * t + 6.283 * r, x = spot[0] * u + 5 * Math.cos(a), y = spot[1] * u + 5 * Math.sin(a); gx = m[0] + right[0] * x + above[0] * y; gy = m[1] + right[1] * x + above[1] * y; gz = m[2] + right[2] * x + above[2] * y; stiff = lerp(2.2, 5.5, clamp(since / 2.5)); calm = clamp((since - 1.2) / 1.2)
    }
    const pull = Math.min(1, b.since / 0.9) * stiff * stiff, drag = 1.84 * stiff * Math.min(1, b.since / 0.6), { at, v } = b; let ax = (gx - at[0]) * pull - drag * v[0], ay = (gy - at[1]) * pull - drag * v[1], az = (gz - at[2]) * pull - drag * v[2]
    const less = Math.min(1, 5200 / Math.max(Math.hypot(ax, ay, az), 1)); ax *= less; ay *= less; az *= less; v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt; const over = Math.min(1, 1500 / Math.max(Math.hypot(...v), 1)); for (let i = 0; i < 3; i++) { v[i] *= over; at[i] += v[i] * dt }
    if (calm > 0) { const [x, y] = place.way, k = calm * 60, w = 1 - calm; ax *= 0.2; ay *= 0.2; az *= 0.2; for (let i = 0; i < 3; i++) this.way[i] = v[i] * w + (right[i] * x + above[i] * y) * k; this.looks(b, this.way, calm, more, dt, ax, ay, az) } else this.looks(b, v, 0, more, dt, ax, ay, az)
  }

  /** It looks where it flies, leans into the turn, and beats its wings the harder the more it has to climb or to hurry. */
  looks(b, way, calm, more, dt, ax = 0, ay = 0, az = 0) {
    const { dir, up, v, own } = b, l = Math.hypot(...way); if (l > 4) for (let i = 0; i < 3; i++) dir[i] = way[i] / l
    const k = toward(7, dt); up[0] += (0.00085 * ax - up[0]) * k; up[1] += (1 + 0.00085 * ay - up[1]) * k; up[2] += (0.00085 * az - up[2]) * k
    const work = clamp(0.25 + 0.0004 * Math.max(0, ax * dir[0] + ay * dir[1] + az * dir[2]) + 0.0016 * v[1] + 0.55 * calm + 0.8 * more + 0.5 * Math.sin(1.7 * this.t + 9 * own[3])); b.work += (work - b.work) * toward(5, dt); b.phase += dt * 6.283 * lerp(5.5, 8.5, own[0]) * (0.55 + 0.45 * b.work)
  }
}
