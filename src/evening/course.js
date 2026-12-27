// The way of the race through the treetops: from the flower in which we start three times round two giant trunks in a figure of eight, over a great branch and back under it, and then out through the last leaves. Numbers only: the rules, the picture and the recipe
// that plants the trees all read the same course.
import { Line } from '../line.js'
import { clamp, lerp, mix } from '../maths.js'

export const LAPS = 3
export const TRUNKS = [{ at: [0, 0, -300], radius: 34 }, { at: [0, 0, -640], radius: 38 }]      // what the eight goes round: they stand upright through the whole picture
export const BRIDGE = { from: [-150, 4, -452], to: [150, 14, -488], radius: 15 }              // the great branch: out over it, back under it
const RUN = [[10.5, -1.5, 55], [16, 2, 0], [40, 7, -74]]
const ROUND = [[72, 12, -150], [110, 24, -216], [122, 34, -302], [84, 47, -390], [0, 53, -470], [-86, 35, -550], [-126, 8, -640], [-90, -18, -731], [0, -33, -770], [90, -27, -731], [126, -8, -640], [86, -22, -550], [0, -39, -470], [-84, -27, -390], [-122, -5, -302], [-110, 6, -216], [-66, 5, -150], [4, 3, -122]]
const LEAVES = [[-122, -4, -692], [-88, 6, -770], [-36, 16, -840], [3, 21, -902], [6, 24, -940]], OUT = 7      // after the last round the way leaves the eight behind so many of its points instead of going round the second trunk

/** The whole way as one line, its rounds one after the other. */
export class Course extends Line {
  constructor(laps = LAPS) {
    const all = [...RUN]; for (let k = 0; k < laps; k++) all.push(...ROUND); all.push(...ROUND.slice(0, OUT), ...LEAVES); super(all); this.laps = laps
    this.start = this.near(ROUND[0], 160, 200); this.round = this.near(ROUND[0], this.start + 1600, 500) - this.start; this.end = this.near(LEAVES[3], this.length - 40, 60)      // where the first round begins, how long one is, and the last leaves: there it is won
  }
  /** Which round is flown at s: 0 is the first; after the last one the way out. */
  lap(s) { return clamp(Math.floor((s - this.start) / this.round), 0, this.laps) }
}

export const GATES = {
  apart: 104,             // cm between two wreaths
  first: 118,             // and to the first
  wide: [15, 13.5, 12, 12],      // half of how wide they are, from round to round
  aside: [5, 14, 21, 13],        // and how far beside the middle of the way they hang at most
  golden: [2, 4],                // beside the third wreath and every fourth after it hangs a golden one: smaller,
  small: 9.5, off: 27,           // so wide, and so far from the other
}
/** The wreaths of one race, each in its place: { k, s, at, out, r, lap, lane, gold }. random deals how far aside they hang, never so that one would have to turn on the spot from one to the next. gold: { at, lane, r }, a golden one beside it, or null; through one of the two is through. */
export function wreaths(course, random) {
  const list = []; let was = [0, 0]
  for (let s = GATES.first; s < course.end - 40; s += GATES.apart) {
    const lap = s < course.start ? 0 : course.lap(s), most = s < course.start ? 0 : GATES.aside[lap], a = random() * 2 * Math.PI, far = most * lerp(0.35, 1, random()), want = [far * Math.cos(a), 0.7 * far * Math.sin(a)], lane = mix([...was, 0], [...want, 0], 0.75).slice(0, 2)
    const k = list.length, side = lane[0] > 0 ? -1 : 1, aside = [lane[0] + side * GATES.off, lane[1] + 10 * (random() - 0.5)], gold = k >= GATES.golden[0] && (k - GATES.golden[0]) % GATES.golden[1] === 0 ? { lane: aside, at: course.beside(s, aside), r: GATES.small } : null
    list.push({ k, s, lap, r: GATES.wide[lap], lane, at: course.beside(s, lane), out: course.frame(s).way, gold }); was = lane
  }
  return list
}
