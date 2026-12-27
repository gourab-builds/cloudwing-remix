// What only the night sounds like (../ears.js has the rest): crickets that fall silent while the owl looks, so that we hear our own heart; her voice and her wings; the calls of the lost bat; and the bells, each with a note of its own.
import { clamp } from '../maths.js'
import { tone } from '../sound.js'

/** Up the scale and always a step back: whoever lights one bell after the other plays a tune. */
const TUNE = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7]
/** Something that calls from over there. near: from so many cm it is as loud as it was made. */
const over = ({ right, up, ahead }, near, least = 0.25) => { const far = Math.hypot(right, up, ahead); return { pan: clamp((1.15 * right) / (far + 4), -1, 1), gain: clamp(near / far, least, 1) } }
const bell = (sound, k, { gain = 1, ...how } = {}) => sound.play('lantern', { pitch: tone(TUNE[k % 12]) / 392, gain, ...how })

export const hears = {
  round: { forest: 'night', valley: 'clearing', heart: 'heart' }, voice: { name: 'spark', hz: 523.25 },

  /** As long as it is lost, the little one calls, and who comes near hears from where. */
  listen(ears, { pup, hush }, at, dt) {
    ears.calls = (ears.calls ?? 1.5) - dt; if (ears.calls > 0) return
    ears.calls = 1.9 + 2.4 * ears.random(); if (pup.state !== 'lost' || hush > 0.3) return
    const { pan, gain } = over(at(pup.at), 45, 0); if (gain > 0.12) ears.sound.play('squeak', { pan, gain: 1.6 * gain })
  },

  happens(ears, e, story, at) {
    const { sound } = ears, small = 1 + 0.08 * (ears.random() - 0.5), her = () => over(at(e.at), 260)
    switch (e.name) {
      case 'owl':
        if (e.what === 'hoots') { const { pan, gain } = her(); sound.play('hoot', { pan, gain: 0.7 * gain }) }
        else if (e.what === 'turns') sound.play('turn', { gain: 1.3 })
        else if (e.what === 'stares') sound.play('clack', { ...her(), gain: 1.5 })
        else if (e.what === 'caught') sound.play('swoop')
        else if (e.what === 'struck') { sound.play('zip', { gain: 0.6, pitch: 0.75 }); sound.play('leaf', { gain: 0.9, pitch: 0.8, after: 0.06 }) }
        else if (e.what === 'leaves') { const { pan, gain } = her(); sound.play('swoop', { pan, gain: 0.22 * gain, pitch: 0.8 }) }
        else if (e.what === 'winks') { const { pan, gain } = her(), h = sound.play('hoot', { pan, gain: 0.5 * gain, pitch: 1.12, after: 1.3 }); h?.stop(sound.ctx.currentTime + 1.46) }      // a single small hoo
        return true
      case 'pup':
        if (e.what === 'aboard') { sound.play('squeak_2', { gain: 1.4 }); sound.play('touch', { gain: 0.6 }) }
        else if (e.what === 'home') sound.play('family', { gain: 1.8, after: 0.15 })
        else sound.play('squeak_3', { gain: 1.7 })
        return true
      case 'zip': if (story.rides && ears.random() < 0.3) sound.play('squeak', { gain: 0.7, pitch: 1.1 * small, after: 0.12 }); return false      // it likes that
      case 'lit': bell(sound, e.k, { gain: 1.5, after: 0.12 }); return true
      // the fireflies settle in the bell; what one found out rings as in the morning
      case 'sent': if (e.why === 'found') return false; for (let k = 0; k < Math.min(e.n, 9); k++) sound.note(8 + Math.floor(5 * ears.random()), { gain: 0.55, pan: 1.2 * ears.random() - 0.6, after: 0.2 + 0.055 * k }); return true
      // enough of them: all the bells that were lit ring once more, one after the other
      case 'won': { const n = Math.min(story.lit.size, 14); for (let k = 0; k < n; k++) bell(sound, k, { gain: 0.6 + (0.6 * k) / n, pan: (k % 2 ? 0.6 : -0.6) * (1 - k / n), after: 0.17 * k }); sound.play('success', { pitch: 0.6, after: 0.17 * n }); return true }
    }
    return false
  },
}
