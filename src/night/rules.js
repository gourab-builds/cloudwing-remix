// The night as rules: the flight of the morning (story.js), and what is otherwise in the garden. Fireflies hang where gold hung, and live on in the bells we bring them to; an owl looks round, and while her eyes are on us we hold still; a small bat
// rides home on our beak. Without a picture or a sound, like story.js. What those read: lit, hush, owl, pup.
import { nobody } from '../encounters.js'
import { forward } from '../flight.js'
import { open, worth } from '../gold.js'
import { gets } from '../home.js'
import { add, clamp, distance, dot, length, lerp, mix, scale, sub, toward, unit } from '../maths.js'
import { RULES, Story } from '../story.js'
import { MUST, cradle, pose } from '../targets.js'

export const NIGHT = {
  still: 14,            // cm a second: who drifts slower than that holds still
  sees: 0.35,           // she is before our eyes: so far from the middle of any picture, wide or slim
  unseen: 5,            // fireflies for getting past the owl without being seen,
  home: 10,             // and for bringing the little bat home
  blown: 40,            // cm that she blows us back
  climbs: 0.8,          // seconds of holding until the little one sits on our beak,
  settles: 0.9,         // and until it has squeezed in between the others
  stays: 2.8,           // so long we look on when the family is whole again,
  great: 1.1,           // and at the great lantern, once it is lit
  after: 1.6,           // and so long after the child when the owl has knocked it off our beak
  parts: 2.6,           // when all of them have risen for so long, the owl passes over us once more
  rise: [3, 6],         // so long it takes until they have risen, and with her
  gloom: 2.4,           // stops of light that all but the owl loses while she looks at us
}

/** Where the moon stands over the clearing: a little lower than its light comes from, so that one sees it from the last flower. */
export const MOON = [-0.3932, 0.3665, -0.8432]

export const OWL = {
  first: 1.1,           // seconds from her hoot until she turns for the first time
  away: [1.6, 2.4],     // so long her head is turned away,
  turns: 0.5,           // so long it takes to come round, and as long to go back,
  looks: [1.4, 2.2],    // and so long her eyes are on us
  grace: 0.25,          // who is still in the air when they open is excused for so long
  warns: [0.9, 1.8],    // the first time in a flight that she sees us move she only stares: so long until it counts again, and so long she goes on
  swoops: 1.1, strikes: 0.55, flies: 1.6, winks: 2.8, sails: 6.5,
  hangs: 0.45, haste: 2,        // whom she has seen move she lets arrive and turn round to her, so long at most, and in any case she comes after so long: a strike from behind, into a bell, is only darkness
  shut: 1.55, told: 1.9, waits: 5,      // in a wink her eye is shut until then, and open again then. Whoever looks away before has not seen it: she holds it back, but not for ever
  rests: 3.2,           // after a swoop she leaves us so much time
}

/**
 * The owl. From each of her places she watches a stretch of the way. Her head is turned away, comes round, stays, and goes back; whom she sees moving while her eyes are on us she swoops at, but the first time she only stares. Who has passed a place sees her fly on to the next.
 * At the last one she winks at whoever has held still, and is gone; that one sees her again at the end, before the moon. posts: { at, yaw, wakes, until }, z of the bird.
 */
