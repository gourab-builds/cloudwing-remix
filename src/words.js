// What the game says in every world. What only one of them says stands in its own words.js (src/morning, src/night). Fixed titles and the words on buttons are in index.html.
import { nearest } from './air.js'
import { distance, dot, sub } from './maths.js'
import { GOLD } from './gold.js'
import { GIFTS, NEST, chore } from './home.js'
import { WORLDS } from './worlds.js'

/** The first line of a flight, until one has come to a flower: whoever zips past it into the air reads it again. */
export const LEAD = { when: (s) => s.mode === 'free' && s.t > 0.4 && (s.zips === 0 || (s.sips === 0 && !s.visit?.drink)), while: (s) => s.mode === 'free', done: (s, on) => on('arrive') && Boolean(s.visit?.drink) }
export const DIVE = { mouse: 'Click', finger: 'Tap', keys: 'Press space' }
export const HOW = {
  mouse: 'Move the mouse to look. Click to zip to the flower you look at. Hold to drink. Or use the arrow keys and space, and P to pause.',
  finger: 'Drag to look. Tap a flower to zip there. Hold it to drink.',
  keys: 'Look with the arrow keys. Press space to zip to a flower. Hold it to drink.',
}

/** For the lines of help: is this place within so many cm, about in the middle of the picture, and no leaf before it? */
export const seen = (s, t, cm) => { const to = t.mouth.map((v, k) => v - s.bird.at[k]), far = Math.hypot(...to); return far < cm && to.reduce((a, v, k) => a + v * s.bird.ahead[k], 0) / far > Math.cos(0.8 * s.half) && s.sees(t.mouth) }
/** A metre and a half back, and with our back to where the way ends. */
export const astray = (s) => { const { path } = s.places, { at } = nearest(path, s.bird.at); return at < s.progress - 6 && dot(sub(path[Math.min(Math.ceil(at) + 3, path.length - 1)], s.bird.at), s.bird.ahead) < 0 }

const ROADS = new WeakMap()
/** How much of the way lies behind us (0 to 1), and the words for the rest. It never gets longer again. end: what the way ends at. */
export function togo(story, { end, way }) {
  if (way) return way(story)
  const { places: { path }, progress, bird } = story
  if (!ROADS.has(path)) { const sums = [0]; for (let k = 1; k < path.length; k++) sums.push(sums[k - 1] + distance(path[k - 1], path[k])); ROADS.set(path, sums) }
  const sums = ROADS.get(path), i = Math.min(Math.floor(progress), path.length - 1), done = sums[i] + ((sums[i + 1] ?? sums[i]) - sums[i]) * (progress - i), all = sums.at(-1), m = Math.ceil((all - done) / 100)
  return { share: done / all, text: bird.at[2] > -932 ? `${Math.max(1, m)} m to the ${end}` : `The ${end}` }
}

const number = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n), some = (n, [one, many]) => `${n} ${n === 1 ? one : many}`
/** For the pause: how far this flight has come. there: how one says that one is at the end. */
export const stand = (s, w) => { const { text, said = text.replace(`The ${w.end}`, w.there) } = togo(s, w); return `${s.sent}${s.sent < s.wish ? ` of ${s.wish}` : ''} ${w.what[1]}, ${said}.` }
/** After a flight: the title, what it means, and where all of them came from. most: the best flight before this one. Who has won for the first time reads what waits in the next world, if this one knows (onward), and not a higher number. */
export function sum({ sent, wish, won, found, from }, most, w) {
  const next = GOLD.goals.find((n) => n > Math.max(sent, most)), best = most && sent > most ? ' It is your best flight.' : most > sent ? ` Your best flight brought ${most}.` : ''
  const said = won ? `You were asked for ${wish}, and ${w.came}.` : `${wish - sent} more and you have the ${wish}.`, tip = won && most < GOLD.goals[0] && w.onward ? w.onward : next ? (won ? `Next: ${next}. ${w.tips[next]}` : w.tips[next]) : won ? w.all : w.tips[wish]
  const parts = Object.entries(w.from).flatMap(([why, how]) => (from[why] ? [`${from[why]} ${typeof how === 'function' ? how(`${number(found.length)} encounter${found.length === 1 ? '' : 's'}`) : how}`] : []))
  return { title: some(sent, w.what), text: `${said}${best}`, tip, from: parts.length ? `${parts.join(', ')}.` : '' }
}
/** On the first page of a world, for those who have flown through it before. */
export const best = (most, wish, w) => (most ? (most >= GOLD.goals.at(-1) ? `Your best flight brought all ${most}.` : `Your best flight brought ${most}. Now ${w.send} ${wish}.`) : '')

