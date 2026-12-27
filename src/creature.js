// Animals that tools/creatures has made: a skin on up to 24 bones, feathers and hair that stand on it and follow it, and eyes with lids. The bones bend everything in the vertex shader; the light is that of everything else (skin.js).
import * as THREE from 'three'
import { grab, grabJSON } from './load.js'
import { hash, light, turnBy } from './glsl.js'
import { skin } from './skin.js'

const u = (value) => ({ value })

/** Its numbers and its bytes. */
export async function loadCreature(base, name) { const [info, bytes] = await Promise.all([grabJSON(`${base}${name}.json`), grab(`${base}${name}.bin`)]); return { info, bytes } }

// ---------------------------------------------------------------- what all of its shaders share
const BEND = /* glsl */ `
uniform vec4 uBones[BONES]; vec4 row0, row1, row2;
void hold(vec4 which, vec4 share) {
  row0 = row1 = row2 = vec4(0.0);
  for (int k = 0; k < 4; k++) if (share[k] > 0.0) { int i = 3 * int(which[k] + 0.5); row0 += uBones[i] * share[k]; row1 += uBones[i + 1] * share[k]; row2 += uBones[i + 2] * share[k]; }
}
vec3 goes(vec3 p) { vec4 q = vec4(p, 1.0); return vec3(dot(row0, q), dot(row1, q), dot(row2, q)); }
vec3 turns(vec3 n) { return vec3(dot(row0.xyz, n), dot(row1.xyz, n), dot(row2.xyz, n)); }
float shown(vec3 n) { return smoothstep(0.80, 0.97, length(n)); }      // n: a direction the bones have turned. What they have drawn in lies under the rest, and the moon does not get there
`
// What stands on the skin: where, how turned (x across, y along, z up from the skin), how large, and which bones hold it.
const PLANTED = /* glsl */ `${BEND}${turnBy}
in vec4 iAt, iTurn, iSize, iColour, iBase, iBend, iBones, iHold;      // iBase: its colour where it comes out of the skin, and where along it that gives way to iColour; iBend: how the skin's normal turns beneath it, across and along to the tip, and to its margin (on a blade, how its bars are slanted and how much it bulges); and how open the tip lies
uniform vec3 uLargest, cameraPosition; uniform float uPixel, uLeast; uniform vec3 uCoat;      // uCoat: how many carry the light coat, how far we are on the way to it, and how many stay as they are; uLeast: half the width of the thinnest hair, in points of the picture
vec3 X, Y, Z; float own, grown;
vec3 plant() {
  hold(iBones, iHold); vec4 q = normalize(iTurn); X = turnBy(q, vec3(1.0, 0.0, 0.0)); Y = turnBy(q, vec3(0.0, 1.0, 0.0)); Z = turns(cross(X, Y)); X = turns(X); Y = turns(Y);
  own = fract(sin(dot(iAt.xyz, vec3(127.1, 311.7, 74.7))) * 43758.5453); float id = float(gl_InstanceID); grown = id < uCoat.z ? 1.0 : id < uCoat.x ? 1.0 + 0.5 * uCoat.y : 1.0 - uCoat.y;
  return goes(iAt.xyz * uExtent);
}
`

// The sky is not the same all round: a little more of it comes from where the wood is open (uFill: that way, and how much more). Less of it reaches a place that is not open; uBare takes that back in flight, when the body is stretched, but for the deepest places. There an animal can be right over us and fill the picture: even what is darkest on its underside has to show its feathers then (uLift).
const FILL = 'uniform vec4 uFill; uniform float uBare, uLift; float fill(vec3 n, float open) { float w = 0.5 + 0.5 * dot(n, uFill.xyz); return (1.0 + uFill.w * (2.0 * w * w - 0.8)) * mix(open, 1.0, uBare * smoothstep(0.0, 0.25, open)); } float lifts(vec3 c, vec3 n) { return 1.0 + uLift * smoothstep(0.2, 0.04, dot(c, vec3(0.3, 0.5, 0.2))) * smoothstep(0.4, -0.5, n.y); }'
// At night the light takes nearly all colour from things. uWarm gives an animal some of its own back, lit as the rest of it is (rgb), and takes as much of the grey away (a). What is dark gets so many times more of it (uDeep), or chocolate would be black.
const WARM = 'uniform vec4 uWarm; uniform vec3 uDeep; vec3 warms(vec3 c, float sky, float moon) { SKY *= 1.0 - uWarm.a; SUNNY *= 1.0 - uWarm.a; return c * uWarm.rgb * (sky + 5.0 * moon) * mix(uDeep, vec3(1.0), smoothstep(0.03, 0.35, dot(c, vec3(0.3, 0.5, 0.2)))); }'
// An animal's own shadow, as far as that costs nothing: what lies in a crease does not see the moon.
const SEES = 'float sees(float open) { return smoothstep(0.3, 0.7, open); }'
// Loose barbs and hairs with the moon behind them shine brighter than the sky: they throw its light forward, and their own colour takes little from it.
const HALO = 'vec3 halo(vec3 c, float much) { return (0.10 + 0.22 * c) * SUN_RGB * SUN_E * much; }'

