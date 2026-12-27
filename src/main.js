// The one place that knows both the rules and the picture: it starts the game, steps it, and moves between menu, flight, pause and results.
import * as THREE from 'three'
import { Air } from './air.js'
import { Ears } from './ears.js'
import { wish } from './gold.js'
import { NEWS, early } from './home.js'
import { Hud } from './hud.js'
import { Input } from './input.js'
import { TOTAL, count, grab, grabJSON, onArrival, soon } from './load.js'
import { clamp, toward } from './maths.js'
import { Menu } from './menu.js'
import { beat } from './pace.js'
import { Sound } from './sound.js'
import { Stage } from './stage.js'
import { Store } from './store.js'
import { Story } from './story.js'
import { look, ours } from './looks.js'
import { best, homeward, nestling, stand } from './words.js'
import { SOON, WORLDS, after, open as reached } from './worlds.js'

const ask = new URLSearchParams(location.search), base = './assets/', root = document.documentElement
root.dataset.alive = '1'                                      // until here index.html tells what went wrong
// Where the page can go from where it is.
const NEXT = { loading: ['menu', 'still', 'trouble'], menu: ['flying', 'menu', 'trouble'], flying: ['paused', 'results', 'flying', 'trouble'], paused: ['flying', 'menu', 'trouble'], results: ['flying', 'menu', 'trouble'], trouble: ['menu', 'paused', 'results'], still: [] }

const store = new Store()
let phase = 'loading', game = null
let quiet = [], held = self !== top      // quiet: the times of pictures in which we draw nothing, for beat(): while the page loads, and while we rest, because the window may have gone to another screen meanwhile. held: inside another page Safari shows only every second picture until somebody presses something

const roomy = matchMedia('(min-height: 30.01rem)')      // beside the words of the last page or below them there is room for a picture (style.css)
const calm = matchMedia('(prefers-reduced-motion: reduce)'), calmly = () => store.data.calm ?? calm.matches
const quickMouse = () => store.data.quickMouse !== false
const menu = new Menu(root, {
  play: () => fly(true), again: () => fly(true), resume: () => fly(false), pause: () => go('paused'), leave, reload: () => location.reload(), on: () => turn(after(game.world.id)), pick: (id) => turn(WORLDS.find((w) => w.id === id)),
  quickMouse: () => { store.set({ quickMouse: !quickMouse() }); if (game) game.input.quickMouse = quickMouse(); menu.press('quickMouse', quickMouse()) },
  wear: (id) => dress(id), sound: () => hear(!store.data.sound), calm: () => { store.set({ calm: !calmly() }); menu.press('calm', calmly()) },
})

function go(next) {
  if (!NEXT[phase].includes(next)) return false
  phase = next; menu.show(phase); if (next === 'paused') { menu.rest(stand(game.story, game.world.words)); menu.how(game.input.by); root.removeAttribute('data-bare') }
  if (game) { game.input.awake = phase === 'flying'; if (phase !== 'flying') { game.input.unlock(); game.input.rest() } if (phase === 'paused' || phase === 'trouble') game.sound.hide(true) }
  return true
}

/** Into the air: a new flight, or on from the pause. Only from a click or a key, because that is when a browser gives us the mouse and the sound. */
function fly(anew) {
  const { story, input, sound, hud } = game
  if (!go('flying')) return
  input.moved = false; sound.start(); input.lock(); game.stage.canvas.focus({ preventScroll: true })
  if (anew) { game.fresh = null; const { most, runs } = store.of(game.world.id); story.wish = wish(most); story.today = today(); story.begin(runs ? undefined : () => 0.5); hud.begin() }      // the first flight through a world goes the way that was laid for it, later ones past other flowers
  if (held && game.stage.pacer.beat > 25) quiet = []
  held = false
}

/** Gives up a flight, back into the flower and to its first page: from there one flies at another hour. */
function leave() { const { story, sound } = game; if (!go('menu')) return; story.reset(); story.dark = 1; present(); sound.start() }

