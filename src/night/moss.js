// The moss on the wood of the night. In the file a tuft is one stiff triangle, and against the bright mist a limb full of them wears thorns. Here each becomes a shoot that comes out of the wood and hangs:
// short nearly everywhere, long where the moss grows thick, with a round end. Which way is down only the shader knows (HANGS), because a limb may be turned as it likes.
import { add, clamp, cross, dot, length, scale, smooth, sub, unit } from '../maths.js'

export const MOSS = 13, HANG = 14, WIDE = 2      // the layer by which the shader knows it; the most a shoot hangs and is wide, in cm: a byte holds a share of these
export const isMossy = (name) => /_trunk_|_arch_|_branch_|_vine_/.test(name)
/** How long the moss hangs at a place of the wood, 0 to 1: beards two hands wide with bare stretches between them, and in a beard one lock beside the other. */
const thick = ([x, y, z]) => smooth(0.30, 1, 0.5 + 0.30 * Math.sin(0.17 * x + 1.7 * Math.sin(0.11 * z)) + 0.34 * Math.sin(0.19 * z + 0.13 * y + 1.3 * Math.sin(0.09 * y + 0.05 * z))) * (0.55 + 0.45 * Math.sin(1.1 * z + 2.1 * Math.sin(0.6 * x) + 1.4 * Math.sin(0.5 * y)))
const HAIR = [[0, 1], [1, 0]], SHORT = [[0, 0.7], [0.62, 1], [1, 0]], LONG = [[0, 0.6], [0.45, 1], [0.86, 0.72], [1, 0]], FINE = [[0, 0.6], [0.18, 0.95], [0.42, 1], [0.68, 0.85], [0.90, 0.55], [1, 0]]      // along a shoot, and how wide it is there
const LEAF = [[0, 0.16], [0.22, 0.80], [0.5, 1], [0.78, 0.64], [1, 0]]      // the same for a small leaf that grows on the wood
const BROAD = [0.18, 0.42, 0.9, 0.9], NEAR = 0.11      // half as wide as a shoot, for each of the file's levels and for the closest look
const DENSE = 0.45      // so many shoots on a square cm of wood make its outline soft close by

/**
 * attributes as in plants.bin, index: the triangles of each level. Gives the same names and as many lists of triangles. close: for the closest look, where a long tuft is two slender shoots and the short ones stand closer.
 * A shoot's points lie on its middle; uv says on which side and how far along each is, aThrough how far it moves to the side and how far down. A generator: it stops for breath as finer() does.
 */