const HIDE = {
  vertexHead: `${BEND} in vec4 aColour, aLie, aBones, aHold; out vec4 vColour; out vec3 vLie; out float vOpen, vThin, vShown;`,
  vertex: 'hold(aBones, aHold); at = vec4(goes(vHere), 1.0); n = turns(n); vColour = aColour; vLie = aLie.xyz; vOpen = aLie.w; vShown = shown(n); vThin = normal.w;',
  sheet: /* glsl */ `
${FILL}${SEES}${WARM}
in vec4 vColour; in vec3 vLie; in float vOpen, vThin, vShown;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec4 k = clamp(vColour, 0.0, 1.0); float gloss = k.a, open = clamp(vOpen, 0.0, 1.0), thin = clamp(vThin, 0.0, 1.0); vec3 a = abs(vLie), q = gloss > 0.1 ? vHere : vHere * mix(vec3(1.0), vec3(0.14), step(max(a.yzx, a.zxy), a));      // the down between the feathers is brushed as they are
  float down = 0.45 + 0.65 * grain(q, 22.0) + 0.45 * grain(q + 3.0, 7.0); vec3 c = k.rgb * k.rgb * down; SKY *= fill(n, open) * lifts(c, n); SUNNY = clamp(vShown, 0.0, 1.0) * sees(open) * (dot(n, SUN) > 0.0 ? 1.0 : smoothstep(0.5, 1.0, thin));      // horn lets the light of the sky seep in, but only an ear or a wing the moon itself
  SPEC *= smoothstep(0.0, 0.006, dot(k.rgb, k.rgb) / 3.0) * mix((0.6 - 1.6 * uWarm.a) * down * down * down, 1.0, step(0.1, gloss)); return Sheet(c, c, max(0.6 * thin, 0.24 * step(gloss, 0.1)), mix(0.85, 0.36, gloss), 0.5 * gloss, 0.2, warms(c, fill(n, open), 0.6 * SUNNY * max(dot(n, SUN), 0.0)));      // what is painted black lies so deep that nothing is mirrored there either; down lets as much light through as the feathers on it, or every gap between them would be a dark dot
}`,
}

