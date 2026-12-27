// Evening in the treetops: a race round the leaders of one giant tree, high above the clouds.
import { hears } from '../evening/ears.js'
import { Others } from '../evening/others.js'
import { Race } from '../evening/rules.js'
import { HOURS, Heaven } from '../evening/sky.js'
import { Sloth } from '../evening/sloth.js'
import { Swallows } from '../evening/swallows.js'
import { Treetops } from '../evening/treetops.js'
import { words } from '../evening/words.js'
import { Wreaths } from '../evening/wreaths.js'
import { Pair } from '../pair.js'
import { Snail } from '../snail.js'

export const world = { Story: Race, words, hears, own: 10, light: { ...HOURS[0].light, clear: 1, moist: 0.3, within: { strength: 6, rgb: [1.0, 0.42, 0.14], up: [0.14, 0.10, 0.15], down: [0.14, 0.08, 0.09], along: [0.09, 0.03, 0.01], lamp: [0.46, 0.32, 0.30] } }, parts: [Heaven, Treetops, Wreaths, Others, Sloth, Swallows, Snail, Pair] }
