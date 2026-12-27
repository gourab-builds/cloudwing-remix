// What the browser remembers between visits, in one record. Without storage the game simply forgets.
import { bare } from './home.js'

const KEY = 'hummingbird.2', EMPTY = { worlds: {}, told: [], looks: [], look: 'emerald', sound: true, calm: null }

export class Store {
  constructor(at) {
    try { this.at = at ?? localStorage; this.data = { ...EMPTY, ...JSON.parse(this.at.getItem(KEY) ?? '{}') } } catch { this.data = { ...EMPTY, told: [], looks: [] } }
    this.nest = this.data.nest = { ...bare(), ...this.data.nest }      // the rules themselves change it (home.js), and the next set() keeps it
    const { most, runs, ...rest } = this.data; if (runs) this.data = { ...rest, worlds: { morning: { most, runs }, ...rest.worlds } }      // a record from the time when there was only the morning
  }
  set(change) { Object.assign(this.data, change); try { this.at.setItem(KEY, JSON.stringify(this.data)) } catch { /* private window */ } }
  told(id) { return this.data.told.includes(id) }
  tell(id) { if (!this.told(id)) this.set({ told: [...this.data.told, id] }) }
  /** How many flights there were through a world, and the most that came of one. */
  of(world) { return this.data.worlds[world] ?? { most: 0, runs: 0 } }
  /** Keep a flight; returns the most of any before it. */
  keep(world, { sent }) { const { most, runs } = this.of(world); this.set({ worlds: { ...this.data.worlds, [world]: { most: Math.max(most, sent), runs: runs + 1 } } }); return most }
}
