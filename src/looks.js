// What we wear: the colours of our own feathers and of our beak. Emerald from the start, the others come from the worlds (worlds.js, gives), each for whoever brings its first hundred there, and stay.
// dress: the numbers of self.js and of our reflection (bird.js), in programs that are there already, so that a change costs nothing. uWarm, uArm: the long and the small feathers of the wings in their blur times this; uGlint, uGlow: a shaft in the light and with light behind it;
// uVane: light through a long feather when time slows; uTurn: how many nm the metal colours move, and the colour of our throat in nm; uMetal: a plain metal instead of them, and how much of it; uHorn: the colour of the beak and how much of it, uTip: where along the beak it ends (0 tip, 1 root); uBow: how much of a rainbow runs over the wing from the shoulder outwards (and over our face from the crown down), and over how many cm.
import { GOLD } from './gold.js'

export const LOOKS = [
  { id: 'emerald', name: 'Emerald', inks: ['#2c9a58', '#8edb84'],
    dress: { uWarm: [1.9, 1.5, 0.95], uArm: [0.50, 0.92, 0.62], uGlint: [0.09, 0.26, 0.10], uGlow: [0.44, 0.78, 0.30], uVane: [1, 1, 1], uTurn: [0, 690], uMetal: [0, 0, 0, 0], uHorn: [0, 0, 0, 0], uTip: [0, 0], uBow: [0, 1] } },
  { id: 'violet', name: 'Violet', inks: ['#6b3fd0', '#b48cf5'],
    dress: { uWarm: [2.4, 1.1, 4.6], uArm: [3.4, 0.22, 9.0], uGlint: [0.26, 0.08, 0.58], uGlow: [0.80, 0.42, 1.5], uVane: [0.86, 0.72, 1.5], uTurn: [-128, 500], uMetal: [0, 0, 0, 0], uHorn: [0, 0, 0, 0], uTip: [0, 0], uBow: [0, 1] } },
  { id: 'rainbow', name: 'Rainbow', inks: ['#e2483a', '#3f6fe0'],
    dress: { uWarm: [4.6, 3.8, 6.6], uArm: [6.4, 2.7, 13.0], uGlint: [0.50, 0.44, 0.62], uGlow: [1.4, 1.15, 1.6], uVane: [1.5, 1.6, 2.0], uTurn: [0, 592], uMetal: [0, 0, 0, 0], uHorn: [0.045, 0.25, 0.30, 0.85], uTip: [0.22, 0.50], uBow: [1, 6.6] } },
  { id: 'fire', name: 'Fire', inks: ['#c8401c', '#ffb23e'],
    dress: { uWarm: [5.4, 1.25, 0.42], uArm: [7.0, 0.62, 0.20], uGlint: [0.60, 0.20, 0.05], uGlow: [1.6, 0.66, 0.20], uVane: [1.7, 0.95, 0.55], uTurn: [92, 585], uMetal: [0, 0, 0, 0], uHorn: [0.52, 0.085, 0.045, 0.94], uTip: [0.24, 0.46], uBow: [0, 1] } },
  { id: 'moon', name: 'Moonlight', inks: ['#a9c4e6', '#f2f7ff'],
    dress: { uWarm: [5.0, 5.2, 9.0], uArm: [5.2, 2.6, 17.0], uGlint: [0.52, 0.64, 0.84], uGlow: [1.1, 1.25, 1.5], uVane: [1.5, 1.8, 2.7], uTurn: [-80, 440], uMetal: [0.62, 0.76, 1.0, 0.85], uHorn: [0.36, 0.38, 0.42, 0.7], uTip: [0.0, 0.5], uBow: [0, 1] } },
]
export const look = (id) => LOOKS.find((q) => q.id === id) ?? LOOKS[0]
/** Which of them are ours so far. */
export const ours = (worlds, store) => LOOKS.filter(({ id }, k) => k === 0 || store.data.looks.includes(id) || worlds.some((w) => w.gives === id && store.of(w.id).most >= GOLD.goals[0]))