// A feather is a card that rises from the skin and lies down again. A plume is a brush: its barbs hang together in strands that end where they like, so that plumage has no outlines; a blade is closed to its margin, with a shaft and bars.
const FEATHER = {
  vertexHead: /* glsl */ `${light}${PLANTED}
uniform float uRuffle, uLoad; uniform vec4 uFan; uniform vec2 uSits;      // uSits: who sits in grass has it up to this height, and its feathers count so many cm nearer there, or blades that lean against them would come out through them here and there
out vec3 vBody; out vec4 vPlace; centroid out vec4 vColour; flat out vec4 vPlume; flat out float vShown;
#ifdef BLADE
flat out float vSpread;
#else
flat out vec4 vBase;
#endif`,
  vertex: /* glsl */ `
  vec3 root = plant(); float r2 = fract(own * 57.31), r3 = fract(own * 311.7), y = position.y, len = iSize.x * uLargest.x * grown, wide = 0.5 * iSize.y * uLargest.y * grown, x = position.x * wide, turn = 0.0, up, slope, cup;
  #ifdef BLADE
  int fan = int(iSize.z * uLargest.z + 0.5); float way = sign(iAt.w); turn = -iAt.w * PI * uFan[fan] + 0.05 * (own - 0.5); vSpread = fan < 1 ? 1.0 - uFan.x : -uFan[fan]; float bows = uLoad * 0.20 * len / uLargest.x; vec3 bend = vec3(0.0); cup = 0.10;
  x *= 1.0 + 0.36 * position.z * way; x += way * 0.05 * len * y * y;      // the vane that cuts the air is the narrow one, and the feather bows back
  up = len * y * (bows * y + iBend.y * (1.0 - y)); slope = 2.0 * bows * y + iBend.y * (1.0 - 2.0 * y);      // short and long ones lie on one curve, so that none comes through another
  #else
  float lift = iSize.z * uLargest.z * (0.8 + 0.4 * r2) + uRuffle * (0.5 + r3); cup = 0.08 + 0.5 * iBend.z; vec3 bend = iBend.xyz;
  x *= 1.0 - 0.45 * iSize.w * y * y; x += len * 0.12 * (r2 - 0.5) * y * y; up = len * y * (lift * (1.0 - 0.55 * y) - 0.5 * iBend.y * y) - 0.05; slope = lift * (1.0 - 1.1 * y);      // it follows the skin beneath it
  #endif
  up -= cup * wide * position.z * position.z; mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); vec2 flat_ = spin * vec2(x, y * len), tilt = spin * vec2((2.0 * cup + 0.4) * position.z, -slope);
  at = vec4(root + X * flat_.x + Y * flat_.y + Z * up, 1.0); vBody = Z + (X * bend.x + Y * bend.y) * y + X * bend.z * position.z; n = X * tilt.x + Y * tilt.y + vBody;
  vPlace = vec4(position.z, y, y * len, x); vColour = vec4(iColour.rgb, mix(iColour.a, iBend.w, y)); vPlume = vec4(own, iSize.w, sunAt(root + Z * 0.5 + SUN * 1.5), iAt.w); vShown = shown(Z);
  #ifdef BLADE
  vPlume.w = iBend.x;
  #else
  vBase = iBase; vPlace.z = wide; vec3 to = cameraPosition - root; if (dot(Z, to) < -0.35 * length(to) * length(Z)) at = vec4(cameraPosition, 1.0);      // those on its far side are left out
  #endif
  at.xyz = mix(at.xyz, cameraPosition, uSits.y * smoothstep(uSits.x, uSits.x - 5.0, at.y) / max(1.0, distance(at.xyz, cameraPosition)));      // along our line of sight: in the picture nothing moves`,
  sheet: /* glsl */ `
${hash}${FILL}${SEES}${HALO}${WARM}
in vec3 vBody; in vec4 vPlace; centroid in vec4 vColour; flat in vec4 vPlume; flat in float vShown; uniform vec3 uBar; uniform float uSoft;
#ifdef BLADE
flat in float vSpread;
#else
flat in vec4 vBase;
#endif
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec3 body = normalize(vBody), c = vColour.rgb * vColour.rgb, lets; float back = smoothstep(-0.45, 0.12, dot(body, SUN)); bool below = dot(body, v) < 0.0 && under; if (below) body = -body;      // back: whether the moon stands on the side to which it grows. On the other one is the animal itself, whichever side we see
  float edge = abs(vPlace.x), along = vPlace.y, side = vPlace.x < 0.0 ? 0.0 : 1.0, across = abs(vPlace.w), px = max(fwidth(vPlace.z), fwidth(vPlace.w)), loose = vPlume.y, own = vPlume.x, t, shade, thin = 0.0, spread = 0.0;
  #ifdef BLADE
  float s = vPlace.z - 0.6 * across, hairs = grain(vec3(s * 24.0, across * 2.2 + side * 3.7, own * 17.0), 1.0) - 0.5, bundle = grain(vec3(s * 6.0, across + side * 9.1, own * 31.0), 1.0) - 0.5;      // s: where on the shaft this barb begins; it runs outwards and forwards
  float flight = smoothstep(0.5, 0.75, loose), fringe = max(edge, 1.0 - (1.0 - along) * vPlace.z / max(along, 0.05) / 1.2); if (fringe > 1.0 - mix(0.30, 0.13, flight) * ((0.5 + hairs) * smoothstep(0.05, 0.02, px) + (0.35 + 1.1 * bundle) * smoothstep(0.20, 0.06, px))) discard;      // an owl's feathers have soft fringes; that is why nobody hears her
  float barbs = 1.0 + 0.55 * hairs * smoothstep(0.035, 0.010, px) + 0.40 * bundle * smoothstep(0.13, 0.04, px); c *= barbs; SPEC *= 0.85 * barbs * barbs;
  float b = fract((vPlace.z - vPlume.w * vPlace.w) / 2.15 + 0.14 * bundle + 0.34 * own), bar = smoothstep(0.62, 0.72, b) * smoothstep(1.0, 0.90, b) * smoothstep(1.0, 2.5, vPlace.z) * loose * smoothstep(-0.65, 0.05, bundle + 0.5 * hairs), shaft = smoothstep(0.09 * (1.0 - 0.8 * along) + 0.5 * px, 0.0, across) * smoothstep(0.08, 0.03, px);
  lets = mix(c * mix(vec3(2.6, 2.1, 1.7), vec3(2.3, 2.3, 2.3), flight), vec3(0.40, 0.31, 0.21) * barbs, 0.6 * bar) * (1.0 - mix(0.2, 0.7, flight) * shaft); c = mix(c, uBar, bar * 0.75); c = mix(c, c * 1.9 + 0.01, 0.6 * shaft); t = mix(0.22, 0.5, flight * smoothstep(0.2, 0.6, along)); float soft_ = 1.0 - flight; shade = mix(mix(0.55, 0.85, soft_), 1.0, smoothstep(0.05, 0.4, along)) * mix(mix(0.8, 0.96, soft_), 1.0, smoothstep(1.0, 0.4, edge)); n = mix(n, body, 0.6 * soft_);
  spread = clamp(vSpread, 0.0, 1.0); thin = mix(0.18, smoothstep(0.25, 0.62, along), flight); lets = mix(c, lets, spread);      // against the moon the pale bars glow, and the shaft is a dark line
  #else
  // strands: five to seven clumps from afar, each of four when one is near; every one has its own end
  float bow = grain(vec3(along * 0.9, own * 23.0, 0.5), 1.0) - 0.5, many = clamp(2.2 + 1.9 * vPlace.z, 2.5, 3.6), q = vPlace.x * many + bow * 1.6 + own * 40.0, f = fract(q) * 2.0 - 1.0, h = hash(vec2(floor(q), own * 97.0)), q2 = q * 4.0, f2 = fract(q2) * 2.0 - 1.0, h2 = hash(vec2(floor(q2), own * 31.0 + 5.0));
  float q0 = vPlace.x * 0.5 * many + bow * 0.8 + own * 20.0, f0 = fract(q0) * 2.0 - 1.0, h0 = hash(vec2(floor(q0), own * 53.0));      // farther away two and two of them hang together
  float dot_ = max(fwidth(vPlace.x), 1e-4), w = 1.0 / (many * dot_), mid = smoothstep(1.2, 2.6, w), wide = smoothstep(0.6, 1.3, w), close = smoothstep(1.7, 3.2, 0.25 * w), stop = 1.0 - loose * (0.06 + 0.32 * h), ends = mix(stop - 0.20 * loose * f * f, stop - loose * (0.05 * f * f + 0.16 * h2 + 0.10 * f2 * f2), close), apart = smoothstep(0.40, 1.0, along) * loose;      // a strand has to be a few points of the picture wide
  float gap = 0.26 * apart * mid * (0.4 + h), gap2 = 0.45 * apart * close * (0.3 + h2); gap *= smoothstep(0.7, 1.3, gap * w); gap2 *= smoothstep(0.7, 1.3, gap2 * 0.25 * w);      // and so has the gap beside it
  float starts = loose * mid * (0.16 * h + 0.22 * close * fract(h2 * 7.3)), sides = 1.0 - 0.5 * loose * close * grain(vec3(along * 5.0 - 1.5 * edge, side * 7.7, own * 29.0), 1.0);      // nor does it begin, or end to its sides, at a line
  if (along > mix(mix(1.0, 1.0 - loose * (0.04 + 0.30 * h0 + 0.16 * f0 * f0), wide), ends, mid) || along < starts || edge > sides || abs(f) > 1.0 - gap || abs(f2) > 1.0 - gap2) discard;
  float over = mix(mix(mix(0.30, 0.12, mid), 0.05, close), 0.34, smoothstep(0.25, 0.6, vPlace.z)); c = mix(vBase.rgb * vBase.rgb, c, smoothstep(-over, over, along - vBase.a + (0.22 * (own - 0.5) + 0.30 * (h0 - 0.5) * wide) * (1.0 - mid) + 0.24 * (h - 0.5) * mid + 0.34 * (h2 - 0.5) * close));      // each strand goes over from the one colour to the other where it likes, so that a pattern has no edge
  float barbs = max(0.25, 1.0 + mid * (0.16 * (h - 0.5) - 0.14 * f * f + 0.7 * (grain(vec3(vPlace.x * 8.0 + bow * 3.0 + own * 40.0, along * 1.3, own * 7.0), 1.0) - 0.5)) + close * (0.30 * (h2 - 0.5) - 0.16 * f2 * f2 + 0.08) + smoothstep(0.034, 0.014, dot_) * 1.1 * (grain(vec3(vPlace.x * 26.0 + bow * 9.0 + own * 40.0, along * 2.5, own * 3.0), 1.0) - 0.5)); c *= barbs; SPEC *= 0.4 * mix(1.0, 0.75 * barbs * barbs * barbs, mid);      // the sheen of the moon breaks on them too, or what it grazes would be a plate
  c = mix(c, uBar, max(vPlume.w, 0.0) * smoothstep(0.80, 0.92, along + 0.12 * edge * edge)); float pale = sat(dot(c, vec3(0.7, 1.0, 0.3))), velvet = max(-vPlume.w, 0.0); t = mix(mix(0.10, 0.42, smoothstep(0.4, 1.0, max(edge, along))), 0.17 + 0.13 * along, sat(1.7 * velvet)); shade = mix(mix(0.84, 0.58 + 0.24 * pale, mid), 1.04, smoothstep(0.15, 0.85, along)) * mix(1.0, 0.86 + 0.08 * pale, mid * smoothstep(0.55, 1.0, edge)); float ground = mix(1.0, smoothstep(0.10, 0.65, along + 0.22 * (0.5 - h) * mid + 0.22 * (0.5 - h2) * close), pow(velvet, 4.0) * smoothstep(0.1, 0.5, pale)); shade = mix(shade, 1.0, velvet); float one = mix(mix(0.5, 1.0, close), mix(0.22, 0.8, close), pale); shade = mix(0.98, shade, one) * ground * (below ? 0.35 : 1.0); t = mix(0.24, t, one); KEPT *= ground * smoothstep(0.0, 0.25, vColour.a);      // pale feathers light each other, down to their roots; velvet shows no single one, and where the deepest is pale it comes out of the dark; and under a feather it is dark, as it is where one lies deep between the legs. What lets light through (t) hardly grows towards its tip: plumes that lie on one another with bright tips are scales
  n = mix(body, normalize(n), mix(0.45, 1.0, mid) * one); lets = c * vec3(1.15, 1.0, 0.9); shade *= lifts(c, body);
  #endif
  n = normalize(mix(body, normalize(n), uSoft)); float nv = dot(n, v); if (nv < 0.08) n = normalize(n + v * (0.08 - nv));
  float sees_ = sees(vColour.a) * vShown; SUNNY = mix(back * back * sees_, dot(n, SUN) > 0.0 ? 1.0 : thin, spread); SKY *= shade * fill(n, vColour.a);
  float rim = 0.0;
  #ifndef BLADE
  rim = pow(1.0 - abs(dot(body, v)), 9.0) * smoothstep(0.1, 0.7, along) * pow(sat(dot(-v, SUN)), 3.0) * back * vPlume.z * sees_ * (0.15 + 1.7 * own * own);      // the closed vane of a blade has no loose barbs that could shine
  #endif
  float moon = SUNNY * vPlume.z * max(dot(n, SUN), 0.0); return Sheet(c, lets, t, 0.7, 0.0, 0.3, halo(c, 1.8 * rim) + warms(c, shade * fill(n, vColour.a), moon));
}`,
}

