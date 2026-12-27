// Night in the garden of the white bells: the moon stands where the sun of the morning stood. The garden is composed by tools/compose/night.mjs.
import { Bats } from '../night/bats.js'
import { Clearing } from '../night/clearing.js'
import { hears } from '../night/ears.js'
import { Fireflies } from '../night/fireflies.js'
import { Lanterns } from '../night/lanterns.js'
import { Moth } from '../night/moth.js'
import { Mushrooms } from '../night/mushrooms.js'
import { Owl } from '../night/owl.js'
import { Night } from '../night/rules.js'
import { words } from '../night/words.js'
import { Pair } from '../pair.js'
import { Snail } from '../snail.js'

export const world = {
  Story: Night, words, hears,
  light: {
    sun: [-0.467894, 0.469472, -0.748785], rgb: [0.62, 0.80, 1.0], strength: 6.5, last: [0.8, 1.4], beside: [0.30, 0.8], kept: 0.05, dusk: 0.6,
    up: [0.105, 0.165, 0.256], down: [0.050, 0.080, 0.125], along: [0.15, 0.25, 0.39], silver: [0.16, 0.22, 0.32], lamp: [0.05, 0.07, 0.11], wing: [0.16, 0.24, 0.42],
    far: [0.012, 0.022, 0.038], glow: [0.060, 0.100, 0.170], disc: [0.03, 0.045, 0.07],
    air: [0.0016, 0.0034, 0.0064], beam: [0.82, 1.19, 1.75], mist: [0.010, 0.018, 0.032], gleam: [0.125, 0.185, 0.28], shaft: [0.19, 0.28, 0.44], haze: [0.10, 0.16, 0.26],
    meadow: { rgb: [0.105, 0.150, 0.235], low: [0.004, 0.007, 0.012], high: [0.016, 0.026, 0.046] },
  },
  parts: [Clearing, Bats, Owl, Moth, Snail, Pair, Lanterns, Fireflies, Mushrooms],
}
