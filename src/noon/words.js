// What midday says.
import { DIVE, LEAD, astray, nesting, seen } from '../words.js'

const last = (s, tap) => (s.sent >= s.wish ? `They are all awake: ${s.sent} frogs. ${DIVE[tap]} to dive in.` : `${s.sent} of ${s.wish} are awake. ${DIVE[tap]} to dive in, or turn back for more.`), by = (s, kind) => s.mode === 'free' && s.visit?.kind === kind

export const words = {
  title: 'The creek', go: 'Play',
  lead: 'It is midday, and the frogs are asleep in cups that have run dry. Bring them water, let the warm wind carry you, and wake a hundred of them.',
  what: ['frog', 'frogs'], end: 'hidden pool', there: 'at the hidden pool', send: 'wake', came: 'they are all awake', all: 'Nobody in the creek is asleep any more.',
  onward: 'High above the clouds three hummingbirds need a fourth for their race.',
  tips: { 100: 'Fly through the drops, and hold at every cup they lead to.', 150: 'Fill the ring with fifteen drops before you go to a cup: that counts double.', 200: 'Lean along with the drops in the wind, and sing both songs back.', 250: 'Touch no stone in the second wind, and go to a cup only with a full ring.' },
  from: { gold: 'for the water you brought', found: (n) => `for ${n}`, song: 'for singing along' },
  encounters: [
    ['nectar', 'The first cup'], ['feast', 'The flood'], ['wind', 'The warm wind'], ['rainbow', 'The rainbow'], ['sleeper', 'The green cushion'], ['song', 'The song of four'], ['basilisk', 'The water runner'],
    ['snail', 'The snail'], ['reveal', 'The hidden pool'], ['butterfly', 'The blue butterfly'],
  ],
  secrets: [['young', 'Your little ones']],
  clues: {
    nectar: 'Hold at any red cup.', feast: 'Bring a full ring to a cup.', wind: 'Fly to where petals drift by in rows.', rainbow: 'Beside the great fall, turn your back to the sun.', sleeper: 'Touch the green cushion on the bough.', song: 'Sing both songs back to the four frogs.', basilisk: 'In the second wind, look down at the water.',
    snail: 'It is always there before you, where nobody would look.', reveal: 'Fly through the last fall.', butterfly: 'At the hidden pool, wait until it opens its wings.',
  },
  hints: [
    { id: 'last', first: true, say: last, when: (s) => s.bids, while: (s) => s.mode !== 'free' || s.visit?.id === 'last_flower', done: (s, on) => on('dive'), always: true },
    { id: 'drops', say: { mouse: 'Clear drops lead to a red cup. Click it to zip there.', finger: 'Clear drops lead to a red cup. Tap it to zip there.', keys: 'Clear drops lead to a red cup. Turn to it and press space.' }, ...LEAD },
    { id: 'cup', say: { mouse: 'Hold the button. The water runs in and wakes them.', finger: 'Press and hold. The water runs in and wakes them.', keys: 'Hold space. The water runs in and wakes them.' }, when: (s) => by(s, 'cup') && s.sips === 0 && s.holds(s.visit) && s.bird.speed < 3, while: (s) => s.mode !== 'free' || Boolean(s.visit?.drink && s.holds(s.visit)), done: (s, on) => on('sip') || on('zip') && s.sips > 0 },
    { id: 'awake', keep: true, say: (s) => `They are awake. Wake ${s.wish} in all.`, when: (s, on) => on('sent') && s.from.gold > 0, still: (s) => s.sent < s.wish },
    { id: 'wind', first: true, say: { mouse: 'Warm wind carries you. Look to the side, and you lean there.', finger: 'Warm wind carries you. Drag to the side, and you lean there.', keys: 'Warm wind carries you. Lean with the arrow keys.' }, when: (s, on) => on('ride', 'takes'), done: (s, on) => on('ride', 'ends'), most: 5 },
    { id: 'stones', first: true, say: 'Stones ahead. Look past them.', when: (s) => s.wind?.id === 'wind1' },
    { id: 'runs', keep: true, say: 'It ran on the water until it was too slow.', when: (s, on) => on('runner', 'runs') },
    { id: 'cushion', first: true, say: { mouse: 'A green cushion? Hold the button and touch it gently.', finger: 'A green cushion? Press and hold to touch it gently.', keys: 'A green cushion? Hold space and touch it gently.' }, when: (s) => by(s, 'sleeper') && s.holds(s.visit), while: (s) => s.mode !== 'free' || s.visit?.kind === 'sleeper', done: (s, on) => on('choir', 'wakes') },
    { id: 'listen', first: true, say: 'Listen, and watch who sings.', when: (s, on) => on('choir', 'sings') && s.choir.round === 0, while: (s) => s.choir.on, done: (s, on) => on('choir', 'listens'), most: 6 },
    { id: 'answer', first: true, say: { mouse: 'Now you. Click the frogs in the same order.', finger: 'Now you. Tap the frogs in the same order.', keys: 'Now you. Turn to the frogs in the same order, and press space at each.' }, when: (s) => s.listens, while: (s) => s.listens, done: (s, on) => on('choir', 'right') || on('choir', 'wrong') },
    { id: 'again', first: true, keep: true, say: 'Not quite. They will sing it again.', when: (s, on) => on('choir', 'wrong'), still: (s) => s.choir.state === 'winces' || s.choir.singing, done: (s, on) => on('choir', 'listens'), most: 4 },
    { id: 'longer', first: true, say: 'Now one note more.', when: (s, on) => on('choir', 'sings') && s.choir.round === 1, done: (s, on) => on('choir', 'listens'), most: 4 },
    { id: 'enough', first: true, keep: true, always: true, say: (s) => `That makes ${s.wish}. Fly on, a pool is hidden behind the last fall.`, when: (s, on) => on('enough') && s.bird.at[2] > -900 },
    { id: 'feast', say: 'Your ring is full of water. In the next cup it counts double.', when: (s) => s.gold && s.mode !== 'flies' && !s.choir.on, while: (s) => !s.choir.on, done: (s) => !s.gold, most: 6 },
    { id: 'weak', first: true, say: 'You were too weak to fly on. Drink first.', when: (s) => s.weak && s.mode === 'free', done: (s) => !s.weak, always: true, most: 7 },
    { id: 'tank', say: 'The ring is your strength. Hold at a cup and drink.', when: (s) => s.mode === 'free' && s.tank < 0.34, done: (s, on) => on('sip') || s.tank > 0.5, most: 6 },
    { id: 'swarm', say: 'Drops hang around a cup. They fill your ring at once.', when: (s) => s.mode === 'free' && s.sips > 0 && !s.gold && [...s.rich].some((id) => seen(s, s.targets.find((t) => t.id === id), 130)), while: (s) => !s.goal || s.rich.has(s.goal.id), done: (s, on) => on('rich'), most: 5 },
    nesting('where the morning begins')[0],
    { id: 'back', say: 'The pool lies the other way, up the creek.', when: (s) => s.mode === 'free' && astray(s), done: (s) => !astray(s), always: true, most: 6 },
    { id: 'morpho', say: { mouse: 'The blue butterfly waits where the drops lead. Click it to follow.', finger: 'The blue butterfly waits where the drops lead. Tap it to follow.', keys: 'The blue butterfly waits where the drops lead. Look at it and press space.' }, when: (s) => s.mode === 'free' && Boolean(s.guide.sweep) && !(s.guide.show < 3), done: (s, on) => on('follows'), most: 6 },
  ],
}
