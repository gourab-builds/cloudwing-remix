// The whole game as rules, without a picture or a sound: one run from the first pink flower to its twin over the valley. This is the morning; another world extends it and says otherwise only what is otherwise there (src/night/rules.js).
//
//   inside --press--> leaves --> free --press--> zip --> free            zip --still held at a flower--> sip --let go or empty--> back --> free
//   zip --web--> caught --> free      free, zip --pushed--> thrown --> free      no nectar for 4 s --> faint --> free      last flower --press--> dives --> inside
//
// From wherever we stop gold hangs in the air to the next good place (gold.js). What we fly through sticks to us, the next flower makes butterflies of it, and what they come to is what the flight was worth.
//
// step(dt, input) moves everything on; events says what happened in it, for the picture, the sound and the words on the screen.
import { START, nearest } from './air.js'
import { Bird, FEEL, along, anglesTo, forward, landing, narrowest, wrap, zipSeconds } from './flight.js'
import { CHASE, Falls, Guest, Guide, Mantis, PEACE, Rain, Stranger, Web, crossing, pass } from './encounters.js'
import { GOLD, golden, hides, left, open, plan, row as grains, seek, worth } from './gold.js'
import { bare, chore, doze, gets, lacks, morning, place, settle, tend } from './home.js'
import { add, clamp, distance, dot, facing, length, lerp, mix, scale, slerp, smooth, sub, toward, unit } from './maths.js'
import { MUST, arrival, beside, choose, pose, targetsFrom } from './targets.js'
import { Young } from './young.js'

export const RULES = {
  zips: 9,              // full zips in a tank
  hover: 70,            // seconds a full tank lasts while we only hang in the air
  sip: 0.25,            // of a tank
  sips: 0.22,           // seconds between two
  dry: 4,               // seconds with an empty tank before we faint
  par: 20,              // the length of the film
  manners: [1.4, 6],    // the other bird waits so many seconds after a golden wave, and so many while we hang in front of a flower we have not touched yet
  slow: [1 / 42, 1 / 230, 0.45],      // how fast the world, the rain and we ourselves still move while time stands almost still
  bloom: 160,           // cm around the pollinated flower in which all others open again
  thirsty: 0.3,         // of a tank: below it the gold leads to nectar
  valley: -932,         // z of the last leaves: past them hanging in the air costs nothing, and nobody faints
  blink: [0.09, 0.3, 1 / 8, 0.62],      // when we have caught the other bird it hangs before us in its fright: from then until then, in seconds after the catch, time all but stops, to this share, and so long our eyes stay on it
  regards: [0.42, 0.30],      // so long our head takes to turn to what is worth a look; whoever has turned it farther than that by themselves is left alone
}

/** Is there nectar? Not in a place where somebody small climbs on or off: there one holds for as long as that takes. */
const feeds = (t) => t.drink && !t.takes
const row = (r) => ({ eye: r.slice(1, 4), quat: r.slice(4, 8), focus: r[8], fstop: r[9], exposure: r[10] })

export class Story {
  constructor(places, air, { random = Math.random, ways = {} } = {}) {
    this.places = places; this.air = air; this.random = random; this.ways = ways
    this.targets = targetsFrom(places); this.final = this.targets.find((t) => t.id === 'last_flower'); this.start = { id: 'start', kind: 'start', mouth: places.poses.reveal.at, sips: 0, hover: places.poses.reveal, drink: null }
    this.targets.push(...this.spots()); this.home = this.targets.find((t) => t.kind === 'nest'); this.nest = bare(); this.wish = GOLD.goals[0]      // so many butterflies are asked for
    this.bird = new Bird()
    this.world = 0; this.rainClock = 0
    this.over = null                                          // what the last run came to
    this.calm = false; this.half = 0.65                       // the page says so: no wild camera, and half the picture's width as an angle
    this.reset()
  }

  // ---------------------------------------------------------------- what a world has of its own
  /** Places to fly to that are no flowers. */
  spots() {
    const { at, out } = MANTIS, { path } = this.places
    return [{ id: 'mantis', kind: 'mantis', hero: true, mouth: at, out, size: 4.5, sips: 0, hover: { at: add(at, scale(out, 11)), yaw: Math.atan2(-out[0], out[2]), pitch: Math.asin(-out[1]) }, drink: null, pull: MUST }, place(pose), ...open(new Rain(path).curtains.map(({ hole }, k) => [`gate${k}`, hole]), path).map((t) => (t.id === 'door' ? { ...t, pull: 2 } : t))]      // from the great drop too the way out leads between the leaves
  }
  /** Who lives here, as they are at the start of a flight. */
  cast() { const { path, heroes, hung } = this.places; return { web: new Web(heroes.web), falls: new Falls(FALLS), mantis: new Mantis(MANTIS.at), stranger: new Stranger(), guest: new Guest(), rain: new Rain(path, { hung }) } }
  /** Who flies ahead of us. */
  leader() { return new Guide(this.places.path, this.perch) }
  /** Where golden flowers may stand, and on which of them one sees it. The great red flower stands between the first two stretches; one that hangs hides behind its own petals what rises from it. */
  get gilds() { return { stretches: [[-60, -190], [-420, -560], [-640, -840]], shows: (t) => t.out[1] > -0.3 } }

  /** Everything a new run starts with. deal: the numbers that say which flowers the gold leads to in this flight. */
  reset(deal = this.random) {
    const { path, poses } = this.places
    this.mode = 'inside'; this.t = 0; this.clock = 0; this.tank = 1; this.thirst = 0; this.slow = 0; this.wet = 0; this.dark = 0; this.door = 0; this.weak = false; this.woke = false; this.risk = false; this.trip = null; this.stop = null
    this.left = new Map(this.targets.map((t) => [t.id, t.sips])); this.sips = 0; this.zips = 0; this.fed = new Set(); this.touched = new Set(); this.been = new Set(); this.stay = 0; this.golden = -99
    this.load = 0; this.fast = false; this.sent = 0; this.won = -1; this.from = {}; this.given = new Set(); this.bites = 0; this.nap = 0; this.rows = []; this.stock = new Map(); this.soon = 0; this.was = [...poses.flower.at]; const all = [this.start, ...this.targets.filter((t) => t !== this.home && !t.aside)]; this.trail = plan(this.ways, all, path, deal); this.rich = new Set(golden(this.ways, all, this.trail, path, deal, this.gilds)); this.outs = new Map()
    this.found = new Map(); this.told = new Set(); this.events = []; this.next = []
    this.mark = null; this.goal = null; this.visit = null; this.pushed = null; this.last = null; this.want = 0; this.meant = null; this.busy = false; this.eager = false; this.glance = [0, 0]; this.regard = null
    Object.assign(this, this.cast()); this.gazes = 0; this.guide = this.leader()
    this.focus = 3; this.blur = 0.041; this.exposure = 0.85; this.progress = 0; this.idle = 0; this.steady = 0; this.gaze = 0; this.mirrored = 0; this.balked = 0; this.struck = 9; this.seat = null
    this.bird.put(poses.flower.at, poses.flower.yaw, poses.flower.pitch)
  }

