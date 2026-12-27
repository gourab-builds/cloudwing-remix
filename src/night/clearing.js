// The clearing behind the last leaves by night: the valley of the morning under the full moon. Its picture was taken by day; here it is turned into moonlight, and the moon, the stars and now and then a shooting star are drawn above it.
import { Valley } from '../valley.js'
import { MOON } from './rules.js'

const NIGHT = {
  more: () => ({ uFalls: { value: -1 } }),      // how far the shooting star is, 0 to 1
  own: /* glsl */ `uniform highp sampler3D uNoise; uniform float uWorld, uPixel, uFalls;
const vec3 MOON = vec3(${MOON.join(', ')});
const float WIDE = 1.75;      // degrees from its middle to its edge: six times the true one, as everybody remembers it
float cloud(vec3 p) { return texture(uNoise, p).r * 0.6 + texture(uNoise, p * 2.7 + 0.3).r * 0.28 + texture(uNoise, p * 6.1 + 0.7).r * 0.12; }
// The seas are where they are on the real one, seen from Costa Rica when it has just risen: place, size, how dark.
const vec4 SEAS[9] = vec4[9](vec4(-0.30, 0.52, 0.30, 0.9), vec4(0.16, 0.46, 0.19, 1.0), vec4(0.36, 0.22, 0.23, 1.0), vec4(0.62, 0.30, 0.10, 1.0), vec4(0.58, -0.02, 0.17, 0.8), vec4(-0.60, 0.16, 0.34, 0.85), vec4(-0.24, -0.28, 0.21, 0.8), vec4(-0.52, -0.34, 0.15, 0.9), vec4(-0.05, 0.12, 0.13, 0.5));
vec3 moon(vec2 p) {
  float l = length(p); vec2 q = mat2(0.82, 0.57, -0.57, 0.82) * p; q += 0.34 * (vec2(cloud(vec3(q * 0.7, 0.2)), cloud(vec3(q * 0.7, 0.6))) - 0.5) + 0.20 * (vec2(cloud(vec3(q * 2.1, 0.1)), cloud(vec3(q * 2.1, 0.5))) - 0.5);
  float dark = 0.0; for (int k = 0; k < 9; k++) dark = max(dark, SEAS[k].w * smoothstep(1.22, 0.70, length(q - SEAS[k].xy) / SEAS[k].z));
  float grain = cloud(vec3(q * 2.3, 0.9)), t = length(q - vec2(-0.12, -0.70)), rays = smoothstep(0.75, 0.05, t) * smoothstep(0.5, 0.68, cloud(vec3(atan(q.x + 0.12, q.y + 0.70) * 1.6, t * 0.3, 0.4)));
  float v = (0.80 + 0.8 * (grain - 0.5) + 0.5 * rays + 0.4 * smoothstep(0.07, 0.03, t)) * (1.0 - 0.52 * dark) * (1.0 - 0.16 * l * l);
  return vec3(1.0, 0.955, 0.86) * v;
}
// One star in some of the squares of a net laid over the sky, none smaller than a point of the picture, so that they stand still while we look round. It is the whole sky: a cube's six sides.
float stars(vec3 d, float many, float seed) {
  vec3 a = abs(d); float m = max(a.x, max(a.y, a.z)); vec2 p = m == a.y ? d.xz / m : m == a.x ? d.zy / m : d.xy / m; float face = m == a.y ? 0.0 : m == a.x ? 3.0 + sign(d.x) : 7.0 + sign(d.z);
  p = p * many; vec2 cell = floor(p); float lit = 0.0;
  uvec2 h = uvec2(ivec2(cell) + 512 + int(seed + face * 37.0) * 64); uint n = h.x * 374761393u + h.y * 668265263u; n = (n ^ (n >> 13u)) * 1274126177u; n ^= n >> 16u; vec4 r = vec4(uvec4(n, n >> 8u, n >> 16u, n >> 24u) & 255u) / 255.0;
  vec2 at = p - cell - 0.2 - 0.6 * r.xy; float s = max(0.55 * uPixel * many, 0.012), big = pow(r.z, 7.0);
  return exp(-dot(at, at) / (2.0 * s * s)) * (0.10 + 1.6 * big) * min(1.0, 0.00055 / max(uPixel, 1e-5)) * (1.0 - 0.35 * big * (0.5 + 0.5 * sin(uWorld * (2.0 + 5.0 * r.w) + 40.0 * r.w)));
}
`,
  look: /* glsl */ `float r = degrees(acos(clamp(dot(d, MOON), -1.0, 1.0))), l = dot(c, vec3(0.24, 0.60, 0.16));
  float high = uv.y - mix(mix(0.93, 0.74, smoothstep(0.0, 0.28, at.x)), mix(0.68, 0.90, smoothstep(0.62, 1.0, at.x)), smoothstep(0.18, 0.62, at.x)), open = smoothstep(-0.03, 0.17, high), m = l * l / (l + 0.16);      // above the ridges
  // by moonlight we see hardly any colour, the shade is deep, and what is wet or white shines
  c = mix(vec3(0.26, 0.48, 1.0), vec3(0.44, 0.68, 1.0), smoothstep(0.05, 0.6, l)) * 0.112 * m / (1.0 + 1.5 * m) + c * vec3(0.004, 0.006, 0.009);
  c = mix(c, vec3(0.0022, 0.0040, 0.0060), smoothstep(0.0, 0.22, under)); c = mix(c, vec3(0.010, 0.017, 0.030), smoothstep(0.0, 1.1, beside) * 0.6);
  vec3 heaven = mix(vec3(0.0125, 0.0230, 0.0470), vec3(0.0040, 0.0078, 0.0215), smoothstep(0.02, 0.75, d.y)); c = mix(c, heaven, max(open * mix(0.70, 0.95, smoothstep(0.0, 0.40, high)), smoothstep(0.0, 0.12, out_)));
  vec3 way = normalize(vec3(0.62, 0.50, 0.61)); float band = dot(d, way), milk = exp(-band * band * 26.0) * smoothstep(0.30, 0.75, cloud(d * 1.1 + 0.37)) * smoothstep(0.02, 0.16, abs(band + 0.05 * (cloud(d * 2.0) - 0.5))), clear = open * smoothstep(0.10, 0.42, d.y) * smoothstep(4.0, 26.0, r);
  c += clear * (vec3(0.010, 0.0125, 0.020) * milk + (stars(d, 34.0, 1.0) + stars(d, 61.0, 5.0) * (0.55 + 1.2 * milk)) * vec3(0.80, 0.86, 1.0) * smoothstep(0.05, 0.30, d.y));
  vec3 across = normalize(cross(MOON, vec3(0.0, 1.0, 0.0))); vec2 disc = vec2(dot(d, across), dot(d, cross(across, MOON))) * 57.29578 / WIDE; float rim = 57.29578 * uPixel / WIDE; if (dot(d, MOON) > 0.99) c = mix(c, moon(disc) * 0.62, smoothstep(1.0 + 0.7 * rim, 1.0 - 0.7 * rim, length(disc)));
  c += vec3(0.62, 0.78, 1.0) * (0.060 * exp(-max(r - WIDE, 0.0) / 1.7) + 0.034 * exp(-r / 6.0) + 0.020 * exp(-r / 17.0)) * smoothstep(0.9, 1.0, max(length(disc), 0.9)) + vec3(1.0, 0.72, 0.42) * 0.010 * exp(-pow((r - 5.2) / 1.1, 2.0));
  if (uFalls >= 0.0 && uFalls < 1.0) { vec3 a0 = normalize(vec3(0.52, 0.66, -0.80)), b0 = normalize(vec3(-0.10, 0.40, -1.0)); float u = uFalls * 1.25; vec3 head = normalize(mix(a0, b0, u)), along = normalize(b0 - a0), off = d - head; float s = dot(off, along), w = length(off - along * s); c += clear * vec3(0.95, 0.98, 1.0) * 1.3 * step(s, 0.0) * exp(s / 0.11) * exp(-pow(w / max(0.8 * uPixel, 0.0007), 2.0)) * smoothstep(0.0, 0.15, uFalls) * smoothstep(1.0, 0.6, uFalls); }`,
}

export class Clearing extends Valley {
  static sky = NIGHT
  static plants = Valley.plants
  update(dt, story, events, stage) {
    super.update(dt, story, events, stage)
    // the first one as soon as the sky is open, then three when all of them are home, and later one now and then
    const { uFalls } = this.more, u = uFalls.value; if (story.door <= 0) { this.next = 2.4; this.fell = 0; uFalls.value = -1; return }
    if (story.won >= 0 && !this.wished) { this.wished = true; this.next = 0.5; this.fell = 0 } if (story.won < 0) this.wished = false
    if (u >= 0) uFalls.value = u + dt / 0.85 > 1 ? -1 : u + dt / 0.85
    else if ((this.next -= dt) < 0) { uFalls.value = 0; this.fell++; this.next = this.wished && this.fell < 3 ? 0.7 : 11 }
  }
}
