// The film's light, in GLSL. Units are centimetres, Y is up, the bird flies towards -Z.
// Numbers and formulas come from ../src/stage.py, tissue.py and film.py, so the game is lit like the film. What a world may have otherwise comes in as uniforms (light.js).

const all = (picture) => `precision highp float; precision highp int; precision ${picture} sampler2D; precision ${picture} sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;`
/** Opens every shader that reads a picture. Unasked, a phone may hand over depths and places with ten bits, and the haze gets edges. BRIEF is for the lens, which reads colours by the dozen: ten bits are enough for those, and it asks for its depth by name. */
export const EXACT = all('highp'), BRIEF = all('mediump')

/** v turned by the unit quaternion q. */
export const turnBy = 'vec3 turnBy(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }'
/** "Hash without Sine" by David Hoskins, MIT (LICENSES.txt). */
export const hash = 'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'

/** The way to the sun, for every shader that needs nothing else of the light. */
export const sun = 'uniform vec3 uSun;\n#define SUN uSun\n'
export const light = /* glsl */ `
#define PI 3.14159265
${sun}uniform vec3 uSunRgb; uniform float uSunE; uniform vec2 uBeside;
#define SUN_RGB uSunRgb
#define SUN_E uSunE
uniform highp sampler2DShadow uSunMap, uLastMap;           // the forest as the sun sees it, and the curtain of last leaves before the valley, which has a picture of its own (sunmap.js)
uniform mat4 uSunMatrix, uLastMatrix;
uniform vec3 uAmbientLow, uAmbientSize;                     // the box round the forest in which its pictures in three dimensions lie
uniform highp sampler3D uGlowing; uniform vec4 uGlows;      // what things that glow in the night throw round them, in cells of 10 cm (night/glow.js); how bright the fireflies' part and the mushrooms' are at the moment, and from which z to which there is any of these. Only the programs of a world that has parts which throw light look at it (GLOWS, set by prepare() in stage.js)
uniform vec4 uWave;                                         // the light that runs through the garden when pollen has come: from where, and how far it is

// Noise without lumps, after Jorge Jimenez.
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// 1 in the sun, 0 in shadow. One tap already averages four texels.
float sunAt(vec3 p) {
  vec3 q = (uSunMatrix * vec4(p, 1.0)).xyz;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return p.z < -1100.0 ? uBeside.y : uBeside.x;
  return texture(uSunMap, q);
}
// The light at p that comes from lanterns and mushrooms. w: the way to where most of it comes from; the shorter w is, the more of it comes from all round. crest: how bright the wave of light is where it passes.
vec3 thrown(vec3 p, out vec3 w, float crest) {
  vec3 q = (p - uAmbientLow) / uAmbientSize; q.z = clamp(q.z, 0.5 / 124.0, 123.5 / 124.0) * 0.5; vec4 g = textureLod(uGlowing, q, 0.0); float warm = g.a * g.a * uGlows.x; w = g.xyz / max(g.a, 1e-4);
  if (crest > 0.0 && uWave.w > 0.0) {                         // one firefly after the other hands it on, so it falls in pools, with dark between them
    vec3 o = p - uWave.xyz, b = sin(p * 0.15 + 1.4 * sin(p.yzx * 0.06)); float r = length(o), k = (r - uWave.w) / (r > uWave.w ? 30.0 : 100.0), lamp = 0.5 + (b.x + b.y + b.z) / 6.0, run = crest * 1.7 * lamp * lamp * lamp * exp(-k * k) * smoothstep(620.0, 380.0, uWave.w) * uGlows.x;
    w = mix(w, o * clamp(-k, -1.0, 1.0) * 0.6 / max(r, 1.0), run / (warm + run + 1e-5)); warm += run;
  }
  if (p.z < uGlows.z || p.z > uGlows.w) return vec3(5.2, 3.55, 1.45) * warm;
  g = textureLod(uGlowing, vec3(q.xy, q.z + 0.5), 0.0); float cool = g.a * g.a * uGlows.y; w = mix(w, g.xyz / max(g.a, 1e-4), 0.3 * cool / (warm + 0.3 * cool + 1e-5));
  return vec3(5.2, 3.55, 1.45) * warm + vec3(0.05, 0.40, 0.56) * cool;
}
// The same for a place in the air, which the last leaves shade as well. Around them their picture is empty, so whatever lies beside it is lit.
float airSun(vec3 p) { vec3 q = (uLastMatrix * vec4(p, 1.0)).xyz; q.z = min(q.z, 1.0); return sunAt(p) * texture(uLastMap, q); }      // far behind the curtain is still only behind it: beyond 1 the comparison would say shade everywhere
`

