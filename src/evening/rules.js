// The evening as rules: a race through the treetops. Here we do not go from place to place but fly on for as long as the button is held, and steer by looking. Three times round the two great trunks, through wreaths of blossom: each brings swallows along, more of them the more we
// fly through in a row, and makes us a little faster. Three other hummingbirds are in it, and a sloth gives the start, or would like to. Without a picture or a sound, like story.js.
import { nobody } from '../encounters.js'
import { anglesTo, wrap } from '../flight.js'
import { GOLD } from '../gold.js'
import { GIFTS, gets } from '../home.js'
import { add, clamp, distance, dot, lerp, mix, scale, smooth, sub, toward, unit } from '../maths.js'
import { Story } from '../story.js'
import { pose } from '../targets.js'
import { Course, wreaths } from './course.js'
import { RIVALS, Rival } from './rivals.js'

export const RACE = {
  kick: 165,                              // cm a second: a press throws us forward like that,
  speed: 126, more: 20,                   // so fast we fly on, and so much faster for each step of the row,
  rush: 1.2, dash: 330,                   // seconds of the golden dash, and how fast it is
  wake: [48, 13, 32],                     // cm behind another one and beside its way in which its wake pulls us along, and how much faster
  let: 0.3, brakes: 11,                   // so long after letting go we glide on, then we stop dead
  turns: 7,                               // how fast our way follows our eyes
  steps: [1, 3, 8, 16],                   // so many wreaths in a row for each step: a wreath brings as many swallows as we have steps
  helps: [0.55, 1.9], pull: 0.42,         // how fast our head turns by itself to where the way goes on, while we steer and while we do not; and how far a wreath that we nearly look at draws us in.
  carried: [6, 0.9, 2.4],                 // The same in a dash, in which we are carried through all of them, and how much wider they are then
  finds: [1.2, 2.4],                      // how fast it turns at least while the next wreath hangs outside the picture, on a wide one and on a narrow one, which loses it sooner; not against a hand that turns away from it
  slip: 3,                                // whoever misses a wreath keeps this part of the row
  leash: 74, back: 150,                    // cm from the middle of the way at which it begins to draw us back, and how far before the next wreath we may go back
  prizes: [40, 20, 10, 0],                // swallows for the place in which we leave the leaves,
  past: 3,                                // and for each of the three when we get by for the first time
  drinks: 0.10, tires: 1 / 34, rests: 0.08,      // of a tank: what a wreath gives, what a second costs, and what always remains
}
export const SLOTH = { at: [30, 31, -46], out: [-0.42, -0.30, 0.86], along: [0.811, 0, 0.583], lifts: 95, holds: 1.3, yawns: [1.1, 15, 3.2] }      // the moss on its shoulder; along: which way it hangs on its limb, tail to head; seconds it takes to lift its arm; when it yawns first, how often, and how long that takes

const FAR = [0, 1e6, 1e6], ASIDE = 0.16
/** Nobody has to lead the way here. At the end of it the swallows draw a picture into the sky, and until it stands there nothing asks for a press. */
class Flock {
  constructor(home) { this.home = home; this.at = FAR; this.open = 0; this.sweep = null; this.blue = false }
  leave() {}
  step(dt, at, eye, dir, stop, { real = dt } = {}) { if (!eye || eye[2] > -932) return []; const was = this.show ?? 0; this.show = was + real; return was <= 1.3 && this.show > 1.3 ? ['opens'] : [] }
}

export class Race extends Story {
  constructor(places, air, more) { super(places, air, more) }
  spots() {
    const { at, out } = this.places.sloth ?? SLOTH, way = unit(out); this.course = new Course()
    return [{ id: 'sloth', kind: 'sloth', hero: true, mouth: at, out: way, size: 6, sips: 1, takes: SLOTH.holds, hover: pose(add(at, scale(way, 29)), add(at, scale(SLOTH.along, 8.5))), drink: pose(add(at, scale(way, 4.6)), at) }]
  }
  cast() {
    const { course, random } = this; this.wreaths = wreaths(course, random); this.s = 0; this.k = 0; this.lap = 0; this.row = 0; this.best = 0; this.v = 0; this.dir = [0, 0, -1]; this.loose = 0; this.rush = 0; this.flown = null; this.rank = 4; this.done = false; this.passed = new Set(); this.off = [0, 0]; this.quiet = 0; this.brushed = 0; this.wake = 0
    return { ...nobody(this.places.path), rivals: RIVALS.map((r) => new Rival(r, course, this.wreaths)) }
  }
  leader() { return new Flock(this.perch) }
  /** The last view looks a little further to the left on a wide picture than elsewhere: the great flower and our beak would cover what the swallows draw. */
  get half() { return super.half }
  set half(v) { if (v === this.wide) return; super.half = v; this.final.hover.yaw -= ASIDE * smooth(0.46, 0.58, v) }
  get gilds() { return { stretches: [], shows: () => false } }
  /** Up here gold is for a dash: no flower takes it. */
  get pays() { return 0 }