export class Owl {
  constructor(posts) { this.posts = posts; this.post = 0; this.next = null; this.turn = 0; this.from = this.to = null; this.seen = this.warned = this.met = false; this.idle = 0; this.sit(posts.length ? 'sleeps' : 'gone') }
  /** She has hooted, and nobody has passed her yet. */
  get awake() { return this.state === 'turns' || this.state === 'looks' || (this.state === 'away' && this.wait < Infinity) }
  /** Her eyes are open and on us. */
  get onUs() { return this.state === 'looks' || this.state === 'winks' }
  /** Down on her place, until somebody comes, or after a while. */
  sit(state, wait = Infinity) { const p = this.posts[this.post]; if (p) { this.at = p.at; this.yaw = p.yaw } this.go(state, wait) }
  go(state, wait = 0) { this.state = state; this.t = this.sure = 0; this.wait = wait }
  /** eye: where we are; moves: we fly or drift; meets: she is before our eyes; near: or at its edge, where our head finds her; ready: we would see her come; random: how long she takes. */
  step(dt, { eye, moves, meets, near = meets, ready = true }, random) {
    if (this.state === 'gone') return []
    this.t += dt; const { t, posts } = this, p = posts[this.post], last = this.post === posts.length - 1, some = ([a, b]) => a + (b - a) * random()
    if (eye[2] <= p.until && !this.sure && ['sleeps', 'away', 'turns', 'looks', 'back'].includes(this.state)) {      // past her
      const met = this.wait < Infinity || this.state !== 'away'; this.fly(last ? null : this.post + 1); return met && !this.seen ? ['past', 'leaves'] : ['leaves']
    }
    switch (this.state) {
      case 'sleeps': case 'away': if (this.wait === Infinity) { if (eye[2] >= p.wakes) return []; this.go('away', OWL.first); return ['hoots'] }
        if (t > this.wait) { this.go('turns'); return ['turns'] } return []
      case 'turns': this.turn = Math.min(1, t / OWL.turns); if (t > OWL.turns) { this.go('looks', some(OWL.looks)); this.grace = OWL.grace; return ['looks'] } return []
      case 'looks':
        if (moves && t > this.grace && !this.warned) { this.warned = true; this.grace = t + OWL.warns[0]; this.wait = Math.max(this.wait, t + OWL.warns[1]); return ['stares'] }
        if (this.sure || (moves && t > this.grace)) { this.sure += dt; if (!ready && this.sure < OWL.haste) return []; this.seen = true; this.from = [...p.at]; this.go('swoops'); this.struck = false; this.to = add(eye, OVER); return ['caught'] }
        if (t > this.wait) { if (last && near) { this.go('winks'); return ['winks'] } this.go('back'); return ['back'] }
        return []
      case 'winks':
        if (!meets && t < OWL.shut && eye[2] > p.until && (this.idle += dt) < OWL.waits) this.t -= dt; else this.met ||= meets && t > OWL.shut
        if (t > OWL.winks) { this.fly(null); return ['leaves'] } return []
      case 'back': this.turn = Math.max(0, 1 - t / OWL.turns); if (t > OWL.turns) this.go('away', some(OWL.away)); return []
      case 'swoops':
        if (t < 0.8 * OWL.strikes) this.to = add(eye, OVER)      // she comes to where we are now, not to where we were
        if (t > OWL.strikes && !this.struck) { this.struck = true; this.turn = 0; return ['struck'] }
        if (t > OWL.swoops) { this.fly(this.post, OWL.rests) } return []
      case 'sails': if (t > OWL.sails) this.go('gone'); return []
      case 'flies': if (t > OWL.flies) { if (this.next === null) { this.go('gone'); return [] } this.seen &&= this.next === this.post; this.post = this.next; this.sit('away', this.rest) } return []
    }
    return []
  }
  /** Off to another of her places, or for good. */
  fly(next, rest) { const on = this.to && this.from && unit([this.to[0] - this.from[0], 0, this.to[2] - this.from[2]]); this.next = next; this.rest = rest; this.turn = 0; this.from = this.state === 'swoops' ? add(this.to, [130 * on[0], 60, 130 * on[2]]) : [...this.at]; this.to = next === null ? null : this.posts[next].at; this.go('flies') }
}
const OVER = [0, 15, 0]      // cm above our eyes she passes
/** Is a place before our eyes, near the middle of any picture? */
const before = ({ at, ahead }, p, sees = NIGHT.sees) => { const to = sub(p, at); return dot(to, ahead) > Math.cos(sees) * length(to) }

/** The little white bat. It hangs under a leaf, rides on our beak, and squeezes in between the others at home. When it falls off it hangs under the next leaf of its places. */
export class Pup {
  constructor(places) { this.places = places; this.k = 0; this.fell = false; this.go(places.length ? 'lost' : 'home') }
  go(state) { this.state = state; this.t = 0 }
  get at() { return this.places[this.k]?.at } get out() { return this.places[this.k]?.out }
  /** z: where we lost it. */
  falls(z) { const k = this.places.findIndex((p) => p.at[2] < z - 20); this.k = k < 0 ? this.places.length - 1 : k; this.fell = true; this.go('lost') }
}

