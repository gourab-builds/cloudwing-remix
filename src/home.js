// Home: the nest beside the flower in which the morning begins, what those we meet give us for it, and what comes of it. Without a picture, like all rules; nest.js draws it.
import { add, scale, smooth, unit } from './maths.js'
import { WORLDS } from './worlds.js'

export const GIFTS = WORLDS.flatMap((w) => w.nest)
export const NEST = {
  at: [50, -3.7, 18.2], lean: [0.06, 0.75, -0.05],         // the middle of its rim, and how it sits on the branch
  weaves: 1.6, brings: 10,                                  // seconds of holding for each gift, and how many butterflies it is worth
  bite: 0.55, bites: 3, meal: 15,                           // the same for the little ones: so long for each bite, so many make a meal, and that is what it is worth
  grown: 3,                                                 // so many meals, and they can fly
  nap: 1.9,                                                 // seconds with our eyes closed when it is finished
}
// what it is built on: [plant, size, its own point, where that comes to stand, where it grows to]
export const BRANCH = [
  ['foliage_mossy_branch_2', 0.125, [-7.8, -15.8, -220], [50, -7.7, 18.2], [-0.68, 0.16, -0.73]],
  ['foliage_sprig_3', 0.34, [0, 0, 0], [40.8, -5.4, 8.6], [-0.62, 0.55, -0.30], { sway: 0.004 }],
  ['foliage_sprig_1', 0.30, [0, 0, 0], [58.5, -8.4, 27.2], [0.25, 0.85, -0.45], { sway: 0.004 }],
]

/** What is remembered from one flight to the next: what is woven in, what we carry, how far the little ones are, on which day a morning last began, and how often they have found something since they fly. */
export const bare = () => ({ has: [], bag: [], laid: false, hatched: false, meals: 0, flown: false, day: null, finds: 0 })
/** After these the page keeps it anew. */
export const NEWS = new Set(['gift', 'woven', 'laid', 'hatched', 'fed', 'flown', 'brought'])

const OUT = unit([-0.73, 0.62, 0.68]), OVER = [-4.1, 6.6, 4.2]      // from it to where we hang, on the side of the flower: so that we see how it is built, and higher up, to see what lies in it
/** The place to fly to, for targets.js. pose(at, to): hanging at one place with the eyes on another. */
export const place = (pose) => ({ id: 'nest', kind: 'nest', hero: true, mouth: NEST.at, out: OUT, size: 4, sips: 1, takes: NEST.weaves, hover: pose(add(NEST.at, scale(OUT, 10.4)), add(NEST.at, [0, -0.5, 0])), over: pose(add(NEST.at, OVER), add(NEST.at, [0, -1, 0])), drink: pose(add(NEST.at, scale(OUT, 4.4)), add(NEST.at, [0, -0.2, 0])), pull: -9 })

/** What there is to do at home. s: the flight. */
export const chore = ({ nest, bites }) => (nest.bag.length ? 'weave' : nest.hatched && !nest.flown && bites < NEST.bites ? 'feed' : null)
/** We touch it: for how long to hold, and how often. */
export function settle(s, t) { const { bag } = s.nest; t.takes = bag.length ? NEST.weaves : NEST.bite; s.left.set(t.id, bag.length || (chore(s) ? NEST.bites - s.bites : 0)) }

/** Do we still need this for it? */
export const lacks = ({ has, bag }, id) => !has.includes(id) && !bag.includes(id)
/** Somebody gives us something for it. */
export function gets(s, id) { const { nest } = s; if (!lacks(nest, id)) return; nest.bag.push(id); s.tell('gift', { what: id, at: [...s.bird.at] }) }
/** We have held on for long enough: one gift is woven in, or one bite is eaten. After the last gift we close our eyes for a moment. */
export function tend(s, { mouth }) {
  const { nest } = s, id = nest.bag.shift()
  if (id) { const again = nest.has.includes(id); if (!again) nest.has.push(id); s.tell('woven', { what: id, at: mouth, n: nest.has.length, again }); s.send(NEST.brings, mouth, 'nest'); if (nest.has.length === GIFTS.length && !nest.laid) s.nap = NEST.nap; return }
  s.bites++; if (s.bites === NEST.bites) nest.meals++; s.tell('fed', { at: mouth, n: s.bites }); if (s.bites === NEST.bites) s.send(NEST.meal, mouth, 'nest')
}
/** Eyes closed, and when they open again two eggs lie there, and we look down on them. */
export function doze(s, dt) {
  if (!s.nap) return
  const { nap } = NEST, { nest } = s; s.nap = Math.max(0, s.nap - dt); s.dark = Math.max(s.dark, smooth(nap, nap - 0.45, s.nap) * smooth(0, 0.55, s.nap)); if (nest.laid || s.nap >= 0.62) return
  nest.laid = true; s.tell('laid'); if (s.mode === 'free' && s.visit === s.home) { const { at, yaw, pitch } = s.home.over; s.bird.put(at, yaw, pitch) }
}
/** Another day than the last one, and they can fly: they were out early and have found something for the nest. */
export const early = (nest, day) => Boolean(nest.flown && day && nest.day !== day)
/** A morning begins: what was laid before it has hatched, and who has eaten enough can fly (young.js). day: which one it is, for these rules read no clock. Gives what to tell. */
export function morning(nest, day = null) {
  nest.laid ||= nest.has.length === GIFTS.length      // also for whoever left in the moment between the last gift and the eggs
  const next = !nest.laid || nest.flown ? null : !nest.hatched ? 'hatched' : nest.meals >= NEST.grown ? 'flown' : null, found = early(nest, day) && !nest.bag.length; if (day) nest.day = day
  if (found) { nest.bag.push(GIFTS[nest.finds++ % GIFTS.length]); return 'brought' } if (next) nest[next] = true; return next
}
