// Midday as rules: up a creek that lies in the heat. The frogs in the bromeliads have gone to sleep, because their cups have run dry; clear drops hang in the air where gold hung, and every drop we bring into a cup wakes one of them. Three things are here and nowhere else: warm wind that takes us
// along, in which we only lean to one side or the other; four frogs that sing us something, and want to hear it back; and a lizard that runs over the water. Without a picture or a sound, like story.js.
import { nobody } from '../encounters.js'
import { anglesTo, wrap } from '../flight.js'
import { open, worth } from '../gold.js'
import { gets } from '../home.js'
import { add, clamp, distance, dot, lerp, scale, sub, toward, unit } from '../maths.js'
import { Story } from '../story.js'
import { MUST, cradle, pose } from '../targets.js'
import { KNOCKS, RUNNER, SUN, WINDS, level } from './bed.js'

export const RIDE = {
  takes: 62, grows: 1.5,      // cm a second at which the wind takes hold of us, and how soon it is as fast as it gets
  leans: 0.40, sways: 4.2,    // radians beside its way that we look to be at its edge, and how fast we get there
  turns: [0.9, 3.4],          // how fast our head turns by itself to where it blows, while we look round and while we do not
  near: 7,                    // cm: so close a drop comes along
  lets: 46,                   // cm before its end from which on it lets go of us
  brushed: 0.55,              // what is left of our speed when we brush against something
}
/** The rainbow stands in the spray of the great fall, away from the sun, and only for whoever is near it: which way, how far beside that it is still in the picture, for how many seconds. */
export const BOW = { over: [100, 0, -225], near: 115, way: unit([-SUN[0], -0.02, -SUN[2]]), wide: Math.cos(0.62), takes: 0.35 }
export const SONG = {
  notes: [3, 4], gives: [5, 10],      // so many notes has each song, and so many frogs wake when it is right
  wakes: 1.9, first: 0.5, each: 0.56, // seconds until the conductor is awake; before the first note; from one note to the next
  waits: 8, cheers: 1.3, winces: 1.0, // so long they wait for an answer before they sing it once more; so long they are glad, or sorry
}

/** So long we look at those that come out of a cup: from its first drop on, for each of them, at most; how long we look at the conductor before the present, and from then on. start: so long the first view is ours, before our head finds the first drops; they hang below it. */
export const LOOKS = { first: 0.55, each: 0.17, most: 1.7, glad: 0.35, gift: 1.35, start: 1.3 }