function hear(on) { store.set({ sound: on }); menu.press('sound', on); game?.sound.volume(on ? 1 : 0); if (phase !== 'paused') game?.sound.start(); if (phase === 'flying') game.stage.canvas.focus({ preventScroll: true }) }

function fail(e) { console.error(e); root.dataset.failed = String(e); menu.trouble(e); go('trouble') }

/** Into other feathers. The page remembers them, and all that were ever ours. */
function dress(id) {
  store.set({ look: id, looks: [...new Set([...store.data.looks, id])] }); menu.feathers(ours(WORLDS, store), id); game.stage.wear(id); next?.made.then(({ room }) => room.wear(id), () => {})
}
/** The first hundred in this world gives us its feathers: in the flight, at that moment. */
function earn() { const { gives } = game.world; if (gives && !ours(WORLDS, store).some((q) => q.id === gives)) { game.fresh = look(gives); dress(gives); return [{ name: 'dressed', what: gives }] } return [] }

/** Which day it is. */
const today = () => new Date().toDateString()
/** Its first page. */
function present() { menu.feathers(ours(WORLDS, store), store.data.look); const { world: { id, words } } = game, { most } = store.of(id); menu.world(words, [best(most, wish(most), words), nestling(store.nest, id, early(store.nest, today()))].filter(Boolean).join(' '), reached(store, id), id) }

/** A world: what the list says of it, and what its own module adds. */
const open = async (w) => ({ ...w, ...(await w.open()).world })
/** Its rules, at the places where its plants stand. */
async function rules(world) {
  const from = base + world.from, [places, ways, bytes] = await Promise.all([grabJSON(from + 'places.json'), grabJSON(from + 'ways.json'), grab(from + 'air.bin')])
  return Object.assign(new (world.Story ?? Story)(places, new Air(new Uint8Array(bytes), places.air), { ways }), { nest: store.nest })
}

let next = null, turning = false      // next: the world that is made ready beside this one, { id, made }
/** Makes a world ready: its files, its rules, its room on the stage. What did not arrive is asked for again the next time. */
function ready(w) {
  if (next?.id !== w.id) {
    next?.made.then(({ room }) => game.stage.forget(room), () => {}); listen(w)
    const now = next = { id: w.id, made: open(w).then(async (world) => { const [room, story] = await Promise.all([game.stage.ready(world), rules(world)]); return { world, room, story } }) }
    now.made.catch((e) => { console.warn('this world did not arrive', w.id, e); if (next === now) next = null })
  }
  return next.made
}
/** Into another world. We are inside of the flower: there the hours pass, and the page of the new one comes. */
async function turn(w) {
  if (turning || w.id === game.world.id) return
  turning = true; menu.ready(false)
  try {
    const { world, room, story } = await ready(w), { stage } = game; next = null
    if (game.story.seat) story.dark = 1
    stage.enter(room, calmly() ? 0.5 : 2.8); Object.assign(game, { world, story, hud: new Hud(document.getElementById('hud'), story, world.words, store) }); game.ears.enter(world); present(); go('menu')
  } catch { /* said above: we stay where we are */ } finally { turning = false; menu.ready() }
}
/** The name of a world, written behind the address of the open page, leads there as well: out of a flight by way of the pause and the first page. */
function follow() {
  const w = WORLDS.find((w) => w.id === location.hash.slice(1)); if (!w || !root.dataset.ready || w.id === game.world.id || phase === 'trouble') return
  if (phase === 'flying') go('paused')
  if (phase === 'paused') leave()
  turn(w)
}
/** Two thirds of the way are flown: time to fetch what the world after this one is made of. */
function foresee() { const w = after(game.world.id); if (w === game.foreseen || w.id === game.world.id) return; game.foreseen = w; w.open().catch(() => {}); soon(w.files.map((f) => base + w.from + f)); listen(w) }
const listen = ({ sound }) => { if (sound) game.sound.more(base + sound) }