  /** Who is tired is slower here, but nobody faints: up here there is nothing to drink. After the race nothing costs any strength. */
  spend(share) { if (this.done) return; super.spend(share); this.tank = Math.max(this.tank, RACE.rests) }

  get grips() { return this.running && !this.done ? (this.flown === null ? true : 'any') : super.grips }
  /** How many steps the row of wreaths has come to. */
  get level() { return RACE.steps.filter((n) => this.row >= n).length }
  /** Where the sloth's arm is: 0 it hangs down, 1 it is up. It gives the start when we are long gone. */
  get arm() { return clamp(this.clock / SLOTH.lifts) ** 0.85 }
  /** How far it is with a yawn, 0 to 1; 0 when it does not. */
  get yawn() { const [first, every, long] = SLOTH.yawns, t = this.clock - first; return t > 0 && t % every < long ? (t % every) / long : 0 }
  beyond() { return { rank: this.rank, row: this.best } }

  // ---------------------------------------------------------------- flying
  free(dt, own, input) {
    if (this.done) return super.free(dt, own, input)
    this.hovers(own, input.look, input.drift); this.tether(own); if (this.visit && !this.stays(this.visit)) this.visit = null
    const dir = input.aim ?? (this.want > 0 && this.meant ? unit(sub(this.meant.at, this.bird.at)) : this.bird.ahead); this.aimAt(dir)
    if (this.want > 0 && !this.busy) this.press(dir)
  }
  press(dir) {
    if (this.waits) { this.want = 0; this.busy = true; return }      // a press was a dash a moment ago: whoever still presses is not to miss what the swallows draw
    if (this.done || this.mark) return super.press(dir)
    this.want = 0; this.busy = true; this.visit = null; this.dir = unit(mix(dir, this.dir, 0.1)); this.v = RACE.kick; this.loose = 0; this.quiet = 0; this.zips++; if (this.flown === null) { this.flown = 0; this.tell('off') }
    this.enter('flies'); this.tell('zip', { cm: 90, seconds: 0.3 })
  }
  /** On and on, for as long as the button is held. Our way follows our eyes; a wreath that we nearly look at draws us in, and if we do not steer our head turns by itself to where the way goes on. */
  flies(dt, own, { look, aim, held }) {
    const b = this.bird, { course, air } = this, w = this.meantfor(this.wreaths[this.k]), goal = w && distance(w.at, b.at) > 34 ? w.at : (this.wreaths[this.k + 1]?.at ?? course.at(this.s + 90)), way = anglesTo(b.at, goal)
    this.loose = held ? 0 : this.loose + own; this.rush = Math.max(0, this.rush - own); this.brushed = Math.max(0, this.brushed - own)
    if (this.want > 0 && !this.busy) { this.want = 0; this.busy = true; if (this.gold) this.dash() }
    this.quiet = Math.hypot(...look) > 0.0004 || aim ? 0 : this.quiet + own
    let turn = [...look]; if (aim) { const [yaw, pitch] = anglesTo([0, 0, 0], aim); turn = [turn[0] + wrap(yaw - b.yaw) * toward(2.4, own), turn[1] + (pitch - b.pitch) * toward(2.4, own)] }      // a finger, or a pointer that is free: we turn to where it is
    const miss = wrap(way[0] - b.yaw), lost = look[0] * Math.sign(miss) < -0.1 * dt ? 0 : smooth(0.8, 1.2, Math.abs(miss) / this.half), finds = lost * lerp(...RACE.finds, smooth(0.64, 0.46, this.half))
    const [quick, draw] = RACE.carried, help = toward(this.rush ? quick : Math.max(finds, lerp(...RACE.helps, clamp((this.quiet - 0.15) / 0.5))), own); turn = [turn[0] + miss * help, turn[1] + (way[1] - b.pitch) * help]
    const eyes = aim ?? b.ahead, to = w && unit(sub(w.at, b.at)), near = to ? clamp((dot(eyes, to) - 0.72) / 0.24) : 0, want = to ? unit(mix(eyes, to, this.rush ? draw : RACE.pull * near)) : eyes
    this.dir = unit(mix(this.dir, want, toward(this.rush ? 2 * RACE.turns : RACE.turns, own)))
    const stops = this.loose > RACE.let, top = stops ? 0 : this.rush ? RACE.dash : (RACE.speed + RACE.more * this.level + RACE.wake[2] * this.wake) * (this.tank > 0.12 ? 1 : 0.72)
    this.v += (top - this.v) * toward(stops ? RACE.brakes : top > this.v ? 3.2 : 1.6, own); const from = [...b.at]
    b.update(own, { turn, go: scale(this.dir, this.v) }); b.pitch = clamp(b.pitch, -1.1, 1.1)
    const clear = air.clear(b.at); if (clear < 4) { b.at = add(b.at, scale(air.out(b.at), (4 - clear) * toward(18, own))); if (clear < 1.6 && !this.brushed && !this.rush) { this.brushed = 0.7; this.v *= 0.62; this.row = Math.floor(this.row / RACE.slip); this.lose('leaves'); this.tell('brush', { at: [...b.at] }) } }
    this.tether(own); this.spend(own * RACE.tires)
    this.along(from, b.at)
    if (this.done) return this.zip(this.pose(this.final), null, this.final)
    if (stops && this.v < 24) { b.v = [0, 0, 0]; b.since = 0; b.over = 0.5; this.enter('free'); this.tell('arrive', { target: null }) }
  }
  /** Which of two that hang beside each other we go for: the one that is nearer to where we look. */
  meantfor(w) { if (!w?.gold) return w; const { at, ahead } = this.bird, off = (p) => dot(unit(sub(p, at)), ahead); return off(w.gold.at) > off(w.at) ? w.gold : w }
  /** The golden dash: it takes all the gold there is on the ring. */
  dash() { const n = this.load; this.load = 0; this.fast = false; this.rush = RACE.rush; this.tell('dash', { n }); this.find('dash') }