/** Four frogs and the one that conducts them. It sleeps until somebody wakes it; then they sing, a song of three notes and one of four, and wait for our answer. After two mistakes a song has one note less. */
export class Choir {
  constructor(voices) { this.voices = voices; this.round = 0; this.missed = 0; this.idle = 0; this.tune = []; this.k = 0; this.sang = Array(voices.length).fill(-9); this.clock = 0; this.go(voices.length ? 'sleeps' : 'done') }
  go(state) { this.state = state; this.t = 0 }
  /** Is something going on for which one stays? */
  get on() { return !['sleeps', 'done', 'waits'].includes(this.state) }
  /** One of them sings, or the last note still rings. */
  get singing() { return this.state === 'sings' || this.state === 'rings' }
  /** Our turn begins with the last note, not with the pause after it: whoever is quick answers at once. */
  get ours() { return this.state === 'listens' || this.state === 'rings' }
  /** Who sang last. */
  get latest() { return this.sang.reduce((a, t, k, all) => (t > all[a] ? k : a), 1) }
  /** Whoever has made two mistakes, or let them wait, sees whose turn it is. */
  get hint() { return this.state === 'listens' && (this.missed > 1 || this.idle > 0) ? this.tune[this.k] : -1 }
  /** They do not hold us for ever. */
  get lets() { return this.missed > 1 || this.idle > 1 }
  wake() { this.go('wakes') }
  /** A song in which no frog sings twice in a row. */
  deal(random) { const n = SONG.notes[this.round] - (this.missed > 1 ? 1 : 0), tune = []; while (tune.length < n) { const k = Math.min(this.voices.length - 1, Math.floor(random() * this.voices.length)); if (k !== tune.at(-1)) tune.push(k) } this.tune = tune }
  sings(k, why) { this.sang[k] = this.clock; return { name: 'voice', k, at: this.voices[k].at, why } }
  /** here: we are with them. */
  step(dt, here, random) {
    this.t += dt; this.clock += dt; const { t, state } = this, out = [], tell = (what) => out.push({ name: 'choir', what, n: this.round })
    if (!here && this.on && state !== 'cheers') { this.go('waits'); return out }      // a song that was right stays right, even for whoever flies off at once
    switch (state) {
      case 'waits': if (here) { this.go('sings'); this.k = 0; if (!this.tune.length) this.deal(random); tell('sings') } break
      case 'wakes': if (t > SONG.wakes) { this.deal(random); this.go('sings'); this.k = 0; tell('sings') } break
      case 'sings': if (t > SONG.first + this.k * SONG.each) { out.push(this.sings(this.tune[this.k++], 'sings')); if (this.k === this.tune.length) { this.go('rings'); this.k = 0 } } break
      case 'rings': if (t > SONG.each) { this.go('listens'); tell('listens') } break
      case 'listens': if (t > SONG.waits) { this.idle++; this.go('sings'); this.k = 0; tell('sings') } break
      case 'cheers': if (t > SONG.cheers) { if (++this.round >= SONG.notes.length) { this.go('done'); tell('done') } else { this.missed = this.idle = 0; this.deal(random); if (!here) { this.go('waits'); break } this.go('sings'); this.k = 0; tell('sings') } } break
      case 'winces': if (t > SONG.winces) { if (this.missed === 2) this.deal(random); this.go('sings'); this.k = 0; tell('sings') } break
    }
    return out
  }
  /** We sing back what the frog k sings. */
  answers(k) {
    if (!this.ours) return []
    const out = []; if (this.state === 'rings') { this.go('listens'); out.push({ name: 'choir', what: 'listens', n: this.round }) }
    if (k !== this.tune[this.k]) { this.missed++; out.push(this.sings(k, 'wrong'), { name: 'choir', what: 'wrong', n: this.round }); this.go('winces'); return out }
    out.push(this.sings(k, 'answers')); this.t = 0; if (++this.k === this.tune.length) { this.go('cheers'); out.push({ name: 'choir', what: 'right', n: this.round }) } return out
  }
}

/** The lizard that runs over the water. It sits in the sun until the wind brings us, runs before us as fast as it can, and falls in. */
export class Runner {
  constructor(line = WINDS[1].line) { this.line = line; this.s = RUNNER.from; this.v = 0; this.seen = 0; this.go('sits') }
  go(state) { this.state = state; this.t = 0 }
  /** Where it is, on the water or in it, and which way it looks. */
  get at() { const p = this.line.beside(this.s, [RUNNER.side, 0]); return [p[0], level(p[2]) + (this.state === 'sits' ? 6 : this.state === 'rests' ? 3 : 0), p[2]] }
  get way() { const { way } = this.line.frame(this.s); return unit([way[0], 0, way[2]]) }
  /** ride: how far we are along its wind, or null when we are not in it. */
  step(dt, ride) {
    this.t += dt
    switch (this.state) {
      case 'sits': if (ride !== null && ride > this.s - 70) { this.go('runs'); return ['runs'] } return []
      case 'runs': { const want = ride === null ? 90 : clamp(140 + 3 * (ride + RUNNER.dash - this.s), 70, 190); this.v += (want - this.v) * toward(5, dt); this.s += this.v * dt; if (this.s > RUNNER.to) { this.go('slips'); return ['slips'] } return [] }
      case 'slips': this.v *= 1 - toward(6, dt); this.s += this.v * dt; if (this.t > RUNNER.sinks) this.go('swims'); return []
      case 'swims': this.s += (RUNNER.rests - this.s) * Math.min(1, dt / Math.max(dt, RUNNER.swims - this.t)); if (this.t > RUNNER.swims) { this.go('rests'); return ['rests'] } return []
    }
    return []
  }
}

/** The drops in a wind: a thread that winds about its middle, so that whoever leans along with it gets them all. */
export function thread({ line, drops, sways: [wide, turns] }, random) {
  const from = random() * 2 * Math.PI, side = random() < 0.5 ? 1 : -1
  return Array.from({ length: drops }, (_, k) => { const u = k / (drops - 1), s = lerp(58, line.length - 62, u), a = from + side * 2 * Math.PI * turns * u, off = [wide * Math.cos(a), 0.72 * wide * Math.sin(a)]; return { s, off, at: line.beside(s, off), taken: false } })
}