async function start() {
  const began = performance.now()
  menu.show('loading'); menu.how(matchMedia('(pointer: coarse)').matches ? 'finger' : 'mouse'); menu.press('sound', store.data.sound); menu.press('calm', calmly()); menu.press('quickMouse', quickMouse())
  const got = { files: 0, forest: 0 }, bar = (what, share) => { got[what] = Math.min(1, share); menu.loaded(0.7 * got.files + 0.3 * got.forest) }      // the line under the title
  onArrival((bytes) => bar('files', bytes / TOTAL))
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl || !['', '_half'].some((h) => gl.getExtension(`EXT_color_buffer${h}_float`))) throw new Error('no WebGL 2 that can draw light brighter than white')
  const sound = new Sound(base + 'sound/'), ears = new Ears(sound); sound.open()
  const world = await open([...WORLDS, ...SOON].find((w) => w.id === (ask.get('world') ?? location.hash.slice(1))) ?? WORLDS[0]), [stage, story] = await Promise.all([Stage.open(document.getElementById('view'), base, world), rules(world)])
  const hud = new Hud(document.getElementById('hud'), story, world.words, store), input = new Input(stage.canvas); input.quickMouse = quickMouse()
  const part = (name) => stage.parts.find((p) => p.constructor.name === name)
  game = window.game = {
    THREE, stage, world, story, hud, input, sound, ears, store,
    /** One step of the game. dt in seconds; given is what a player would do, as in Story.step, with aim as a place in the picture. */
    step(dt, given = input.take(dt)) {
      const { story, hud } = this; story.calm = calmly(); story.half = stage.half
      const events = story.step(dt, { ...given, aim: given.aim ? stage.rayAt(given.aim) : null }), still = calmly() ? 0 : 1; if (events.some((e) => NEWS.has(e.name))) store.set({}); if (events.some((e) => e.name === 'won')) events.push(...earn())
      input.over = story.grips; input.leads = story.mode === 'flies'
      stage.update(dt, story, events, still)
      hud.update(dt, story, events, stage, given.aim, input.by)
      ears.hear(story, story.view(still), dt, part('Self')?.beat, part('OtherBird')?.beat)
      return events
    },
    draw() { stage.draw() },
    film: (frame) => stage.film(frame), look: (...a) => stage.look(...a),
  }
  input.onLock = (locked) => { if (locked && phase !== 'flying') return input.unlock(); root.toggleAttribute('data-locked', locked); if (!locked && phase === 'flying') go('paused') }
  stage.told = (share) => bar('forest', share)
  await stage.wear(store.data.look, true); await stage.wake()
  if (ask.has('film') || ask.has('still')) {
    await stage.furnish(); stage.forest.refine(Infinity, stage.quality.detail); go('still')
    if (ask.has('film')) { await stage.loadFilm(); game.film(Number(ask.get('film')) || 0); game.draw(); game.draw() }
    game.ready = performance.now() - began; root.dataset.ready = '1'; return
  }
  sound.volume(store.data.sound ? 1 : 0); sound.load(); ears.enter(world); listen(world); present()
  go('menu')
  await stage.furnish()
  menu.ready(); game.ready = performance.now() - began; root.dataset.ready = '1'
  if (location.hash === '#numbers') numbers()
  follow()      // it may have been written while we were loading
}

/** Opened with #numbers the page tells how fast it runs, to be read off a phone. */
function numbers() {
  const p = document.body.appendChild(document.createElement('output')), from = performance.getEntriesByType('resource'); let frames = 0, worst = 0, before = performance.now(), since = before
  p.id = 'numbers'
  const tick = (now) => {
    requestAnimationFrame(tick); frames++; worst = Math.max(worst, now - before); before = now
    if (now - since < 1000) return
    const { stage } = game, sent = from.reduce((a, r) => a + r.encodedBodySize, 0)
    p.textContent = `${Math.round((frames * 1000) / (now - since))} pictures a second, slowest ${Math.round(worst)} ms, ${stage.lens.w} x ${stage.lens.h}, ${stage.level}, ${stage.quality.samples} samples. Ready after ${(game.ready / 1000).toFixed(1)} s, ${(count() / 1e6).toFixed(1)} MB read, ${(sent / 1e6).toFixed(1)} MB sent`
    frames = 0; worst = 0; since = now
  }
  requestAnimationFrame(tick)
}

