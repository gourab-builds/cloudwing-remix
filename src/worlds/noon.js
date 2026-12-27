// Midday in the creek: up through a gorge on warm wind, past falls and stones, to a pool behind the last fall. Its banks are composed by tools/compose/noon.mjs.
import { Ahead } from '../leader.js'
import { SUN } from '../noon/bed.js'
import { Canopy } from '../noon/canopy.js'
import { Cups } from '../noon/cups.js'
import { Drops } from '../noon/drops.js'
import { hears } from '../noon/ears.js'
import { Frogs } from '../noon/frogs.js'
import { Keeper } from '../noon/keeper.js'
import { Log } from '../noon/log.js'
import { Lizard } from '../noon/runner.js'
import { Splashes } from '../noon/splash.js'
import { Spray } from '../noon/spray.js'
import { Creek } from '../noon/rules.js'
import { Stones } from '../noon/stones.js'
import { Water } from '../noon/water.js'
import { Wind } from '../noon/wind.js'
import { words } from '../noon/words.js'
import { Pair } from '../pair.js'
import { Snail } from '../snail.js'

export const world = {
  Story: Creek, words, hears,
  light: {
    sun: SUN, rgb: [1.0, 0.94, 0.80], strength: 8.8, up: [0.52, 0.60, 0.46], down: [0.17, 0.18, 0.085], along: [0.10, 0.09, 0.04], silver: [1.1, 1.2, 1.25], lamp: [0.95, 1.0, 0.92],
    far: [0.110, 0.150, 0.095], glow: [0.42, 0.40, 0.22], disc: [1.0, 0.88, 0.62], air: [0.016, 0.026, 0.021], beam: [2.0, 1.85, 1.25], mist: [0.062, 0.080, 0.066], gleam: [0.21, 0.20, 0.145], shaft: [1.0, 0.93, 0.70], haze: [1.0, 0.92, 0.70], clear: 0.7, moist: 0.3,
    within: { strength: 15, rgb: [1.0, 0.97, 0.92], up: [1.25, 1.44, 1.10], down: [0.41, 0.43, 0.20], lamp: [1.52, 1.60, 1.47], exposure: 0.5 },      // the sun stands above it, and its petals are nearly white
  },
  parts: [Canopy, Stones, Log, Water, Cups, Wind, Splashes, Frogs, Keeper, Lizard, Snail, Ahead, Pair, Spray, Drops],
}