// A tuft of a few hairs from one root. Each is a ribbon that turns to the camera and is never thinner than the picture can show.
const HAIR = {
  vertexHead: /* glsl */ `${light}${PLANTED}${SEES}
uniform float uRuffle, uThick; centroid out vec4 vColour, vHair;`,
  vertex: /* glsl */ `
  vec3 root = plant(); float k = position.x, y = position.y, r2 = fract(position.w * 7.3 + own * 3.1), r3 = fract(position.w * 3.7 + own * 17.7) - 0.5, len = iSize.x * uLargest.x * grown * (0.65 + 0.6 * fract(position.w + own)), wide = 0.5 * iSize.y * uLargest.y * grown, lift = iSize.z * uLargest.z * (0.6 + 0.8 * r2) + uRuffle;
  vec3 here = root + X * (wide * k * (0.9 + 0.4 * y * y) + len * r3 * y * (0.25 + 0.3 * y)) + Y * (len * y + (r2 - 0.5) * 2.4 * wide) + Z * (len * lift * y * (1.0 - 0.45 * y) - 0.03), way = X * (wide * k * 0.8 * y + len * r3 * (0.25 + 0.6 * y)) + Y * len + Z * (len * lift * (1.0 - 0.9 * y)), to = cameraPosition - here;      // they come out of the skin all over the place of their tuft, each with a slant and a bow of its own: six from one line would be the stroke of a brush
  float far = length(to);
  vec3 s = cross(way, to); at = vec4(here + s / max(length(s), 1e-5) * position.z * max(uThick * grown * (1.0 - 0.8 * y), uLeast * uPixel * far), 1.0);
  vec3 d = normalize(way), f = to / far - d * dot(to / far, d); n = normalize(Z + (X * iBend.x + Y * iBend.y) * y) + 0.45 * f / max(length(f), 1e-3); vColour = vec4(mix(iBase.rgb, iColour.rgb, smoothstep(-0.4, 0.4, y - iBase.a)), mix(iColour.a, iBend.w, y)); vec3 body = normalize(Z); float back = smoothstep(-0.5, 0.1, dot(body, SUN)), edge = smoothstep(0.6, 0.05, abs(dot(body, to / far)));
  float sun = sees(vColour.a) * shown(Z); vHair = vec4(y, fract(position.w * 3.7 + own), sqrt(min(1.0, uThick * grown / (uLeast * uPixel * far))) * back * edge * y * sun * sunAt(root + SUN * 1.5) * pow(max(-dot(to, SUN) / far, 0.0), 3.0), back * back * sun);      // z: the moon behind it, along the outline of the body`,
  sheet: /* glsl */ `
${FILL}${HALO}${WARM}
centroid in vec4 vColour, vHair;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  n = normalize(vNormal); vec3 c = vColour.rgb * vColour.rgb * mix(0.72, 1.06, vHair.x) * (0.8 + 0.4 * vHair.y); SKY *= mix(0.62, 1.0, vHair.x) * fill(n, vColour.a); SUNNY = vHair.w;
  return Sheet(c, c, 0.35, 0.6, 0.0, 0.3, halo(c, 2.6 * vHair.z) + warms(c, mix(0.62, 1.0, vHair.x) * fill(n, vColour.a), 0.0));
}`,
}