  get running() { return this.mode !== 'inside' }
  /** Is there something to press on? Then a finger that rests on the glass presses; otherwise it may be about to look around. */
  get grips() { return Boolean(this.mark) }
  /** Half the picture's width as an angle: the last flower and its butterfly are arranged for it. */
  get half() { return this.wide }
  set half(v) { if (v === this.wide) return; this.wide = v; const { hover, perch } = arrival(this.places.poses.valley, v, this.places.poses.perch); this.final.hover = hover; this.perch = perch; if (this.guide) this.guide.home = perch }
  tell(name, data = {}) { this.events.push({ name, ...data }) }
  find(name) { if (this.running && !this.found.has(name)) { this.found.set(name, this.clock); this.tell('found', { what: name }); this.send(GOLD.found, add(this.bird.at, scale(this.bird.ahead, 26)), 'found') } }
  spend(share) { this.tank = clamp(this.tank - share) }      // less than nothing gives strength, as the warm wind does: never more than a full ring
  enter(mode) { this.mode = mode; this.t = 0 }

  /** today: which day it is, from outside. */
  begin(deal) { const { seat } = this; this.reset(deal); this.over = null; if (seat) this.dark = 1; this.enter('leaves'); this.way = { rows: this.places.ways.leave }; this.next.push({ name: 'begin' }); const news = this.home && morning(this.nest, this.today); if (news) this.next.push({ name: news, what: this.nest.bag[0] }); this.young = this.nest.flown ? new Young() : null }      // told with the next step: nobody listens between two

  /** May the bird stop here? Within the forest around the film's way, as far as its air was measured; over the valley only close to it. */
  within = (p) => { if (p[2] < -1012 || p[2] > START || distance(this.air.inside(p), p) > 0) return false; return nearest(this.places.path, p).far < (p[2] < -925 ? 38 : 170) }

  step(dt, { turn: look = [0, 0], drift = [0, 0, 0], aim = null, pressed = false, held = false } = {}) {
    this.events = this.next; this.next = []
    this.t += dt
    const slowly = this.running && this.rain.inside(this.bird.at[2]) && this.mode !== 'leaves'
    this.slow = clamp(this.slow + (slowly ? dt / 0.65 : -dt / 0.4))
    const s = smooth(0, 1, this.slow), [from, to, least] = RULES.blink, hold = (this.struck += dt) > from && this.struck < to ? least : 1, rate = RULES.slow[0] ** s * hold, pace = lerp(1, RULES.slow[2], s) * hold, own = dt * pace
    this.rate = rate; this.pace = pace
    this.world += dt * rate; this.rainClock += dt * RULES.slow[1] ** s
    this.wet = Math.max(0, this.wet - dt * 0.7)
    this.want = Math.max(0, this.want - dt)
    if (this.mode !== 'faint') this.dark = Math.max(0, this.dark - dt / 0.5)
    if (!held) this.busy = false
    if (pressed) { this.want = 0.3; this.meant = aim && this.running ? this.place(aim) : null }
    if (this.running && this.mode !== 'faint') this.clock += dt
    this[STEPS[this.mode]](dt, own, { look, drift, aim, held })
    if (this.running && this.mode !== 'leaves' && this.mode !== 'dives') { this.gather(); this.surroundings(dt, own) }
    if (this.mode !== 'leaves') for (const [what, y] of this.young?.step(dt * rate, this) ?? []) { this.tell('young', { what, at: y.at }); if (what === 'comes') this.find('young') }
    this.lens(dt)
    return this.events
  }

  // ---------------------------------------------------------------- what we are doing
  rest(dt, own, { look }) {                                   // in a flower we can only glance around, and the head comes back
    this.glance = [clamp(this.glance[0] + look[0], -0.3, 0.3), clamp(this.glance[1] + look[1], -0.22, 0.22)].map((v) => v * (1 - toward(0.7, dt)))
  }

  /** In other feathers for the first time: behind the last page we hang before the drop that mirrors us, and it is where no words stand: on the right, and in an upright picture further down. Our eyes close for the way there and back. Is there such a drop in this world? */
  admire() {
    const { drop } = this.places.poses; if (!drop) return false; const [side, up] = anglesTo(drop.at, this.targets.find((t) => t.id === 'mirror').mouth)
    this.seat = { ...drop, yaw: side - Math.min(0.4, this.half - 0.22), pitch: up + lerp(0.14, -0.05, smooth(0.5, 0.62, this.half)), roll: 0 }; this.bird.put(drop.at, drop.yaw, drop.pitch); this.dark = 1; return true
  }

  leaves(dt, own, input) {
    this.rest(dt, own, input)
    this.glance = this.glance.map((v) => v * (1 - toward(6, dt)))
    const { rows } = this.way, end = rows[rows.length - 1]
    if (this.calm) this.dark = Math.max(this.dark, smooth(0, 0.3, this.t))      // not flung out backwards: it gets dark for a moment, and we are outside
    if (this.t >= (this.calm ? 0.36 : end[0])) {
      const { reveal } = this.places.poses
      this.bird.put(reveal.at, reveal.yaw, reveal.pitch); this.bird.way = [0, 0, 1]; this.bird.over = 0.7; this.bird.since = 0
      this.last = null; this.visit = this.start; this.was = [...reveal.at]; this.soon = 0.1; this.enter('free')
    }
  }

  /** Hanging in the air, and shifting in it: leaves push back, and the forest has an edge. */
  hovers(own, look, drift) {
    const b = this.bird; b.update(own, { turn: look, drift }); if (b.speed <= 3) return
    const clear = this.air.clear(b.at), edge = nearest(this.places.path, b.at), most = b.at[2] < -925 ? 40 : 172
    if (clear < 3.5) b.at = add(b.at, scale(this.air.out(b.at), (3.5 - clear) * toward(14, own)))
    if (edge.far > most) { const i = Math.floor(edge.at), home = mix(this.places.path[i], this.places.path[i + 1] ?? this.places.path[i], edge.at - i); b.at = mix(b.at, home, (edge.far - most) / edge.far) }
    b.at = this.air.inside(b.at)                               // beyond it nothing is known, and no zip would find a place to land
  }

  /** Our head turns by itself, so many seconds from now: to a place, or to where the gold leads. Whoever turns it themselves is left alone, and so is who wants less movement. */
  turnsTo(at, after, { yaw, pitch } = this.bird) { this.regard = this.calm ? null : { at, due: this.clock + after, visit: this.visit, yaw, pitch } }
  regards() {
    const { regard: g, bird: b } = this, [seconds, own] = RULES.regards
    if (this.visit !== g.visit || Math.hypot(wrap(b.yaw - g.yaw), b.pitch - g.pitch) > own) this.regard = null
    else if (this.clock >= g.due && b.speed < 3 && (g.at || this.rows.length)) { this.regard = null; const [yaw, pitch] = anglesTo(b.at, g.at ?? this.rows[0].to.mouth), [side, up] = g.at ? [1.7, 0.85] : [1.2, 0.5]; b.fly({ to: b.at, yaw: b.yaw + clamp(wrap(yaw - b.yaw), -side, side), pitch: clamp(pitch, -up, up), seconds, over: 0, kind: 'looks' }) }
  }