let last = performance.now(), gone = 0, before = null          // gone: for how many seconds the graphics chip has been taken away; before: what we did when the page had to say so
function frame(now) {
  if (phase === 'still' || (phase === 'trouble' && !game)) return
  requestAnimationFrame(frame)
  const gap = (now - last) / 1000, dt = clamp(gap, 0, 0.1)
  last = now
  if (phase === 'loading') return quiet.push(now)
  if (!gap) return      // two pictures with the same time, as a browser gives that tells the time only roughly: nothing has happened in between
  const { stage, input } = game
  if (phase === 'paused') quiet = [...(quiet ?? []).slice(-12), now]
  else if (quiet) { if (quiet.push(now) < 5) return; stage.pacer.on(beat(quiet)); quiet = null }
  gone = stage.lost && !document.hidden ? gone + dt : 0
  if (gone > 4 && phase !== 'trouble') { before = phase === 'flying' ? 'paused' : phase; menu.trouble({ name: 'lost' }); go('trouble') }
  if (before && !stage.lost) { go(before); before = null }      // it came back after all
  if (document.hidden || stage.lost || phase === 'trouble' || !innerWidth || !innerHeight) return
  if (phase === 'paused') { if (stage.changed) { stage.changed = false; game.draw() } return }
  // long frames are cut into steps, so a zip never jumps over a leaf or a drop
  const n = Math.max(1, Math.ceil(dt / 0.021)), given = phase === 'flying' ? input.take(dt) : idle(dt)
  for (let k = 0; k < n; k++) {
    const end = game.step(dt / n, k ? { ...given, turn: [0, 0], pressed: false } : given).find((e) => e.name === 'end')
    if (end) { land(end); break }
  }
  if (phase === 'flying' && game.story.progress > 0.66 * game.story.places.path.length) foresee()
  game.draw(); stage.pace(gap)
}

/** The flight is over: what it came to, and behind that page the next world is made ready. */
function land(end) {
  const { world, fresh } = game, to = after(world.id); menu.results(end, store.keep(world.id, end), world.words, nestling(store.nest, world.id), fresh, world.id === WORLDS[0].id ? homeward(store.nest) : undefined)
  if (fresh && roomy.matches) game.story.admire()
  game.fresh = null; menu.on(null); go('results')
  if (to.id === world.id) menu.on(''); else ready(to).then(() => menu.on(to.on), () => menu.on(''))
}

/** In the flower the head follows the pointer a little, and before the drop that mirrors us less, or it would leave the picture. */
function idle(dt) {
  const p = game.input.point, { glance: g, seat } = game.story, far = seat ? 0.3 : 1, to = p && !calmly() ? [p[0] * 0.17 * far, p[1] * 0.11 * far] : [0, 0]
  return { turn: to.map((v, k) => (v - g[k]) * toward(2.2, dt) + g[k] * toward(0.7, dt)), drift: [0, 0, 0], aim: null, pressed: false, held: false }
}

document.addEventListener('visibilitychange', () => { game?.sound.hide(document.hidden || phase === 'paused'); if (document.hidden && phase === 'flying') go('paused') })
addEventListener('blur', () => { if (phase === 'flying') go('paused') })
addEventListener('hashchange', follow)
for (const name of ['pointerup', 'touchend', 'keydown']) addEventListener(name, () => { if (game && phase !== 'paused') game.sound.start() })
addEventListener('keydown', (e) => {
  if (e.repeat && phase !== 'flying' && ['Space', 'Enter'].includes(e.code)) e.preventDefault()      // still held from the flight: it must not press the button that has just come
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if ((e.code === 'Escape' || e.code === 'KeyP') && phase === 'flying') go('paused')
  else if (e.code === 'KeyP' && phase === 'paused') fly(false)
  else if ((e.code === 'Enter' || e.code === 'Space') && phase === 'menu' && menu.open && document.activeElement === document.body) { e.preventDefault(); game.input.by = 'keys'; fly(true) }
  else if (e.code === 'KeyM') hear(!store.data.sound)
  else if (e.code === 'KeyH') root.toggleAttribute('data-bare')
})
requestAnimationFrame(frame)
start().catch(fail)
