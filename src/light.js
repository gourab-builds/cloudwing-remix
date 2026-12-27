// The light of a world, as numbers. All worlds share the shaders of the first; what is different between morning and night are the values below, which become uniforms.
import * as THREE from 'three'
import { lerp } from './maths.js'

/** The film's own light. A world names only what it wants otherwise. */
export const MORNING = {
  sun: [-0.467894, 0.469472, -0.748785],                                    // the way to the light, for the moon as well; one long
  rgb: [1.0, 0.80, 0.54], strength: 7,                                      // its colour, and how bright it falls on a sheet that faces it
  last: [8 / 7, 1],                                                         // how much more of it falls on the last leaves before the valley, which in the film have a sun of their own, and in a world with dusk how much of the light from all sides
  beside: [0.42, 0.85],                                                     // how much of it there is where its picture ends: in the forest, and beyond the last leaves
  up: [0.280, 0.283, 0.148], down: [0.130, 0.105, 0.033], along: [0.05, 0.02, 0.0],      // light from all sides on a surface that faces up, down, and towards the sun
  silver: [1, 1, 1],                                                        // the gaps in the canopy that wet leaves near us mirror
  lamp: [0.86, 1.0, 0.92],                                                  // the soft light that travels with us
  far: [0.0413, 0.0335, 0.0104], glow: [0.1948, 0.1447, 0.0495],            // what stands behind the last leaf, and the brightness round the sun there
  disc: [1.0, 0.73, 0.38],                                                  // the sun itself and its halo
  air: [0.00828, 0.02208, 0.01196], beam: [2.3184, 1.3910, 0.3478],         // clear air: what it gathers from all sides, and from the sun
  mist: [0.031, 0.043, 0.025], gleam: [0.180, 0.133, 0.065],                // mist: the same
  shaft: [1.0, 0.76, 0.35],                                                 // the shafts of light laid by hand
  clear: 0,                                                                 // how clearly one sees what lies beyond the forest before one has left it: not at all in the thick of it, wholly up in the treetops
  haze: [1.0, 0.76, 0.42],                                                  // what stands round the sun when we look through water
  moist: 1,                                                                 // how wet the plants are: up in the wind they have dried by the evening
  kept: 0.55,                                                               // how much of the sun a blossom that a world has dyed keeps in the shade
  dusk: 0,                                                                  // how much of the colour of things an eye loses in the dark: moonlight is too weak to see it by, what is lit from near keeps it
  wing: [3, 2.52, 1.8],                                                     // the light of its own that our wings have
  meadow: { rgb: [2.2282, 1.78256, 1.203228], low: [0.10, 0.12, 0.05], high: [0.34, 0.42, 0.46] },      // the open field at the end
  within: null,                                                             // what of all this is otherwise inside of the first flower and of the last, where nothing but petals says which hour it is; exposure: so many stops brighter
}

const NAMES = { rgb: 'uSunRgb', last: 'uLast', beside: 'uBeside', up: 'uSkyUp', down: 'uSkyDown', along: 'uSkyAlong', silver: 'uSilver', lamp: 'uLampRgb', far: 'uFar', glow: 'uFarGlow', disc: 'uDisc', air: 'uAirRgb', beam: 'uBeam', mist: 'uMistRgb', gleam: 'uMistSun', shaft: 'uShaftRgb', haze: 'uHaze', wing: 'uWingRgb' }
const vector = (v) => ({ value: v.length === 2 ? new THREE.Vector2(...v) : new THREE.Vector3(...v) })

/** The whole table of a world that names only what is different there. */
export const table = (light = {}) => ({ ...MORNING, ...light, meadow: { ...MORNING.meadow, ...light.meadow } })

/** The uniforms of a light. Each world has its own, so that one can be made ready while another is being drawn. own: what they are out in the forest. */
export function shine(light) {
  const l = table(light), lit = { uSun: { value: new THREE.Vector3(...l.sun) }, uSunE: { value: l.strength }, uClear: { value: l.clear }, uKept: { value: l.kept }, uMoist: { value: l.moist }, uDusk: { value: l.dusk }, ...Object.fromEntries(Object.entries(NAMES).map(([k, n]) => [n, vector(l[k])])), uField: vector(l.meadow.rgb), uFieldLow: vector(l.meadow.low), uFieldHigh: vector(l.meadow.high) }
  for (const u of Object.values(lit)) u.own = u.value.clone?.() ?? u.value
  return lit
}
const uniforms = ({ strength, ...light }) => [...(strength === undefined ? [] : [['uSunE', strength]]), ...Object.entries(light).filter(([k]) => NAMES[k]).map(([k, v]) => [NAMES[k], v])]
/** Other numbers for a world that is there already: where the sun sinks while one flies. */
export function bathe(lit, light) { for (const [name, v] of uniforms(light)) { const u = lit[name]; if (Array.isArray(v)) u.value.copy(u.own.fromArray(v)); else u.value = u.own = v } }
/** Inside of a flower. share: how much of the light in there (within) we are in, 0 to 1. */
export function indoors(lit, within, share) { for (const [name, v] of uniforms(within)) { const u = lit[name]; if (Array.isArray(v)) u.value.fromArray(v).lerp(u.own, 1 - share); else u.value = lerp(u.own, v, share) } }
/** How bright the sun of a world is beside the film's, red, green and blue: for light that the film set by hand. */
export const besides = ({ uSunRgb: { own: rgb }, uSunE: { own: e } }) => MORNING.rgb.map((v, k) => (rgb.getComponent(k) * e) / (v * MORNING.strength))