  free(dt, own, { look, drift, aim }) {
    if (this.regard) this.regards()
    const b = this.bird, valley = b.at[2] < RULES.valley
    if (!valley) this.spend(own / RULES.hover)
    this.hovers(own, look, drift)
    if (b.speed > 3) {
      if (this.bids && b.v[2] < 0 && distance(b.at, this.final.mouth) < 15) return this.dive()      // who flies on into the last flower means it as much as who presses
      if (this.visit && !this.stays(this.visit)) this.visit = null
    }
    this.steady = Math.hypot(...look) < 0.25 * dt && b.speed < 3 ? this.steady + dt : 0; if (this.steady > 0.25 && this.touched.has(this.visit?.id)) this.peace(this.visit, b.at, b.yaw, b.pitch)
    const dir = this.stranger.gives && this.rows.length ? unit(sub(this.rows[0].to.mouth, b.at)) : aim ?? (this.want > 0 && this.meant ? unit(sub(this.meant.at, b.at)) : b.ahead)      // whoever presses on the one who brings us something flies on where the gold leads
    if (this.stranger.wants) { this.mark = null; this.rows = []; this.soon = 0 } else { if (!this.rows.length) { this.soon -= dt; if (this.soon <= 0 && b.speed < 3 && !(this.looks && this.t < 3)) this.lay(b) } else if (distance(b.at, this.rows[0].from) > 16) this.rows = []; this.aimAt(dir) }      // face to face nothing else counts
    if (this.tank <= 0 && !valley) { this.thirst += own; if (this.thirst > RULES.dry) { this.fast = false; this.lose('faint'); this.tell('faint'); this.enter('faint'); this.rows = []; this.mark = null; return } } else this.thirst = 0
    if (this.want > 0 && !this.busy) this.press(dir)
  }

  /** Do we still hang before this flower? Before the last one there is room to move about, so that the words which ask for a press stay true, until it is no longer ahead of us. */
  stays(t) { const { at } = this.bird; return t === this.final ? distance(at, t.hover.at) < 30 && at[2] > t.mouth[2] + 4 : distance(at, t.hover.at) < 6 }
  /** Before the last flower whatever stands further ahead does not count: nobody is to fly past it out of the last picture. */
  opens = (t) => (this.visit === this.final && t !== this.final && t.hover.at[2] < this.bird.at[2] ? false : t.kind === 'air' ? t !== this.visit && t === this.rows[0]?.to : this.invites(t))
  invites(t) { return t.sips === 0 ? this.beckons(t) : t.kind === 'nest' || this.holds(t) }      // to look into the nest is always allowed
  /** The butterfly has had its moment before the last flower. */
  get danced() { return this.mode === 'free' && this.visit === this.final && !(this.guide.show < 2.8) }
  /** Now the words ask for a press, and one counts, also one that came too early: whoever has brought enough has seen for so many seconds what came of it all. */
  get bids() { return this.danced && (this.sent < this.wish || this.won >= this.lingers) }
  get lingers() { return 1.2 }
  /** What a look goes to: { at }, the butterfly, a flower, or a place far off in the air. Who taps in flight still means it after the landing, when it is somewhere else in the picture. */
  place(dir) {
    const { at } = this.bird, flower = choose(this.targets, at, dir, { clear: this.air.clear, open: this.opens, reach: 1.6 * FEEL.reach })
    return this.onGuide(dir, flower) ? this.guide : { at: (flower ?? this.golds(dir))?.target.mouth ?? add(at, scale(dir, 400)) }
  }
  /** Who looks at a grain that hangs between us and the next flower means that flower: nobody who follows the gold is to fly past it. */
  golds(dir) {
    const { rows: [row], bird: { at } } = this, wide = Math.cos(row && this.mark?.target === row.to ? 0.11 : 0.07); if (!row?.grains.some((g) => !g.taken && dot(unit(sub(g.at, at)), dir) > wide)) return null
    return choose([row.to], at, unit(sub(row.to.mouth, at)), { clear: this.air.clear, reach: this.reach })
  }
  /** Does this look go to the butterfly? flower: what is meant otherwise. Where it waits over the valley all of its spread wings count. */
  onGuide(dir, flower) {
    const { guide, bird } = this, to = sub(guide.at, bird.at), far = length(to), wide = bird.at[2] < RULES.valley && guide.open > 0 ? Math.atan(6.5 / far) : flower ? 0.055 : Math.max(0.1, 0.7 * Math.atan(5 / far))
    return Math.acos(clamp(dot(to, dir) / far, -1, 1)) <= wide
  }

  aimAt(dir) {
    const flower = choose(this.targets, this.bird.at, dir, { clear: this.air.clear, open: this.opens, reach: this.reach, keep: this.mark?.target, here: this.visit, sated: this.visit && this.touched.has(this.visit.id) && this.tank > 0.75 }), way = this.follow(dir, flower) ?? flower ?? this.golds(dir)
    // among the hanging drops the ring shows whether the way is free, to a flower as well as into the air
    const to = this.slow > 0 ? way?.target.hover.at ?? landing(this.bird.at, dir, this.air.clear, this.within, this.reach) : null
    const start = this.bird.at, legs = way?.via ? 8 : 1, at = (k) => along(start, way?.via ?? null, to, k / legs)      // a way that bends goes past other drops than the straight one
    this.risk = to !== null && Array.from({ length: legs }, (_, k) => this.rain.hit(at(k), at(k + 1), { beside: false, start })).some((d) => d !== null)
    if (way && way.target.id !== this.mark?.target.id) this.tell('ring', { target: way.target })
    this.mark = way
  }
  /** A full ring. */
  get gold() { return this.load >= GOLD.full }
  /** What the next flower makes of what we carry, to be read beside the ring. */
  get pays() { return worth(this.load) }
  /** Would a zip on this way stay dry, and clear of the web? body: cm that a big drop has to be off it. */
  dry(a, via, b, body = 3.6) {
    for (let k = 1, from = a; k <= 12; k++) {
      const to = along(a, via, b, k / 12), web = this.web.torn ? null : crossing(from, to, this.web.at, this.web.axis)
      if ((web && web.off < this.web.wheel + 3.5) || this.falls.step(from, to).includes('soaked') || this.rain.hit(from, to, { beside: false, start: a, body })) return false
      from = to
    }
    return true
  }
  /** Where the gold leads before anything else, if one gets there from here: to where the other bird waits, or home, if there is something to do and we are still near. */
  get lure() { return this.stranger.state === 'waits' ? this.stranger.post.t : this.bird.at[2] > 0 && chore(this) ? this.home : null }
  /** Where the gold leads from a pose: to what lures us, else along this flight's trail, else the best way there is from here. Who runs low is led to nectar. */
  onward({ at, yaw }) {
    const { clear } = this.air, { reach, trail } = this, low = this.tank < RULES.thirsty && at[2] > RULES.valley, dry = (a, via, b) => this.dry(a, via, b)
    const good = (t) => t !== this.visit && !this.been.has(t.id) && (!low || feeds(t)) && (t.drink ? this.holds(t) : this.beckons(t))
    for (const t of [this.lure, trail.next.get(this.visit ? this.visit.id : this.pushed)]) {
      const way = t && good(t) && distance(at, t.hover.at) < reach && choose([t], at, unit(sub(t.mouth, at)), { clear, reach }); if (way && dry(at, way.via, t.hover.at)) return way
    }
    const seen = (when) => seek(at, yaw, this.targets, trail, this.places.path, { clear, dry, reach, good: when })
    return seen(good) ?? (low ? seen((t) => t !== this.visit && !this.been.has(t.id) && !t.drink && this.beckons(t)) : null)
  }
  /** Hangs the gold in the air: from here to the next good place, and on from there. Gives that place, or null. */
  lay(from) {
    const way = this.onward(from); this.rows = []; this.soon = 0.6; if (!way) return null
    this.hang(from.at, way); this.further(); return way.target
  }
  hang(from, { target: t, via }, at = this.visit) { if (!this.stock.has(t.id)) this.stock.set(t.id, GOLD.row); this.rows.push({ from: [...from], via, to: t, at, grains: grains(from, via, t, this.air.clear, { many: this.stock.get(t.id), at }).map((at) => ({ at, taken: false })) }) }
  further() {
    const { clear } = this.air
    while (this.rows.length && this.rows.length < GOLD.legs) {
      const { to: a } = this.rows.at(-1), t = this.trail.next.get(a.id), { at } = this.out(a), way = t && choose([t], at, unit(sub(t.mouth, at)), { clear }); if (!way) return
      this.hang(at, way, a)
    }
  }
  /** Where we hang when we have left a place: a little aside where the flower itself would hide what the gold leads to next. */
  out(t) {
    const to = left(t), next = this.trail.next.get(t.id), { clear } = this.air; if (!next || !hides(t, to.at, next.mouth)) return to
    if (!this.outs.has(t.id)) {
      const go = unit(sub(next.mouth, to.at)), right = unit([-go[2], 0, go[0]]), places = [4, 5.6].flatMap((cm) => [0, 1, -1, 2, -2, 3, -3].map((k) => add(to.at, [right[0] * cm * Math.sin((k * Math.PI) / 4), cm * Math.cos((k * Math.PI) / 4), right[2] * cm * Math.sin((k * Math.PI) / 4)])))      // rather above it than below
      const at = places.find((p) => clear(p) > 4 && !hides(t, p, next.mouth) && this.within(p) && choose([next], p, unit(sub(next.mouth, p)), { clear })); this.outs.set(t.id, at ? { ...to, at } : to)
    }
    return this.outs.get(t.id)
  }
  /** Before a mirror we first see ourselves, and at home there is something to do: until then nothing leads us on. */
  get looks() { const t = this.visit; return Boolean(t) && !this.been.has(t.id) && (t.kind === 'mirror' || (t === this.home && this.holds(t))) }
  /** We are not where the gold began: it is laid anew, after so many seconds. */
  stray(after = 0) { this.rows = []; this.soon = after; this.was = [...this.bird.at] }