// The barbs that have come loose from a plume: hairs that stand out where the body turns away from us, so that nothing soft has a hard outline. They are planted by the same list as the plumes.
const WISP = {
  vertexHead: `${HAIR.vertexHead} uniform float uLoad;`, sheet: HAIR.sheet,
  vertex: /* glsl */ `
  vec3 root = plant(); float r = fract(position.w * 7.3 + own * 13.1), y = position.y, len = iSize.x * uLargest.x * grown, s = 0.30 + 0.42 * fract(r * 5.7 + own), lift = iSize.z * uLargest.z + uRuffle;
  vec3 body = normalize(Z + (X * iBend.x + Y * iBend.y) * s), from = root + X * (position.x * 0.5 * iSize.y * uLargest.y * grown) + Y * (len * s) + Z * (len * s * (lift * (1.0 - 0.55 * s) - 0.5 * iBend.y * s) - 0.08), to = cameraPosition - from; float far = length(to), turned = dot(body, to) / far, reach = smoothstep(0.34, 0.04, turned) * smoothstep(-0.6, -0.2, turned) * smoothstep(0.25, 0.6, iColour.a) * iSize.w * len / grown * (0.14 + 0.36 * r * r) * (1.0 - 0.8 * min(uLoad, 1.0));      // none where feathers lie on feathers, and in flight the air lays them down
  vec3 way = normalize(Y * 0.45 + X * (1.4 * fract(r * 7.9 + own) - 0.7) + body * (0.4 + 0.9 * fract(r * 3.3))), side = cross(way + 0.7 * Y * y, to / far); reach *= smoothstep(0.25, 0.6, length(cross(way + 0.35 * Y, to / far))); vec3 here = from + reach * (way * y + Y * 0.35 * y * y);      // one that points at us would be a dot in the air. All corners of a barb have to come to the same end here: with only its root left out it would run from our eye to its tip
  at = reach < 0.01 ? vec4(cameraPosition, 1.0) : vec4(here + side / max(length(side), 1e-5) * position.z * max(uThick * 0.7 * (1.0 - 0.6 * y), 0.9 * uLeast * uPixel * far * (1.0 - 0.35 * y)), 1.0); n = body; vColour = vec4(iColour.rgb, mix(iColour.a, iBend.w, s));
  float back = smoothstep(-0.30, 0.08, dot(body, SUN)), sun = sees(vColour.a) * shown(Z); vHair = vec4(0.5 + 0.5 * y, r, sqrt(min(1.0, uThick * 0.7 / (0.9 * uLeast * uPixel * far))) * back * sun * sunAt(root + SUN * 1.5) * pow(max(-dot(to, SUN) / far, 0.0), 3.0) * (1.0 - 0.7 * y) * (0.15 + 1.7 * own * own), back * back * sun);`,
}

