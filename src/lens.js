// Everything between the lit scene and the screen: mist with sunbeams, focus, movement, bloom, the film's colour curve and grain.
import * as THREE from 'three'
import { BRIEF, backdrop, hash, light, sun } from './glsl.js'

const vertex = /* glsl */ `${BRIEF} in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const head = /* glsl */ `${BRIEF} in vec2 vUv; out vec4 colour;
uniform highp sampler2D uDepth; uniform mat4 uUnproject; uniform vec3 uEye; uniform vec2 uNearFar; uniform vec2 uSize; uniform float uFrame;
float away(float d) { float n = uNearFar.x, f = uNearFar.y; return n * f / (f - d * (f - n)); }      // along the view axis, cm
vec3 placeOf(vec2 uv, float d) { vec4 p = uUnproject * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
`

// The film's air: clear air and mist, each gathering the sun along the line of sight through the sun's picture, and shafts of light laid by hand.
// Fitted to the film's own frames: surface light keeps rgb * a of itself and gets rgb of ours.
const mist = /* glsl */ `${head}${light}
uniform vec3 uAirRgb, uBeam, uMistRgb, uMistSun, uShaftRgb;
uniform float uAir, uReach, uMist, uExposure, uDoor, uClear; uniform int uSteps, uShafts; uniform vec4 uShaft[14]; uniform float uShaftLight[14];
float hg(float g, float c) { float k = max(1.0 + g * g - 2.0 * g * c, 1e-3); return 0.0795775 * (1.0 - g * g) / (k * sqrt(k)); }
float shaft(vec3 v, float d, vec4 at, float strength) {
  float b = dot(v, SUN), s2 = max(1.0 - b * b, 0.0144), sn = sqrt(s2); vec3 q = uEye - at.xyz;
  float off = dot(q, normalize(cross(v, SUN))) / at.w, near = (b * dot(q, SUN) - dot(q, v)) / s2, k = sn / at.w * 1.2, a = 0.5 / max(sn, 0.17);
  return exp(-off * off) * max(0.5 * (tanh(clamp((d - near) * k, -20.0, 20.0)) + tanh(clamp(near * k, -20.0, 20.0))), 0.0) * strength * a * a;
}
void main() {
  float z = texture(uDepth, vUv).r;
  vec3 v = placeOf(vUv, z) - uEye; float d = length(v); v /= d;
  if (z >= 1.0) d = 20000.0;
  if (uDoor > 0.0 && v.z < -0.02) d = mix(d, min(d, max((-1012.0 - uEye.z) / v.z, 0.0)), uDoor);      // the air of the forest ends with its last leaves: over the meadow it is clear
  // sixteen different starts in every four by four points: the pass after this one takes the mean of exactly these, so no pattern is left in smooth haze
  ivec2 g = ivec2(gl_FragCoord.xy) & 3; int o = (g.x ^ g.y) & 1, w = (g.x ^ g.y) >> 1;
  float far = min(d, 620.0), step_ = far / float(uSteps), j = (float(o * 8 + (g.y & 1) * 4 + w * 2 + (g.y >> 1)) + 0.5) / 16.0; vec2 sun = vec2(0.0);
  for (int k = 0; k < uSteps; k++) { float s = (float(k) + j) * step_; sun += airSun(uEye + v * s) * vec2(s < uReach ? 0.0005 : 0.0, 0.0016) * exp(-vec2(0.0005, 0.0016) * s); }
  sun *= step_;
  float c = dot(v, SUN), q = 1.0 - exp(-0.0005 * max(d - 1.5, 0.0)), near = 1.0 - exp(-0.0005 * min(d, uReach)), beams = 0.0;
  for (int k = 0; k < uShafts; k++) beams += shaft(v, d, uShaft[k], uShaftLight[k]);
  vec3 add = uAirRgb * q * (0.85 + 0.55 * v.y) + uBeam * (sun.x + 0.42 * max(q - near, 0.0)) * (0.78 * hg(0.74, c) + 0.22 * hg(-0.18, c)) * uAir + uShaftRgb * beams;
  float m = 1.15 * pow(1.0 - exp(-0.0016 * d), 1.35), s = sun.y * pow(max(sun.y, 1e-6) / 0.12, 0.3), keep = 1.0 - 0.6 * min(uMist, 1.25) * m;      // however thick it is, something of what stands far away comes through
  colour = vec4(add * keep + uMist * (m * uMistRgb + s * uMistSun) / uExposure, (1.0 - q) * keep);
  if (away(z) > 1500.0) colour = mix(colour, vec4(0.0, 0.0, 0.0, 1.0), max(uDoor, uClear));      // the valley's picture has its own haze
}`

// The mist in the light of lanterns and mushrooms (night/glow.js), added to the mist: it is so soft that two looks do, with the sixteen starts. Without the wave: seen from within, a shell of light would only be a veil. A pass of its own, so that a world without them has nothing of it.
const trace = /* glsl */ `${head}
${light} uniform float uMist;
void main() {
  vec3 v = placeOf(vUv, texture(uDepth, vUv).r) - uEye, to, sum = vec3(0.0); float d = length(v), far = min(d, 620.0); v /= d;
  ivec2 g = ivec2(gl_FragCoord.xy) & 3; int o = (g.x ^ g.y) & 1, w = (g.x ^ g.y) >> 1; float j = (float(o * 8 + (g.y & 1) * 4 + w * 2 + (g.y >> 1)) + 0.5) / 16.0;
  for (float k = 0.0; k < 2.0; k++) { float s = (k + j) * far * 0.5; sum += thrown(uEye + v * s, to, 0.0) * exp(-0.0021 * s); }
  colour = vec4(sum * far * 0.000085 * uMist, 0.0);
}`

// What stands behind water and wings: the solid world, with the forest's far end where nothing stands, at half size and with softer and softer copies.
const world = /* glsl */ `${head}${sun}${backdrop}
uniform sampler2D uFrom;
void main() { float d = texture(uDepth, vUv).r; vec3 c = texture(uFrom, vUv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); colour = vec4(d >= 1.0 ? behind(normalize(placeOf(vUv, d) - uEye)) : clamp(c, 0.0, 24.0), away(d)); }`

const calm = /* glsl */ `${head} uniform sampler2D uFrom;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uFrom, 0)); float z = away(texture(uDepth, vUv).r), w = 1e-3; vec4 s = texture(uFrom, vUv) * w;      // a lone point, as at the tip of a hair, keeps its own air: without any it would be a black dot
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    vec2 at = vUv + (vec2(x, y) - 1.5) * px; float k = exp(-abs(away(texture(uDepth, at).r) - z) / (z * 0.08 + 0.5));
    s += texture(uFrom, at) * k; w += k;
  }
  colour = s / max(w, 1e-4);