  /** It gives us what it owes us for the nest: beak to beak, or, whoever flies on or drinks from no flower any more, all the same. */
  hand() { if (this.stranger.owes) { this.stranger.owes = false; gets(this, 'plume') } }
  /** How fast the other bird lives: who brings something is quicker than time in the slow rain, so that we need not wait for it. */
  get theirs() { return this.stranger.gives ? Math.max(this.pace, 0.75) : this.pace }
  /** The other bird, whether it is only seen or wants something of us. */
  get other() { return this.guest?.here ? this.guest : this.stranger }
  /** What we fly through: gold sticks to us, and the other bird darts on. */
  gather() {
    const a = this.was, b = this.bird.at, { stranger } = this; this.was = [...b]
    for (const { to, grains: all } of this.rows) for (const g of all) {
      if (g.taken || this.gold || pass(a, b, g.at).off > GOLD.near) continue      // what a full ring cannot hold stays in the air
      g.taken = true; this.stock.set(to.id, this.stock.get(to.id) - 1); this.pick(g.at)
    }
    if (stranger.state === 'waits' && this.mode === 'zip' && pass(a, b, stranger.at).off < CHASE.near) {
      const at = [...stranger.at], { loot } = stranger; this.struck = 0; stranger.flush(stranger.post); this.tell('stranger', { what: 'caught', n: stranger.caught, at, loot }); stranger.loot = 0
      for (let k = 0; k < loot; k++) if (this.gold) { this.send(loot - k, at, 'gold'); break } else this.pick(at)      // and what it dropped and we cannot carry flies off at once
      if (stranger.caught < CHASE.times) stranger.off(this.ahead())
      if (stranger.caught === CHASE.times) { this.send(GOLD.beaten, at, 'chase'); stranger.owes = lacks(this.nest, 'plume') }
    }
  }
  /** A grain more on the ring. Over the valley gold needs no flower. */
  pick(at) { this.load++; this.tell('grain', { at, n: this.load, full: this.gold }); if (this.bird.at[2] < RULES.valley) this.release(at) }
  /** All the gold on the ring becomes butterflies. */
  release(at, target = null) { const n = worth(this.load), full = this.gold; this.load = 0; this.fast = false; if (n) this.send(n, at, 'gold', full, target) }
  /** Where the other bird waits for us next: in the next place on our way that is neither its own nor the one we are flying to. Not after the rain. What gold hangs on the way there it takes. stay: where it is it may stay, as long as we can get there in one zip. */
  ahead(stay = false) {
    if (!this.rows.length) this.lay(this.bird)
    const { stranger, rows } = this; if (stay && rows[0]?.to === stranger.post.t) return stranger.post
    const k = rows.findIndex((r) => r.to !== this.goal && r.to !== stranger.post?.t && r.to !== this.visit), t = rows[k]?.to; if (!t || t === this.final || t.id === 'door') return null
    for (const r of rows.slice(0, k + 1)) if (r.to !== this.goal) for (const g of r.grains) if (!g.taken) { g.taken = true; stranger.loot++; this.stock.set(r.to.id, this.stock.get(r.to.id) - 1); this.tell('stolen', { at: g.at }) }
    return { t, at: t.hover.at }
  }

  /** How we arrive somewhere: before a flower with our eyes on it, in the open air with our eyes on where the gold leads. */
  pose(t) {
    if (t.kind !== 'air') return t === this.home && this.nest.laid && !this.nest.hatched ? t.over : t.hover
    const n = this.rows[1]?.to, [yaw, pitch] = n ? anglesTo(t.hover.at, n.mouth) : [t.hover.yaw, t.hover.pitch]; return { at: t.hover.at, yaw, pitch }
  }