// All eyes in one mesh, in the measure of an owl's (a ball of 1.72 cm) and then made as large as they are. position: x and y on the part, z which part (0 the ball and the bare rim around it, 1 upper lid, 2 lower lid), w which eye. The front of the ball is the cornea, a dome; the iris lies flat and deep behind it and is looked up along the bent ray.
const EYES = {
  vertexHead: /* glsl */ `${BEND}
uniform vec4 uEyeAt[EYES], uEyeWay[EYES]; uniform vec2 uLids[EYES]; uniform float uEyeBone[EYES]; uniform vec3 cameraPosition; centroid out vec3 vIn, vTo; centroid out vec4 vEye; flat out vec3 vWide;
float R, O; vec2 lids;
vec3 spot(vec2 q, float part) {
  float most = asin(O / R);
  if (part < 0.5) { float a = min(q.x, 1.0) * most + max(q.x - 1.0, 0.0) * 1.05, r = R + 0.05 * sin(min(max(q.x - 1.0, 0.0) * 14.0, 1.5708)) - 0.6 * max(q.x - 1.12, 0.0); return r * vec3(sin(a) * cos(q.y), sin(a) * sin(q.y), cos(a)); }
  float x = O * 1.08 * q.x, top = sqrt(max(O * O * 1.1664 - x * x, 0.0)), edge = (part < 1.5 ? lids.x : lids.y) * top, y = mix(edge, part < 1.5 ? top : -top, q.y), k = 1.0 - min(abs(y - edge) / 0.10, 1.0), r = R + 0.012 + 0.075 * sqrt(1.0 - k * k);
  return vec3(x, y, sqrt(max(r * r - x * x - y * y, 0.01)));
}`,
  vertex: /* glsl */ `
  int e = int(position.w + 0.5); float left = (e & 1) == 1 ? -1.0 : 1.0, size = uEyeAt[e].w / 1.72; R = 1.72; O = uEyeWay[e].w / size; lids = uLids[e];
  vec3 w = uEyeWay[e].xyz, a = normalize(cross(w, vec3(0.0, 1.0, 0.0))) * left, b = vec3(0.0); b = cross(a, w) * left; vec2 q = position.xy; vec2 s = vec2(q.x > 0.9 && position.z > 0.5 ? -0.01 : 0.01, q.y > 0.5 && position.z > 0.5 ? -0.01 : 0.01); if (position.z < 0.5 && q.x < 0.01) q.x = 0.01;
  vIn = spot(q, position.z); vec3 m = cross(spot(q + vec2(s.x, 0.0), position.z) - vIn, spot(q + vec2(0.0, s.y), position.z) - vIn); m = dot(m, vIn) < 0.0 ? -m : m; if (dot(m, m) < 1e-14) m = vIn; if (position.z < 0.5 && position.x <= 1.0) m = vIn; m = normalize(m);
  hold(vec4(uEyeBone[e], 0.0, 0.0, 0.0), vec4(1.0, 0.0, 0.0, 0.0)); mat3 M = mat3(turns(a), turns(b), turns(w)); at = vec4(goes(uEyeAt[e].xyz) + M * vIn * size, 1.0); n = M * m; vTo = transpose(M) * (cameraPosition - at.xyz) / dot(M[2], M[2]); vEye = vec4(position.xyz, abs(position.y)); vWide = vec3(O, position.z > 1.5 ? -lids.y : lids.x, size);`,
  sheet: /* glsl */ `
${FILL}${WARM}
centroid in vec3 vIn, vTo; centroid in vec4 vEye; flat in vec3 vWide; uniform vec4 uIris[2]; uniform vec3 uLid, uRim, uMoon, uShine; uniform float uPupil, uPixel, uBrow;      // uIris: the colour by the pupil and by the rim; uShine: light of its own; uBrow: how far down the shade of the upper lid reaches; uMoon: where a moon would stand that such an eye mirrors to us
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  n = normalize(vNormal); if (vEye.z > 0.5) {      // a lid: tiny feathers, as thin as all the others or it would be a black hole against the light, a few creases along its edge and a bare dark seam; round as the ball under it and sunk into the feathers about it; drawn up it lies in a fold and is dark
    float fold = clamp(vEye.y, 0.0, 1.0), f = grain(vec3(vIn.x * 11.0, vIn.y * 3.0, vEye.z * 5.0), 1.0), f2 = grain(vec3(vIn.x * 38.0 + 3.0 * f, vIn.y * 9.0, vEye.z * 5.0), 1.0), off = vEye.w * vWide.x * (1.0 - 0.4 * abs(vEye.x)), far = length(vIn.xy) / (1.08 * vWide.x), least = 0.30, folds = 0.30;
    #ifdef DOWNY
    f = grain(vec3(vIn.x * 6.5 + 1.5 * vIn.y * vIn.x, vIn.y * 1.7, vEye.z * 5.0), 1.0); f2 = grain(vec3(vIn.x * 17.0 + 2.5 * f, vIn.y * 3.0, vEye.z * 5.0), 1.0); off = max(off + 0.17 * (f2 - 0.5), 0.0); far += 0.10 + 0.55 * (f - 0.5) + 0.5 * (f2 - 0.5); least = 0.06; folds = 0.08; f = 1.7 * f - 0.35; f2 = 1.6 * f2 - 0.3;      // long down in strands, and that about the eye hangs over it: no rim, or it is a ball of steel
    #endif
    float seam = smoothstep(0.17, 0.05, off), crease = smoothstep(0.35, 1.0, sin(20.0 * sqrt(off + 0.02) + 1.6 * f)) * smoothstep(1.1, 0.3, off), sunk = mix(1.0, least, smoothstep(0.45, 1.02, far)) * (1.0 - folds * crease); vec3 c = mix(uLid * max(0.06, 0.30 + 0.60 * f + 0.80 * f2) * mix(1.0, 0.66, fold) * mix(0.16, 1.0, smoothstep(0.75, 0.0, vWide.y)), uRim, seam); SKY *= mix(1.0, 0.7, fold) * fill(n, 1.0) * sunk; KEPT *= sunk; SUNNY = step(0.0, dot(n, SUN)); return Sheet(c, c, 0.42 * (1.0 - seam), mix(0.85, 0.6, seam), 0.06 * seam, 0.4, warms(c, fill(n, 1.0) * sunk, 0.0));
  }
  if (vEye.x > 1.0) { SKY *= 0.5; SPEC = 0.2; return Sheet(uRim, uRim, 0.0, 0.95, 0.0, 0.4, vec3(0.0)); }
  vec3 V = normalize(vTo), N = normalize(vIn), d = refract(-V, N, 0.75); float O = vWide.x, flat_ = sqrt(max(dot(vIn, vIn) - O * O, 0.0)) - 0.06, k = (flat_ - vIn.z) / min(d.z, -0.05); vec2 q = (vIn.xy + d.xy * k) / O; float r = length(q), dot_ = uPixel * length(vTo) / vWide.z, px = 0.8 * dot_ / O + 0.010;
  vec2 way = q / max(r, 1e-3); float fibre = grain(vec3(way * 6.0, r * 1.1), 1.0) * 0.5 + grain(vec3(way * 19.0, r * 1.7 + 5.0), 1.0) * 0.5, iris = smoothstep(uPupil - px, uPupil + px, r), out_ = clamp((r - uPupil) / (1.0 - uPupil), 0.0, 1.0);
  vec3 c = mix(uIris[0].rgb, uIris[1].rgb, smoothstep(0.0, 1.0, out_ + 0.5 * (fibre - 0.5))) * (0.35 + 1.3 * fibre) * iris * (1.0 - 0.92 * smoothstep(0.80, 1.0, r));
  float edge = vWide.y * sqrt(max(1.166 - q.x * q.x, 0.0)), shade = smoothstep(-0.02, uBrow, edge - q.y); c *= mix(0.25, 1.0, shade);      // the upper lid throws its shade on it
  float moon = dot(reflect(-v, n), uMoon); float wide = clamp(2.4 * dot_ / 1.72, 0.072, 0.35); vec3 glint = SUN_RGB * (mix(7.0, 3.0, smoothstep(0.072, 0.2, wide)) * smoothstep(1.15 * wide, 0.75 * wide, acos(clamp(moon, -1.0, 1.0))) + 0.35 * smoothstep(0.95, 1.0, moon) * smoothstep(0.95, 1.0, moon));
  SKY *= mix(0.35, 1.0, smoothstep(1.0, 0.62, vEye.x)) * mix(0.5, 1.0, shade); return Sheet(c, c, 0.0, 0.5, 1.0, 0.05, c * uShine * (1.0 - 0.35 * q.y) + glint);
}`,
}
/** fine: 1 for one as large as an owl's, less for a small one. */
function eyeballs(many, fine) {
  const n = (most) => Math.max(3, Math.round(most * fine))
  const at = [], index = [], grid = (part, eye, U, V, f) => { const from = at.length / 4; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) at.push(...f(i / U, j / V), part, eye); for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = from + i * (V + 1) + j, b = a + V + 1; index.push(a, b, a + 1, a + 1, b, b + 1) } }
  for (let eye = 0; eye < many; eye++) { grid(0, eye, n(10), n(36), (r, a) => [r, a * 2 * Math.PI]); grid(0, eye, n(6), n(36), (r, a) => [1 + 0.4 * r ** 1.4 + 1e-3, a * 2 * Math.PI]); for (const part of [1, 2]) grid(part, eye, n(28), n(9), (s, t) => [Math.sin((s - 0.5) * Math.PI), t ** 2]) }
  return { at, index }
}

