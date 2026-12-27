// Poses of animals with bones, said as one says them: which way each limb points from its joint to the next one, and how what is not a limb is turned. Only numbers: the tools bake whole poses with it, and the game blends between them.
import { add, cross, dot, scale, sub, turn, unit } from './maths.js'

export const times = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z]
export const about = (axis, a) => [...scale(unit(axis), Math.sin(a / 2)), Math.cos(a / 2)], back = ([x, y, z, w]) => [-x, -y, -z, w]
/** The shortest turn that brings one way onto another. */
export const arc = (from, to) => { const a = unit(from), b = unit(to), c = cross(a, b), w = 1 + dot(a, b), l = Math.hypot(...c, w); return w < 1e-6 ? about(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), Math.PI) : [...c.map((v) => v / l), w / l] }
const across = ([x, y, z]) => [-x, y, z]
/** The same for both sides, said for the right one. */
export const pair = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[`${k}.r`, v], [`${k}.l`, across(v)]]))
/** Which way each limb points at rest: J are its joints, limbs are [name, from, to]. */
export const rests = (J, limbs) => pair(Object.fromEntries(limbs.map(([k, a, b]) => [k, sub(J[b], J[a])])))

/** All bones in a pose. bones: [name, number of its parent or -1, x, y, z]; joints: which way each limb points at rest; lies: { bone: [pitch, yaw, roll] }; points: { limb: way }, as the whole animal sees it; swells: { bone: [x, y, z] }; lift: where the first one goes. Gives { at, place, turn, own, size } for each: turn is the whole turn, own the one against its parent. */
export function bend(bones, joints, { lift = [0, 0, 0], lies = {}, points = {}, swells = {} }) {
  const all = []; for (const [name, parent, ...at] of bones) {
    const up = all[parent], [pitch = 0, yaw = 0, roll = 0] = lies[name] ?? [], own = times(times(about([0, 1, 0], -yaw), about([1, 0, 0], pitch)), about([0, 0, 1], -roll)), whole = points[name] ? arc(joints[name], points[name]) : up ? times(up.turn, own) : own
    all.push({ name, at, place: up ? add(up.place, turn(up.turn, sub(at, up.at))) : add(at, lift), turn: whole, own: up ? times(back(up.turn), whole) : whole, size: swells[name] ?? [1, 1, 1] })
  }
  return all
}
/** A pose for the game: the own turn of every bone, by name. */
export const poseOf = (bones, joints, how) => Object.fromEntries(bend(bones, joints, how).map((b) => [b.name, b.own]))
/** Turns q a share of the way towards another turn, in place. */
export function leans(q, to, share) { const s = (q[0] * to[0] + q[1] * to[1] + q[2] * to[2] + q[3] * to[3] < 0 ? -1 : 1) * share; let l = 0; for (let k = 0; k < 4; k++) { q[k] = q[k] * (1 - share) + to[k] * s; l += q[k] * q[k] } l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) q[k] *= l; return q }