  /** Do we look right into it, whatever the ring is on behind it? */
  into(t) { const to = sub(t.mouth, this.bird.at), far = length(to); return dot(to, this.bird.ahead) / far > Math.cos(Math.atan(t.size / far)) }
  /** Is no leaf between our eyes and p? */
  sees(p) { return narrowest(this.bird.at, null, p, this.air.clear, 12) > 0.3 }
  /** Is there nectar in it for us? Not in the red flower while we carry its own pollen: that wants to go to another one. */
  holds(t) { return t.kind === 'nest' ? chore(this) !== null : this.left.get(t.id) > 0 && !(this.fast === 'red' && t.kind === 'red') }
  /** Who looks at the butterfly means the place it leads to: the flower it dances at, the opening in the next curtain of drops, or the way ahead; over the valley the last flower, also while we hang before it, unless we look back into the forest. flower: what is meant otherwise. */
  follow(dir, flower) {
    const { guide } = this, { clear } = this.air, eye = this.bird.at, end = eye[2] < RULES.valley, stop = end ? this.final : this.stop
    if (distance(eye, guide.at) > 130 || !this.onGuide(dir, flower) || (stop && stop === this.visit && (!end || dir[2] > 0)) || !this.sees(guide.at)) return null
    const way = stop && choose([stop], eye, unit(sub(stop.mouth, eye)), { clear, reach: this.reach }); if (way || end) return way && { ...way, guide: end ? null : guide }
    const gate = stop || this.slow === 0 ? null : this.rain.gate(eye), there = sub(gate ?? guide.at, eye), d = length(there), land = (cm) => landing(eye, unit(there), clear, this.within, Math.min(this.reach, cm)); let at = gate ? null : land(d - 10)
    if (gate) for (let cm = d + 14; cm <= d + 70 && !at; cm += 8) { at = land(cm); if (at && distance(eye, at) < d + 8) at = null }      // the first free place behind the opening
    return at && { target: { id: 'guide', kind: 'guide', mouth: guide.at, size: 5, hover: { at, yaw: null, pitch: null } }, far: distance(eye, at), via: null, air: 99, guide }
  }
  get reach() { return this.tank > 0 ? FEEL.reach : 55 }
  beckons(t) { return t === this.visit ? t.id === 'last_flower' : t.id === 'mantis' ? this.mantis.state === 'flower' : true }

  press(dir) {
    const m = this.mark
    this.want = 0; this.busy = true; this.idle = 0
    if (this.visit === this.final && (m ? m.target === this.final : dir[2] <= 0)) { this.eager = true; return }      // further ahead there is only this flower. surroundings() says when the press counts: nobody is to miss what all of it was for
    if (m && m.target === this.visit && m.target.drink && this.holds(m.target)) return this.drink(m.target)
    if (m?.guide) this.tell('follows')
    if (m) return this.zip(this.pose(m.target), m.via, m.target.kind === 'guide' ? null : m.target)
    const to = landing(this.bird.at, dir, this.air.clear, this.within, this.reach); if (!to) { if (++this.balked > 1) this.turnsTo(null, 0); return this.tell('blocked') }      // whoever presses twice where there is no way is shown the gold
    this.zip({ at: to, yaw: null, pitch: null }, null, null)
  }

  zip({ at, yaw, pitch }, via, target) {
    const far = distance(this.bird.at, at)
    this.eager = false; if (far < 0.5) { this.visit = target; return }
    this.bird.fly({ to: at, via, yaw, pitch, seconds: zipSeconds(far), over: clamp(far / 190, 0.12, 0.6) })
    const cost = Math.min(this.tank, Math.max(0.035, far / FEEL.reach / RULES.zips)); this.trip = { from: [...this.bird.at], far, cost }; this.spend(cost); this.zips++
    if (this.slow > 0.3) for (const i of this.rain.beside(this.bird.at, at)) { const [x, y, z, r] = this.rain.drops[i]; this.rain.burst.add(i); this.wet = 1; this.tell('splash', { at: [x, y, z], r }) }
    this.goal = target; this.visit = null; this.mark = null; this.struck = 9; this.balked = 0      // whoever flies on at once is not held up
    if (this.stranger.wants) { this.stranger.flee(this.ahead()); if (this.stranger.answered) this.find('stranger'); this.tell('stranger', { what: 'races' }) }
    if (this.stranger.gives) { this.hand(); this.stranger.off(null); this.tell('stranger', { what: 'parts' }) }      // nobody has to wait for it
    this.enter('zip'); this.tell('zip', { cm: far, seconds: this.bird.move.seconds / lerp(1, RULES.slow[2], smooth(0, 1, this.slow)) })
  }

  /** One step of a zip, and what it flies into. True when it arrives. */
  cross(own, look) {
    const b = this.bird, from = [...b.at], ended = b.update(own, { turn: look }), drop = this.slow > 0.3 ? this.rain.hit(from, b.at) : null
    if (drop) {
      const [x, y, z, r] = this.rain.drops[drop.i]
      this.rain.burst.add(drop.i); b.at = mix(from, b.at, drop.u); b.v = [0, 0, 0]; b.move = null; b.since = 0; b.over = 0.5
      this.wet = 1; this.tank += this.trip.cost * clamp(1 - distance(this.trip.from, b.at) / this.trip.far); this.goal = null; this.tell('splash', { at: [x, y, z], r }); this.lose('drop'); this.enter('free'); this.stray(); return null      // what we did not fly costs nothing
    }
    for (const what of this.web.step(0, from, b.at)) {
      if (what === 'caught') { b.at = [...this.web.stuck]; b.v = [0, 0, 0]; b.move = null; b.since = 0; this.goal = null; this.spend(1 / RULES.zips); this.find('web'); this.tell('caught'); this.lose('web'); this.enter('caught'); this.stray(); return null }
      if (what === 'missed') { this.find('web'); this.tell('missed'); gets(this, 'silk') }      // a thread of it sticks to whoever brushes past
    }
    for (const what of this.falls.step(from, b.at)) {
      if (what === 'through') { this.find('tunnel'); this.tell('through') } else { this.wet = 1; this.spend(0.08); this.tell('soaked'); this.lose('water') }
    }
    return ended
  }

  zipping(dt, own, { look, held }) {
    if (!this.cross(own, look)) return
    const t = this.goal
    this.goal = null; this.visit = t; this.enter('free'); if (t?.kind === 'air') this.been.add(t.id)
    if (t && t === this.rows[0]?.to && t.kind !== 'mirror') { this.rows.shift(); if (this.rows.length) this.further(); else this.stray() } else this.stray(t && !this.looks ? 0.5 : 0)
    this.tell('arrive', { target: t }); if (t === this.final) this.hand()
    if (t?.drink) { if (feeds(t)) this.last = t; if (held && this.holds(t)) this.drink(t) }
  }

  drink(t) {
    if (feeds(t)) this.last = t; if (t.kind === 'nest') settle(this, t)
    this.visit = t; this.busy = true; this.touched.add(t.id); this.been.add(t.id)
    this.bird.fly({ to: t.drink.at, yaw: t.drink.yaw, pitch: t.drink.pitch, seconds: clamp(distance(this.bird.at, t.drink.at) * 0.013, 0.2, 0.34), attack: 0.66, over: 0.12, kind: 'touch' })
    this.mark = null; this.pause = 0; this.deep = false; this.enter('sip'); this.tell('touch', { target: t })
  }

  sip(dt, own, { look, held }) {
    const b = this.bird, t = this.visit
    const there = b.update(own, { turn: look.map((v) => v * 0.25) })
    if (there) { this.deep = true; this.bring(t) }      // the beak is in the flower: that is what counts, not how long it stays
    if (b.move) { if (!held && this.t > 0.05) this.leave(t); return }
    this.pause += own
    if (this.left.get(t.id) > 0 && this.pause > (t.takes ?? RULES.sips)) { this.pause = 0; this.left.set(t.id, this.left.get(t.id) - 1); this.take(t) }
    if (!held || (this.left.get(t.id) <= 0 && this.pause > 0.16)) this.leave(t)
  }
  /** What holding on to a place is for: here one more sip. A place that takes longer than a sip says so (takes, in seconds). */
  take(t) { if (t.kind === 'nest') return tend(this, t); this.sips++; this.fed.add(t.id); this.tank = Math.min(1, this.tank + RULES.sip); this.weak = false; this.tell('sip', { target: t, left: this.left.get(t.id) }) }