export function* shaggy({ position: p, normal: n, uv, aFront, aThrough }, extent, index, close = false) {
  const cm = extent / 32767, from = { position: p, normal: n, uv, aFront, aThrough }, count = p.length / 4, most = count + index.reduce((s, l) => s + (l.length / 3) * (close ? 22 : 7), close ? 80000 : 4000), out = Object.fromEntries(Object.entries(from).map(([k, a]) => [k, new a.constructor((most * a.length) / count)]))
  const P = (i) => [p[i * 4] * cm, p[i * 4 + 1] * cm, p[i * 4 + 2] * cm], layer = (i) => n[i * 4 + 3], tuft = (i) => layer(i) === 7 && aFront[i * 4 + 3] === 158, green = (i) => layer(i) === 3 || layer(i) === 4; let made = 0, tri
  const point = (at, up, kind, u, v, front, through, tone) => {
    for (let c = 0; c < 3; c++) { out.position[made * 4 + c] = clamp(at[c] / cm, -32767, 32767); out.normal[made * 4 + c] = up[c] * 127 }
    out.position[made * 4 + 3] = tone; out.normal[made * 4 + 3] = kind; out.uv[made * 2] = 65535 * u; out.uv[made * 2 + 1] = 65535 * v; for (let c = 0; c < 4; c++) { out.aFront[made * 4 + c] = front[c]; out.aThrough[made * 4 + c] = through[c] } made++
  }
  const kept = new Int32Array(count).fill(-1), keep = (i) => { if (kept[i] < 0) { kept[i] = made; for (const k in out) { const size = k === 'uv' ? 2 : 4; for (let c = 0; c < size; c++) out[k][made * size + c] = from[k][i * size + c] } made++ } return kept[i] }
  // the skin of the wood, in the order of its length: what lies near a place is soon found
  const skin = []; for (let i = 0; i < count; i++) if (layer(i) === 7 && !tuft(i)) skin.push({ at: P(i), up: unit([n[i * 4], n[i * 4 + 1], n[i * 4 + 2]]) }); skin.sort((a, b) => a.at[2] - b.at[2]); const along = Float32Array.from(skin, (s) => s.at[2])
  const under = (q) => { let lo = 0, hi = skin.length, best = 144, own = null; while (lo < hi) { const m = (lo + hi) >> 1; if (along[m] < q[2] - 12) lo = m + 1; else hi = m } for (; lo < skin.length && along[lo] < q[2] + 12; lo++) { const { at } = skin[lo], d = (at[0] - q[0]) ** 2 + (at[1] - q[1]) ** 2 + (at[2] - q[2]) ** 2; if (d < best) { best = d; own = skin[lo] } } return own }

  const shoot = (rows, foot, up, lean, { stands, sinks = 0.25, hangs, broad, much, own, tone }) => {
    const start = made, ends = rows.length - 1, front = [255, 255 * much, 255 * own, 128]
    for (const [y, w] of rows) for (const s of w ? [0, 1] : [0.5]) point(add(foot, scale(lean, stands * (1 - (1 - y) ** 2) - (y ? 0 : sinks))), up, MOSS, s, y, front, [(255 * broad * w) / WIDE, 0, 0, (255 * hangs * y ** 1.6) / HANG], tone)
    for (let j = 0; j < ends; j++) { const a = start + 2 * j; if (j < ends - 1) tri.push(a, a + 1, a + 3, a, a + 3, a + 2); else tri.push(a, a + 1, a + 2) }
  }
  // The small leaves on the wood are down to a few triangles each in the file, like folded paper. What is left of one tells where its foot, its tip and its rims are: there a whole leaf goes.
  const leaf = (list) => {
    const ids = [...new Set(list)], many = ids.length; let u0 = 0, v0 = 0, mid = [0, 0, 0], up = [0, 0, 0], uu = 0, vv = 0, w = 0, on = [0, 0, 0], across = [0, 0, 0]
    for (const i of ids) { u0 += uv[i * 2] / 65535 / many; v0 += uv[i * 2 + 1] / 65535 / many; mid = add(mid, scale(P(i), 1 / many)); up = add(up, [n[i * 4], n[i * 4 + 1], n[i * 4 + 2]]) }
    for (const i of ids) { const u = uv[i * 2] / 65535 - u0, v = uv[i * 2 + 1] / 65535 - v0, d = sub(P(i), mid); uu += u * u; vv += v * v; w += u * v; across = add(across, scale(d, u)); on = add(on, scale(d, v)) }
    const det = uu * vv - w * w; if (many > 12 || det < 1e-3) return false
    ;[across, on] = [sub(scale(across, vv / det), scale(on, w / det)), sub(scale(on, uu / det), scale(across, w / det))]
    const long = length(on), wide = length(across), face = cross(across, on), flat = length(face); if (long < 0.3 || long > 14 || flat < 0.05 * long * wide) return false
    const flip = dot(face, up) < 0, over = scale(face, (flip ? -1 : 1) / flat), half = 0.5 * Math.min(1, (0.62 * long) / wide), foot = sub(add(mid, scale(across, 0.5 - u0)), scale(on, v0)), i = ids[0], front = aFront.subarray(i * 4, i * 4 + 4), through = aThrough.subarray(i * 4, i * 4 + 4), start = made, end = 3 * (LEAF.length - 2)
    for (const [y, w] of LEAF) for (const s of w ? [-1, 0, 1] : [0])      // a fold along the middle, and the tip bends down
      point(add(add(foot, scale(on, y)), add(scale(across, half * s * w), scale(over, -0.16 * long * y * y - (s ? 0 : 0.28 * half * wide * w)))), unit(add(over, add(scale(on, (0.32 * y) / long), scale(across, (-0.35 * s) / wide)))), layer(i), 0.5 + 0.5 * s * (w > 0.9 ? 1 : 0.9), y, front, through, p[i * 4 + 3])
    const side = (a, b, c) => tri.push(start + a, start + (flip ? c : b), start + (flip ? b : c)); for (let j = 0; j < end; j += 3) for (const c of [j, j + 1]) { side(c, c + 1, c + 4); side(c, c + 4, c + 3) } side(end, end + 1, end + 3); side(end + 1, end + 2, end + 3); return true
  }

  const lists = []; for (const [level, all] of index.entries()) {
    tri = []; const fine = close || !level, first = new Map(), root = new Int32Array(count).map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }, locks = new Map(), leaves = new Map(), put = (map, k, t) => { if (!map.has(k)) map.set(k, []); map.get(k).push(all[t], all[t + 1], all[t + 2]) }
    const weld = (i) => { const k = (p[i * 4] + 32768) * 4294967296 + (p[i * 4 + 1] + 32768) * 65536 + p[i * 4 + 2] + 32768; if (!first.has(k)) first.set(k, i); return first.get(k) }, whole = (i) => (tuft(i) ? weld(i) : i)      // the triangles of a tuft do not share their points, those of a leaf do
    for (let t = 0; t < all.length; t += 3) if (tuft(all[t]) || (fine && green(all[t]))) { const a = find(whole(all[t])); root[find(whole(all[t + 1]))] = a; root[find(whole(all[t + 2]))] = a }
    yield
    for (let t = 0; t < all.length; t += 3) if (tuft(all[t])) put(locks, find(weld(all[t])), t); else if (fine && green(all[t])) put(leaves, find(all[t]), t); else tri.push(keep(all[t]), keep(all[t + 1]), keep(all[t + 2]))
    for (const list of leaves.values()) if (!leaf(list)) for (const i of list) tri.push(keep(i))
    let seen = 0; for (const lock of locks.values()) {
      if (++seen % 150 === 0) yield
      // a tuft is one triangle, and its shortest side the foot; where several hang together they are a strand, that begins where it is nearest to the wood
      const at = lock.map(P), single = lock.length === 3, own = (((lock[0] * 7919) % 101) + 0.5) / 101; let foot, tip, wood
      if (single) { let least = Infinity; for (let c = 0; c < 3; c++) { const a = at[c], b = at[(c + 1) % 3], far = length(sub(a, b)); if (far < least) { least = far; foot = scale(add(a, b), 0.5); tip = at[(c + 2) % 3] } } wood = under(foot) }
      else { let near = 3, far = 0; for (const q of at) { const w = under(q), h = w ? dot(sub(q, w.at), w.up) : Infinity; if (h < near) { near = h; foot = q; wood = w } } if (wood) for (const q of at) { const d = length(sub(q, foot)); if (d > far) { far = d; tip = q } } }
      if (!wood) continue
      const much = thick(foot), to = sub(tip, foot), long = length(to), { up } = wood, full = !single || much > 0.10; if (single && dot(to, up) < -0.5 * long) continue      // what points into the wood nobody sees
      foot = sub(foot, scale(up, Math.max(0, dot(sub(foot, wood.at), up))))      // some float a little above the wood
      const rows = full ? (close ? FINE : level ? SHORT : LONG) : HAIR, lean = unit(add(up, scale(to, 0.55 / long))), beside = close && full ? unit(cross(up, to)) : null
      for (let twin = beside ? 1 : 0; twin >= 0; twin--) {
        const any = (own * (3.7 + 5 * twin)) % 1, hangs = Math.min(HANG, single ? (0.7 + 1.3 * any + 9 * much * (0.5 + 0.5 * any)) * (level ? 1.15 : 1) : long * (0.75 + 0.5 * any))
        shoot(rows, twin ? add(foot, scale(beside, 0.35)) : foot, up, lean, { stands: clamp(0.2 * long, 0.25, 0.6) * (0.7 + 0.5 * any), sinks: 0.4, hangs, broad: (close ? NEAR : BROAD[level]) * (0.75 + 0.5 * own), much, own, tone: p[lock[0] * 4 + 3] })
      }
    }
    // on a trunk the tufts of the file stand a hand apart: between them short ones that only stand
    if (close) {
      const bare = []; let area = 0; for (let t = 0; t < all.length; t += 3) if (layer(all[t]) === 7 && !tuft(all[t])) { const [a, b, c] = [P(all[t]), P(all[t + 1]), P(all[t + 2])], much = length(cross(sub(b, a), sub(c, a))) / 2; area += much; bare.push([a, sub(b, a), sub(c, a), much, all[t]]) }
      let due = 0, k = 0; const less = clamp(1 - locks.size / (DENSE * area)); for (const [a, b, c, much, i] of bare) for (due += much * DENSE * less; due > 1; due--, k++) {
        if (k % 300 === 0) yield
        let u = (0.5 + k * 0.7548777) % 1, v = (0.5 + k * 0.5698403) % 1; if (u + v > 1) { u = 1 - u; v = 1 - v }
        const foot = add(a, add(scale(b, u), scale(c, v))), { up } = under(foot) ?? { up: unit([n[i * 4], n[i * 4 + 1], n[i * 4 + 2]]) }, own = (k * 0.6180340) % 1, any = (k * 0.3247180) % 1, side = [Math.sin(k * 2.4), Math.cos(k * 2.4), Math.sin(k * 1.7)]
        shoot(HAIR, foot, up, unit(add(up, scale(side, 0.6))), { stands: 0.45 + 1.1 * any * any, hangs: 0.5 * own, broad: 0.07, much: 0, own, tone: p[i * 4 + 3] })
      }
    }
    lists.push(tri)
  }
  return { attributes: Object.fromEntries(Object.entries(out).map(([k, a]) => [k, a.slice(0, made * (k === 'uv' ? 2 : 4))])), index: lists.map((l) => (made > 65535 ? Uint32Array : Uint16Array).from(l)) }
}

