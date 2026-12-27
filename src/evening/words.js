// What the evening says.
import { DIVE, nesting } from '../words.js'

const PLACES = ['first', 'second', 'third', 'fourth'], up = (t) => t[0].toUpperCase() + t.slice(1)
const say = (place, done, round) => (done ? { text: up(place), said: `${place} at the finish` } : round ? { text: `${up(place)}, ${round}`, said: `in ${place} place, ${round}` } : { text: 'At the start', said: 'at the start' })
const passes = (s, n) => s.mode === 'flies' && s.s > n * s.course.round - 118 && s.s < n * s.course.round - 8      // at the end of a round, while the sloth comes into the picture and there is still time to look
const last = (s, by) => (s.sent >= s.wish ? `They all came along: ${s.sent} swallows. ${DIVE[by]} to dive in.` : `${s.sent} of ${s.wish} came along. ${DIVE[by]} to dive in.`)

export const words = {
  title: 'Treetops', go: 'Play',
  lead: 'Three other hummingbirds want to race, and a very slow sloth gives the signal. Fly through the wreaths and bring a hundred swallows along.',
  how: {
    mouse: 'Hold the button to fly on, and look where you want to go. Let go to stop. Or use the arrow keys and space, and P to pause.',
    finger: 'Press and hold to fly on, and slide your finger to steer. Lift it to stop.',
    keys: 'Hold space to fly on, and steer with the arrow keys. Let go to stop.',
  },
  what: ['swallow', 'swallows'], end: 'finish', there: 'at the finish', send: 'bring along', came: 'they all came along', all: 'Nobody can fly it better.',
  onward: 'Now it gets dark. Down in the garden not one lantern is lit yet.',
  tips: { 100: 'Hold on all the way, and steer from one wreath to the next.', 150: 'Wreaths in a row make you faster, and each one brings more swallows.', 200: 'Three golden wreaths fill your ring, and a full ring is a golden dash.', 250: 'Fly right behind the others: their wake pulls you along. And come in first.' },
  from: { gold: 'through the wreaths', found: (n) => `for ${n}`, rank: 'for your place', past: 'for overtaking' },
  encounters: [
    ['slow', 'The slow starter'], ['nectar', 'The first wreath'], ['chain', 'Fifteen in a row'], ['dash', 'The golden dash'], ['shove', 'The rude one'], ['sip', 'The thirsty one'], ['loop', 'Through the loop'],
    ['moss', 'Moss from the sloth'], ['snail', 'The snail'], ['win', 'First through the leaves'], ['reveal', 'Above the clouds'], ['butterfly', 'The picture in the sky'],
  ],
  secrets: [['young', 'Your little ones']],
  clues: {
    slow: 'Look at the one who gives the signal.', nectar: 'Fly through any wreath.', chain: 'Do not miss one for a while.', dash: 'Fill your ring at golden wreaths, let go and press again.', shove: 'Fly beside the big violet one.', sip: 'Overtake the smallest one while it drinks.', loop: 'Fly through the circle of the one that shows off.',
    moss: 'Stop at the sloth and hold.', snail: 'It is always there before you, where nobody would look.', win: 'Be the first at the finish.', reveal: 'Fly out through the last leaves.', butterfly: 'At the finish, wait and look into the sky.',
  },
  /** How far it is, for the line in the corner: the place and the round. */
  way: ({ s, course, rank, done, flown, rivals }) => ({ share: s / course.end, others: rivals.map((r) => Math.max(0, Math.min(1, r.s / course.end))), ...say(PLACES[rank - 1], done, flown === null ? null : course.lap(s) >= course.laps - 1 ? 'last round' : `round ${course.lap(s) + 1}`) }),
  hints: [
    { id: 'last', first: true, say: last, when: (s) => s.bids, while: (s) => s.mode !== 'free' || s.visit?.id === 'last_flower', done: (s, on) => on('dive'), always: true },
    { id: 'starts', first: true, say: "Wait for the sloth's signal.", when: (s) => s.flown === null && s.mode === 'free' && s.t > 0.1, done: (s, on) => on('off') || on('rival', 'tires'), most: 6 },
    { id: 'tires', say: { mouse: 'Nobody can wait that long. Hold the button and fly.', finger: 'Nobody can wait that long. Press and hold to fly.', keys: 'Nobody can wait that long. Hold space and fly.' }, when: (s, on) => on('rival', 'tires') || (s.flown === null && s.t > 3.2), done: (s, on) => on('off'), always: true, most: 30 },
    { id: 'steer', first: true, say: { mouse: 'Keep holding, and look where you want to fly.', finger: 'Keep holding, and slide your finger to steer.', keys: 'Keep holding, and steer with the arrows.' }, when: (s) => s.mode === 'flies' && s.k < 6, done: (s) => s.row >= 2, most: 6 },
    { id: 'stops', say: { mouse: 'Hold the button and you fly on.', finger: 'Press and hold, and you fly on.', keys: 'Hold space and you fly on.' }, when: (s) => s.flown > 1 && s.mode === 'free' && !s.done && s.t > 1.2 && !(s.visit && s.holds(s.visit)), done: (s) => s.mode === 'flies', always: true, most: 9 },
    { id: 'moss', first: true, say: { mouse: 'It moves so little that it is turning green. Hold, and take some moss.', finger: 'It moves so little that it is turning green. Hold, and take some moss.', keys: 'It moves so little that it is turning green. Hold space, and take some moss.' }, when: (s) => s.mode === 'free' && s.visit?.kind === 'sloth' && s.holds(s.visit), while: (s) => s.mode !== 'free' || s.visit?.kind === 'sloth', done: (s, on) => on('moss') },
    { id: 'full', say: { mouse: 'Your ring is full. Let go and press again for a golden dash.', finger: 'Your ring is full. Lift your finger and press again for a golden dash.', keys: 'Your ring is full. Let go and press again for a golden dash.' }, when: (s) => s.gold && s.mode === 'flies', done: (s, on) => on('dash'), most: 7 },
    { id: 'nears', first: true, say: 'The big one likes to push. Swing out of its way.', when: (s, on) => on('rival', 'nears') },
    { id: 'row', say: 'One wreath after the other: the longer the row, the faster you fly.', when: (s) => s.mode === 'flies' && s.row >= 4, done: (s, on) => on('missed'), most: 5 },
    { id: 'golden', say: 'Three golden wreaths fill your ring.', when: (s) => s.mode === 'flies' && s.k > 4 && !s.gold && Boolean(s.wreaths[s.k + 1]?.gold) },
    { id: 'still', first: true, say: 'The sloth is still lifting its arm.', when: (s) => passes(s, 1) },
    { id: 'getting', first: true, say: 'The sloth is getting there.', when: (s) => passes(s, 2) },
    { id: 'wake', say: 'Stay right behind another bird and its wake pulls you along.', when: (s, on) => on('wake') },
    { id: 'gives', first: true, say: 'Far behind you the sloth has just given the signal.', when: (s) => s.done && s.guide.show > 1.6 && s.guide.show < 2.6, always: true },
    nesting('where the morning begins')[0],
  ],
}