  leave(t) {
    const to = this.out(t), red = t.kind === 'red' && this.deep && !this.found.has('pollen'), rich = this.rich.has(t.id) && this.deep, meets = t.id === 'second_flower' && this.stranger.state === 'away', home = t === this.home, head = red || home || this.calm || meets ? null : this.rows[0]?.to ?? this.lay(to), side = head ? clamp(wrap(anglesTo(to.at, head.mouth)[0] - to.yaw), -1, 1) : 0      // our head follows the butterflies to where the gold leads
    const yaw = to.yaw + side, pitch = head ? lerp(to.pitch, clamp(anglesTo(to.at, head.mouth)[1], -0.5, 0.5), Math.min(1, 1.2 * Math.abs(side))) : to.pitch
    if (this.deep && !red) this.peace(t, to.at, yaw, pitch, side < 0 ? -1 : 1)
    this.bird.fly({ to: to.at, yaw, pitch, seconds: (red ? 0.34 : 0.3) + 0.16 * Math.abs(side), attack: 0.78, over: 0.4, kind: 'back' })
    this.enter('back'); this.dusty = red; this.tell('back', { target: t })
    if (rich) { this.rich.delete(t.id); this.load = GOLD.full; this.fast = 'rich'; this.tell('rich', { at: t.mouth, target: t }) }
    if (home) this.stray(this.nap ? this.nap + 1.9 : 1.6)      // one more look into it
    if (meets) { this.stay = this.clock + 4.5; this.stray(4.5) }      // here somebody else is about to come
  }

  /** It has lost, and owes us something: it comes when we back out of a flower t, or as soon as we have looked away from it and hold still, whenever there is room for it. */
  peace(t, at, yaw, pitch, side = 1) {
    const { stranger } = this, on = stranger.owes && stranger.state === 'gone' && stranger.t > PEACE.away && feeds(t) && t !== this.final ? this.room(t, at, yaw, pitch, side) : 0
    if (on) { stranger.returns(at, yaw, pitch, on); this.tell('stranger', { what: 'gives' }) }
  }
  /** Is there room for the other bird before our eyes when we hang here before t, or have backed out of it to here: no leaf, not the flower itself, no bell that hangs into the picture, and nobody else who wants something of us? On this side rather than on the other: 1 or -1, or 0 for neither. */
  room(t, at, yaw, pitch, side) {
    const free = (k) => [9.4, 13].every((cm) => { const p = add(at, scale(forward(yaw + k * PEACE.aside, pitch), cm)); return this.air.clear(p) > PEACE.air && distance(p, t.mouth) > t.size + 1.4 })
    return t.out[1] < -0.5 || distance(at, MANTIS.at) < 45 ? 0 : [side, -side].find(free) ?? 0
  }

  back(dt, own, { look, held }) {
    if (!this.bird.update(own, { turn: look })) return
    if (this.dusty) { this.dusty = false; this.load = GOLD.full; this.fast = 'red'; this.find('pollen'); this.tell('pollen', { at: this.places.poses.anther.at }) }
    this.busy = held; this.enter('free')
  }

  /** The beak is in: every grain on it becomes a butterfly. */
  bring(t) {
    if (t.kind === 'nest') return
    if (this.gold) this.pollinate(t)
    if (this.load) this.release(t.mouth, t); else if (!this.given.has(t.id)) this.send(1, t.mouth, 'gold', false, t)      // the first time a flower sends one even without gold
    this.given.add(t.id); this.find('nectar')
  }
  /** Butterflies leave for the valley. They are what the flight is worth. why: gold, found, away or chase. */
  send(n, at, why, full = false, target = null) {
    const had = this.sent; this.sent = Math.min(GOLD.goals.at(-1), had + n); this.from[why] = (this.from[why] ?? 0) + this.sent - had
    this.tell('sent', { n: this.sent - had, at, why, full, target }); if (had < this.wish && this.sent >= this.wish) this.tell('enough')
  }
  /** A touch, and the loose gold is off. The red flower's sticks. */
  lose(by) { if (!this.load || this.fast) return; this.tell('lost', { n: this.load, by }); this.load = 0 }

  /** A full ring: the light runs through the flowers, and all around open again. */
  pollinate(t) {
    this.tank = 1; this.golden = this.clock; let n = 0
    for (const o of this.targets) if (o.sips && o !== t && distance(o.mouth, t.mouth) < RULES.bloom) { this.left.set(o.id, o.sips); n++ }
    this.left.set(t.id, t.sips); this.tell('pollinated', { at: t.mouth, target: t, flowers: n })
  }

  caught(dt, own, { look }) {
    this.bird.update(own, { turn: look.map((v) => v * 0.4) })
    if (this.web.step(own, this.bird.at, this.bird.at).includes('free')) { this.tell('torn'); gets(this, 'silk'); this.enter('free') }
  }

  /** Pushed: the head stays where it was, the body flies back. */
  push(dir, cm, seconds) {
    const b = this.bird; let to = null
    for (const room of [15, 9, 3]) for (let k = cm; k > (room > 3 ? cm / 2 : 4) && !to; k -= 4) for (const up of [0, 7, 14]) { const p = this.air.inside(add(add(b.at, scale(dir, k)), [0, up, 0])); if (!to && this.air.clear(p) > room) to = p }      // rather a little higher than with a stone before the eye
    this.goal = null; this.pushed = this.visit?.id; this.visit = null; this.mark = null      // pushed: from where the gold still leads on
    this.stray(); if (!to) { this.enter('free'); return }
    b.fly({ to, seconds, attack: 0.6, over: 0.8, kind: 'thrown' }); this.enter('thrown')
  }
  thrown(dt, own, { look }) { if (this.bird.update(own, { turn: look })) this.enter('free') }

  faint(dt, own) {
    this.dark = smooth(0, 0.8, this.t) * (1 - smooth(1.3, 2.1, this.t))
    this.bird.update(own, { drift: [0, this.t < 1 ? -0.5 : 0, 0] })
    if (this.t > 1.05 && !this.woke) { const t = this.last ?? this.targets.filter(feeds).reduce((a, q) => (distance(q.mouth, this.bird.at) < distance(a.mouth, this.bird.at) ? q : a)); this.woke = true; this.bird.put(t.hover.at, t.hover.yaw, t.hover.pitch); this.visit = t; this.left.set(t.id, t.sips); this.tank = 0.34; this.thirst = 0; this.weak = true; this.stray(0.5); this.tell('wakes') }
    if (this.t > 2.1) { this.woke = false; this.dark = 0; this.enter('free') }
  }

  dive() { this.hand(); if (this.won < 0 && this.sent >= this.wish) { this.won = 0; this.tell('won') } this.enter('dives'); this.mark = null; this.rows = []; this.entry = this.bird.pose(0); this.way = { rows: this.places.ways.dive }; this.guide.leave(this.bird.ahead); this.tell('dive') }
  dives(dt) {
    this.guide.step(dt)
    this.glance = this.glance.map((v) => v * (1 - toward(6, dt)))
    const { rows } = this.way
    if (this.calm) this.dark = Math.max(this.dark, smooth(0.1, 0.5, this.t))
    if (this.t < (this.calm ? 0.56 : rows[rows.length - 1][0])) return
    const over = { seconds: this.clock, found: [...this.found.keys()], flowers: this.fed.size, zips: this.zips, sent: this.sent, wish: this.wish, won: this.sent >= this.wish, from: this.from, caught: this.stranger.caught, ...this.beyond() }
    this.reset(); this.over = over; if (this.calm) this.dark = 1; this.tell('end', over)
  }

