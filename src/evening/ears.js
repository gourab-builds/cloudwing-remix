// What only the evening sounds like (../ears.js has the rest): cicadas and wind, the wings of the three others as they go by, a marimba that climbs with every wreath of a row, and swallows, more and more of them.
import { clamp } from '../maths.js'
import { SLOTH } from './rules.js'

const HUM = { sabrewing: [0.74, 1.5], snowcap: [1.34, 0.9], fiery: [1, 1.1] }      // how high and how loud their wings are
const HEARD = 280                                                                 // cm: from so near
/** Up the scale for as long as a row begins, then a tune that goes round up there. */
const climbs = (row) => (row <= 8 ? row + 1 : 9 + [0, 2, 1, 3, 2, 4, 1, 3][(row - 9) % 8])
const over = ({ right, up, ahead }, near) => { const far = Math.hypot(right, up, ahead); return { pan: clamp((1.15 * right) / (far + 4), -1, 1), gain: clamp(near / far, 0, 1) } }

export const hears = {
  round: { forest: 'canopy', valley: 'above' }, voice: { name: 'marimba', hz: 392 },

  listen(ears, { rivals, rate, yawn, places: { sloth } }, at, dt) {
    const { sound } = ears
    for (const r of rivals) { const p = at(r.at), [pitch, gain] = HUM[r.id]; sound.place(r.id, Math.hypot(p.right, p.up, p.ahead) < HEARD ? p : null, { name: 'other', rate, pitch, gain, dt }) }
    // the sloth, at the start and whenever we come by: it does its best
    const was = ears.yawns ?? 0; ears.yawns = yawn; if (was > 0 || !(yawn > 0)) return
    const { pan, gain } = over(at((sloth ?? SLOTH).at), 60); if (gain > 0.2) sound.play('yawn', { pan, gain: 0.9 * gain, pitch: 0.95 + 0.1 * ears.random() })
  },

  happens(ears, e) {
    const { sound } = ears, wide = () => 1.5 * ears.random() - 0.75, birds = (n, gain, apart) => { for (let k = 0; k < n; k++) sound.play('twitter', { gain: gain * (0.6 + 0.4 * ears.random()), pitch: 0.92 + 0.26 * ears.random(), pan: wide(), after: apart * (k + 0.6 * ears.random()) }) }, notes = (list, gain = 1.6, after = 0) => list.forEach((k, i) => sound.note(k, { gain, after: after + 0.09 * i }))
    switch (e.name) {
      case 'wreath': sound.play('wreath', { gain: 1.1, pitch: 0.94 + 0.12 * ears.random() }); sound.note(climbs(e.row), { gain: 1.9, after: 0.02 }); return true
      case 'missed': sound.play('marimba', { gain: 0.8, pitch: 0.5 }); return true
      case 'brush': sound.play('leaf', { gain: 1.1, pitch: 0.8 }); return true
      case 'dash': sound.play('dash', { gain: 1.2 }); return true
      case 'round': notes([5, 7, 9]); return true
      case 'rank': if (e.n < e.was) notes([9, 10], 1.3); return true
      case 'passes': sound.play('chirp_2', { at: e.who }); return true
      case 'rival': { const call = { tires: ['chirp_1', 0.8], nears: ['chirp_2', 1.2], loops: ['chirp_3', 0.9], sips: ['sip', 1] }[e.what]; if (call) sound.play(call[0], { gain: call[1], at: e.who }); if (e.what === 'shoves') { sound.play('zip', { gain: 0.7, pitch: 0.7 }); sound.play('leaf', { gain: 0.8, pitch: 0.8, after: 0.04 }) } return true }
      case 'moss': sound.play('touch', { gain: 0.8 }); sound.play('leaf', { gain: 0.5, pitch: 1.3 }); return true
      case 'finish': notes([[5, 7, 9, 10, 12, 14], [5, 7, 9, 12], [5, 7, 10], [5, 7]][e.n - 1], 2.1, 0.1); birds(14, 1.2, 0.07); return true
      // each brings swallows along; what one found out rings as in the morning
      case 'sent': if (e.why === 'found') return false; birds(Math.min(e.n, 6), 1, 0.07); return true
      case 'butterfly': birds(18, 1.1, 0.09); sound.play('success', { pitch: 0.6 }); sound.play('success', { pitch: 0.9, after: 0.3 }); return true
      case 'won': birds(24, 1.1, 0.06); for (const [pitch, after] of [[0.6, 0], [0.9, 0.2], [1.2, 0.45]]) sound.play('success', { pitch, after }); return true
    }
    return false
  },
}
