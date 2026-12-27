// The creek at midday as numbers: how its water lies and falls, which stones stand in it, and where the warm wind blows up it. The rules, the picture and the recipe that plants its banks all read the same.
import { Line } from '../line.js'
import { clamp, distance, lerp, seeded, smooth, sub, unit } from '../maths.js'

export const POOLS = [[150, -52], [-205, -36], [-570, -26]]      // from which z on the water stands how high: two steps, and we fly up them
/** How high the water stands at z. */
export const level = (z) => POOLS.reduce((y, [from, high]) => (z <= from ? high : y), POOLS[0][1])

const MIDDLE = [[150, 6], [20, 12], [-110, -14], [-205, -2], [-275, 34], [-355, 22], [-450, -12], [-570, 6], [-650, -12], [-740, 18], [-830, -4], [-920, 4], [-1170, 4]]
const WIDE = [[150, 70], [0, 66], [-120, 74], [-205, 42], [-275, 96], [-380, 64], [-460, 84], [-570, 44], [-650, 94], [-760, 74], [-880, 88], [-960, 108], [-1060, 132], [-1170, 104]]
const between = (rows, z) => { let i = 0; while (i < rows.length - 2 && z < rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]]; return lerp(a[1], b[1], smooth(0, 1, (a[0] - z) / (a[0] - b[0]))) }
/** The x of its middle, and half of how wide it is there. */
export const middle = (z) => between(MIDDLE, z), wide = (z) => between(WIDE, z)

// ---------------------------------------------------------------- what falls
/** Water that falls: the middle of its brim, how wide it is, how far down, and where it looks. flanks: how far its rock reaches beside it, on the one side and on the other; that of the great one ends early, where the first wind goes round. */
export const FALLS = [
  { id: 'great', at: [134, 134, -246], wide: 46, to: -36, out: unit([-0.62, 0, 0.78]), flanks: [19, 64] },
  { id: 'left', at: [-112, 62, -640], wide: 26, to: -26, out: unit([0.86, 0, 0.5]) },
  { id: 'last', at: [4, 108, -912], wide: 150, to: -26, out: [0, 0, 1] },
  { id: 'far', at: [-34, 132, -1206], wide: 50, to: -26, out: unit([0.20, 0, 1]) },
  { id: 'bright', at: [131, 126, -1112], wide: 44, to: -26, out: unit([-0.94, 0, 0.34]) },      // the one on which the sun lies when we come into the hall
]
/** The two steps of the creek itself: over a ledge at z the water goes from one pool down into the next. */
export const STEPS = [-205, -570].map((z) => ({ z, from: level(z - 1), to: level(z + 1), x: [middle(z) - wide(z), middle(z) + wide(z)] }))
/** The way to the sun. It stands high on the left, so that whoever looks back on the way round the needle sees the spray of the great fall in its colours. */
export const SUN = unit([-0.60, 0.68, -0.42])

// ---------------------------------------------------------------- the ground
const wave = (x, z) => 0.5 * Math.sin(x * 0.071 + 1.3 * Math.sin(z * 0.043)) + 0.32 * Math.sin(z * 0.097 + 0.9 * Math.sin(x * 0.061 + 2)) + 0.18 * Math.sin(x * 0.19 + z * 0.17)
/** The hall behind the last fall: a round pool with walls. */
export const HALL = { at: [4, -1062], wide: [128, 132] }
/** From where we see all we have woken, in the end: far enough back that the stones lie before us, and looking a little down on them. The butterfly waits aside, above the stones beside the fall; the second number of a pair is for an upright phone. */
export const STAGE = { eye: { at: [4, 27, -990], yaw: -0.07, pitch: -0.16 }, perch: { aside: [0.37, 0.295], up: [-0.01, 0.02], far: [38, 46] } }
/** How far beyond the edge of the water a place is, in cm; less than nothing in it. */
export function bank(x, z) { const creek = z > -950 ? Math.abs(x - middle(z)) - wide(z) : 999, hall = z < -915 ? (Math.hypot((x - HALL.at[0]) / HALL.wide[0], (z - HALL.at[1]) / HALL.wide[1]) - 1) * 130 : 999; return Math.min(creek, hall) }
const CLIFFS = FALLS.filter((f) => f.id !== 'last')      // the last one comes off a ledge
/** The rock over which a fall comes, as high as its brim. */
const cliff = ({ at, out, wide: w, flanks = [64, 64] }, x, z) => { const d = [x - at[0], z - at[2]], ahead = d[0] * out[0] + d[1] * out[2], a = d[0] * out[2] - d[1] * out[0], aside = Math.abs(a), ends = flanks[a < 0 ? 0 : 1]; return ahead > 14 || aside > w / 2 + ends + 6 ? -999 : lerp(-70, at[1] - 1.5 + 4 * wave(x * 1.5, z * 1.5) * (aside > w / 2 ? 1 : 0.1), smooth(12 + 5 * wave(x * 2, z * 2), -3, ahead) * smooth(w / 2 + ends, w / 2 + 6, aside)) }
/** Where the sun looks into the hall its wall has a gap: 1 in the middle of it. */
const gap = (x, z) => { const a = Math.atan2(x - HALL.at[0], HALL.at[1] - z) - Math.atan2(SUN[0], -SUN[2]); return smooth(0.78, 0.30, Math.abs(a)) }
/** The ground: under the water its bed, beside it banks that rise like walls. */
export function ground(x, z) {
  const y = level(z), o = bank(x, z), hall = smooth(-905, -945, z)
  const lies = o < 0 ? y - 3 - 17 * (1 - (1 + Math.max(o, -90) / 90) ** 2) + 2.5 * wave(x * 2, z * 2) : y - 3 + lerp(0.42, 2.9, hall) * Math.min(o + 9 * hall * wave(x * 1.3, z * 1.3), 58 - 42 * hall * gap(x, z)) + 0.42 * Math.max(0, o - 58) + 30 * (1 - hall) * smooth(8, 85, o) + 7 * wave(x, z) * clamp(o / 20)
  return Math.max(lies, ...CLIFFS.map((f) => cliff(f, x, z)))
}