  /** What holds our eyes draws near: this share of the picture is left out at its edges. */
  get draws() { return 0 }
  /** Everything sinks into the dark but one place: [the place, by how many stops], or null. */
  get gloom() { return null }
  /** Something happens that wants no words beside it. */
  get wordless() { return this.stranger.gives }
  /** Or wants to be seen quite by itself, without our ring on it. */
  get bare() { return this.stranger.gives }
  /** Somebody has all our attention: the butterfly keeps out of the picture. */
  get alone() { return this.stranger.faces || this.bare }
  /** What we carry home is out of the picture. */
  get tucked() { return false }
  /** All of them rise: is there a place where one sees that better than before the flower? */
  rises() {}
  /** What else there is to say of a flight in this world. */
  beyond() { return {} }

  // ---------------------------------------------------------------- what the forest does
  surroundings(dt, own) {
    const b = this.bird, eye = b.at, near = nearest(this.places.path, eye)
    this.progress = Math.max(this.progress, near.at)
    this.idle = b.speed < 3 ? this.idle + dt : 0
    this.meets(dt, own); this.look(own)
    const door = clamp((-862 - eye[2]) / 46); if (door > this.door) { if (this.door === 0) this.tell('leaves'); this.door = Math.min(door, this.door + dt * 4) }
    if (eye[2] < RULES.valley && this.running && !this.found.has('reveal')) { this.find('reveal'); this.tank = 1; this.release(add(eye, scale(b.ahead, 20))) }
    if (this.won >= 0) this.won += dt; else if (this.danced && this.sent >= this.wish) { this.won = 0; this.tell('won'); this.rises() }      // the seconds since all of them rose
    if (this.eager && this.bids) return this.dive()
    const stop = this.stop = this.lead(), met = this.alone, place = stop ? this.beside(stop) : this.slow > 0 ? this.rain.gate(eye) : null
    const hang = this.mode === 'free' && b.speed < 3 && !met && this.visit !== this.final && (!stop || stop !== this.visit)
    for (const what of this.guide.step(own, near.at, eye, b.ahead, place, { half: this.half, hang, hide: met, real: dt, over: stop && stop !== this.visit ? stop.mouth : null, sees: (p) => narrowest(this.bird.at, null, p, this.air.clear, 12) > 2 })) {      // rather once too often than never: a trunk between two places of the air map does not read as nought
      if (what === 'opens') { this.find('butterfly'); this.tell('butterfly') } else this.tell(what, { side: this.guide.sweep.side })
    }
  }

  /** The encounters. */
  meets(dt, own) {
    const b = this.bird, eye = b.at
    if (this.mode === 'free') for (const what of this.web.step(own, eye, eye)) if (what === 'seen' && !this.told.has('web')) { this.told.add('web'); this.tell('web') }
    const drop = this.mode === 'free' && this.visit?.kind === 'mirror' ? this.visit : null; this.mirrored = drop && dot(b.ahead, unit(sub(drop.mouth, eye))) > Math.cos(MIRROR.wide) ? this.mirrored + dt : 0
    if (drop && (this.mark === null || this.into(drop))) { this.gaze += own; if (this.gaze > MIRROR.found && !this.been.has(drop.id)) { this.been.add(drop.id); this.find(drop.id); this.turnsTo(null, MIRROR.then) } } else this.gaze = 0
    if (this.mode === 'free' || this.mode === 'zip') for (const what of this.mantis.step(own, eye)) {
      this.tell('mantis', { what })
      if (what === 'turns') this.find('predator'); else this.been.add('mantis')      // the butterfly flies on, across our view, only when this is over
      if (what === 'hit') { this.spend(0.3); this.lose('mantis'); this.push(MANTIS.out, 44, 0.3) }
      if (what === 'escaped') this.send(GOLD.away, MANTIS.at, 'away')
    }
    if (this.guest?.step(own, eye, this.goal, this.fed.size < 2 ? this.goal ?? this.rows[0]?.to : null, this.web)) this.tell('guest')
    const busy = this.clock - this.golden < RULES.manners[0] || (this.visit?.drink && !this.touched.has(this.visit.id) && this.idle < RULES.manners[1])
    if (this.mode === 'free' || !this.stranger.wants) for (const what of this.stranger.step(dt * this.theirs, { eye, yaw: b.yaw, pitch: b.pitch, half: this.half, real: this.mode === 'zip' ? 0 : dt, ahead: (stay) => this.ahead(stay), open: (p) => this.air.clear(p) > PEACE.air, still: this.mode === 'free' && b.speed < 3 && !busy }, this.places.path, this.random)) {
      this.tell('stranger', { what })
      if (what === 'races' && this.stranger.answered) this.find('stranger')
      if (what === 'hands') this.hand()
      if (what === 'jab') { this.spend(0.12); this.lose('jab'); this.push(scale(forward(b.yaw, 0), -1), 28, 0.28) }
    }
    if (this.stranger.gives) for (const i of this.rain.around(this.stranger.at, 3)) { const [x, y, z, r] = this.rain.drops[i]; this.rain.burst.add(i); this.tell('splash', { at: [x, y, z], r }) }      // it flies through them, and none hangs before its eyes
    if (this.slow >= 1 && this.idle > 0.4) this.find('rain')
    doze(this, dt)
  }

  /** What wants no more than a look, [name, place, from how near]: in every world the snail, for which nobody would look. */
  get sights() { return [['snail', this.snail.at, 45]] }
  /** Where it sits. When our eyes open again and two eggs lie in the nest, it looks at them over the rim, and there it stays until they can fly. */
  get snail() { return this.home && this.nest.laid && !this.nest.flown ? RIM : this.places.snail ?? SNAIL }
  /** Whoever hangs still before one of them and looks at it for a moment has found it. */
  look(own) {
    const { bird: b } = this, on = this.mode === 'free' && b.speed < 3 && this.sights.find(([id, at, near]) => !this.found.has(id) && distance(b.at, at) < near && dot(unit(sub(at, b.at)), b.ahead) > 0.9 && this.sees(at)); this.gazes = on ? this.gazes + own : 0; if (this.gazes > 0.7) this.find(on[0])
  }

  /** Where the butterfly waits for us: at the flower before us until our beak has been in it, then where the gold leads. Null: it flies along the way. */
  lead() {
    const { visit, rows } = this
    if ((visit?.drink && !this.touched.has(visit.id) && this.holds(visit)) || this.looks) return visit
    if ((this.clock < this.stay && visit && !this.stranger.answered) || (visit?.id === 'mantis' && this.mantis.state === 'turns')) return visit      // it does not fly across our view now
    return rows[0]?.to ?? (this.stop && this.stop !== visit && !this.been.has(this.stop.id) && distance(this.bird.at, this.stop.hover.at) < FEEL.reach ? this.stop : null)
  }
  beside(t) { this.places.beside ??= new Map(); if (!this.places.beside.has(t.id)) this.places.beside.set(t.id, beside(t, this.air.clear)); return this.places.beside.get(t.id) }