export class Creek extends Story {
  spots() {
    const { path, open: free = [], sleeper, choir = [] } = this.places
    return [
      cradle(),
      ...WINDS.map(({ id, line }, k) => { const at = line.at(0), end = line.length, [yaw, pitch] = anglesTo(at, line.at(40)), [y1, p1] = anglesTo(line.at(end - 24), line.at(end)); return { id, kind: 'wind', k, hero: true, mouth: line.at(26), out: scale(line.frame(26).way, -1), size: 9, sips: 0, hover: { at, yaw, pitch }, drink: null, after: { at: line.at(end), yaw: y1, pitch: 0.3 * p1 }, pull: MUST } }),
      ...(sleeper ? [{ id: 'sleeper', kind: 'sleeper', hero: true, mouth: sleeper.at, out: sleeper.out, size: 5, sips: 1, takes: 0.8, hover: pose(sleeper.eye, sleeper.look), drink: pose(add(sleeper.at, scale(sleeper.out, 4.4)), sleeper.at), pull: MUST }] : []),
      ...choir.map(({ at, out }, k) => ({ id: `voice${k}`, kind: 'voice', k, mouth: at, out, size: 5.5, sips: 0, hover: pose(add(at, scale(out, 14)), at), drink: null, pull: -40 })),
      ...open(free, path),
    ]
  }
  cast() {
    const { path, choir = [] } = this.places; this.woken = new Map(); this.wind = null; this.s = 0; this.v = 0; this.off = [0, 0]; this.quiet = 0; this.brushed = 0; this.bow = 0; this.rode = -9; this.knocked = 0; this.threads = WINDS.map((w) => thread(w, this.random)); this.leapt = null
    const seat = this.targets.find((t) => t.kind === 'sleeper'); if (seat) this.faces(seat, 'look')
    return { ...nobody(path), choir: new Choir(choir), runner: new Runner() }
  }
  /** Where we look from the conductor's green seat: at it, until it is awake, then at the four that sing. */
  faces(t, what) { const { sleeper } = this.places; t.hover = pose(sleeper.eye, sleeper[what]) }
  get gilds() { return { stretches: [[-20, -170], [-420, -580]], shows: () => true } }
  /** Whose beak is full is led to a cup, not into a wind, where nothing more can be held, nor to a place where there is only air. When no cup is near, on as ever. To the four that sing nobody is led: one hears them from where the one that conducts them sits. */
  onward(from) { if (this.gold) { this.laden = true; const way = super.onward(from); this.laden = false; if (way) return way } return super.onward(from) }
  beckons(t) { return t.kind !== 'voice' && !(this.laden && (t.kind === 'wind' || t.kind === 'air')) && super.beckons(t) }

  // ---------------------------------------------------------------- what is worth a look
  leaves(dt, own, input) { super.leaves(dt, own, input); if (this.mode === 'free') this.turnsTo(null, LOOKS.start) }
  /** Who has just woken somebody backs out straight and sees them come out of their cup; only then our head follows the drops to where they lead. */
  leave(t) {
    if (t.kind === 'sleeper' && this.choir.on) { const { calm } = this; this.calm = true; super.leave(t); this.calm = calm; return }      // now we look at the four who sing, wherever the drops would lead
    const woken = this.woken.get(t.id), age = woken ? this.world - woken.since : 9; if (this.calm || age > LOOKS.most) return super.leave(t)
    this.calm = true; super.leave(t); this.calm = false; this.turnsTo(null, Math.max(0.45, Math.min(LOOKS.most, LOOKS.first + LOOKS.each * woken.n) - age), t.hover)
  }