export const surface = /* glsl */ `
uniform sampler3D uAmbient;
uniform float uOpen;
uniform sampler2D uAround;
uniform vec4 uLamp; uniform vec3 uLampRgb; uniform float uLampSoft;      // the soft light that travels with the camera: place, and its strength at the moment; how wide it is, in square cm
uniform vec3 uSkyUp, uSkyDown, uSkyAlong, uSilver;
#ifndef uDusk                                               // 0 for good in the forest of a bright world: nothing of the night is left in its program
uniform float uDusk;
#endif
vec3 SKY = vec3(1.0);                                        // colour of the light from all sides: inside a flower the petals have filtered it
float SPEC = 1.0;                                            // how much the dry skin mirrors; most petals hardly do
float SUNNY = 1.0;                                           // 0 for the few leaves the film keeps out of the sun
float THIN = 0.0;                                            // for petals so thin that they hardly shade themselves: how much of the sun gets through what stands less than 32 cm before them
bool LAST = false;                                           // one of the last leaves before the valley
vec3 HOME = vec3(0.0);                                       // the way from here to where this point rests when no air moves: the sun's picture is taken then, and a swaying leaf would fall into its own shade
vec3 METAL = vec3(0.0), FIRE = vec3(0.0);                    // feathers: what their plates mirror, and a second, softer shine on top
float PLATES = 0.36;                                         // how rough the plates lie
float CLOSE = 0.0;                                           // 1 for wet leaves near the lens, which mirror the film's gaps of sky
float THROWN = 1.0, LAMPED = 1.0;                            // how much a thing gets of what glows round it, and of our own light: a lantern is not lit by itself
vec3 PALE = vec3(1.0);                                       // how the light of these small lamps looks on it

// a tent over five by five points of the sun's picture in nine looks, each of them already a mean of four (after Ignacio Castano)
float tent(highp sampler2DShadow map, vec3 q) {
  vec2 size = vec2(textureSize(map, 0)), at = q.xy * size, base = floor(at + 0.5), f = at + 0.5 - base; base = (base - 0.5) / size;
  vec3 wx = vec3(4.0 - 3.0 * f.x, 7.0, 1.0 + 3.0 * f.x), wy = vec3(4.0 - 3.0 * f.y, 7.0, 1.0 + 3.0 * f.y), x = vec3((3.0 - 2.0 * f.x) / wx.x - 2.0, (3.0 + f.x) / 7.0, f.x / wx.z + 2.0) / size.x, y = vec3((3.0 - 2.0 * f.y) / wy.x - 2.0, (3.0 + f.y) / 7.0, f.y / wy.z + 2.0) / size.y; float s = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) s += wx[i] * wy[j] * texture(map, vec3(base + vec2(x[i], y[j]), q.z));
  return s / 144.0;
}
float sunSoft(vec3 p, vec3 n, vec2 frag) {
  p += HOME + n * 0.35 + SUN * 0.35;
  if (LAST) return tent(uLastMap, (uLastMatrix * vec4(p, 1.0)).xyz);
  vec3 q = (uSunMatrix * vec4(p, 1.0)).xyz;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return p.z < -1100.0 ? uBeside.y : uBeside.x;
  return tent(uSunMap, q);
}

#ifdef PETALS                                               // only for the forest's fragments: a vertex has no neighbours to share with
// The same with a soft edge, for petals, whose folds are too fine for the sun's picture: the mean of eight looks in a spiral. So few would show every stalk before the sun eight times side by side.
// So the four pixels of a square turn theirs by a quarter each, and even() lets them share what they saw (after Eric Penner, Pixel Quad Message Passing): as good as 32 looks, and without grain.
#if defined(MOSSY) && defined(RAINED)                       // moonlight that has come through many small leaves would lie on a white bell like fur: half as many looks, but each takes in three by three points
float sunRing(vec3 p, float wide, vec2 frag) {
  vec3 x = normalize(cross(SUN, vec3(0.0, 1.0, 0.0))), y = cross(x, SUN); vec2 odd = mod(floor(frag), 2.0), size = vec2(textureSize(uSunMap, 0)); float s = 0.0;
  for (int k = 0; k < 4; k++) {
    float a = 2.399963 * float(k) + 1.570796 * (odd.x + 2.0 * odd.y); vec3 q = (uSunMatrix * vec4(p + (x * cos(a) + y * sin(a)) * sqrt((float(k) + 0.5) / 4.0) * wide, 1.0)).xyz;
    vec2 at = q.xy * size, base = floor(at + 0.5), f = at + 0.5 - base, l = 3.0 - 2.0 * f, r = 1.0 + 2.0 * f, u = ((2.0 - f) / l - 1.5 + base) / size, v = (f / r + 0.5 + base) / size;
    s += l.y * (l.x * texture(uSunMap, vec3(u, q.z)) + r.x * texture(uSunMap, vec3(v.x, u.y, q.z))) + r.y * (l.x * texture(uSunMap, vec3(u.x, v.y, q.z)) + r.x * texture(uSunMap, vec3(v, q.z)));
  }
  return s / 64.0;
}
#else
float sunRing(vec3 p, float wide, vec2 frag) {
  vec3 x = normalize(cross(SUN, vec3(0.0, 1.0, 0.0))), y = cross(x, SUN); vec2 odd = mod(floor(frag), 2.0); float s = 0.0;
  for (int k = 0; k < 8; k++) { float a = 2.399963 * float(k) + 1.570796 * (odd.x + 2.0 * odd.y); s += sunAt(p + (x * cos(a) + y * sin(a)) * sqrt((float(k) + 0.5) / 8.0) * wide); }
  return s / 8.0;
}
#endif
float even(float s, vec2 frag) { vec2 to = 0.5 - mod(floor(frag), 2.0); s += dFdx(s) * to.x; return s + dFdy(s) * to.y; }
#endif

// How much of the sky a place sees, from the density of the leaves around it; 1 is what a leaf by the way of the bird sees.
float openness(vec3 p) {
  vec3 q = (p - uAmbientLow) / uAmbientSize;
  return clamp(texture(uAmbient, clamp(q, 0.0, 1.0)).r * uOpen, 0.18, 2.6);
}

// Moonlight is too weak to see colours by. What is lit from near keeps them.
vec3 dusk(vec3 c) { return mix(c, vec3(0.80, 0.98, 1.22) * dot(c, vec3(0.10, 0.55, 0.35)), uDusk); }

// Light from all sides on a surface facing n, as measured in the film between the leaves (irradiance).
vec3 skyOn(vec3 n) {
  float w = n.y * 0.5 + 0.5, s = max(dot(n, SUN), 0.0);
  return mix(uSkyDown, uSkyUp, w * w) + uSkyAlong * s * s;
}

// What is mirrored in direction d; blur 0 is sharp, 1 is everything at once.
vec3 around(vec3 d, float blur) { return textureLod(uAround, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5), blur * 7.0).rgb; }

// Where wet leaves near us get their silver from: four gaps in the canopy and the wide soft panel that rides with the camera (film.py, gloss).
vec3 gaps(vec3 r, vec3 p) {
  vec4 c = r * mat4x3(-0.2516, 0.9560, -0.1509, 0.4502, 0.8203, 0.3502, -0.3505, 0.5609, 0.7511, 0.6230, 0.7234, 0.3014), k = smoothstep(vec4(0.930, 0.950, 0.940, 0.760), vec4(1.0, 1.0, 1.0, 0.985), c);
  return (vec3(0.90, 1.0, 0.80) * (2.0 * k.x + 2.0 * k.y + 1.6 * k.z) + vec3(1.0, 0.97, 0.90) * 4.2 * k.w * k.w) * uSilver;
}

float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }

// Thin living sheet: seen with the sun it shows its front colour, against the sun the light that comes through it.
// rough: its own skin; wet and film: how much water lies on it and how rough that water is; keep: sun it always gets and its colour, for flowers in the shade.
vec3 tissue(vec3 front, vec3 through, float t, float rough, float wet, float film, vec3 keep, vec3 p, vec3 n, vec3 v, vec2 frag) {
  float nl = dot(n, SUN), shade = sunSoft(p, nl > 0.0 ? n : -n, frag) * SUNNY, sky = openness(p);
  #ifdef PETALS
  if (THIN > 0.0) { vec3 q = p + HOME + clamp(4.0 * nl, -1.0, 1.0) * 0.35 * n; shade = sunRing(q + SUN * 0.9, 1.9, frag); shade = SUNNY * even(shade + THIN * max(sunRing(q + SUN * 32.0, 2.0, frag) - shade, 0.0), frag); }
  #endif
  vec3 e = SUN_RGB * SUN_E * max(vec3(shade), keep), l = uLamp.xyz - p; float d2 = dot(l, l); l /= sqrt(d2);
  vec3 lamp = uLampRgb * PALE * SKY * LAMPED * uLamp.w / (d2 + uLampSoft); float ll = dot(n, l);
  float on = max(nl, 0.0), from = max(-nl, 0.0); if (THIN > 0.0) { float round = 0.5 * (sqrt(nl * nl + 0.36 * THIN) - abs(nl)); on += round; from += round; }      // and light that grazes such a petal spreads in it
  vec3 c = ((1.0 - t) * front * on + t * through * from) * e; front *= 1.0 - 0.45 * CLOSE * wet; through *= 1.0 - 0.45 * CLOSE * wet;      // under water a leaf is darker, but for what the sun does
  c += ((1.0 - t) * front * skyOn(n) + t * through * skyOn(-n)) * sky * SKY;
  c = dusk(c);
  c += ((1.0 - t) * front * max(ll, 0.0) + t * through * max(-ll, 0.0)) * lamp;
  #ifdef GLOWS
  vec3 off = p - cameraPosition; float far = dot(off, off);
  if (THROWN > 0.0 && uGlows.x + uGlows.y > 0.0 && far < 2.7e5) {      // wide and near, so their light goes a little round the edge. Beyond five metres the mist has swallowed it. The wave is quiet close to us, or moss would stand there as in daylight
    vec3 w, glow = thrown(p, w, mix(0.4, 0.95, smoothstep(4e3, 3e4, far))) * PALE * SKY * THROWN * smoothstep(2.7e5, 1.3e5, far); float faces = dot(n, w), all = 0.25 * max(1.0 - length(w), 0.0), k = sqrt(faces * faces + 0.015);
    c += ((1.0 - t) * front * (all + 0.5 * (k + faces)) + t * through * (all + 0.5 * (k - faces))) * glow;
  }
  #endif
  c /= PI;
  vec3 h = normalize(v + SUN);
  float nv = max(dot(n, v), 0.02), nh = max(dot(n, h), 0.0), f = 0.04 + 0.96 * pow(clamp(1.0 - dot(v, h), 0.0, 1.0), 5.0);
  if (nl > 0.0) {
    float k = rough * rough * 0.5 + 0.02, vis = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    float shine = shade * nl * f * vis * (SPEC * ggx(nh, max(rough * rough, 0.02)) + wet * min(ggx(nh, max(film * film, 0.006)), 60.0)); c += SUN_RGB * SUN_E * shine / (1.0 + 9.0 * uDusk * shine);      // the moon glints on a leaf, but no leaf is a lamp
    #ifdef PLUMAGE
    c += e * nl * vis * (METAL * ggx(nh, max(PLATES * PLATES, 0.02)) + FIRE * ggx(nh, 0.11));
    #endif
  }
  float slant = pow(clamp(1.0 - nv, 0.0, 1.0), 5.0); vec3 r = reflect(-v, n);
  #ifdef PLUMAGE
  if (ll > 0.0) c += lamp * ll * (METAL + FIRE) * ggx(max(dot(n, normalize(v + l)), 0.0), 0.36) * 0.25 / max(nv, 0.25);      // a wide lamp: no hard highlight
  c += (around(r, PLATES) * METAL + around(r, 0.55) * FIRE) * min(sky, 1.6) * SKY;
  #endif
  if (CLOSE > 0.0) c += gaps(r, p) * wet * CLOSE * (0.025 + 0.975 * slant) * min(sky, 1.6);
  c += (around(r, sqrt(film)) * wet * (0.04 + 0.96 * slant) + around(r, 0.55 + 0.45 * rough) * (1.0 - wet) * 0.6 * SPEC * (0.04 + max(0.96 - rough, 0.0) * slant)) * min(sky, 1.6) * SKY;
  return c;
}
`

