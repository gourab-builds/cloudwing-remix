// Who leads the way at night: a white witch, the widest moth of Costa Rica. Its body and the beat of its wings are the morpho's (../leader.js); its wings are longer and more pointed, chalk white with fine dark zigzag lines, and below they shimmer violet, as those of the males do.
import { Ahead } from '../leader.js'
import { GREAT, WING, coat, fires } from '../morpho.js'

const PALE = 'return mix(mix(vec3(0.10, 0.085, 0.075), vec3(0.46, 0.42, 0.37), line01(0.0, 0.35, tone)), vec3(0.86, 0.84, 0.79), line01(0.35, 0.75, tone));'

const WITCH = {
  vertexHead: GREAT.vertexHead,
  // the fore wing is drawn out to a point and lies back a little, the hind wing is smaller; what hangs on the body stays as it is
  vertex: /* glsl */ `${GREAT.vertex}
  if (aData.w < 0.5) { float s = clamp(vHere.x / 6.4, 0.0, 1.0), hind = smoothstep(0.46, 0.50, 1.0 - vUv.y); at.xyz += normalize(vOut) * vHere.x * mix(0.26 * s, -0.08, hind) - normalize(vFore) * mix(1.1 * s * s * s, -0.4 * s, hind); }`,
  sheet: /* glsl */ `
${WING}${fires}
${coat(PALE)}Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec2 A = vec2(vUv.x, 1.0 - vUv.y) * CM, ax = dFdx(A), ay = dFdy(A);
  if (vData.w > 0.5) return coat(n, v);
  float px = sqrt(max(dot(ax, ax), dot(ay, ay))) + 1e-6, hind = step(4.80645, A.y), side = under ? 1.0 : -1.0;
  vec2 q = A - mix(vec2(-1.18, 0.25), vec2(-0.23, 10.7365), hind), k = vec2(1.0 / 6.725806, -1.0 / CM.y); float rho = length(q), w = atan(q.y, q.x);
  vec3 m = textureGrad(uRelief, vec2(0.0, 1.0) + A * k, ax * k, ay * k).rgb; vec2 s = m.rg * 2.0 - 1.0; s = s * abs(s) * 0.9; n = normalize(n + side * (normalize(vOut) * s.x + normalize(vFore) * s.y)); float vein = smoothstep(0.16, 0.50, length(s));
  // waves that run across the wing, each a zigzag of its own, thicker towards the edge; between them the white is dusted with grey
  float soft = grain(vec3(A, 1.0), 1.1), wave = rho + (0.10 + 0.022 * rho) * abs(fract(w * 5.2 + 0.7 * soft) * 2.0 - 1.0) + 0.75 * (soft - 0.5) + 0.20 * (grain(vec3(A, 3.0), 4.5) - 0.5) + 0.07 * (grain(vec3(A, 9.0), 14.0) - 0.5), row = wave / 0.86, i = floor(row), f = row - i;
  float strong = 0.35 + 0.65 * fract(sin(i * 7.31 + hind * 3.7) * 43.7), thick = 0.050 + 0.030 * fract(i * 0.618) + 0.10 * smoothstep(5.2, 6.6, rho), wide = px * 1.1;
  float line = strong * (1.0 - smoothstep(thick - wide, thick + wide + 0.02, abs(f - 0.5))) + 0.55 * strong * (1.0 - smoothstep(0.022, 0.05 + wide, abs(f - 0.70)));
  line *= 0.45 + 0.75 * smoothstep(0.30, 0.62, grain(vec3(A, 11.0), 3.2)); line = max(line, 0.7 * smoothstep(0.62 - 0.4 * wide, 0.70 + 0.4 * wide, grain(vec3(A * vec2(1.0, 0.6), 13.0), 7.0)) * smoothstep(3.6, 6.4, rho));
  float dust = smoothstep(0.42, 0.78, grain(vec3(A * 0.8, 5.0), 1.6)) * 0.42 + 0.16 * (grain(vec3(A, 7.0), 26.0) - 0.5) * smoothstep(0.06, 0.02, px), root = smoothstep(0.2, 2.2, rho);
  vec3 white = mix(vec3(0.82, 0.80, 0.755), vec3(0.45, 0.425, 0.40), clamp(dust * root, 0.0, 1.0)), c = mix(white, vec3(0.085, 0.070, 0.062), clamp(line * root, 0.0, 0.92)); c *= 1.0 - 0.25 * vein;
  if (under) {      // dusky below, with white spots in rows, and a shimmer that comes and goes
    float spot = smoothstep(0.30, 0.18, length(vec2(f - 0.25, fract(w * 5.2) - 0.5))) * step(0.4, strong); vec3 dusk = mix(vec3(0.115, 0.095, 0.105), vec3(0.78, 0.76, 0.73), max(spot, 0.35 * line)); METAL = 0.20 * fires(max(dot(n, v), 0.0)) * vec3(2.2, 0.5, 0.9) * (1.0 - spot); PLATES = 0.42;
    return Sheet(dusk, c * vec3(0.72, 0.70, 0.66), 0.34, 0.6, 0.0, 0.14, vec3(0.0));
  }
  return Sheet(c, c * vec3(0.80, 0.76, 0.68), 0.34, 0.62, 0.0, 0.14, c * vec3(0.72, 0.86, 1.0) * mix(0.022, 0.15, smoothstep(18.0, 80.0, distance(vAt, cameraPosition))));      // the further away, the more it shines by itself: it has to be seen
}`,
}

export class Moth extends Ahead { static look = WITCH }