/** For the vertex shader: hang() lets a shoot fall and turns its broad side to us; far away it stays at least a pixel wide. */
export const HANGS = /* glsl */ `
uniform vec3 cameraPosition; uniform float uPixel; uniform highp sampler3D uNoise;
float sizeOf() { int i = int(aPlant) * 3, w = textureSize(uPlants, 0).x; return texelFetch(uPlants, ivec2(i % w, i / w), 0).w; }      // cm: the extent of this plant
void hang(inout vec3 p, vec3 n) {
  float size = sizeOf() / 200.0;      // how big it is beside a whole limb. A twig is a limb made small: its moss is short too, and there is less of it
  vec3 up = normalize(n), down = vec3(0.0, -1.0, 0.0) + 0.85 * up * max(up.y, 0.0);      // it hangs from the sides and from below. On top of a limb it is a low cushion that only leans over
  float grows = smoothstep(0.32, 0.50, textureLod(uNoise, p * 0.035, 0.0).r * 0.55 + textureLod(uNoise, p * 0.143, 0.0).r * 0.45 + 0.12 * abs(up.y)) * step(aFront.b, 1.6 * pow(size, 1.3));      // bare bark has none: the same patches as in wood()
  p += down * aThrough.a * ${HANG}.0 * grows * min(1.0, 1.2 * size) * mix(1.0, 0.12, smoothstep(0.1, 0.8, up.y));
  vec3 to = p - cameraPosition, side = cross(mix(up, vec3(0.0, -1.0, 0.0), 0.25 + 0.6 * uv.y), to);
  p += side * (uv.x * 2.0 - 1.0) * max(aThrough.r * ${WIDE}.0 * min(1.0, 0.3 + 0.8 * size), 0.5 * uPixel * length(to) * step(0.004, aThrough.r)) * grows / max(length(side), 1e-4);
}`