export class Night extends Story {
  spots() {
    const { path, open: free = [], pups = [], tent } = this.places, near = (id, kind, { at, out }, k, more) => ({ id, kind, k, hero: true, mouth: at, out, sips: 1, hover: pose(add(at, scale(out, more.back)), at), drink: pose(add(at, scale(out, more.deep)), at), ...more })
    return [
      cradle(),
      ...pups.map(({ at, out }, k) => near(`pup${k}`, 'pup', { at: add(at, [0, -1.45, 0]), out }, k, { size: 3, back: 9, deep: 4.2, takes: NIGHT.climbs, pull: k ? -8 : MUST })),      // it hangs under the first leaf; the others are only for when it fell
      ...(tent ? [near('tent', 'tent', tent, 0, { size: 8, back: 22, deep: 7.5, takes: NIGHT.settles, pull: MUST })] : []),
      ...open(free, path),
    ]
  }
  cast() { const { path, owl = [], pups = [] } = this.places; this.lit = new Map(); this.hush = this.shade = 0; this.peek = { post: -1, away: false, back: false, fell: false }; this.hung = 0; this.faces = false; this.great = null; return { ...nobody(path), owl: new Owl(owl), pup: new Pup(pups) } }
  get gilds() { return { stretches: [[-60, -230], [-420, -580], [-690, -840]], shows: () => true } }

  get rides() { return this.pup.state === 'aboard' }
  invites(t) { return t.kind === 'tent' || super.invites(t) }      // to look at them is always allowed
  holds(t) { return t.kind === 'pup' ? this.pup.state === 'lost' && this.pup.k === t.k : t.kind === 'tent' ? this.rides : super.holds(t) }
  /** To where it fell, and then home. */
  get lure() { const { pup } = this; return pup.state === 'lost' && pup.fell ? this.targets.find((t) => t.kind === 'pup' && t.k === pup.k) : this.rides ? this.targets.find((t) => t.kind === 'tent') : null }

  bring(t) {
    if (t.kind !== 'bell') return
    const n = this.load ? worth(this.load) : this.given.has(t.id) ? 0 : 1; super.bring(t); if (!n) return
    const was = this.lit.get(t.id), now = { n: (was?.n ?? 0) + n, k: was?.k ?? this.lit.size, since: this.world }; this.lit.set(t.id, now); this.tell('lit', { at: t.mouth, target: t, ...now })
  }
  pollinate(t) { super.pollinate(t); this.great = t; this.find('feast') }
  take(t) {
    if (!t.takes) return super.take(t)
    if (t.kind === 'pup') { this.pup.go('aboard'); this.been.delete('tent'); this.find('pup') } else { this.pup.go('home'); this.find('tent'); this.send(NIGHT.home, t.mouth, 'pup', false, t); gets(this, 'fur') }
    this.tell('pup', { what: this.pup.state, at: t.mouth })
  }

  /** The family is whole again, and we look on before the lights lead on; so we do at the great lantern. */
  get whole() { return this.pup.state === 'home' && this.pup.t < NIGHT.stays + 0.6 && this.visit?.kind === 'tent' }
  leave(t) {
    const stays = this.whole ? NIGHT.stays : t === this.great ? NIGHT.great : 0; this.great = null; if (!stays || this.calm) return super.leave(t)
    this.calm = true; super.leave(t); this.calm = false; this.turnsTo(null, stays, t.hover)
  }
  drink(t) { if (!this.owl.sure) super.drink(t) }      // she is coming: nobody puts their head into a bell now

  meets(dt, own) {
    const { bird: b, owl, pup, mode, peek } = this, eye = b.at, free = mode === 'free', her = add(owl.at ?? eye, [0, 30, 0]), faces = this.faces = before(b, her)
    if (owl.awake && peek.post !== owl.post && free && b.speed < 3) { peek.post = owl.post; peek.away = true; this.turnsTo(her, 0.2) }      // she has hooted: our head goes there, once for each of her places,
    this.hung = owl.sure && free ? this.hung + own : 0; if (!owl.sure) peek.back = false; else if (free && !peek.back) { peek.back = true; this.turnsTo(her, 0) }      // she has seen us: we see her come
    for (const what of owl.step(own, { eye, moves: mode === 'zip' || (free && b.speed > NIGHT.still), meets: faces && free, near: free && before(b, her, 0.9), ready: free && (faces || this.calm || this.hung > OWL.hangs) }, this.random)) {
      this.tell('owl', { what, at: owl.at })
      if ((what === 'back' || what === 'leaves') && peek.away) { peek.away = false; this.turnsTo(null, 0.35) }      // and later back to where the lights lead
      if (what === 'back') this.find('owl')
      if (what === 'winks') this.turnsTo(her, 0)
      if (what === 'past') this.send(NIGHT.unseen, add(eye, scale(b.ahead, 40)), 'away')
      if (what === 'struck' && ['free', 'zip', 'sip', 'back'].includes(mode)) {
        const rode = this.rides, push = sub(eye, owl.from); push[1] = 0; this.lose('owl'); if (rode) { pup.falls(eye[2]); this.been.delete(`pup${pup.k}`); this.left.set(`pup${pup.k}`, 1); this.tell('pup', { what: 'falls', at: [...eye] }) }
        this.push(unit(push), NIGHT.blown, 0.34); if (rode) { peek.fell = true; this.turnsTo(pup.at, 0) }      // we look after it,
      }
    }
    if (peek.fell && pup.t > NIGHT.after) { peek.fell = false; if (pup.state === 'lost') this.turnsTo(null, 0) }      // and then to where the lights lead
    if (owl.met && owl.t > OWL.told) { this.find('owl'); this.find('wink'); gets(this, 'down') }      // first one sees it, then it has a name
    if (this.won > NIGHT.parts && owl.met && owl.state === 'gone') { owl.met = false; owl.go('sails') }
    const dark = owl.onUs ? 1 : owl.state === 'turns' ? 0.5 : 0; this.shade += (dark - this.shade) * toward(owl.onUs ? 14 : this.strikes ? 9 : 5, dt)      // it begins to get dark while her head comes round: that is the warning. When she comes the moon falls on her,
    this.hush += ((this.strikes ? 1 : dark) - this.hush) * toward(owl.onUs ? 14 : 5, dt); pup.t += own      // and still nobody makes a sound
  }
  get sights() { const { hollow } = this.places; return [...super.sights, ...(hollow ? [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => ['hollow', add(mix(...hollow.log, u), [0, hollow.radius + 4, 0]), 110]) : [])] }      // and the mushrooms, wherever on their trunk we look