const array = (T, bytes, at, n, normal = true) => new THREE.BufferAttribute(new T(bytes, at, n * 4), 4, normal), each = (T, bytes, at, n, normal = true) => new THREE.InstancedBufferAttribute(new T(bytes, at, n * 4), 4, normal)

/** A card three corners wide: rows of [how far along, how wide]; a point ends it. Corners are (across, along, edge). */
function card(rows) {
  const at = rows.flatMap(([y, w]) => [-1, 0, 1].flatMap((e) => [e * w, y, e, 0])), index = [], n = rows.length
  for (let i = 0; i + 1 < n; i++) for (const k of [0, 1]) { const a = i * 3 + k, b = a + 3; index.push(a, a + 1, b, a + 1, b + 1, b) }
  index.push(n * 3 - 3, n * 3 - 2, n * 3, n * 3 - 2, n * 3 - 1, n * 3); return { at: [...at, 0, 1, 0, 0], index }
}
function tuft(hairs, steps) {
  const at = [], index = []
  for (let k = 0; k < hairs; k++) { const from = at.length / 4, x = hairs > 1 ? (k / (hairs - 1)) * 2 - 1 : 0, r = ((k * 0.618) % 1); for (let i = 0; i < steps; i++) at.push(x, i / steps, -1, r, x, i / steps, 1, r); at.push(x, 1, 0, r); for (let i = 0; i + 1 < steps; i++) { const a = from + 2 * i; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } index.push(from + 2 * steps - 2, from + 2 * steps - 1, from + 2 * steps) }
  return { at, index }
}
const FORMS = {
  plume: { kind: FEATHER, card: card([[0, 0.3], [0.28, 0.84], [0.6, 1], [0.9, 0.84]]) },
  blade: { kind: FEATHER, card: card([[0, 0.5], [0.12, 0.86], [0.28, 1], [0.46, 1], [0.64, 0.97], [0.80, 0.92], [0.92, 0.78], [0.98, 0.50]]), defines: { BLADE: '' } },
  hair: { kind: HAIR, card: tuft(6, 2) },
  wisp: { kind: WISP, card: tuft(4, 2) },
}

/** Turns as [x, y, z, w], written into out so that nothing is thrown away sixty times a second: one after the other (first b, then a), and about one of the axes 0, 1, 2. */
export function times(out, a, b) { const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]; out[0] = x; out[1] = y; out[2] = z; out[3] = w; return out }
const once = [0, 0, 0, 1]
export function about(out, axis, angle) { once[0] = once[1] = once[2] = 0; once[axis] = Math.sin(angle / 2); once[3] = Math.cos(angle / 2); return times(out, out, once) }
export function still(out) { out[0] = out[1] = out[2] = 0; out[3] = 1; return out }
/** As facing() in maths.js, but written into out. */
export const faces = (out, yaw, pitch, roll) => about(about(about(still(out), 1, -yaw), 0, pitch), 2, -roll)

/** The bones. pose[name] = { turn, move, size, free, at } are yours to change, as is root = { at, turn, size }; write() makes of them what the shaders read. free: its turn is not added to that of the bone that carries it but stands by itself; at: a place in the world where its joint is held, whatever carries it does. */
function skeleton(list, rows) {
  const all = list.map(([name, parent, ...rest]) => ({ name, parent, rest, turn: [0, 0, 0, 1], move: [0, 0, 0], size: 1, free: false, at: null })), pose = Object.fromEntries(all.map((b) => [b.name, b])), world = new Float32Array(all.length * 12), root = { rest: [0, 0, 0], at: [0, 0, 0], turn: [0, 0, 0, 1], size: 1 }, R = new Float32Array(9), P = new Float32Array(12)
  const turned = (q, s) => { const x = q[0], y = q[1], z = q[2], w = q[3]; R[0] = s * (1 - 2 * (y * y + z * z)); R[1] = s * 2 * (x * y - z * w); R[2] = s * 2 * (x * z + y * w); R[3] = s * 2 * (x * y + z * w); R[4] = s * (1 - 2 * (x * x + z * z)); R[5] = s * 2 * (y * z - x * w); R[6] = s * 2 * (x * z - y * w); R[7] = s * 2 * (y * z + x * w); R[8] = s * (1 - 2 * (x * x + y * y)) }
  function write() {
    turned(root.turn, root.size); for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) P[r * 4 + c] = R[r * 3 + c]; P[r * 4 + 3] = root.at[r] }
    for (let b = 0; b < all.length; b++) {
      const k = all[b], up = k.parent < 0 ? root : all[k.parent], M = k.parent < 0 ? P : world, o = k.parent < 0 ? 0 : k.parent * 12, i = b * 12, x = k.rest[0] - up.rest[0] + k.move[0], y = k.rest[1] - up.rest[1] + k.move[1], z = k.rest[2] - up.rest[2] + k.move[2]
      turned(k.turn, k.size)
      for (let r = 0; r < 3; r++) {
        const a = M[o + r * 4], d = M[o + r * 4 + 1], e = M[o + r * 4 + 2], t = k.at ? k.at[r] : a * x + d * y + e * z + M[o + r * 4 + 3], j = i + r * 4
        for (let c = 0; c < 3; c++) world[j + c] = k.free ? R[r * 3 + c] * root.size : a * R[c] + d * R[3 + c] + e * R[6 + c]
        world[j + 3] = t; rows[j] = world[j]; rows[j + 1] = world[j + 1]; rows[j + 2] = world[j + 2]; rows[j + 3] = t - world[j] * k.rest[0] - world[j + 1] * k.rest[1] - world[j + 2] * k.rest[2]
      }
    }
  }
  /** Where a place that rests at p is now, held by one bone (after write). */
  const where = (name, p, out = []) => { const i = all.indexOf(pose[name]) * 12; for (let r = 0; r < 3; r++) out[r] = rows[i + r * 4] * p[0] + rows[i + r * 4 + 1] * p[1] + rows[i + r * 4 + 2] * p[2] + rows[i + r * 4 + 3]; return out }
  return { pose, root, write, where }
}