/** Feathers that are ours for the first time. */
export const earned = ({ name }) => `${name} feathers are yours now.`

/** What those we meet give us for the nest, as a name in the picture. */
export const GIVEN = { silk: 'Spider silk', plume: 'A bright feather', moss: 'Moss', fur: 'White fur', down: 'Owl down', lichen: 'Golden lichen' }
const list = (all) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0])
/** What it still wants, and who has some: always one thing, and somebody instead of a number. */
const WANTS = {
  silk: 'spider silk. Fly past the web and a thread sticks to you', plume: 'a bright feather. Catch the other bird three times in one flight and it brings you one', lichen: 'golden lichen. The frogs at the creek give some for a song',
  moss: 'moss. The sloth has some on its shoulder, and it holds very still', fur: 'white fur. Somebody small gets lost at night', down: 'owl down. Hold still for the owl and she gives you some',
}
/** What there is to say of the nest before and after a flight: the one thing that comes next. world: where we are, its gifts first. early: the two were out before us today. Nobody hears of it who has woven nothing yet. */
export function nestling({ has, bag, laid, hatched, meals, flown }, world, early = false) {
  const here = world === WORLDS[0].id, left = NEST.grown - meals; if (early && !bag.length) return 'Your two young birds were out early today and found something for your nest.'
  if (bag.length) return `You carry ${list(bag.map((id) => GIVEN[id].toLowerCase()))} for your nest${here ? '' : '. It is where the morning begins'}.`
  if (flown) return 'The two from your nest fly along now.'
  if (hatched) return left > 0 ? `Two little ones wait in your nest${here ? '' : ', where the morning begins'}. ${['One more meal', 'Two more meals', 'Three meals'][left - 1]} and they can fly.` : 'Your little ones have eaten enough. When the next morning begins, they can fly.'
  if (laid || has.length === GIFTS.length) return 'Two eggs lie in your nest. They hatch when the next morning begins.'
  const k = WORLDS.findIndex((w) => w.id === world), wants = [...WORLDS.slice(k), ...WORLDS.slice(0, k)].flatMap((w) => w.nest).find((id) => !has.includes(id)); return has.length && wants ? `Your nest still wants ${WANTS[wants]}.` : ''
}
/** The way back into the same world. Whoever carries something for the nest flies home with it: the gold of the next flight leads there first. */
export const homeward = ({ bag }) => (bag.length ? 'Fly home' : 'Fly again')
const there = (s) => s.mode === 'free' && s.visit?.kind === 'nest', stays = (s) => s.mode !== 'free' || s.visit?.kind === 'nest'
/** Help with the nest: these stand among the hints of every world. where: how the place is called there; without it nothing is said at a gift but its name, because the last page and the gold of the next flight lead there. */
export const nesting = (where) => [
  ...(where ? [{ id: 'gift', keep: true, say: `That is for your nest. It is ${where}.`, when: (s, on) => on('gift') }] : []),
  { id: 'weave', first: true, say: { mouse: 'Your nest. Hold the button to weave in what you carry.', finger: 'Your nest. Press and hold to weave in what you carry.', keys: 'Your nest. Hold space to weave in what you carry.' }, when: (s) => there(s) && chore(s) === 'weave', while: stays, done: (s, on) => on('woven') },
  { id: 'feed', first: true, say: { mouse: 'They are hungry. Hold the button to feed them.', finger: 'They are hungry. Press and hold to feed them.', keys: 'They are hungry. Hold space to feed them.' }, when: (s) => there(s) && chore(s) === 'feed', while: stays, done: (s, on) => on('fed') },
  { id: 'nest', say: 'Your nest. Those you meet will give you something for it.', when: (s) => there(s) && !s.nest.has.length && !s.nest.bag.length },
]

export const TROUBLE = {
  webgl: ['This browser cannot draw the forest', 'The game needs WebGL 2, which is switched off or missing here. A current version of Chrome, Safari, Firefox or Edge has it.'],
  Missing: ['Part of the forest did not arrive', 'The connection was interrupted while the game was loading.'],
  lost: ['The picture is gone', 'The graphics of this device stopped. Load the game again to fly on.'],
  other: ['Something went wrong', 'The game could not start. Loading it again often helps.'],
}