  // ---------------------------------------------------------------- the wind
  zipping(dt, own, input) { super.zipping(dt, own, input); if (this.mode === 'free' && this.visit?.kind === 'wind') this.rides(this.visit) }
  /** The wind takes hold of us. */
  rides(t) { const w = WINDS[t.k]; this.wind = { ...w, target: t, drops: this.threads[t.k] }; this.been.add(t.id); this.s = 0; this.v = RIDE.takes; this.off = [0, 0]; this.quiet = 1; this.knocked = 0; this.rows = []; this.mark = null; this.visit = null; this.enter('flies'); this.tell('ride', { what: 'takes', k: t.k }); this.find('wind') }
  /** It carries us on, and we lean to where we look. */
  flies(dt, own, { look, aim }) {
    const { line, r, speed, drops, id } = this.wind, b = this.bird, ends = line.length - this.s, here = line.frame(this.s), [yaw, pitch] = anglesTo(here.at, line.at(this.s + 34)); this.brushed = Math.max(0, this.brushed - own)
    this.quiet = Math.hypot(...look) > 0.0004 || aim ? 0 : this.quiet + own
    const help = toward(lerp(...RIDE.turns, clamp((this.quiet - 0.15) / 0.5)), own), turned = line.frame(this.s + this.v * own), carried = wrap(Math.atan2(turned.way[0], -turned.way[2]) - Math.atan2(here.way[0], -here.way[2]))      // where the way bends our head goes with it
    const turn = [look[0] + carried + wrap(yaw - b.yaw) * help, look[1] + (pitch - b.pitch) * help], dir = aim ?? b.ahead, most = r - 4.5, want = [dot(dir, here.side), dot(dir, here.up)].map((v) => (most * v) / Math.sin(RIDE.leans)), far = Math.hypot(...want), to = far > most ? want.map((v) => (v * most) / far) : want
    this.off = this.off.map((v, i) => v + (to[i] * clamp(ends / RIDE.lets) - v) * toward(RIDE.sways, own))
    const top = lerp(34, speed, clamp(ends / RIDE.lets)); this.v += (top - this.v) * toward(top > this.v ? RIDE.grows : 9, own); const was = this.s, from = [...b.at]; this.s += this.v * own
    b.update(own, { turn, go: own > 0 ? scale(sub(line.beside(this.s, this.off), from), 1 / own) : b.v }); b.pitch = clamp(b.pitch, -1.1, 1.1)
    for (const d of drops) if (!d.taken && d.s > was - 4 && d.s <= this.s + 4 && distance(d.at, b.at) < RIDE.near) { d.taken = true; if (this.gold) this.send(1, d.at, 'gold'); else this.pick(d.at) }      // what a full ring cannot hold falls into the creek, and somebody there wakes up as well
    if (id === 'wind1') for (; this.knocked < KNOCKS.length && KNOCKS[this.knocked].s <= this.s; this.knocked++) { const o = KNOCKS[this.knocked]; if (Math.hypot(this.off[0] - o.off[0], this.off[1] - o.off[1]) < o.r + 1.5) { this.v *= RIDE.brushed; this.brushed = 0.6; this.lose('stone'); this.tell('brush', { at: [...b.at] }) } }
    this.spend(-0.03 * own); if (ends < 5) this.lands()
  }
  /** At its end it lets go of us, and we hang still. */
  lands() { const { target } = this.wind; this.rode = this.clock; this.pushed = target.id; this.wind = null; this.bird.since = 0; this.bird.over = 0.4; this.enter('free'); this.stray(0.15); this.tell('ride', { what: 'ends', k: target.k }); this.tell('arrive', { target: null }) }

