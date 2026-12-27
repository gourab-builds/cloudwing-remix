// What the night says.
import { DIVE, LEAD, astray, nesting, seen } from '../words.js'

const last = (s, by) => (s.sent >= s.wish ? `They are all home: ${s.sent} fireflies. ${DIVE[by]} to dive in.` : `${s.sent} of ${s.wish} are home. ${DIVE[by]} to dive in, or turn back for more.`), pup = (s) => s.targets.find((t) => t.kind === 'pup' && s.holds(t))

export const words = {
  title: 'Night garden', go: 'Play',
  lead: 'The fireflies are lost in the dark. Fly through them and they come along. Bring a hundred of them home to the white bells.',
  what: ['firefly', 'fireflies'], end: 'clearing', there: 'in the clearing', send: 'bring home', came: 'they are all home', all: 'The garden is as bright as it can be.',
  onward: 'Soon the sun comes up, and gold hangs in the forest again.',
  tips: { 100: 'Fly where they blink, and hold at every bell they lead to.', 150: 'Fill the ring with fifteen before you go into a bell: that counts double.', 200: 'Look for bells that fireflies dance around: each of them fills your ring at once.', 250: 'Slip past the owl, bring the little bat home and go to a bell only with a full ring.' },
  from: { gold: 'that you carried', found: (n) => `for ${n}`, away: 'for slipping past the owl', pup: 'for the little bat' },
  encounters: [
    ['nectar', 'The first lantern'], ['feast', 'The great lantern'], ['hollow', 'The glowing mushrooms'], ['owl', 'The owl'], ['pup', 'The lost bat'],
    ['tent', 'The leaf tent'], ['wink', 'The wink'], ['snail', 'The snail'], ['reveal', 'The clearing'], ['butterfly', 'The white moth'],
  ],
  secrets: [['young', 'Your little ones']],
  clues: {
    nectar: 'Hold at any white bell.', feast: 'Bring a full ring to a bell.', hollow: 'Hang still before the fallen trunk.', owl: 'Hold still while she looks at you.', pup: 'Listen for a squeak behind the owl.',
    tent: 'Carry the little bat to the great folded leaf.', wink: 'Hold still once more where the owl sits last.', snail: 'It is always there before you, where nobody would look.', reveal: 'Leave the garden.', butterfly: 'In the clearing, wait until it opens its wings.',
  },
  hints: [
    { id: 'last', first: true, say: last, when: (s) => s.bids, while: (s) => s.mode !== 'free' || s.visit?.id === 'last_flower', done: (s, on) => on('dive'), always: true },
    { id: 'blink', say: { mouse: 'Follow the blinking lights. Click to zip to the bell they lead to.', finger: 'Follow the blinking lights. Tap the bell they lead to.', keys: 'Follow the blinking lights. Turn to the bell and press space.' }, ...LEAD },
    { id: 'hoots', first: true, say: 'Hold still while the owl looks at you.', when: (s, on) => on('owl', 'hoots'), done: (s, on) => on('owl', 'back') || on('owl', 'stares') || on('owl', 'struck'), most: 9 },
    { id: 'stares', first: true, say: 'She has seen something move. Keep perfectly still.', when: (s, on) => on('owl', 'stares'), done: (s, on) => on('owl', 'back') || on('owl', 'struck'), most: 5 },
    { id: 'struck', first: true, say: 'She saw you fly. Wait until she turns her head away.', when: (s, on) => on('owl', 'struck') },
    { id: 'lantern', say: { mouse: 'Hold the button. They move in and light the bell.', finger: 'Press and hold. They move in and light the bell.', keys: 'Hold space. They move in and light the bell.' }, when: (s) => s.mode === 'free' && s.sips === 0 && s.visit?.kind === 'bell' && s.holds(s.visit) && s.bird.speed < 3, while: (s) => s.mode !== 'free' || Boolean(s.visit?.drink && s.holds(s.visit)), done: (s, on) => on('sip') || on('zip') && s.sips > 0 },
    { id: 'home', keep: true, say: (s) => `They are home. Bring home ${s.wish} in all.`, when: (s, on) => on('sent') && s.from.gold > 0, still: (s) => s.sent < s.wish },
    { id: 'pup', first: true, say: { mouse: 'A little bat has lost its family. Hold, and it climbs onto your beak.', finger: 'A little bat has lost its family. Hold, and it climbs onto your beak.', keys: 'A little bat has lost its family. Hold space, and it climbs on.' }, when: (s) => s.mode === 'free' && s.visit?.kind === 'pup' && s.holds(s.visit), while: (s) => s.mode !== 'free' || s.visit?.kind === 'pup', done: (s, on) => on('pup', 'aboard') },
    { id: 'rides', first: true, say: 'Carry it to the great folded leaf.', when: (s) => s.rides && s.mode === 'free' && !s.owl.awake && !['winks', 'swoops'].includes(s.owl.state), done: (s) => !s.rides, most: 5 },
    { id: 'falls', first: true, say: 'The little one fell off. It squeaks under the next leaf.', when: (s, on) => on('pup', 'falls'), done: (s, on) => on('pup', 'aboard'), most: 6 },
    { id: 'tent', first: true, say: { mouse: 'Its family. Hold, and they move over.', finger: 'Its family. Hold, and they move over.', keys: 'Its family. Hold space, and they move over.' }, when: (s) => s.mode === 'free' && s.visit?.kind === 'tent' && s.rides, while: (s) => s.mode !== 'free' || s.visit?.kind === 'tent', done: (s, on) => on('pup', 'home') },
    { id: 'gap', say: 'There is a gap between them. Somebody is missing.', when: (s) => s.mode === 'free' && s.visit?.kind === 'tent' && s.pup.state === 'lost' },
    { id: 'enough', first: true, keep: true, always: true, say: (s) => `That makes ${s.wish}. Fly on, the moon is waiting.`, when: (s, on) => on('enough') && s.bird.at[2] > -900 },
    { id: 'feast', say: 'Your ring is full. In the next bell it counts double.', when: (s) => s.mode === 'free' && s.gold && !s.rides, done: (s) => !s.gold, most: 6 },
    { id: 'weak', first: true, say: 'You were too weak to fly on. Drink first.', when: (s) => s.weak && s.mode === 'free', done: (s) => !s.weak, always: true, most: 7 },
    { id: 'tank', say: 'The ring is your strength. Hold at a bell and drink.', when: (s) => s.mode === 'free' && s.tank < 0.34 && !s.rides, done: (s, on) => on('sip') || s.tank > 0.5, most: 6 },
    { id: 'swarm', say: 'Fireflies dance around a bell. They fill your ring at once.', when: (s) => s.mode === 'free' && s.sips > 0 && !s.gold && [...s.rich].some((id) => seen(s, s.targets.find((t) => t.id === id), 130)), while: (s) => !s.goal || s.rich.has(s.goal.id), done: (s, on) => on('rich'), most: 5 },
    { id: 'squeak', say: 'Somebody squeaks under a leaf.', when: (s) => { const t = pup(s); return s.mode === 'free' && Boolean(t) && s.visit !== t && seen(s, t, 130) }, done: (s) => s.rides, most: 5 },
    nesting('where the morning begins')[0],
    { id: 'back', say: 'The clearing lies the other way. The white moth leads you there.', when: (s) => s.mode === 'free' && astray(s), done: (s) => !astray(s), always: true, most: 6 },
    { id: 'moth', say: { mouse: 'The white moth waits where the lights lead. Click it to follow.', finger: 'The white moth waits where the lights lead. Tap it to follow.', keys: 'The white moth waits where the lights lead. Look at it and press space.' }, when: (s) => s.mode === 'free' && Boolean(s.guide.sweep) && !(s.guide.show < 3), done: (s, on) => on('follows'), most: 6 },
  ],
}
