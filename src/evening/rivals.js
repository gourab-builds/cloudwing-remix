// The three others in the race. Each flies our way on a lane of its own, and each has a weakness that lets us get by. Without a picture, like all rules.
import { forward } from '../flight.js'
import { add, clamp, distance, lerp, mix, scale, smooth, toward } from '../maths.js'

export const RIVALS = [
  { id: 'sabrewing', long: 14, speed: 161, slack: [0, 150, 420], lane: [-13, 1], waits: 3.4, stand: [36, -17, 3], home: [-29, -7, 47] },      // big, violet and rude: whoever flies beside it is pushed
  { id: 'snowcap', long: 6.5, speed: 220, hurries: 1.5, slack: [80, 460, 1050], lane: [13, 5], waits: 4.9, stand: [30, 12, 8], home: [-17, -10, 30] },         // the smallest and the quickest, but it cannot pass by every flower
  { id: 'fiery', long: 11, speed: 186, hurries: 4, slack: [40, 320, 760], lane: [1, 14], waits: 6.2, stand: [54, -4, 19], home: [-23, -15, 38] },           // loops for the audience
]
// speed: cm a second. hurries: after so many seconds behind us it comes after us. waits: seconds until it has had enough of the sloth. stand: where it hangs at the start, [s, right, up]. home: where it hangs at the end, before the last flower: how far to the side and up from where we look, in degrees, and how many cm away. slack, in cm: from the first on whoever is ahead of us takes it easier, from the second on much easier, and at the last it hardly gets on: the big one stays where there is somebody to push
export const RIVAL = {
  sips: 1.5, thirsty: [620, 980],                       // seconds at a flower, and cm until the next one
  loops: 0.85, vain: [520, 900], wide: 12,              // the same for a loop, and its radius
  reach: [34, 46], shoves: 0.6, rude: [4.5, 16], off: 9,      // so near we have to be along the way and beside it to be pushed, how long it tries, seconds until it tries again (whoever got out of its way has annoyed it, whoever was pushed is left alone for a good while), cm at which it hits
  threatens: 0.7, shows: [26, 13], sneaks: 12,          // but first it shows itself: for so many seconds, so far ahead of us and beside our way; and from farther behind it does not come at all
  behind: 40, sprints: 190, past: 110, tempted: 20, fair: [1500, 1000],      // whoever leads is chased: cm behind us that are too many for it, how much faster than we it flies then, until it is so far ahead, and how soon after that it cannot help itself. So long before the end it starts no more, and there it lets go: the better flight wins
  startled: 0.25,                                       // seconds after we have left before one that still waits follows
}

/** One of the three. s: how far along the course it is; at: where. */
export class Rival {
  constructor(kind, course, wreaths) {
    Object.assign(this, kind, { course, wreaths, state: 'waits', t: 0, s: kind.stand[0], v: 0, off: [kind.stand[1], kind.stand[2]], to: [...kind.lane], next: Infinity, calm: 2, age: 0, leads: true, bored: 0, sprint: false, beside: 1 }); this.at = this.where(); this.way = [0, 0, -1]
  }
  go(state) { this.state = state; this.t = 0 }
  /** From its lane, or from the loop it is in. */
  where() {
    if (this.state === 'loops') { const a = clamp(this.t / RIVAL.loops) * 2 * Math.PI, f = this.course.frame(this.s); return add(this.course.beside(this.s, [this.off[0], this.off[1] + RIVAL.wide * (1 - Math.cos(a))]), scale(f.way, RIVAL.wide * Math.sin(a))) }
    return this.course.beside(this.s, this.off)
  }
  /** How much slower or quicker it flies so that it stays a race. */
  gap(ahead) { const [a, b, c] = this.slack; return ahead > 0 ? 1 - 0.14 * smooth(a, b, ahead) - 0.62 * smooth(b, c, ahead) : 1 + 0.09 * smooth(60, 420, -ahead) }