  /** Where on the way we are. Whoever turns round gets back to a good piece before the next wreath and no further: otherwise our head would lead us to it while the way still held us where we had flown back to. */
  whereabouts(at) { const { course } = this; return Math.max(course.near(at, this.s), (this.wreaths[this.k]?.s ?? course.end) - RACE.back) }
  /** The way draws us back. */
  tether(own) { const b = this.bird; this.s = this.whereabouts(b.at); const out = sub(b.at, this.course.at(this.s)), far = Math.hypot(...out), { leash } = RACE; if (far > leash) b.at = sub(b.at, scale(out, ((far - leash) / far) * toward(5, own))); b.at = this.air.inside(b.at) }

  /** Which wreaths we have flown through on this piece of the way, and which we have missed. */
  along(a, b) {
    const { course } = this; this.s = this.whereabouts(b); if (course.lap(this.s) > this.lap && this.lap < course.laps - 1) this.tell('round', { n: ++this.lap + 1 })
    const f = course.frame(this.s), o = sub(b, f.at); this.off = [dot(o, f.side), dot(o, f.up)]
    for (let w; (w = this.wreaths[this.k]);) {
      const from = dot(sub(a, w.at), w.out), to = dot(sub(b, w.at), w.out), near = distance(b, w.at) < 70, u = from < 0 && to >= 0 && near ? from / (from - to) : null, at = u === null ? null : mix(a, b, u), wide = this.rush ? RACE.carried[2] : 1, gold = at && w.gold && distance(at, w.gold.at) < w.gold.r * wide, off = at ? distance(at, w.at) : Infinity
      if (gold || off < w.r * wide) this.through(w, gold); else if (u !== null || this.s > w.s + 16) this.slips(w); else break      // past it on the outside is past it: nobody is to circle round one that is missed
      this.k++
    }
    if (this.s >= course.end && !this.done) this.arrives()
  }
  through(w, golden) {
    this.row++; this.best = Math.max(this.best, this.row); this.tank = Math.min(1, this.tank + RACE.drinks); const n = this.level; const { at } = golden ? w.gold : w; this.tell('wreath', { k: w.k, at, row: this.row, n, golden }); this.send(n, at, 'gold'); this.find('nectar'); if (this.row === 15) this.find('chain')
    if (golden && !this.gold) for (let i = 0; i < GOLD.row; i++) this.pick(at)
  }
  slips(w) { this.tell('missed', { k: w.k, at: w.at, row: this.row }); this.row = Math.floor(this.row / RACE.slip) }
  /** Out through the last leaves: our place is what it is. */
  arrives() { const n = this.rank = 1 + this.rivals.filter((r) => r.state === 'home').length, prize = RACE.prizes[n - 1]; this.done = true; this.tell('finish', { n }); if (prize) this.send(prize, this.bird.at, 'rank'); if (n === 1) this.find('win') }