// ---------------------------------------------------------------- the wind
// Midday: warm air climbs up the creek. Three times it is so strong that one sees it, by the petals and seeds in it, and whoever flies into it is carried along.
const NEEDLE = [48, -304], round = (a, y, r = 54) => [NEEDLE[0] + r * Math.sin(a), y, NEEDLE[1] + r * Math.cos(a)]
export const WINDS = [
  { id: 'wind0', r: 15, speed: 98, drops: 17, sways: [8.5, 2.6], through: [[-8, 0, -178], [-4, -9, -206], [12, -19, -234], ...[-0.3, 0.5, 1.3, 2.1, 2.9, 3.7, 4.5, 5.3, 6.1, 6.9, 7.7, 8.5, 9.2].map((a, k) => round(a, -23 + 4.5 * k + 0.02 * k * k)), [23, 34, -372], [8, 32, -396]] },      // round and round a needle of stone, past the great fall, and out over its top
  { id: 'wind1', r: 14, speed: 106, drops: 14, sways: [8, 1.9], through: [[14, 4, -586], [-6, -9, -604], [-34, -16, -622], [-58, -18, -648], [-52, -18, -678], [-20, -18, -692], [18, -17, -700], [42, -13, -718], [46, -7, -742], [31, -4.5, -778], [16, -2, -814], [2, 9, -838], [-4, 18, -858]] },      // over the water of the long pool, and through a hollow log
].map(({ through, ...w }) => ({ ...w, line: new Line(through) }))
/** What stands and hangs in the second wind: whoever brushes against it loses the drops. s: how far along; off: beside its middle, right and up; r: how big. */
export const KNOCKS = [{ s: 92, off: [7.5, -8], r: 6.5 }, { s: 158, off: [-8, -7.5], r: 6.5 }, { s: 236, off: [6, -8.5], r: 7 }, { s: 300, off: [-4, 9.5], r: 5, root: true }, { s: 336, off: [6.5, 7.5], r: 4.6, root: true }]
/** The lizard: from where to where along the second wind it runs, how far beside it, how much faster than we, how many cm ahead it likes to be; seconds until it is in the water, and until it is ashore; and where it then rests. */
export const RUNNER = { from: 58, to: 268, side: -25, fast: 1.06, dash: 34, sinks: 0.5, swims: 2.4, rests: 334 }
/** The hollow log: its axis, how wide it is outside and inside, and its holes: how far along, at which angle from its top to the right, half as long and half as wide. */
export const LOG = { from: [45.5, -7, -738], to: [16.5, -2.2, -812], radius: 20, hollow: 15.5, holes: [[31, -0.42, 15, 9.5], [61, 0.62, 8, 6]] }

/** The bough on which the conductor sleeps: points with how thick it is there, and how far along it sits. */
export const PERCH = { line: [[-112, 44, -508, 4.6], [-78, 21, -492, 4.0], [-46, 6, -474, 3.3], [-22, -1.4, -465, 2.4], [-9, -1.9, -464, 1.75], [6, -1.2, -462, 1.35], [18, 2.2, -459, 0.7]], sits: 4 }

