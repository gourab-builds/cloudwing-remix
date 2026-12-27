// What only midday sounds like (../ears.js has the rest): the creek, and the hidden pool where the fall rings from all sides; warm wind that carries us; the four singers, each on a note of its own, and the one that conducts them; the little ones that wake up; and very quick feet on water.
import { clamp } from '../maths.js'
import { tone } from '../sound.js'

/** The note of each singer, from left to right. */
const NOTES = [2, 4, 5, 7]
const over = ({ right, up, ahead }, near, least = 0) => { const far = Math.hypot(right, up, ahead); return { pan: clamp((1.15 * right) / (far + 4), -1, 1), gain: clamp(near / far, least, 1) } }

export const hears = {
  round: { forest: 'creek', valley: 'pool' }, voice: { name: 'drop', hz: 659.25 },

  listen(ears, { wind, v, rate, woken, sent, targets, mode }, at, dt) {
    const { sound } = ears; sound.place('gust', wind ? { right: 0, up: 0, ahead: 7 } : null, { rate, pitch: 0.75 + 0.35 * clamp((v ?? 0) / 110), gain: 0.4 + 0.7 * clamp((v ?? 0) / 110), dt })
    // those that are awake talk, near by from their cups, and at the pool all together
    ears.talk = (ears.talk ?? 1) - dt; if (ears.talk > 0) return
    ears.talk = 0.5 + 1.1 * ears.random(); if (ears.now.open > 0.5) { if (sent > 0 && mode !== 'dives') { sound.play('peep', { gain: 0.16 + 0.34 * ears.random(), pitch: 0.8 + 0.5 * ears.random(), pan: 1.7 * ears.random() - 0.85 }); ears.talk *= 0.55 } return }
    if (!woken?.size) return; const id = [...woken.keys()][Math.floor(ears.random() * woken.size)], t = targets.find((q) => q.id === id), { pan, gain } = over(at(t.mouth), 26); if (gain > 0.12) sound.play('peep', { pan, gain: 0.7 * gain, pitch: 0.92 + 0.2 * ears.random() })
  },

  happens(ears, e, story, at) {
    const { sound } = ears, small = 0.94 + 0.14 * ears.random(), there = (near = 60) => over(at(e.at), near, 0.2)
    switch (e.name) {
      case 'ride': if (e.what === 'takes') sound.play('lifts', { gain: 1.2 }); else sound.play('lifts', { gain: 0.5, pitch: 0.7 }); return true
      case 'brush': sound.play('leaf', { gain: 1, pitch: 0.8 }); sound.play('drip', { gain: 1, after: 0.05 }); return true
      // each frog has its note; a wrong answer is the same note, sung a little sadly
      case 'voice': { const { pan } = there(), pitch = tone(NOTES[e.k]) / 523.25; sound.play('voice', { pan, gain: e.why === 'sings' ? 1.7 : 2, pitch: e.why === 'wrong' ? 0.944 * pitch : pitch }); return true }
      case 'choir':
        if (e.what === 'wakes') sound.play('croak_1', { gain: 1.3, after: 0.8 })
        else if (e.what === 'right') for (const [k, after] of [[0, 0], [1, 0.07], [2, 0.14], [3, 0.21]]) sound.play('voice', { gain: 1.1, pitch: tone(NOTES[k] + 5) / 523.25, pan: -0.4 + 0.27 * k, after: 0.30 + after })
        else if (e.what === 'wrong') sound.play('croak_3', { gain: 1, after: 0.35 })
        else if (e.what === 'done') sound.play('croak_2', { gain: 1.4, after: 0.1 })
        return true
      case 'runner': { const { pan, gain } = there(90); if (e.what === 'runs') ears.feet = sound.play('patter', { pan, gain: 1.6 * gain }); else if (e.what === 'slips') { ears.feet?.stop(); sound.play('falls_in', { pan, gain: 1.4 * gain }) } else if (e.what === 'rests') sound.play('drip', { pan, gain }); return true }
      case 'woken': { const { pan } = there(); sound.play('pour', { pan, gain: 1.4 }); for (let k = 0; k < Math.min(e.n, 5); k++) sound.play('peep', { pan: clamp(pan + 0.8 * ears.random() - 0.4, -1, 1), gain: 0.9 + 0.3 * ears.random(), pitch: small + 0.16 * ears.random(), after: 0.35 + 0.17 * k }); return true }
      case 'plop': { const { pan, gain } = there(50); sound.play('drop_hit', { pan, gain: 0.4 * gain, pitch: 1.3 * small }); return true }
      // more of them than one can see; what one found out rings as in the morning
      case 'sent': if (e.why === 'found') return false; for (let k = 0; k < Math.min(e.n, 8); k++) sound.play('peep', { gain: 0.55, pitch: 0.85 + 0.45 * ears.random(), pan: 1.6 * ears.random() - 0.8, after: 0.5 + 0.09 * k }); return true
      case 'butterfly': sound.play('flap', { gain: 1.8 }); sound.play('flap', { gain: 1.3, after: 0.3 }); sound.play('success', { pitch: 0.9 }); return true
      // enough of them: the song of the four once more, and all the others with it
      case 'won': { const tune = [0, 1, 2, 3, 2, 3]; tune.forEach((k, i) => sound.play('voice', { gain: 1.7, pitch: tone(NOTES[k]) / 523.25, pan: -0.5 + 0.33 * k, after: 0.19 * i })); for (let k = 0; k < 22; k++) sound.play('peep', { gain: 0.7, pitch: 0.8 + 0.6 * ears.random(), pan: 1.8 * ears.random() - 0.9, after: 0.2 + 0.075 * k }); sound.play('success', { pitch: 0.6, after: 1.1 }); return true }
    }
    return false
  },
}