  // ---------------------------------------------------------------- the others
  take(t) { if (t.kind !== 'sloth') return super.take(t); this.find('moss'); this.tell('moss', { at: t.mouth }); if (GIFTS.includes('moss')) gets(this, 'moss') }
  holds(t) { return t.kind === 'sloth' ? this.left.get(t.id) > 0 : super.holds(t) }
  invites(t) { return t.kind === 'sloth' || super.invites(t) }
  /** We hang before the last flower, which waits until the swallows have drawn. Nobody flies to it in the race, and whoever has drifted away from it after that may fly back at any time. */
  get waits() { return this.done && this.visit === this.final && !this.bids }
  beckons(t) { return (t !== this.final || (this.done && !this.waits)) && super.beckons(t) }
  bring(t) { if (t.kind !== 'sloth') super.bring(t) }
  lay() { return null }
  lead() { return null }
  get lure() { return null }
  get sights() { return [...super.sights, ['slow', (this.places.sloth ?? SLOTH).at, 170]] }

  surroundings(dt, own) {
    super.surroundings(dt, own); this.progress = Math.max(0, Math.min(1, this.s / this.course.end)) * (this.places.path.length - 1)
    if (this.flown !== null) this.flown += own
  }
  meets(dt, own) {
    const { bird: b } = this, us = { s: this.s, off: this.off, at: b.at, v: this.v, clock: this.clock, flown: this.flown, last: this.final.hover, half: this.half }
    for (const r of this.rivals) for (const what of r.step(own, us, this.random)) {
      this.tell('rival', { who: r.id, what, at: r.at })
      if (what === 'shoves' && this.mode === 'flies') { const f = this.course.frame(this.s), side = Math.sign(this.off[0] - r.off[0]) || 1; b.at = add(b.at, scale(f.side, side * 3)); this.dir = unit(add(this.dir, scale(f.side, side * 0.9))); this.v *= 0.72; this.lose('shove'); this.find('shove') }
      if (what === 'misses' && this.mode === 'flies') this.find('shove')
    }
    if (this.done || this.flown === null) return
    for (const r of this.rivals) { const by = r.s - this.s; if (Math.abs(by) > 9 || r.state === 'home') r.leads = r.state === 'home' || by > 0 }      // who flies beside us is where they were
    const now = 1 + this.rivals.filter((r) => r.leads).length; if (now !== this.rank) this.tell('rank', { n: now, was: this.rank }); this.rank = now
    for (const r of this.rivals) if (r.state !== 'waits' && this.s > r.s + 6 && this.flown > 1.5 && !this.passed.has(r.id)) { this.passed.add(r.id); this.send(RACE.past, r.at, 'past'); this.tell('passes', { who: r.id, at: r.at }); if (r.state === 'sips') this.find('sip') }
    const [far, side] = RACE.wake, before = this.mode === 'flies' && this.rivals.some((r) => r.v > 60 && r.s - this.s > 6 && r.s - this.s < far && Math.hypot(r.off[0] - this.off[0], r.off[1] - this.off[1]) < side), was = this.wake; this.wake += ((before ? 1 : 0) - this.wake) * toward(before ? 3 : 1.6, own); if (was < 0.5 && this.wake >= 0.5) this.tell('wake')
    const show = this.rivals.find((r) => r.state === 'loops'); if (show && distance(show.course.beside(show.s, [show.off[0], show.off[1] + 12]), b.at) < 13) this.find('loop')
  }
  stares() { return this.mode === 'free' && this.visit?.kind === 'sloth' ? [distance(this.bird.at, this.visit.mouth), 0.01, 9] : this.done && this.mode === 'free' ? [900, 0.0002, 2.5] : null }      // and in the end on what the swallows draw into the sky
}