// ---------------------------------------------------------------- the stones
const PATH = [[10.5, -1.5, 55], [15, 1, 12], [5, -3, -38], [-13, -5, -88], [-19, -2, -138], [-6, 1, -186], [20, 8, -238], [32, 22, -290], [22, 30, -340], [6, 27, -392], [-10, 16, -440], [-14, 10, -490], [2, 6, -540], [16, 4, -588], [6, 2, -640], [-6, 3, -692], [4, 7, -744], [0, 12, -796], [-4, 18, -850], [4, 23, -895], [4, 24, -917], [4, 24, -949], [4, 24, -976], [4, 24, -1001]]
export const way = new Line(PATH)
const near = (line, p) => line.points.reduce((d, q) => Math.min(d, distance(p, q)), Infinity)
/** How much air there is from a place to where one flies in any case: the way, the winds, and the views that have to stay open. */
export const spare = (p) => Math.min(near(way, p) - 13, ...WINDS.map((w) => near(w.line, p) - w.r - 3), near(LOOKS[0], p) - 9, near(RUN, [p[0], RUN.points[0][1], p[2]]) - 7)
/** Where the lizard runs. */
const RUN = { points: Array.from({ length: 60 }, (_, k) => { const [x, , z] = WINDS[1].line.beside(lerp(RUNNER.from + 14, RUNNER.rests - 10, k / 59), [RUNNER.side, 0]); return [x, -30, z] }) }
const LOOKS = [new Line([[10.5, -1.5, 55], [60, 30, -90], [116, 60, -246]])]      // from where we start to the great fall

