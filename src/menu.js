// What lies on top of the picture before, between and after the flights.
import { HOW, TROUBLE, earned, sum } from './words.js'

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

/** A feather in two colours, its shaft between them. */
const feather = ([left, right]) => `<svg class="feather" viewBox="0 0 16 36" aria-hidden="true"><path fill="${left}" d="M8 1C3.4 6 2 12.5 2.6 19.5 3 24.5 5 28 8 30.5z"/><path fill="${right}" d="M8 1c4 4.5 6 11 5.3 18-.5 5-2.3 9-5.3 11.5z"/><path fill="none" stroke="#fff3e4" stroke-width="1.2" stroke-linecap="round" d="M8 5v30"/></svg>`

export class Menu {
  /** act: what each button does, by the name in its data-does. */
  constructor(root, act) {
    this.root = root; this.cover = root.querySelector('#cover'); this.parts = [...this.cover.querySelectorAll('[data-for]')]
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-does]'); if (b && !b.disabled && !(['again', 'on'].includes(b.dataset.does) && performance.now() < this.early)) act[b.dataset.does]?.(b.dataset.world ?? b.dataset.look) })
  }

  show(phase) {
    this.root.dataset.phase = phase; this.cover.inert = phase === 'flying'
    if (phase === 'flying') return                             // the page before it stays as it was while it fades: data-page says which one
    this.root.dataset.page = phase; this.cover.scrollTop = 0; this.early = phase === 'results' ? performance.now() + 900 : 0      // while the results fade in, a press was still meant for the flight
    for (const p of this.parts) p.hidden = !p.dataset.for.split(' ').includes(phase)
    if (phase !== 'loading') this.cover.querySelector('section:not([hidden]) .go')?.focus({ preventScroll: true })
  }

  /** by: with what we fly. Where one flies differently the world brings its own words for it. */
  how(by = this.by) { this.by = by; for (const p of this.root.querySelectorAll('.how')) p.textContent = (this.help ?? HOW)[by] }
  /** The first page of a world. best: what the best flight came to. all: the worlds one may choose from, if there are more than one. */
  world({ title, lead, go, how }, best, all, here) {
    this.help = how; this.how()
    for (const [id, text] of [['name', title], ['lead', lead], ['best', best]]) this.root.querySelector(`#${id}`).textContent = text
    this.go = go; this.root.querySelector('#worlds').innerHTML = all.length > 1 ? all.map(({ id, name }) => `<button type="button" class="when" data-does="pick" data-world="${id}"${id === here ? ' aria-current="true"' : ''}>${name}</button>`).join('') : ''
    this.root.querySelector('#else').hidden = all.length < 2
  }
  /** The feathers one may choose from, if there are more than ours from the start. worn: which of them. */
  feathers(all, worn) { this.root.querySelector('#feathers').innerHTML = all.length > 1 ? all.map(({ id, name, inks }) => `<button type="button" class="when" data-does="wear" data-look="${id}" aria-pressed="${id === worn}">${feather(inks)}${name}</button>`).join('') : '' }
  /** Where we are now, on the page of the pause. */
  rest(text) { this.root.querySelector('#now').textContent = text }
  loaded(share) { this.cover.querySelector('progress').value = share }
  get open() { return !this.cover.querySelector('[data-does=play]').disabled }
  ready(on = true) { const b = this.cover.querySelector('[data-does=play]'); b.disabled = !on; b.textContent = on ? this.go : 'Loading' }
  /** The way on from the results. label: null while the next world is not ready, '' when it did not arrive. */
  on(label) { const b = this.cover.querySelector('[data-does=on]'); b.disabled = !label; b.hidden = label === ''; b.textContent = label ?? 'Loading'; if (label && this.root.dataset.page === 'results' && !this.cover.contains(document.activeElement)) b.focus({ preventScroll: true }) }      // it could not take the focus before
  press(what, on) { for (const b of this.root.querySelectorAll(`[data-does=${what}]`)) b.setAttribute('aria-pressed', on) }

  /** most: the most butterflies of any flight before this one. home: what there is to say of the nest. fresh: the feathers this flight has brought. again: what the button says that stays in this world. */
  results(over, most, words, home = '', fresh = null, again = 'Fly again') { this.root.querySelector('#fresh').innerHTML = fresh ? feather(fresh.inks) + earned(fresh) : ''; for (const [id, text] of Object.entries({ ...sum(over, most, words), home, again })) this.root.querySelector(`#${id}`).textContent = text; this.root.querySelector('#title').dataset.won = over.won ? '1' : ''; this.list(over, words) }
  list(over, { encounters, secrets = [], clues }) {
    const found = ([id]) => over.found.includes(id), all = [...encounters.filter(found), ...secrets.filter(found), ...encounters.filter((e) => !found(e))]      // what is still to be found stands together, with its clues
    this.root.querySelector('#moments').innerHTML = all.map(([id, name]) => (over.found.includes(id) ? `<li data-found>${CHECK}${name}</li>` : `<li><span></span>${name}<small>${clues[id]}</small></li>`)).join('')
  }

  trouble(e) {
    const [what, remedy] = TROUBLE[TROUBLE[e.name] ? e.name : /webgl/i.test(String(e)) ? 'webgl' : 'other']
    this.root.querySelector('#trouble').textContent = what; this.root.querySelector('#remedy').textContent = remedy
  }
}
