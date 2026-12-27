// The worlds of the day, in the order in which one leads to the next. What a world is made of stands in its own module, which is fetched when it is needed.
// name: on the first page. on: the button that leads there. from: the folder of its plants under assets/. files: what else than the first world's it needs from there; they come while the world before it is flown through. sound: the folder of what is to be heard only there. gives: the feathers (looks.js) for its first hundred. nest: what those we meet there give us for the nest (home.js).
const PLANTS = ['places.json', 'ways.json', 'air.bin', 'set.json', 'set.bin', 'set_deep.bin', 'set_seen.bin']
export const WORLDS = [
  { id: 'morning', name: 'Morning', on: 'Fly on into the morning', gives: 'violet', nest: ['silk', 'plume'], from: '', files: PLANTS, open: () => import('./worlds/morning.js') },
  { id: 'noon', name: 'Midday', on: 'Fly on into midday', gives: 'rainbow', nest: ['lichen'], from: 'noon/', files: [...PLANTS, 'frog.bin', 'frog.json', 'treefrog.bin', 'treefrog.json', 'basilisk.bin', 'basilisk.json'], sound: 'noon/sound/', open: () => import('./worlds/noon.js') },
  { id: 'evening', name: 'Evening', on: 'Fly on into the evening', gives: 'fire', nest: ['moss'], from: 'evening/', files: [...PLANTS, 'sky.jpg', 'sloth.bin', 'sloth.json'], sound: 'evening/sound/', open: () => import('./worlds/evening.js') },
  { id: 'night', name: 'Night', on: 'Fly on into the night', gives: 'moon', nest: ['fur', 'down'], from: 'night/', files: [...PLANTS, 'bat.bin', 'bat.json', 'family.bin', 'family.json', 'owl.bin', 'owl.json'], sound: 'night/sound/', open: () => import('./worlds/night.js') },
]
/** Not finished yet: only an address that names them (?world=) leads there. */
export const SOON = []
/** The one after it; after the last the day begins again. */
export const after = (id) => WORLDS[(WORLDS.findIndex((w) => w.id === id) + 1) % WORLDS.length]
/** Where the way has been so far: the first one, whatever follows on one that was flown through, and the one we are in, to which a link may have led (#evening). */
export const open = (store, here) => WORLDS.filter(({ id }, k) => k === 0 || id === here || store.of(id).runs || store.of(WORLDS[k - 1].id).runs)