#ifdef THREADS                                              // at night: a thread that only this place shows has no neighbour at its distance. It keeps its own air, or it would be black
  if (w < 1e-4) colour = texture(uFrom, vUv);
#endif
}`

const compose = /* glsl */ `${head}${sun}${backdrop}
uniform sampler2D uScene, uMist; uniform float uDoor;
vec4 airAt(vec2 at, float z) {
  vec2 size = vec2(textureSize(uMist, 0)), f = fract(at * size - 0.5), base = (floor(at * size - 0.5) + 0.5) / size; vec4 m = vec4(0.0); float w = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(k & 1, k >> 1), uv = base + o / size; float b = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y) + 1e-3;
    b *= exp(-abs(away(texture(uDepth, uv).r) - z) / (z * 0.08 + 0.5)) + 1e-4;
    m += texture(uMist, uv) * b; w += b;
  }
  return m / w;
}
float nearness(float d) { return d < 1.0 ? 1.0 / away(d) : 0.0; }
void main() {
  vec4 s = texture(uScene, vUv); if (any(isnan(s)) || any(isinf(s))) s = vec4(0.0); s.rgb = max(s.rgb, 0.0);
  float d = texture(uDepth, vUv).r, mine = nearness(d), sky = d < 1.0 ? 0.0 : 1.0, front = 1.0; vec4 air = airAt(vUv, away(d));
  #ifdef LOOKS
  // A point on an outline is the mean of four looks, some at something near, some past it. Everything solid writes its nearness into alpha, so the mean of that tells
  // the share of each, and air and sky come in the same shares; given by one depth alone they put a row of steps and white dots along every edge.
  if (s.a < 0.5 && abs(s.a - mine) > 0.04 * mine + 2e-4) {
    float other = mine; vec2 by = vUv;
    for (int k = 0; k < 9; k++) { vec2 at = vUv + vec2(k % 3 - 1, k / 3 - 1) / uSize; float q = nearness(texture(uDepth, at).r); if ((q - s.a) * (mine - s.a) <= 0.0 && abs(q - mine) > abs(other - mine)) { other = q; by = at; } }
    if (other != mine) {
      float share = clamp((s.a - mine) / (other - mine), 0.0, 1.0); air = mix(air, airAt(by, other > 0.0 ? 1.0 / other : uNearFar.y), share);
      front = other > mine ? share : 1.0 - share;
      if (sky > 0.0) sky = 1.0 - share; else if (other == 0.0) sky = share;
    }
  }
  #endif
  if (sky > 0.0) { vec3 v = normalize(placeOf(vUv, 1.0) - uEye); s.rgb += sky * (behind(v) + halo(v) * (1.0 - uDoor)); }
  colour = vec4(s.rgb * air.a + air.rgb, front);      // alpha: how much of this point the nearer thing covers
}`

// Focus. The blur of a point is the lens opening seen from there: opening * |1/distance - 1/focus|. Two more planes can be sharp beside that one, as with a lens of two halves (uAlso: their nearness, 1/cm, and how quickly it gets soft before and behind them: 1 as with any lens, more is less of it).
const blurOf = /* glsl */ `uniform float uFocus, uOpening, uFocal; uniform vec4 uAlso; float blurAt(float z) { vec2 q = abs(uAlso.xy - 1.0 / z) * uAlso.zw; float most = min(q.x, q.y); return clamp(uFocal * uOpening * clamp(1.0 / uFocus - 1.0 / z, -most, most), -0.045 * uSize.y, 0.045 * uSize.y) * 0.5; }`   // radius in full pixels: far is plus, near is minus
// At half the size every place says how far it is out of focus (side) and shows the colour of just what is out of focus there, times how much it is (colour.a).
// So nothing of a bright sharp petal gets into the softness behind it, not even in the smaller copies: it would glow.
const prepare = /* glsl */ `${head.replace('out vec4 colour;', 'layout(location = 0) out vec4 colour; layout(location = 1) out vec4 side;')}${blurOf} uniform sampler2D uFrom;
void main() {
  vec2 px = 0.5 / uSize; vec3 s[4], c = vec3(0.0); float r[4], far = 0.0, near = 0.0, w = 0.0;
  for (int k = 0; k < 4; k++) { vec2 uv = vUv + (vec2(k & 1, k >> 1) * 2.0 - 1.0) * px; s[k] = texture(uFrom, uv).rgb; r[k] = blurAt(away(texture(uDepth, uv).r)); far = max(far, r[k]); near = min(near, r[k]); }
  float at = -near > far ? near : far;
  for (int k = 0; k < 4; k++) { float g = (max(r[k] * at, 0.0) + 0.001) / (1.0 + max(s[k].r, max(s[k].g, s[k].b)) * 0.15); c += min(s[k], vec3(12.0)) * g; w += g; }
  side = vec4(at); colour = vec4(c / w, 1.0) * (abs(at) + 0.04);
}`
const gather = /* glsl */ `${head} uniform sampler2D uFrom, uSide; uniform int uTaps; uniform float uLargest;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uFrom, 0)); vec4 m = texture(uFrom, vUv); float here = texture(uSide, vUv).r, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float reach = uLargest * 0.5, mine = abs(here) * 0.5, lod = max(log2(reach * sqrt(3.1416 / float(uTaps))) - 0.5, 0.0), soft = exp2(lod) * 0.5 + 0.5, w = 0.02 + smoothstep(0.5, 1.2, mine), cover = 0.0; vec3 sum = m.rgb / m.a * w;
  for (int k = 0; k < uTaps; k++) {
    float r = sqrt((float(k) + 0.5) / float(uTaps)) * reach, t = a + float(k) * 2.3999632; vec2 at = vUv + vec2(cos(t), sin(t)) * r * px;
    vec4 s = textureLod(uFrom, at, lod); float there = textureLod(uSide, at, lod).r, theirs = abs(there) * 0.5, behind = step(here + 0.5, there);
    theirs = mix(theirs, min(theirs, mine), behind);                     // what lies further back does not spill over what is sharp in front of it
    float k1 = smoothstep(r - soft, r + soft, theirs) * min(max(mine * mine, 0.6) / max(theirs * theirs, 0.6), 6.0);
    k1 += behind * 0.05 * smoothstep(1.2, 0.5, mine) * exp(-r / soft);      // a sharp place is drawn elsewhere: here it holds what lies behind it, for its neighbours
    sum += s.rgb / s.a * k1; w += k1; if (there < 0.0) cover += smoothstep(r - soft, r + soft, abs(there) * 0.5);
  }
  colour = vec4(sum / w, clamp(cover / float(uTaps) * 2.2, 0.0, 1.0));
}`
// The taps of neighbours were turned against each other; a small ring evens that out.
const even = /* glsl */ `${head} uniform sampler2D uFrom, uSide; uniform float uRing;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uFrom, 0)); float mine = abs(texture(uSide, vUv).r) * 0.5, r = min(uRing, mine * 0.35); vec4 m = texture(uFrom, vUv), s = m; float w = 1.0;
  for (int k = 0; k < 8; k++) { float t = float(k) * 0.7853982 + 0.3; vec2 at = vUv + vec2(cos(t), sin(t)) * r * (k % 2 == 0 ? 1.0 : 0.55) * px; float b = 1.0 - min(abs(abs(texture(uSide, at).r) * 0.5 - mine) / (mine + 0.5), 1.0); s += texture(uFrom, at) * b; w += b; }
  colour = s / w;
}`
const focus = /* glsl */ `${head}${blurOf} uniform sampler2D uFrom, uSoft;
void main() {
  float here = blurAt(away(texture(uDepth, vUv).r)), r = abs(here), w = 1.0; vec4 s = texture(uSoft, vUv), own = texture(uFrom, vUv); vec3 c = own.rgb;
  // for a blur of a few pixels the picture of half the size is too coarse: a thin bright stem became a row of beads
  if (r > 0.4 && r < 5.0) for (int k = 0; k < 8; k++) {
    float t = float(k) * 2.3999632, far = sqrt((float(k) + 0.5) / 8.0) * min(r, 3.2); vec2 at = vUv + vec2(cos(t), sin(t)) * far / uSize;
    float k1 = clamp(abs(blurAt(away(texture(uDepth, at).r))) - far + 1.0, 0.0, 1.0); c += min(texture(uFrom, at).rgb, vec3(12.0)) * k1; w += k1;      // what is sharp does not spill
  }
  colour = vec4(mix(c / w, s.rgb, max(smoothstep(2.6, 4.8, r), s.a)), 1.0);
  // on the outline of something sharp only the share of what lies behind it is exchanged, sharp for soft
  if (own.a < 1.0) {
    float front = here, back = here; vec2 by = vUv;
    for (int k = 0; k < 9; k++) { vec2 at = vUv + vec2(k % 3 - 1, k / 3 - 1) / uSize; float q = blurAt(away(texture(uDepth, at).r)); front = min(front, q); if (q > back) { back = q; by = at; } }
    vec3 mixed = clamp(own.rgb + (1.0 - own.a) * (s.rgb - texture(uFrom, by).rgb), min(own.rgb, s.rgb), max(own.rgb, s.rgb));
    colour.rgb = mix(colour.rgb, mix(mixed, s.rgb, s.a), smoothstep(2.6, 4.8, back) * smoothstep(3.0, 1.0, abs(front)));
  }
  colour.a = max(colour.r, max(colour.g, colour.b));           // for light that falls on it afterwards (night/sparks.js)
}`

// Movement: every point is smeared along the way it took across the picture while the shutter was open. Our beak turns with us and takes none: where a world says how near our own things are (own, in cm), they stay sharp, and nothing of them runs into what is behind them.
const smear = /* glsl */ `${head} uniform sampler2D uFrom; uniform mat4 uWas; uniform float uShutter, uOwn;
void main() {
  vec4 was = uWas * vec4(placeOf(vUv, min(texture(uDepth, vUv).r, 0.99999)), 1.0);
  vec2 go = (vUv - (was.xy / was.w * 0.5 + 0.5)) * uShutter; if (was.w <= 0.0) go = vec2(0.0);
  bool own = uOwn > 0.0 && vUv.y < 0.45 && abs(vUv.x - 0.5) * uSize.x < 0.2 * uSize.y; if (own && away(texture(uDepth, vUv).r) < uOwn) go = vec2(0.0);      // it stands at the foot of the picture, in the middle: nowhere else does one need to look
  float l = length(go * uSize), most = 0.10 * uSize.y; if (l > most) go *= most / l;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(uFrame, 64.0), vec2(0.06711056, 0.00583715)))) - 0.5, whole = 0.0; vec3 c = vec3(0.0);
  int n = l < 0.8 ? 1 : int(min(l * 0.8 + 3.0, float(LOOKS)));      // too few looks draw a bright edge as a comb
  for (int k = 0; k < n; k++) { vec2 at = vUv - go * ((float(k) + 0.5 + j) / float(n) - 0.5) * (n == 1 ? 0.0 : 1.0); if (own && n > 1 && away(textureLod(uDepth, at, 0.0).r) < uOwn) continue; c += textureLod(uFrom, at, 0.0).rgb; whole += 1.0; }
  colour = vec4(whole > 0.0 ? c / whole : texture(uFrom, vUv).rgb, 1.0);
}`

const shrink = /* glsl */ `${BRIEF} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom; uniform float uKeep;
void main() {
  vec2 p = 1.0 / vec2(textureSize(uFrom, 0)); vec3 s = texture(uFrom, vUv).rgb * 4.0;
  for (int k = 0; k < 4; k++) { vec2 o = (vec2(k & 1, k >> 1) * 2.0 - 1.0) * p; s += texture(uFrom, vUv + o).rgb; }
  s /= 8.0; if (uKeep > 0.0) { float l = max(s.r, max(s.g, s.b)), x = max(l - uKeep, 0.0); s *= x * x / (x + 0.6) / max(l, 1e-4); s = min(s, vec3(40.0)); }
  colour = vec4(s, 1.0);
}`
const grow = /* glsl */ `${BRIEF} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom, uAdd; uniform float uSpread;
void main() {
  vec2 p = 1.0 / vec2(textureSize(uFrom, 0)); vec3 s = vec3(0.0);
  for (int k = 0; k < 4; k++) { vec2 o = (vec2(k & 1, k >> 1) * 2.0 - 1.0) * p; s += texture(uFrom, vUv + o * 0.5).rgb * 2.0; vec2 q = k == 0 ? vec2(p.x, 0.0) : k == 1 ? vec2(-p.x, 0.0) : k == 2 ? vec2(0.0, p.y) : vec2(0.0, -p.y); s += texture(uFrom, vUv + q).rgb; }
  colour = vec4(texture(uAdd, vUv).rgb + s / 12.0 * uSpread, 1.0);
}`

const last = /* glsl */ `${BRIEF} in vec2 vUv; out vec4 colour;
uniform sampler2D uFrom, uGlow; uniform sampler3D uCurve;
#ifdef EDGES
// Phones draw one look a pixel; steps along edges are found by their brightness and blended along the edge (after Timothy Lottes' FXAA).
float bright(vec3 c) { return sqrt(dot(c / (c + 0.35), vec3(0.299, 0.587, 0.114))); }
vec3 sharp(vec2 uv) {
  vec2 p = 1.0 / vec2(textureSize(uFrom, 0)); vec3 m = texture(uFrom, uv).rgb;
  float l = bright(m), a = bright(texture(uFrom, uv + vec2(-p.x, -p.y)).rgb), b = bright(texture(uFrom, uv + vec2(p.x, -p.y)).rgb), c = bright(texture(uFrom, uv + vec2(-p.x, p.y)).rgb), d = bright(texture(uFrom, uv + p).rgb);
  float lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d))); if (hi - lo < max(0.03, hi * 0.12)) return m;
  vec2 go = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float least = 1.0 / (min(abs(go.x), abs(go.y)) + max((a + b + c + d) * 0.03125, 0.0078125)); go = clamp(go * least, -8.0, 8.0) * p;
  vec3 near = 0.5 * (texture(uFrom, uv - go / 6.0).rgb + texture(uFrom, uv + go / 6.0).rgb), wide = near * 0.5 + 0.25 * (texture(uFrom, uv - go * 0.5).rgb + texture(uFrom, uv + go * 0.5).rgb); float w = bright(wide);
  return w < lo || w > hi ? near : wide;
}
#else
vec3 sharp(vec2 uv) { return texture(uFrom, uv).rgb; }
#endif
 uniform sampler2D uPupil, uSoft; uniform float uExposure, uBloom, uGrain, uFrame, uFade, uWet, uFaint, uWorldly; uniform vec3 uFadeTo, uGloom;