/** An animal ready to be drawn: add its scene, move its bones, call write() once a picture and level() with how far away it is. knobs are its uniforms. looks: { hide, plumes, … } with options for skin(), by the name of the coat, and a sheet where an animal is painted in its own way; wisps: false leaves out the loose barbs. */
export function creature(shared, { info, bytes }, { looks = {}, wisps = true } = {}) {
  const rows = new Float32Array(info.bones.length * 12), bones = skeleton(info.bones, rows), scene = new THREE.Scene(), meshes = {}, room = new THREE.Sphere(new THREE.Vector3(), 1.2 * info.extent + Math.max(0, ...info.coats.map((c) => c.most[0])))      // room: all the space it can take up, so that nothing is drawn while it is beside or behind us
  const knobs = { uBones: u(rows), uRuffle: u(0), uLoad: u(0), uFan: u(new THREE.Vector4()), uBar: u(new THREE.Vector3(0.17, 0.125, 0.085)), uSoft: u(0.4), uThick: u(0.011), uLeast: u(0.42), uBare: u(0), uLift: u(0), uSits: u(new THREE.Vector2()), uWarm: u(new THREE.Vector4(0, 0, 0, 0)), uDeep: u(new THREE.Vector3(1, 1, 1)), uFill: u(new THREE.Vector4(-0.25, 0.42, 0.87, 0.5)) }, defines = { BONES: String(info.bones.length * 3) }
  const add = (name, g, kind, own = {}, more = {}) => {
    const { uniforms, defines: d, sheet, ...rest } = looks[name] ?? {}, material = skin(shared, sheet ? { ...kind, sheet } : kind, { attributes: {}, extent: info.extent }, null, { ...rest, defines: { ...defines, ...more, ...d }, uniforms: { ...knobs, ...own, ...uniforms } }), m = new THREE.Mesh(g, material)
    m.boundingSphere = room; m.matrixAutoUpdate = false; scene.add(m); return (meshes[name] = m)
  }
  const { mesh } = info, g = new THREE.BufferGeometry(), total = mesh.levels.reduce((s, l) => s + l[1], 0)
  for (const [k, T, as, normal] of [['position', Int16Array, 'position', true], ['normal', Int8Array, 'normal', true], ['colour', Uint8Array, 'aColour', true], ['lie', Int8Array, 'aLie', true], ['bones', Uint8Array, 'aBones', false], ['hold', Uint8Array, 'aHold', true]]) g.setAttribute(as, array(T, bytes, mesh[k], mesh.n, normal))
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes, mesh.index, total), 1)); add('hide', g, HIDE)
  const coat = ({ name, form, n, ...table }, own, shared_ = null) => {
    const { kind, card: { at, index }, defines: d } = FORMS[form], g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 4)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(at.length), 4)); g.setIndex(index)
    for (const [k, T, as, normal] of [['at', Int16Array, 'iAt', true], ['turn', Int8Array, 'iTurn', true], ['size', Uint8Array, 'iSize', true], ['colour', Uint8Array, 'iColour', true], ['base', Uint8Array, 'iBase', true], ['bend', Int8Array, 'iBend', true], ['bones', Uint8Array, 'iBones', false], ['hold', Uint8Array, 'iHold', true]]) g.setAttribute(as, shared_?.attributes[as] ?? each(T, bytes, table[k] ?? table.colour, n, normal))      // a coat without a pattern has no colours of its own for its roots
    g.instanceCount = n; add(name, g, kind, own, d); return g
  }
  const coats = {}; for (const c of info.coats) { const { name, light, stay, most } = c, own = { uLargest: u(new THREE.Vector3(...most)), uCoat: u(new THREE.Vector3(light, 0, stay)) }, g = coat(c, own), drawn = [meshes[name]]; if (c.form === 'plume' && wisps) { coat({ ...c, name: name + ' wisps', form: 'wisp' }, own, g); drawn.push(meshes[name + ' wisps']) } coats[name] = { n: c.n, light, most, own, drawn } }
  const eyes = info.also?.eyes; if (eyes) {
    const { at, index } = eyeballs(eyes.length, Math.min(1, Math.max(0.4, Math.sqrt(eyes[0].r / 1.72)))), g = new THREE.BufferGeometry(), v4 = (f) => u(eyes.map((e) => new THREE.Vector4(...f(e)))); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 4)); g.setIndex(index)
    Object.assign(knobs, { uEyeAt: v4((e) => [...e.at, e.r]), uEyeWay: v4((e) => [...e.way, e.open]), uEyeBone: u(Float32Array.from(eyes, (e) => info.bones.findIndex((b) => b[0] === e.bone))), uLids: u(Float32Array.from(eyes.flatMap(() => [1, -1]))), uPupil: u(0.6), uBrow: u(0.5), uShine: u(new THREE.Vector3()), uMoon: u(new THREE.Vector3(-0.42, 0.55, 0.72).normalize()) })
    add('eyes', g, EYES, { uIris: u([new THREE.Vector4(1, 0.52, 0.05, 0), new THREE.Vector4(0.80, 0.27, 0.012, 0)]), uLid: u(new THREE.Vector3(0.60, 0.47, 0.37)), uRim: u(new THREE.Vector3(0.012, 0.009, 0.008)) }, { EYES: String(eyes.length) })
  }
  /** near: cm to the camera; far 0 to 1: how much of the light coat. */
  const level = (l, far) => {
    meshes.hide.geometry.setDrawRange(...mesh.levels[l])
    for (const k in coats) { const { n, light, own, drawn } = coats[k]; own.uCoat.value.y = light < n ? far : 0; for (const m of drawn) m.geometry.instanceCount = far >= 1 ? light : n }
  }
  /** How long a coat stands: 1 as it was made, 0 drawn in, and then it costs nothing. */
  const grow = (name, s) => { const { most, own, drawn } = coats[name]; own.uLargest.value.set(most[0] * s, most[1] * s, most[2]); for (const m of drawn) m.visible = s > 0 }
  const write = () => { bones.write(); room.center.fromArray(bones.root.at) }
  level(0, 0); return { info, scene, meshes, knobs, level, grow, ...bones, write }
}