// What stands behind the last leaf of the forest, and the sun with its glow where nothing at all stands in front of it.
export const backdrop = /* glsl */ `
uniform vec3 uFar, uFarGlow, uDisc;
vec3 behind(vec3 d) { return uFar + uFarGlow * pow(max(dot(d, SUN), 0.0), 15.0); }
vec3 halo(vec3 d) {
  float r = degrees(acos(clamp(dot(d, SUN), -1.0, 1.0)));
  return uDisc * (320.0 * (1.0 - smoothstep(0.30, 0.60, r)) + (1.0 - smoothstep(11.0, 20.0, r)) * (9.0 * exp(-r / 1.5) + 1.5 * exp(-r / 6.0)));
}
`

// Every plant is three texels: place and scale, turn, then phase, sway, a number of its own and the sun it always gets.
export const plant = /* glsl */ `
uniform sampler2D uPlants;
uniform float uWorld, uDoor; uniform vec4 uDoors[9], uNudge[2];
in float aPlant;
${turnBy}
vec4 plantInfo; vec3 resting;
void placePlant(inout vec3 p, inout vec3 n) {
  int i = int(aPlant) * 3, w = textureSize(uPlants, 0).x;
  ivec2 at = ivec2(i % w, i / w);
  vec4 a = texelFetch(uPlants, at, 0), q = texelFetch(uPlants, at + ivec2(1, 0), 0);
  plantInfo = texelFetch(uPlants, at + ivec2(2, 0), 0);
  resting = turnBy(q, p * a.w) + a.xyz;
  #ifdef RESTING
  p = resting; return;
  #endif
  if (plantInfo.y < 0.0) { q = normalize(mix(q, uDoors[int(-plantInfo.y) - 1], uDoor)); plantInfo.y = 0.004; }      // one of the last leaves before the valley: it swings aside
  float f = plantInfo.x, s1 = sin(2.1 * uWorld + f), s2 = sin(3.7 * uWorld + 1.7 * f), s3 = sin(9.3 * uWorld + 2.9 * f);
  vec3 e = plantInfo.y * vec3(s1 + 0.18 * s3, 0.35 * s2, -(s2 + 0.14 * s3));
  for (int k = 0; k < 2; k++) if (aPlant == uNudge[k].w) e += uNudge[k].xyz * min(1.4 * length(p), 1.0);      // a flower that we have touched: its stalk bends
  p += cross(e, p); n += cross(e, n);
  p = turnBy(q, p * a.w) + a.xyz; n = turnBy(q, n);
}
`