  /** She draws near while she looks at us, and at the wink there is nothing else. */
  get draws() { const { state } = this.owl; return !this.faces ? 0 : state === 'winks' ? 0.62 : state === 'looks' ? 0.22 : 0 }
  /** And round her everything sinks into the dark. */
  get gloom() { return this.owl.at && this.shade > 0.01 ? [add(this.owl.at, [0, 26, 0]), NIGHT.gloom * this.shade] : null }
  get wordless() { return this.strikes || (this.faces && this.owl.state === 'winks') }
  /** She has let go of her branch and comes. */
  get strikes() { return this.owl.state === 'swoops' && !this.owl.struck }
  /** It has just climbed aboard. */
  get fresh() { return this.rides && this.pup.t < 1.2 }
  /** Her eyes on us, a small face, or five of them: nothing of ours lies on that, and the moth keeps away. */
  get bare() { return this.fresh || this.strikes || (this.whole ? before(this.bird, this.visit.mouth) : this.faces && this.owl.onUs) }
  /** They rise round the moon: we look at both, it and the flower, and the moth waits on the other side, as a whole. */
  rises() {
    const { at, yaw } = this.bird, { half } = this, look = Math.atan2(MOON[0], -MOON[2]) + 0.33 * half, wide = clamp((half - 0.45) / 0.19); this.turnsTo(add(at, scale(forward(look, 0.16), 100)), 0.4)
    this.guide.home = add(at, scale(forward((this.calm ? yaw : look) - lerp(0.6, 0.70, wide) * half, 0), lerp(50, 43, wide)))
  }
  get lingers() { const { owl } = this; return NIGHT.rise[owl.met || owl.state === 'sails' ? 1 : 0] }
  /** Over the valley the beak carries nothing before all that. */
  get tucked() { return this.bird.at[2] < RULES.valley }

  /** Many lights round our eyes are brighter than any night: as our head goes into a bell the lens closes, the farther the more live in it or come along, or white petals would only be white. */
  breath() {
    const { mode, visit: t } = this; if (t?.kind !== 'bell' || (mode !== 'sip' && mode !== 'back')) return 0
    const n = (this.lit.get(t.id)?.n ?? 0) + (mode === 'sip' && this.load ? worth(this.load) : 0); return n ? -(0.35 + 1.5 * (1 - Math.exp(-n / 9))) * (mode === 'sip' ? 1 : 0.5) : 0
  }

  stares() {
    const { at } = this.bird, { visit, owl } = this, free = this.mode === 'free'
    if (this.fresh) return [2.3, 0.006, 12]      // first our passenger, then who looks at us
    if (this.peek.fell && this.pup.t < 0.8) return [8.5, 0.004, 12]      // it tumbles so near before our eyes
    if (free && owl.onUs && this.faces) return [distance(at, owl.at), 0.0035, 7]
    if (free && (visit?.kind === 'pup' || visit?.kind === 'tent')) return [distance(at, visit.mouth), visit.kind === 'pup' ? 0.012 : 0.006, 9]
    return null
  }
}