  /** us: { s, off, at, flown: seconds since we left, or null, clock, last: where we hang at the end, half: half of what we see across, as an angle }. Gives what it does, as words. */
  step(dt, us, random) {
    const some = ([a, b]) => lerp(a, b, random()), was = this.at, told = []; this.t += dt; this.age += dt
    if (this.state === 'home') { const [across, up, far] = this.home, { at, yaw, pitch } = us.last, k = (Math.PI / 180) * Math.min(1, us.half / 0.644), home = add(at, scale(forward(yaw + across * k, pitch + up * k), far)); this.at = mix(this.at, add(home, [1.2 * Math.sin(this.age * 1.3), 1.0 * Math.sin(this.age * 1.9 + this.long), 0.8 * Math.sin(this.age * 1.1)]), toward(2.6, dt)); this.v = distance(was, this.at) / Math.max(dt, 1e-6); return told }
    if (this.state === 'waits') {
      const k = this.age * (1.1 + 0.2 * this.long / 10); this.off = [this.stand[1] + 1.4 * Math.sin(k * 1.3), this.stand[2] + 1.0 * Math.sin(k * 1.9 + this.long)]; this.at = this.where()
      if (us.clock > this.waits || (us.flown !== null && us.flown > RIVAL.startled * (1 + this.long / 14))) { this.go('flies'); this.v = 90; this.next = this.s + some(this.id === 'snowcap' ? RIVAL.thirsty : RIVAL.vain); told.push(us.flown === null ? 'tires' : 'follows') }
      return told
    }
    const ahead = this.s - us.s, near = Math.abs(ahead) < RIVAL.reach[0] && Math.hypot(this.off[0] - us.off[0], this.off[1] - us.off[1]) < RIVAL.reach[1]
    let want = this.speed * this.gap(ahead), rate = 3
    this.calm -= dt
    if (this.state === 'flies' && this.s > this.next) {
      if (this.id === 'snowcap') { const w = this.wreaths.find((q) => q.s > this.s + 12); this.next = Infinity; if (w) this.sip = w }
      if (this.id === 'fiery') { this.go('loops'); told.push('loops') }
    }
    if (this.sip && this.state === 'flies' && this.s > this.sip.s - 16) { this.go('sips'); told.push('sips') }
    if (this.state === 'flies' && this.id === 'sabrewing' && near && ahead > -RIVAL.sneaks && this.calm < 0 && us.flown !== null) { this.beside = Math.sign(this.off[0] - us.off[0]) || 1; this.go('threatens'); told.push('nears') }
    if (this.hurries && this.state === 'flies' && us.flown !== null) {      // nobody is to race alone: by turns the small one and the vain one shoot past, and then do what they cannot help doing
      const left = this.course.end - us.s, [starts, ends] = RIVAL.fair
      if (!this.sprint) { this.bored = ahead < -RIVAL.behind && left > starts ? this.bored + dt : 0; this.sprint = this.bored > this.hurries }
      else if (ahead > RIVAL.past || left < ends) { this.sprint = false; this.bored = 0; if (ahead > 0) this.next = this.s + RIVAL.tempted }
      if (this.sprint) { want = Math.max(want, us.v + RIVAL.sprints); rate = 5 }
    }
    switch (this.state) {
      case 'flies': if (random() < dt / 1.7) this.to = [clamp(this.lane[0] + 16 * (random() - 0.5), -20, 20), clamp(this.lane[1] + 12 * (random() - 0.5), -8, 18)]; break
      case 'sips': want = 0; rate = 14; this.to = [this.sip.lane[0] + 0.9 * this.sip.r, this.sip.lane[1]]; if (this.t > RIVAL.sips) { this.sip = null; this.next = this.s + some(RIVAL.thirsty); this.v = 60; this.go('flies') } break
      case 'loops': want *= 0.42; rate = 8; if (this.t > RIVAL.loops) { this.next = this.s + some(RIVAL.vain); this.go('flies') } break
      case 'threatens': { const [before, beside] = RIVAL.shows; this.to = [us.off[0] + beside * this.beside, us.off[1] + 3]; want = us.v + 3 * clamp(us.s + before - this.s, -30, 30); rate = 9; if (this.t > RIVAL.threatens) this.go('shoves'); break }
      case 'shoves': {      // it comes over to us: whoever does not get out of the way is pushed
        this.to = us.off; want = us.v + 5 * clamp(us.s - this.s, -30, 30); rate = 14
        const hit = distance(this.at, us.at) < RIVAL.off; if (hit) told.push('shoves'); else if (this.t > RIVAL.shoves) told.push('misses')
        if (hit || this.t > RIVAL.shoves) { this.calm = RIVAL.rude[hit ? 1 : 0]; this.to = [this.lane[0], this.lane[1]]; this.go('flies') } break
      }
    }
    this.v += (want - this.v) * toward(rate, dt); this.s += Math.max(0, this.v) * dt; this.off = this.off.map((v, k) => v + (this.to[k] - v) * toward(this.state === 'shoves' || this.state === 'threatens' ? 6 : 1.8, dt)); this.at = this.where()
    if (this.s >= this.course.end) { this.go('home'); told.push('home') }
    return told
  }
}
