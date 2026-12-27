// Morning in the cloud forest: the world of the film. Its light is the one all shaders were made for (light.js).
import { Beads } from '../beads.js'
import { OtherBird } from '../bird.js'
import { Butterflies } from '../butterflies.js'
import { Drops } from '../drops.js'
import { Dust } from '../dust.js'
import { Cascade } from '../falls.js'
import { Blooms } from '../flowers.js'
import { Predator } from '../mantis.js'
import { Nest } from '../nest.js'
import { Silk } from '../silk.js'
import { Pair } from '../pair.js'
import { Snail } from '../snail.js'
import { Trail } from '../trail.js'
import { Valley } from '../valley.js'
import { words } from '../morning/words.js'

export const world = { words, parts: [Blooms, OtherBird, Predator, Drops, Silk, Cascade, Beads, Valley, Butterflies, Snail, Nest, Pair, Dust, Trail] }