  // ---------------------------------------------------------------- the frogs
  bring(t) {
    if (t.kind !== 'cup') return
    const n = this.load ? worth(this.load) : this.given.has(t.id) ? 0 : 1; super.bring(t); if (!n) return
    const was = this.woken.get(t.id), now = { n: (was?.n ?? 0) + n, k: was?.k ?? this.woken.size, since: this.world, wet: was?.wet ?? this.world }; this.woken.set(t.id, now); this.tell('woken', { at: t.mouth, target: t, ...now })
  }
  pollinate(t) { super.pollinate(t); this.find('feast') }
  take(t) { if (t.kind !== 'sleeper') return super.take(t); this.choir.wake(); this.faces(t, 'sings'); this.find('sleeper'); this.tell('choir', { what: 'wakes', n: 0 }) }
  holds(t) { return t.kind === 'sleeper' ? this.choir.state === 'sleeps' : super.holds(t) }
  /** While something goes on among the four nothing that lies there catches our eye, and when it is our turn only they do. */
  invites(t) { return t.kind === 'voice' ? this.listens : !(this.rapt && this.among(unit(sub(t.mouth, this.bird.at)))) && (t.kind === 'sleeper' || super.invites(t)) }
  /** Does this look go to them? */
  among(dir) { return dot(dir, unit(sub(this.midst, this.bird.at))) > 0.8 }
  get midst() { const { voices } = this.choir; return scale(voices.reduce((p, v) => add(p, v.at), [0, 0, 0]), 1 / voices.length) }
  /** We hang where one hears them well. */
  get here() { const t = this.targets.find((q) => q.kind === 'sleeper'); return Boolean(t) && distance(this.bird.at, t.hover.at) < 17 }
  get rapt() { return this.choir.on && this.here }
  /** While it opens its eyes there is only that to be seen. */
  get bare() { return super.bare || this.choir.state === 'wakes' }
  get alone() { return super.alone || (this.rapt && !this.choir.lets) }
  get listens() { return this.choir.ours && this.here }
  /** A press on one of them is our answer. One among them that comes too early, or between two of them, is none: nobody is thrown out of the song over the water for being too quick. Away from them one flies on, as ever. */
  press(dir) {
    const { mark } = this, voice = mark?.target.kind === 'voice'; if (!voice && (mark || !this.rapt || !this.among(dir))) return super.press(dir)
    this.want = 0; this.busy = true; this.idle = 0; if (voice) for (const { name, ...data } of this.choir.answers(mark.target.k)) this.heard(name, data)
  }
  heard(name, data) {
    this.tell(name, data); if (name !== 'choir') return
    if (data.what === 'right') { this.send(SONG.gives[data.n], this.places.sleeper.at, 'song'); if (data.n === SONG.notes.length - 1) { this.find('song'); this.turnsTo(this.places.sleeper.at, LOOKS.glad) } }
    if (data.what === 'done') { gets(this, 'lichen'); this.leapt = this.world; this.stray(0.3); this.turnsTo(null, LOOKS.gift) }
  }
  /** While they sing nothing leads on; after two mistakes, or when we do not answer, something does. */
  lay(from) { return this.choir.on && this.here && !this.choir.lets ? ((this.rows = []), (this.soon = 0.4), null) : super.lay(from) }
  get looks() { return super.looks || (this.choir.on && this.here && !this.choir.lets) }

  // ---------------------------------------------------------------- who else is here
  meets(dt, own) {
    const { bird: b, runner, choir } = this, ride = this.wind?.id === 'wind1' ? this.s : null
    for (const { name, ...data } of choir.step(own, this.mode === 'free' ? this.here : ['sip', 'back'].includes(this.mode) && this.visit?.kind === 'sleeper', this.random)) this.heard(name, data)
    for (const what of runner.step(own, ride)) this.tell('runner', { what, at: runner.at })
    if (runner.state === 'runs' || runner.state === 'slips') { const to = sub(runner.at, b.at), before = dot(to, b.ahead) / Math.hypot(...to) > Math.cos(0.85 * this.half); runner.seen = before ? runner.seen + own : runner.seen; if (runner.seen > 0.4) this.find('basilisk') }
    if (distance(b.at, BOW.over) < BOW.near && dot(b.ahead, BOW.way) > BOW.wide) { this.bow += own; if (this.bow > BOW.takes) this.find('rainbow') }
    if (this.mode === 'free' && this.clock - this.rode > 2.5 && !this.visit) for (const [k, w] of WINDS.entries()) { const s = w.line.near(b.at, 30, 34), f = w.line.frame(s); if (s < 60 && distance(f.at, b.at) < 0.7 * w.r && dot(b.ahead, f.way) > 0.5) { this.rides(this.targets.find((t) => t.kind === 'wind' && t.k === k)); this.s = s; const o = sub(b.at, f.at); this.off = [dot(o, f.side), dot(o, f.up)]; break } }      // whoever hangs in it is taken along
  }
  stares() {
    const { at } = this.bird, { visit, choir } = this
    if (this.mode === 'flies') return [60, 0.0022, 5]
    if (this.mode === 'free' && visit?.kind === 'sleeper') return choir.on && choir.state !== 'wakes' ? [distance(at, choir.voices[choir.latest].at), 0.0035, 7] : [distance(at, visit.mouth), 0.007, 8]
    return null
  }
}