${hash}
float cloud(vec2 p) { vec2 c = floor(p), f = p - c; f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(c), hash(c + vec2(1.0, 0.0)), f.x), mix(hash(c + vec2(0.0, 1.0)), hash(c + 1.0), f.x), f.y); }
// Water in our eyes. First a film that bends the picture and runs off in half a second ...
vec2 film(vec2 uv, float wide) {
  vec2 p = uv * vec2(wide, 1.0) * vec2(3.4, 2.3) + vec2(0.0, 2.6 * (1.0 - uWet)); const float e = 0.12; float h = cloud(p);
  return vec2(cloud(p + vec2(e, 0.0)) - h, cloud(p + vec2(0.0, e)) - h) * 0.30 * smoothstep(0.55, 1.0, uWet);
}
// ... then a few drops far from the middle, too close to be sharp, with the forest on its head in them.
void drops(inout vec3 c, vec2 uv, float wide) {
  const float n = 3.4; vec2 p = uv * vec2(wide, 1.0) * n, cell = floor(p);
  for (int j = 0; j < 9; j++) {
    vec2 k = cell + vec2(j % 3, j / 3) - 1.0; float h = hash(k + 3.0), born = hash(k * 1.7 + 11.0); if (born > 0.55) continue;
    vec2 at = k + 0.5 + (vec2(hash(k + 23.0), hash(k + 19.0)) - 0.5) * 0.6, side = (at / n / vec2(wide, 1.0) - 0.5) * 2.0; at.y -= 0.35 * h * (1.0 - uWet);
    float life = clamp((uWet - born * 0.8) * 4.0, 0.0, 1.0) * smoothstep(0.50, 0.85, length(side)), r = (0.10 + 0.20 * h * h) * sqrt(life); vec2 d = (p - at) / max(r, 1e-4); float l = length(d); if (l > 1.0) continue;
    vec3 seen = vec3(0.0); for (int i = 0; i < 8; i++) { float a = float(i) * 2.4, far = sqrt((float(i) + 0.5) / 8.0) * 0.035; vec4 s = textureLod(uSoft, clamp((at / n - d * r / n * 2.6 + far * vec2(cos(a), sin(a))) / vec2(wide, 1.0), 0.0, 1.0), 3.5); seen += s.rgb / max(s.a, 1e-3); }
    c = mix(c, seen / 8.0 * (1.0 + 0.45 * smoothstep(0.2, 1.0, l) * -d.y), 0.92 * smoothstep(1.0, 0.70, l));
  }
}
void main() {
  vec2 at = vUv, size = vec2(textureSize(uFrom, 0)); float wide = size.x / size.y, shine = 1.0;
  if (uWet > 0.0) { vec2 go = film(vUv, wide); at = 1.0 - abs(1.0 - abs(vUv + go)); shine += 6.0 * go.y; }
  vec3 c = (sharp(at) + texture(uGlow, at).rgb * uBloom) * shine;
  if (uWet > 0.0) drops(c, vUv, wide);
  c *= uExposure * exp2(texelFetch(uPupil, ivec2(0), 0).r);
  if (uGloom.z > 0.0) c *= exp2(-uGloom.z * smoothstep(0.08, 0.80, distance((vUv * 2.0 - 1.0) * vec2(wide, 1.0), uGloom.xy) / sqrt(wide * wide + 1.0)));      // everything sinks into the dark but one place
  float n = float(textureSize(uCurve, 0).x);
  c = clamp((log2(max(c, vec3(1e-5))) + 10.0) / 16.0, 0.0, 1.0);
  c = texture(uCurve, c * (n - 1.0) / n + 0.5 / n).rgb;
  vec2 q = (vUv * 2.0 - 1.0) * vec2(wide, 1.0); float r2 = dot(q, q) / (wide * wide + 1.0); c *= exp2(-0.0909 * r2 * sqrt(r2));      // the film's corners
  if (uFaint > 0.0) { float e = smoothstep(1.25 - 1.05 * uFaint, 1.55 - 0.75 * uFaint, sqrt(r2) + 0.03 * sin(uWorldly * 7.0)); c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * 0.25, e * 0.92); }      // before we faint the edges close in
  float g = hash(gl_FragCoord.xy + fract(uFrame * 0.618034) * 961.0) + hash(gl_FragCoord.xy * 1.31 + fract(uFrame * 0.754877) * 577.0) - 1.0, l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += g * uGrain * (0.30 + 2.8 * l * (1.0 - l));
  colour = vec4(mix(c, uFadeTo, uFade), 1.0);
}`

// An eye gets used to the dark. The film set its light by hand for every moment; off its path a place can be darker than anything in the film, and only then
// the picture opens up, by as much as is missing to the film's darkest frame. r: how far, in stops; g: how bright the picture is, mean of log2.
const pupil = /* glsl */ `${head}
uniform sampler2D uFrom, uHad; uniform float uExposure; uniform vec2 uQuick;
void main() {
  float sum = 0.0;
  for (int k = 0; k < 160; k++) sum += log2(max(dot(textureLod(uFrom, (vec2(k % 16, k / 16) + 0.5) / vec2(16.0, 10.0), 0.0).rgb, vec3(0.2126, 0.7152, 0.0722)) * uExposure, 0.0) + 0.004);
  float mean = sum / 160.0, want = clamp((-4.5 - mean) * 1.0, 0.0, 1.5), had = texelFetch(uHad, ivec2(0), 0).r;
  colour = vec4(mix(had, want, want > had ? uQuick.x : uQuick.y), mean, 0.0, 1.0);
}`

const triangle = new THREE.BufferGeometry()
triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

class Pass {
  constructor(fragmentShader, uniforms, defines = {}, how = {}) {
    this.uniforms = uniforms
    this.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, ...how })
    this.scene = new THREE.Scene()
    const mesh = new THREE.Mesh(triangle, this.material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
  }
  draw(renderer, target) { renderer.setRenderTarget(target); renderer.render(this.scene, flat) }
}

const picture = (w, h, extra = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...extra })

export class Lens {
  constructor(renderer, shared, quality) {
    this.renderer = renderer
    this.quality = quality
    this.veils = shared.uDusk.value > 0
    this.fresh = true; this.whole = false                    // whole: everything that lives in the forest is there
    this.fine = new THREE.Scene(); this.front = new THREE.Scene()
    const u = (value) => ({ value })
    this.view = { uDepth: u(null), uUnproject: u(new THREE.Matrix4()), uEye: u(new THREE.Vector3()), uNearFar: u(new THREE.Vector2()), uSize: u(new THREE.Vector2()), uFrame: u(0) }
    this.air = { uAir: u(1), uReach: u(520), uMist: u(1), uExposure: u(1), uSteps: u(quality.steps), uShafts: u(0), uShaft: u(Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 1))), uShaftLight: u(new Array(14).fill(0)) }
    this.glass = { uFocus: u(34), uOpening: u(0.14), uFocal: u(1280), uAlso: u(new THREE.Vector4(0, 0, 1e6, 1e6)) }
    this.was = new THREE.Matrix4(); this.pupils = [0, 1].map(() => picture(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }))
    const v = this.view
    this.passes = {
      world: new Pass(world, { ...shared, ...v, uFrom: u(null) }),
      mist: new Pass(mist, { ...shared, ...v, ...this.air }),
      trace: new Pass(trace, { ...shared, ...v, uMist: this.air.uMist }, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
      calm: new Pass(calm, { ...v, uFrom: u(null) }, shared.uDusk.value > 0 ? { THREADS: '' } : {}),
      compose: new Pass(compose, { ...shared, ...v, uScene: u(null), uMist: u(null) }, quality.samples ? { LOOKS: '' } : {}),
      prepare: new Pass(prepare, { ...v, ...this.glass, uFrom: u(null) }),
      gather: new Pass(gather, { ...v, uFrom: u(null), uSide: u(null), uTaps: u(quality.taps), uLargest: u(20) }),
      even: new Pass(even, { ...v, uFrom: u(null), uSide: u(null), uRing: u(2) }),
      focus: new Pass(focus, { ...v, ...this.glass, uFrom: u(null), uSoft: u(null) }),
      smear: new Pass(smear, { ...v, uFrom: u(null), uWas: u(this.was), uShutter: u(1), uOwn: u(0) }, { LOOKS: quality.detail > 0.6 ? 24 : 12 }),
      shrink: new Pass(shrink, { uFrom: u(null), uKeep: u(0) }),
      grow: new Pass(grow, { uFrom: u(null), uAdd: u(null), uSpread: u(1) }),
      pupil: new Pass(pupil, { uFrom: u(null), uHad: u(null), uExposure: this.air.uExposure, uQuick: u(new THREE.Vector2(1, 1)) }),
      last: new Pass(last, { uFrom: u(null), uGlow: u(null), uCurve: u(null), uPupil: u(null), uSoft: u(null), uExposure: u(Math.SQRT2), uBloom: u(0.16 / 4), uGrain: u(0.0206), uWet: u(0), uFaint: u(0), uWorldly: u(0), uFrame: v.uFrame, uFade: u(0), uFadeTo: u(new THREE.Vector3()), uGloom: u(new THREE.Vector3()) }, quality.samples ? {} : { EDGES: '' }),
    }
  }

  /** The pictures it works with. They remain the same ones when their size changes: a world that is being made ready beside this one draws into them all the while. */
  pictures() {
    const p = (how) => picture(1, 1, how), fine = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }, depthTexture = this.view.uDepth.value = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    this.scene = p({ depthBuffer: true, depthTexture, samples: this.quality.samples }); this.a = p(); this.b = p()
    this.world = p(fine); this.mistA = p(); this.mistB = p(); this.halfA = p({ count: 2, ...fine }); this.halfA.textures[1].format = THREE.RedFormat; this.halfB = p(); this.halfC = p()
    this.small = Array.from({ length: 6 }, () => p()); this.large = this.small.map(() => p())
  }
  size(w, h) {
    if (!this.scene) this.pictures()
    const depth = this.view.uDepth.value; depth.dispose(); depth.image.width = w; depth.image.height = h; depth.needsUpdate = true      // setSize() leaves this one as it was
    let x = Math.ceil(w / 2), y = Math.ceil(h / 2); const to = (...all) => { for (const t of all) t.setSize(x, y) }
    to(this.world, this.mistA, this.mistB, this.halfA, this.halfB, this.halfC); this.small.forEach((t, k) => { x = Math.ceil(x / 2); y = Math.ceil(y / 2); to(t, this.large[k]) }); x = w; y = h; to(this.scene, this.a, this.b)
    this.view.uSize.value.set(w, h); this.w = w; this.h = h
  }

  /** The solid world is drawn: keep a copy for everything one can look through, which is drawn next. */
  keep(camera) {
    const { renderer: r, passes: p, view: v } = this
    v.uEye.value.copy(camera.position); v.uNearFar.value.set(camera.near, camera.far)
    v.uUnproject.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert()
    p.world.uniforms.uFrom.value = this.scene.texture; p.world.draw(r, this.world)
    r.setRenderTarget(this.scene)
  }

  /** After the scene is drawn into this.scene: finish the picture on target (null is the screen). */
  finish(camera, target = null) {
    const { renderer: r, passes: p, view: v } = this
    v.uEye.value.copy(camera.position)
    v.uNearFar.value.set(camera.near, camera.far)
    const now = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    v.uUnproject.value.copy(now).invert()
    if (this.fresh) { this.was.copy(now); this.fresh = false }              // after a jump nothing is smeared
    this.glass.uFocal.value = this.h / 2 / Math.tan((camera.fov * Math.PI) / 360)
    this.air.uExposure.value = p.last.uniforms.uExposure.value
    p.mist.draw(r, this.mistA); { const { x, y } = p.trace.uniforms.uGlows.value; if (x + y > 0) p.trace.draw(r, this.mistA) }
    p.calm.uniforms.uFrom.value = this.mistA.texture; p.calm.draw(r, this.mistB)
    p.compose.uniforms.uScene.value = this.scene.texture; p.compose.uniforms.uMist.value = this.mistB.texture; p.compose.draw(r, this.a)
    p.pupil.uniforms.uFrom.value = this.a.texture; p.pupil.uniforms.uHad.value = this.pupils[0].texture; p.pupil.draw(r, this.pupils[1]); this.pupils.reverse()
    let from = this.a, to = this.b
    const swap = () => { [from, to] = [to, from] }
    if (this.quality.taps) {
      p.prepare.uniforms.uFrom.value = from.texture; p.prepare.draw(r, this.halfA)
      const g = this.glass, z = 1 / g.uFocus.value
      p.gather.uniforms.uLargest.value = Math.min(0.045 * this.h, Math.max(2, g.uFocal.value * g.uOpening.value * Math.max(z, 1 / 2.4 - z) * 0.5))
      p.gather.uniforms.uFrom.value = this.halfA.texture; p.gather.uniforms.uSide.value = this.halfA.textures[1]; p.gather.draw(r, this.halfB)
      p.even.uniforms.uFrom.value = this.halfB.texture; p.even.uniforms.uSide.value = this.halfA.textures[1]; p.even.uniforms.uRing.value = p.gather.uniforms.uLargest.value * 0.5 * Math.sqrt(Math.PI / this.quality.taps) * 1.1; p.even.draw(r, this.halfC)
      p.focus.uniforms.uFrom.value = from.texture; p.focus.uniforms.uSoft.value = this.halfC.texture; p.focus.draw(r, to); swap()
    }
    if (this.whole && this.fine.children.some((o) => o.visible)) { r.setRenderTarget(from); r.render(this.fine, camera) }      // threads finer than a pixel, which know themselves how blurred they are
    if (p.smear.uniforms.uShutter.value > 0) { p.smear.uniforms.uFrom.value = from.texture; p.smear.draw(r, to); swap() }
    if (this.front.children.length) { r.setRenderTarget(from); r.render(this.front, camera) }            // our own wings: closer than anything, so nothing hides or blurs them
    let source = from
    const veil = this.veils ? Math.min(1, Math.max(0, (this.air.uMist.value - 1.7) / 1.3)) : 0      // thick mist scatters what shines through it: a gap among dark leaves has soft edges
    p.last.uniforms.uBloom.value = 0.04 + 0.3 * veil
    this.small.forEach((s, k) => { p.shrink.uniforms.uFrom.value = source.texture; p.shrink.uniforms.uKeep.value = k ? 0 : 1.6 - 1.55 * veil; p.shrink.draw(r, s); source = s })
    for (let k = this.small.length - 2, up = this.small[k + 1]; k >= 0; k--) { p.grow.uniforms.uFrom.value = up.texture; p.grow.uniforms.uAdd.value = this.small[k].texture; p.grow.draw(r, this.large[k]); up = this.large[k] }
    p.last.uniforms.uFrom.value = from.texture; p.last.uniforms.uGlow.value = this.large[0].texture; p.last.uniforms.uPupil.value = this.pupils[0].texture; p.last.uniforms.uSoft.value = this.halfA.texture
    p.last.draw(r, target)
    this.was.copy(now)
    v.uFrame.value = (v.uFrame.value + 1) % 1024
  }
}