  // ---------------------------------------------------------------- what the lens does
  lens(dt) {
    const m = this.mark?.guide ? { mouth: this.mark.guide.at } : this.mark?.target, focusOn = (cm, blur, rate) => { this.focus *= (cm / this.focus) ** toward(rate, dt); this.blur = lerp(this.blur, blur, toward(rate, dt)) }
    let exposure = this.light('exposure') + this.breath()
    const own = this.stares(m)
    if (this.mode === 'caught') focusOn(2.7, 0.018, 9)
    else if (this.struck < RULES.blink[3]) focusOn(this.calm ? 31 : 23, 0.008, 18)                    // on whom we have just caught (bird.js, FRIGHT)
    else if (this.mode === 'sip') { focusOn(3.02, 0.012, 12); exposure += this.visit.kind === 'red' ? 0.35 : 0 }                 // on the tip of the beak
    else if (own) { focusOn(...own); exposure += own[3] ?? 0 }
    else if (this.mode === 'back' && this.visit) focusOn(Math.max(3, distance(this.bird.at, this.visit.mouth)), 0.012, 16)      // the flower stays sharp while we back out of it
    else if (m) { const cm = distance(this.bird.at, m.mouth); focusOn(clamp(cm, 5, 120), cm < 20 ? 0.010 : 0.0045, 8) }
    else focusOn(this.mode === 'zip' ? 70 : 60, 0.0026, 6)
    this.exposure = lerp(this.exposure, exposure, toward(5, dt))
  }

  /** The picture takes a breath of light when the pollen has come. */
  breath() { const g = (this.clock - this.golden - 0.16) / 0.3; return 0.55 * Math.exp(-g * g) }

  /** What of this world's own our eyes are on before anything else: [how far, blur, how fast they turn to it, how much more light], or nothing. */
  stares(m) {
    const { at } = this.bird, free = this.mode === 'free'
    if ((this.gold || this.dusty) && (!m || m.kind === 'red') && distance(at, this.places.poses.anther.at) < 4.5) return [3.2, 0.012, 14]      // the pollen in the air in front of us
    if (this.stranger.gives) return [lerp(8, 3.5, this.stranger.lean), 0.007, 11]      // from its eyes to the feather, and back
    if (this.stranger.wants) return [9, 0.011, 9]
    if (free && (this.visit?.id === 'mantis' || this.mantis.state !== 'flower') && distance(at, MANTIS.at) < 32) return [Math.max(3, distance(at, add(MANTIS.at, scale(MANTIS.out, 1.4)))), 0.0085, 10]
    if (free && this.visit?.kind === 'mirror' && (this.looks || (this.mirrored > 0 && this.mirrored < MIRROR.stays[this.calm ? 1 : 0]))) return [this.visit.id === 'mirror' ? 3.05 : 5.1, 0.03, 9, -0.2]
    return null
  }

  /** The film's light at the place where we are: air, reach, mist, soft, exposure and the shares of the four groups of shafts. */
  light(name) {
    const { mood } = this.places, k = MOOD.indexOf(name) + 1, z = this.bird.at[2], f = clamp((mood[0][0] - z) / 20, 0, mood.length - 1.001), i = Math.floor(f)
    return lerp(mood[i][k], mood[i + 1][k], f - i)
  }

  /** Eye, turn, focus, blur (the disc of something far away, as a share of the picture's width) and exposure for the picture. */
  view(calm = 1) {
    if (this.mode === 'inside' || this.mode === 'leaves' || (this.mode === 'dives' && !this.calm)) {
      const rows = this.mode === 'inside' || this.calm ? null : this.way.rows
      let v
      if (!rows) { const p = this.seat ?? this.places.poses.flower; v = { eye: p.at, quat: facing(p.yaw, p.pitch, p.roll), focus: p.focus, fstop: p.fstop, exposure: p.exposure } }
      else {
        const i = clamp(rows.findIndex((r) => r[0] > this.t) - 1, 0, rows.length - 2), a = row(rows[i]), b = row(rows[i + 1]), u = clamp((this.t - rows[i][0]) / (rows[i + 1][0] - rows[i][0]))
        // where the film steps from the last flower into the first, there is no way in between
        v = distance(a.eye, b.eye) > 80 ? { ...(u < 0.5 ? a : b) } : { eye: mix(a.eye, b.eye, u), quat: slerp(a.quat, b.quat, u), focus: lerp(a.focus, b.focus, u), fstop: lerp(a.fstop, b.fstop, u), exposure: lerp(a.exposure, b.exposure, u) }
        if (this.mode === 'dives' && this.t < 0.35) { const e = this.entry, k = smooth(0, 0.35, this.t); v.eye = mix(e.eye, v.eye, k); v.quat = slerp(facing(e.yaw, e.pitch, e.roll), v.quat, k) }
      }
      const g = facing(this.glance[0], this.glance[1], 0), q = v.quat
      v.quat = [q[3] * g[0] + q[0] * g[3] + q[1] * g[2] - q[2] * g[1], q[3] * g[1] - q[0] * g[2] + q[1] * g[3] + q[2] * g[0], q[3] * g[2] + q[0] * g[1] - q[1] * g[0] + q[2] * g[3], q[3] * g[3] - q[0] * g[0] - q[1] * g[1] - q[2] * g[2]]
      this.focus = v.focus; this.blur = Math.min(0.045, 0.016 / v.fstop / v.focus); this.exposure = v.exposure
      return { eye: v.eye, quat: v.quat, focus: v.focus, blur: this.blur, exposure: v.exposure }
    }
    const p = this.bird.pose(calm, this.stranger.state === 'asks' ? -this.stranger.tilt * 0.5 * calm : 0)
    return { eye: p.eye, quat: facing(p.yaw, p.pitch, p.roll), focus: this.focus, blur: this.blur, exposure: this.exposure }
  }
}

// What moves us on in each state.
const STEPS = { inside: 'rest', leaves: 'leaves', free: 'free', zip: 'zipping', sip: 'sip', back: 'back', caught: 'caught', thrown: 'thrown', faint: 'faint', dives: 'dives', flies: 'flies' }      // flies: only where one flies without a stop (evening/rules.js)

const MOOD = ['air', 'reach', 'mist', 'soft', 'exposure', 'reveal', 'face', 'chase', 'hang']
/** The drops in which we see ourselves: so long we look into one until it is found, and so long after that our head turns to where the gold leads; so far beside its middle we still look into it, and so long the lens stays on it then (with less movement, where no head turns by itself). */
const MIRROR = { found: 0.7, then: 1.1, wide: 0.21, stays: [4, 2.6] }
export const FALLS = { at: [22, 9, -247], axis: [0.34, 0, -0.94], gap: 24, wide: 30 }      // on the straight way from the mirror to the red flower
export const MANTIS = { at: [30, 24, -352], out: [-0.45, 0.05, 0.89] }
export const SNAIL = { at: [-80, 9.0, 67], up: [0.72, 0.68, 0.14], ahead: [0.1, 0, -1] }      // on the mossy branch behind the flower in which we start; other worlds say in their places.json where it sits
const RIM = { at: [52.9, -6.2, 15.2], up: [0.67, 0.28, -0.686], ahead: [-0.196, 0.96, 0.2] }
