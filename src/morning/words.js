// What the morning says.
import { DIVE, LEAD, astray, nesting, seen } from '../words.js'

const last = (s, by) => (s.sent >= s.wish ? `They all came: ${s.sent} butterflies. ${DIVE[by]} to dive in.` : `${s.sent} of ${s.wish} came. ${DIVE[by]} to dive in, or turn back for more.`)
const alone = (s) => !s.stranger.faces      // face to face with the other bird nothing else is said

export const words = {
  title: 'Hummingbird', go: 'Play',
  lead: 'Follow the gold through the cloud forest. Every grain you bring to a flower becomes a butterfly. Send a hundred of them to the valley.',
  what: ['butterfly', 'butterflies'], end: 'valley', there: 'over the valley', send: 'send', came: 'they all came', all: 'The valley can hold no more.',
  onward: 'At midday the creek is silent. The frogs are too thirsty to sing.',
  /** What brings one to each of the goals. */
  tips: { 100: 'Fly along the gold and drink at every flower it leads to.', 150: 'Fill the ring with fifteen grains before you drink: that counts double.', 200: 'Look for flowers that gold rises from: each of them fills your ring at once.', 250: 'Catch the other bird three times, miss no encounter and drink only with a full ring.' },
  /** Where they came from, in this order. */
  from: { gold: 'for gold', found: (n) => `for ${n}`, chase: 'for catching the other bird', away: 'for getting away from the mantis', nest: 'from your nest' },
  encounters: [
    ['nectar', 'The nectar'], ['web', 'The spiderweb'], ['mirror', 'The mirror'], ['tunnel', 'The water tunnel'], ['pollen', 'The pollen explosion'],
    ['predator', 'The predator'], ['stranger', 'The other bird'], ['rain', 'The rain'], ['reveal', 'The valley'], ['butterfly', 'The butterfly'],
  ],
  moment: 1.2, caught: ['Caught', 'It gives up'],      // seconds: a name stands at least so long, and waits no longer (hud.js); what is said when we have caught the other bird, and the last time
  secrets: [['great_drop', 'The forest in a drop'], ['snail', 'The snail'], ['young', 'Your little ones']],      // nobody hears of these until they have found them
  /** Where to look for an encounter that was missed. */
  clues: {
    nectar: 'Drink from any flower.', web: 'Look for threads that shine between the first leaves.', mirror: 'Hang still in front of the big drop.', tunnel: 'Go between the two curtains of water.', pollen: 'Drink from the great red flower.',
    predator: 'One of the orchids is not a flower.', stranger: 'When the other bird darts aside, follow it with your eyes.', rain: 'Hang still while the drops do.', reveal: 'Leave the forest.', butterfly: 'Over the valley, wait until it opens its wings.',
  },
  /** Help, once each, and only while it is of use. when and done look at the rules and at what just happened; while: where this is no longer so the line goes, but may come back; first: it does not wait for another line to end; keep: when another line stands there it comes right after that, if it is still so. A line without done only tells something, and stands as long as it takes to read. */
  hints: [
    { id: 'last', first: true, say: last, when: (s) => s.bids, while: (s) => s.mode !== 'free' || s.visit?.id === 'last_flower', done: (s, on) => on('dive'), always: true },
    { id: 'gold', say: { mouse: 'Follow the gold. Click to zip to the flower it leads to.', finger: 'Follow the gold. Tap the flower it leads to.', keys: 'Follow the gold. Turn to the flower it leads to and press space.' }, ...LEAD },
    { id: 'gaze', first: true, say: { mouse: 'It darts aside. Follow it with your eyes.', finger: 'It darts aside. Drag to follow it.', keys: 'It darts aside. Follow it with the arrow keys.' }, when: (s) => s.stranger.wants, done: (s, on) => on('stranger', 'races') || on('stranger', 'gone'), most: 8 },
    { id: 'thief', first: true, say: 'It takes your gold. Zip to where it waits and catch it.', when: (s) => s.stranger.state === 'waits' && s.stranger.loot > 0, done: (s, on) => on('stranger', 'caught') || on('stranger', 'gone'), most: 8 },
    { id: 'drink', say: { mouse: 'Hold the button to drink. Your gold becomes butterflies.', finger: 'Press and hold to drink. Your gold becomes butterflies.', keys: 'Hold space to drink. Your gold becomes butterflies.' }, when: (s) => s.mode === 'free' && s.sips === 0 && s.visit?.drink && s.holds(s.visit) && s.bird.speed < 3, while: (s) => s.mode !== 'free' || Boolean(s.visit?.drink && s.holds(s.visit)), done: (s, on) => on('sip') || on('zip') && s.sips > 0 },
    { id: 'sent', keep: true, say: (s) => `They fly ahead to the valley. Send ${s.wish} in all.`, when: (s, on) => on('sent') && s.from.gold > 0, still: (s) => s.sent < s.wish },
    { id: 'enough', first: true, keep: true, always: true, say: (s) => `That makes ${s.wish}. Fly on, the valley is waiting.`, when: (s, on) => on('enough') && s.bird.at[2] > -900, while: alone },
    { id: 'full', say: 'Your ring is full. Drink at the next flower and it counts double.', when: (s) => s.gold, done: (s) => !s.gold, most: 6 },
    { id: 'lost', first: true, keep: true, say: 'That brushed off your gold. Carry it past drops, webs and claws.', when: (s, on) => on('lost') && !on('faint'), while: alone, still: (s) => !s.load },
    { id: 'mantis', first: true, say: 'That was a mantis, not a flower. Fly off as soon as it looks at you.', when: (s, on) => on('mantis', 'hit'), while: alone },
    { id: 'weak', first: true, say: 'You were too weak to fly on. Drink first.', when: (s) => s.weak && s.mode === 'free', done: (s) => !s.weak, always: true, most: 7 },
    { id: 'tank', say: 'The ring is your strength. Follow the gold to a flower and drink.', when: (s) => s.mode === 'free' && s.tank < 0.34, done: (s, on) => on('sip') || s.tank > 0.5, most: 6 },
    { id: 'rich', say: 'Gold rises from a flower. It fills your ring at once.', when: (s) => s.mode === 'free' && s.visit?.kind !== 'mirror' && s.sips > 0 && !s.gold && !s.stranger.here && [...s.rich].some((id) => seen(s, s.targets.find((t) => t.id === id), 105)), while: (s) => !s.goal || s.rich.has(s.goal.id), done: (s, on) => on('rich'), most: 5 },
    { id: 'rain', say: 'Time almost stands still. A broken ring means a drop is in your way.', when: (s) => s.slow >= 1 && s.mode === 'free', done: (s) => s.slow === 0, most: 6 },
    ...nesting(),
    { id: 'back', say: 'The valley lies the other way. The blue butterfly leads you there.', when: (s) => s.mode === 'free' && astray(s), done: (s) => !astray(s), always: true, most: 6 },
    { id: 'way', say: { mouse: 'The blue butterfly dances where the gold leads. Click it to follow.', finger: 'The blue butterfly dances where the gold leads. Tap it to follow.', keys: 'The blue butterfly dances where the gold leads. Look at it and press space.' }, when: (s) => s.mode === 'free' && Boolean(s.guide.sweep) && !s.stranger.here && !(s.guide.show < 3), done: (s, on) => on('follows'), most: 6 },
  ],
}