const stone = (at, size, more = {}) => ({ at, size: typeof size === 'number' ? [size, 0.72 * size, size] : size, yaw: 0, lean: 0, shape: 0, moss: 0.5, ...more })
/** Those that have a name or a duty stand where they are said to stand. */
const KNOWN = [
  stone([NEEDLE[0], -34, NEEDLE[1]], [17, 88, 15], { name: 'needle', shape: 1, moss: 0.55 }),
  stone([146, -20, -330], [34, 78, 30], { shape: 3, yaw: 1.1, moss: 0.7 }), stone([166, -6, -196], [36, 66, 32], { shape: 4, yaw: 2.2, moss: 0.8 }), stone([126, -36, -232], [17, 11, 14], { shape: 5, moss: 0 }), stone([116, -40, -210], [15, 10, 12], { shape: 0, yaw: 1, moss: 0.05 }),
  stone([-2, -45.5, -209], [66, 11, 9], { name: 'ledge', shape: 2, moss: 0 }), stone([6, -35, -574], [62, 9.8, 9], { name: 'ledge', shape: 5, yaw: 3.1, moss: 0 }),
  ...[[-48, 15], [-12, 12], [16, 12], [46, 15]].map(([x, r], k) => stone([x, -39, -206 - 3 * (k % 2)], [r, 0.95 * r, 12], { shape: k, yaw: k * 1.7, moss: 0.35 })),
  ...[[-40, 15], [-3, 12], [38, 15]].map(([x, r], k) => stone([x, -28, -571 + 3 * (k % 2)], [r, 0.8 * r, 11], { shape: 3 - k, yaw: k * 2.1, moss: 0.35 })),
  // where the four singers sit
  stone([-8, -25.5, -466], [31, 15, 12], { name: 'bench', shape: 0, yaw: 0.12, moss: 0.62 }), stone([-39, -33, -474], [12, 9, 10], { shape: 3, moss: 0.3 }), stone([24, -34, -480], [11, 8, 10], { shape: 5, moss: 0.2 }),
  // those that the second wind drives past
  ...KNOCKS.filter((k) => !k.root).map(({ s, off: beside, r }, k) => { const [x, y, z] = WINDS[1].line.beside(s, beside); return stone([x, y + r - 24, z], [1.2 * r, 24, 1.1 * r], { name: 'knock', shape: (2 * k + 1) % 6, yaw: 1.9 * k, moss: 0.12 }) }),
  // the stones on which the lizard sits, before and after
  ...[[RUNNER.from, 6, [9.5, 15, 13]], [RUNNER.rests, 3, [8.5, 13, 12]]].map(([s, high, size], k) => { const [x, , z] = WINDS[1].line.beside(s, [RUNNER.side, 0]); return stone([x, level(z) + high - 0.93 * size[1], z + 1], size, { name: 'sunny', shape: 2 + 2 * k, yaw: 0.4 + k, moss: 0.15 }) }),
  // the left cascade
  stone([-112, -18, -606], [22, 24, 20], { shape: 4, yaw: 0.4, moss: 0.5 }), stone([-118, -20, -678], [24, 26, 20], { shape: 1, yaw: 2.4, moss: 0.5 }),
  // the ledge over which the last fall comes, with the gap behind it, and what bears it
  stone([4, 146, -938], [118, 38, 30], { name: 'lintel', shape: 3, moss: 0.8 }), stone([-112, 4, -934], [46, 140, 32], { shape: 4, yaw: 0.3, moss: 0.7 }), stone([122, 4, -934], [48, 140, 34], { shape: 2, yaw: 2.8, moss: 0.7 }),
  // round the last flower, where all frogs sit that we have woken
  ...[[-46, -8, -1066, 21, 27, 17], [-17, -20, -1078, 17, 27, 15], [47, -12, -1076, 19, 28, 17], [74, -6, -1062, 18, 30, 18], [-78, -4, -1050, 20, 32, 20], [20, -26, -1098, 18, 22, 15]].map(([x, y, z, a, b, c], k) => stone([x, y, z], [a, b, c], { name: `stage${k}`, shape: (k * 5 + 2) % 6, yaw: 1.3 * k, moss: 0.55 })),
]
/** All stones, the same ones every time: known ones first, then those that lie about. */
export function stones(seed = 11) {
  const r = seeded(seed), any = (a, b) => lerp(a, b, r()), list = [...KNOWN], fits = (at, size) => spare(at) > Math.max(...size) * 0.9 && list.every((q) => distance([at[0], 0.5 * at[1], at[2]], [q.at[0], 0.5 * q.at[1], q.at[2]]) > 0.62 * (size[0] + Math.min(q.size[0], 60)))
  const lay = (x, z, a, more) => { const size = [a * any(0.85, 1.25), a * any(0.55, 0.95), a * any(0.8, 1.15)], at = [x, ground(x, z) + 0.28 * size[1], z]; if (Math.abs(x) > 175 || (z < -905 && at[1] > level(z) + 30) || !fits(at, size)) return; list.push(stone(at, size, { shape: Math.floor(any(0, 5.99)), yaw: any(0, 6.28), lean: any(-0.25, 0.25), ...more })) }
  for (let z = 125; z > -900; z -= any(9, 17)) for (const side of [-1, 1]) {
    const m = middle(z), w = wide(z); if (z < -890) continue
    lay(m + side * w * any(0.86, 1.08), z, any(9, 22), { moss: any(0.05, 0.4) })                         // along the water
    if (r() < 0.75) lay(m + side * (w + any(18, 42)), z + any(-8, 8), any(17, 34), { moss: any(0.4, 0.8) })      // behind them
    if (r() < 0.45) lay(m + side * (w + any(56, 100)), z + any(-10, 10), any(32, 56), { moss: any(0.6, 0.95) })
    if (r() < 0.30) lay(m + side * w * any(0.25, 0.72), z, any(5, 14), { moss: any(0, 0.15) })           // in it
  }
  for (let k = 0; k < 64; k++) { const a = any(-2.7, 2.7), q = k < 44 ? any(0.86, 1.04) : any(0.55, 0.85); lay(HALL.at[0] + HALL.wide[0] * q * Math.sin(a), HALL.at[1] - HALL.wide[1] * q * Math.cos(a), k < 44 ? any(8, 24) : any(5, 11), { moss: any(0.1, 0.6) }) }
  // where the water ends behind the start, the lip of its pool: one looks back at it from the first wind
  for (const [k, [x, z, a, b]] of [[-70, 154, 26, 28], [-39, 157, 21, 18], [-12, 154, 19, 14], [14, 158, 23, 17], [44, 154, 20, 20], [74, 157, 27, 25]].entries()) list.push(stone([x, level(z) + 13 - 0.9 * b, z], [a, b, 17], { name: 'lip', shape: (5 * k + 3) % 6, yaw: 0.5 * Math.sin(5 * k), moss: 0.45 }))
  // those round the last flower settle: broadest where they stand in the water, and not on end like eggs. Last of all, because the others were laid while they still stood upright
  return list.map((s) => (s.name?.startsWith('stage') ? { ...s, at: [s.at[0], -28, s.at[2]], size: [1.45 * s.size[0], 26 + 0.8 * (s.at[1] + s.size[1]), 1.45 * s.size[2]] } : s))
}
/** How far a place is from the skin of a stone, in cm; less than nothing inside. */
export function off({ at, size, yaw }, p) { const d = sub(p, at), c = Math.cos(yaw), s = Math.sin(yaw), q = [(d[0] * c - d[2] * s) / size[0], d[1] / size[1], (d[0] * s + d[2] * c) / size[2]], l = Math.hypot(...q); return (l - 1) * Math.min(...size) * (l < 1 ? 1 : Math.max(1, Math.hypot(...d) / (Math.min(...size) * l))) }
