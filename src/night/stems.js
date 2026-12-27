// Thin stems in the night. Against the mist one sees them all, and one that is narrower than a pixel breaks into dots and dashes, worst on phones, which draw a single look a pixel. So every point
// of a stem knows how thick the stem is there, in the place of a uv for which stems have no use. The vertex shader keeps it as wide as the picture can show, and no highlight on it gets narrower than a pixel.

const STEM = 7, MOST = 16      // the layer of stems; what is thicker than a sixteenth of its plant's extent needs no help
/** uv.x for a stem of this radius, as a share of its plant's extent. */
export const stout = (r) => Math.max(1, Math.min(65535, r * MOST * 65535))

/** uv for a shape with stems: x becomes the radius of the stem, as a share of extent / MOST. lists: the triangles of every level. */
export function girth({ position: p, normal: n, uv }, lists) {
  const own = uv.slice(), many = n.length / 4, r = new Float32Array(many).fill(9)
  const each = (f) => { for (const list of lists) for (let j = 0; j < list.length; j++) { const a = list[j], b = list[j % 3 === 2 ? j - 2 : j + 1]; if (n[a * 4 + 3] === STEM && n[b * 4 + 3] === STEM) f(a, b) } }
  each((a, b) => {      // two points of a ring lie as far apart as their normals do, times the radius
    let far = 0, turns = 0; for (let c = 0; c < 3; c++) { const t = (n[a * 4 + c] - n[b * 4 + c]) / 127; far += (t * (p[a * 4 + c] - p[b * 4 + c])) / 32767; turns += t * t }
    if (turns > 0.1 && far > 0) { const q = far / turns; if (q < r[a]) r[a] = q; if (q < r[b]) r[b] = q }
  })
  for (let k = 0; k < 2; k++) each((a, b) => { if (r[a] > 1) r[a] = r[b]; else if (r[b] > 1) r[b] = r[a] })
  for (let i = 0; i < many; i++) if (n[i * 4 + 3] === STEM) { own[i * 2] = stout(r[i]); own[i * 2 + 1] = 0 }
  return own
}

/** For the vertex shader, after HANGS of moss.js. LEAST: half the width, in pixels, below which no stem falls. Gives half its own width in pixels. */
export const SLENDER = /* glsl */ `
float slender(inout vec3 p, vec3 n) {
  float px = uPixel * distance(cameraPosition, p), r = uv.x / ${MOST}.0 * sizeOf() / px;
  if (uv.x < 1.0) p += normalize(n) * px * max(LEAST - r, 0.0) * step(0.08, r);      // what is finer still would only be too much of it
  return r;
}`
