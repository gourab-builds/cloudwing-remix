// Small lights in the air. They are painted last of all but our own wings, after the lens has focused and our movement has smeared the picture, because most are finer than a pixel: each knows how blurred it is where it is and which way it went across the picture
// while the shutter was open, and has a faint glow round it from the wet air. What hangs beside a near one is lit by it, and the mist round a lantern glows: both lie on the forest, so they are painted with it, before the smear.
import * as THREE from 'three'
import { EXACT } from '../glsl.js'
import { late, lateUniforms } from '../water.js'

const ROW = 12, WIDE = 8, WIDES = 260

/** Squares with `row` numbers each, which the shader gets by fours under these names. */
function squares(most, row, names) {
  const g = new THREE.InstancedBufferGeometry(), data = new Float32Array(most * row), list = new THREE.InstancedInterleavedBuffer(data, row).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); names.forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(list, 4, k * 4))); g.instanceCount = 0
  return { g, data, list, row, most, n: 0 }
}

const seen = `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform float uPixel, uFocus, uOpening, uFocal; uniform sampler2D uDepth; uniform vec2 uNearFar, uScreen; in vec2 corner;
float behind(vec2 p) { float d = textureLod(uDepth, clamp(p, 0.001, 0.999), 0.0).r, n = uNearFar.x, f = uNearFar.y; return n * f / (f - d * (f - n)); }      // how far what stands there is`

export class Sparks {
  constructor(shared, lens, most) {
    const paint = (g, uniforms, vertexShader, fragmentShader, blendDst, blendSrc = THREE.OneFactor) => { const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc, blendDst, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, defines: { LATE: '' }, uniforms: { ...shared, ...lateUniforms(lens), ...uniforms }, vertexShader, fragmentShader })); m.frustumCulled = false; m.visible = false; return m }, { uWas, uShutter } = lens.passes.smear.uniforms
    this.lights = squares(most, ROW, ['iA', 'iB', 'iC']); this.wides = squares(WIDES, WIDE, ['iAt', 'iHow'])
    this.mesh = paint(this.lights.g, { uWas, uShutter }, `${seen}
uniform mat4 uWas; uniform float uShutter;
in vec4 iA, iB, iC; out vec2 vP; flat out vec4 vSize, vWay; flat out vec3 vLight, vFree;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vec3 at = (viewMatrix * vec4(iB.xyz, 1.0)).xyz; float z = -at.z, d = length(at), px = uPixel * z, kind = iC.y; if (iB.w <= 0.0 || z < 0.8) return;
  vec2 w;                                                      // cm: half the way it goes across the picture while the shutter is open, as the smear in ../lens.js reckons it for what stands still
  if (kind > 0.0) { vec4 was = uWas * vec4(iA.xyz, 1.0), is = projectionMatrix * vec4(at, 1.0); w = was.w > 0.1 ? 0.25 * uShutter * uScreen * (is.xy / is.w - was.xy / was.w) : vec2(0.0); w *= px * min(1.0, 0.05 * uScreen.y / max(length(w), 1e-4)); }
  else { vec3 a = (viewMatrix * vec4(iA.xyz, 1.0)).xyz; w = 0.5 * (at.xy - a.xy * z / max(-a.z, 0.8)); at.xy -= w; }      // a thread and a body lie between two places
  float r = iA.w, blur = min(0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / z), (z < uFocus ? 0.0075 : 0.0225) * uScreen.y) * px, big = sqrt(pow(max(r, 1.05 * px), 2.0) + blur * blur), l = length(w), sits = 0.5, thin = 1.0; w = l > 1e-5 ? w / l : vec2(0.0, 1.0);
  if (kind > 0.0) sits = iC.z + 1.2 * smoothstep(0.25, 0.9, l / big);      // its body went the same way, and does not cut the line
  else if (kind < 0.0) { vec2 m = 0.5 * iC.zw; m *= min(1.0, 0.05 * uScreen.y * px / max(length(m), 1e-4)); float on = abs(dot(m, w)), off = dot(m, vec2(w.y, -w.x)); thin = min(1.0, (l + big) / max(on, 1e-4)); l = max(l, on - big); big = sqrt(big * big + 1.27 * off * off); }      // a body is as smeared as its light; one that is longer than its way stays dark in its middle
  else sits = iC.z;
  float haze = clamp(min(kind, 1.5) * 2.4, 9.0 * px, 70.0 * px) + big, reach = kind < 0.0 ? 1.8 * big : haze, seen = kind < 0.0 ? thin * min(1.0, 1.27 * r / big) : r * r / (big * big + 0.9 * big * l), air = smoothstep(1.2, 2.8, d) * exp(-0.0016 * d);      // reach, in cm: how far the glow in the air goes
  vP = corner * vec2(reach, reach + l); vSize = vec4(big, l, haze, blur / (blur + max(r, 1.05 * px))); vWay = vec4(z, sits, kind < 0.0 ? seen * iB.w : iC.w, kind);
  vLight = kind < 0.0 ? vec3(0.007, 0.0055, 0.0045) + vec3(0.014, 0.0085, 0.0025) * iC.x : mix(vec3(0.60, 1.0, 0.07), vec3(1.0, 0.84, 0.16), iC.x) * iB.w * seen * air;
  // what is out of focus is covered as softly by leaves that are out of focus with it: how much of it, five looks tell
  vFree = vec3(1.0, reach, smoothstep(5.0, 11.0, big / px)); if (vSize.w > 0.35) { vec4 m = projectionMatrix * vec4(at, 1.0); vec2 o = m.xy / m.w * 0.5 + 0.5, e = 0.55 * big * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * 0.5 / z; vFree.x = 0.0; for (int k = 0; k < 5; k++) vFree.x += step(z - sits, behind(o + e * vec2[](vec2(0), vec2(1, 0.4), vec2(-0.4, 1), vec2(-1, -0.4), vec2(0.4, -1))[k])) * 0.2; }
  gl_Position = projectionMatrix * vec4(at.xy + vec2(w.y, -w.x) * vP.x + w * vP.y, at.z, 1.0);
}`, `${EXACT} uniform vec2 uScreen; uniform mat4 viewMatrix; uniform sampler2D uBehind; in vec2 vP; flat in vec4 vSize, vWay; flat in vec3 vLight, vFree; out vec4 colour;
${late}
void main() {
  float q = length(vec2(vP.x, vP.y - clamp(vP.y, -vSize.y, vSize.y))), z = vWay.x, kind = vWay.w, b = behind(), along = clamp(vP.y / (vSize.y + vSize.x), -1.0, 1.0), head = kind == 0.0 ? 0.5 + 0.5 * along : 1.0; if (q > vFree.y) discard;
  float s = q / (vSize.x * (kind == 0.0 ? 0.25 + 0.75 * head : 1.0)), soft = smoothstep(0.35, 0.75, vSize.w), ran = kind > 0.0 ? smoothstep(0.25, 0.9, vSize.y / vSize.x) : 0.0;      // a thread is thin and faint far behind its head
  float free = mix(smoothstep(z - vWay.y - 0.10, z - vWay.y + 0.05, b), vFree.x, soft), open = 1.0 - texture(uNearer, gl_FragCoord.xy / uScreen).a * smoothstep(0.5, 0.9, z / uFocus);
  if (kind < 0.0) { vec2 e = vP / vec2(vSize.x, vSize.y + vSize.x); float a = vWay.z * exp(-1.9 * dot(e, e)) * smoothstep(1.0, 0.7, q / vFree.y) * free * open; colour = vec4(vLight * a, a); return; }
  float still = mix(exp(-2.4 * s * s) * 1.5, mix(smoothstep(1.12, 0.72, s) * (0.92 + 0.25 * s * s), exp(-1.7 * s * s), vFree.z), soft);
  if (ran > 0.0) { vec2 e = vec2(vP.x, vP.y) / vSize.x; float l = vSize.y / vSize.x, w = 1.0 - along * along; e.x = exp(-6.0 * e.x * e.x); still = mix(still, 1.5 * e.x * (tanh(1.8 * (e.y + l)) - tanh(1.8 * (e.y - l))) * w * w, ran); }      // one that moved leaves a line with soft ends
  float core = vWay.z * still * free, end = max(1.0 - q / vSize.z, 0.0), f = q / vSize.x;      // a disc where the lens is not focused, and soft where it is large
  float glow = end * end * (0.34 / (1.0 + f * f) + 0.034 / (1.0 + f)) * smoothstep(z - 6.0, z - 0.2, b);      // what the eye scatters, near it, and the wet air, farther out
  float bright = max(vLight.r, vLight.g), there = dot(textureLod(uBehind, gl_FragCoord.xy / uScreen, 1.0).rgb, vec3(0.3, 0.6, 0.1));
  colour = vec4(vLight * (core + glow) * head * head, min(0.8 * smoothstep(0.1, 0.9, bright), 0.8 * bright / (there + 1e-3)) * min(core, 1.0)) * open;      // it outshines what is behind it, or all of them would turn pale before blue mist; but before a bright petal it is never the darker of the two
}`, THREE.OneMinusSrcAlphaFactor); this.mesh.renderOrder = -2; lens.front.add(this.mesh)
    const lit = `${EXACT} uniform vec2 uScreen; uniform mat4 viewMatrix; uniform sampler2D uBehind; in vec2 vP; in vec3 vV; flat in vec3 vHow, vLight, vMiddle; out vec4 colour;\n${late}`
    this.pools = paint(this.wides.g, {}, `${seen}
uniform sampler2D uBehind; in vec4 iAt, iHow; out vec2 vP; out vec3 vV; flat out vec3 vHow, vLight, vMiddle;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vec3 at = vMiddle = (viewMatrix * vec4(iAt.xyz, 1.0)).xyz; float z = -at.z, d = length(at), reach = min(9.0, 170.0 * uPixel * z), none = 99.0; if (iHow.x > 0.0 || z < 0.8) return;
  for (int k = 0; k < 8; k++) { vec4 m = projectionMatrix * vec4(at + (k < 4 ? 1.4 : 0.55 * reach) * vec3(float(k & 1) * 2.0 - 1.0, float((k >> 1) & 1) * 2.0 - 1.0, 0.0), 1.0); none = min(none, abs(textureLod(uBehind, clamp(m.xy / m.w * 0.5 + 0.5, 0.001, 0.999), 0.0).a - z)); }
  if (none > 9.0) return;                                      // most have nothing beside them
  vHow = vec3(reach); vLight = mix(vec3(0.60, 1.0, 0.07), vec3(1.0, 0.84, 0.16), iHow.y) * iAt.w * smoothstep(1.2, 2.8, d) * smoothstep(170.0, 110.0, d) * exp(-0.0016 * d) * smoothstep(7.0, 3.0, 0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / z));      // painted after the lens it would keep a hard edge on a blurred leaf
  vP = corner * reach; vV = at + vec3(vP, 0.0); gl_Position = projectionMatrix * vec4(vV, 1.0);
}`, `${lit}
void main() {
  float far = max(1.0 - length(vP) / vHow.x, 0.0); if (far <= 0.0) discard;
  // it falls on what stands behind the beetles, which are not in uBehind: a body out of focus has the colour of the leaf along its edges, and would be lit there as if the leaf were as near
  vec2 uv = gl_FragCoord.xy / uScreen; ivec2 i = ivec2(uv * vec2(textureSize(uBehind, 0)) - 0.5); float b = max(behind(), min(min(texelFetch(uBehind, i, 0).a, texelFetch(uBehind, i + ivec2(1, 0), 0).a), min(texelFetch(uBehind, i + ivec2(0, 1), 0).a, texelFetch(uBehind, i + 1, 0).a)));
  vec3 d = vV * (b / -vV.z) - vMiddle; float near = max(far * far * 0.62 / (dot(d, d) + 3.5) - 0.001, 0.0); if (near <= 0.0) discard;
  // the leaf in the colour that it has under the blue of the moon or the gold of a lantern. How bright the point itself is stands in the alpha of the picture, by which all this is multiplied, so what is dark before a petal stays dark to its very edge
  vec3 a = textureLod(uBehind, uv, 1.0).rgb, round = textureLod(uBehind, uv, 5.0).rgb; float is = max(a.r, max(a.g, a.b)); a *= mix(vec3(1.7, 1.2, 0.9), vec3(1.0, 1.45, 3.6), smoothstep(1.2, 3.0, a.r / (a.b + 1e-3))); float most = max(a.r, max(a.g, a.b));
  colour = vec4(vLight * (a / (most + 0.03) + 0.05) * smoothstep(0.05, 0.5, most / (max(round.r, max(round.g, round.b)) + 1e-3)) * near / (is + 0.01), 0.0);
}`, THREE.OneFactor, THREE.DstAlphaFactor); this.pools.renderOrder = -2
    // The mist round a lantern: what all the drops along this look send on to us, as far as what stands behind them. What falls off with the square of the distance is, summed along a line, an atan. From afar most of the halo is made in our own eye out of what we see of the lantern, and nothing cuts it off.
    this.halos = paint(this.wides.g, {}, `${seen}
in vec4 iAt, iHow; out vec2 vP; out vec3 vV; flat out vec3 vHow, vLight, vMiddle;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vec3 at = vMiddle = (viewMatrix * vec4(iAt.xyz, 1.0)).xyz; float z = -at.z, d = length(at), r = iHow.x, reach = 6.5 * r, free = 0.0, afar = smoothstep(200.0, 600.0, d); if (r <= 0.0 || z < 0.8) return;
  if (afar > 0.0) for (int k = 0; k < 8; k++) { vec4 m = projectionMatrix * vec4(at + (k < 4 ? 0.35 : 0.9) * r * vec3(float(k & 1) * 2.0 - 1.0, float((k >> 1) & 1) * 2.0 - 1.0, 0.0), 1.0); free += 0.125 * step(-1.5 * r, behind(m.xy / m.w * 0.5 + 0.5) - z); }
  vHow = vec3(r, reach, 0.6 * free * afar); vLight = mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.54, 0.08), afar) * iAt.w * smoothstep(45.0, 120.0, d) * exp(-0.0016 * d);
  vP = corner * reach; vV = at + vec3(vP, 0.0); gl_Position = projectionMatrix * vec4(vV, 1.0);
}`, `${lit}
void main() {
  float far = max(1.0 - length(vP) / vHow.y, 0.0), l = length(vV), t = dot(vMiddle, vV) / l, h = sqrt(max(dot(vMiddle, vMiddle) - t * t, 0.0) + vHow.x * vHow.x); if (far <= 0.0) discard;
  colour = vec4(vLight * far * far * vHow.x / h * (mix(atan((behind() * l / -vV.z - t) / h), 1.5708, vHow.z) + atan(t / h)) * 0.3183 * (1.0 - texture(uNearer, gl_FragCoord.xy / uScreen).a * smoothstep(0.5, 0.9, -vMiddle.z / uFocus)), 0.0);
}`, THREE.OneFactor); (lens.fine ??= new THREE.Scene()).add(this.pools, this.halos)
  }

  /**
   * One light: where it was at the picture before (X, Y, Z), where it is (x, y, z), its radius in cm (r), how bright and how warm (own, 0 to 1) it is, how much glow it has round it (0: it is a thread of light between the two places, brightest at the second; -1: something dark between them, a body that is out of focus, and own says how much light falls on it),
   * how many cm of what lies before it do not hide it (sits), and how much of the light itself is painted here (core, 0: its body has it already). With a body, sits and core say instead how far it goes to the right and up while the shutter is open, in cm.
   */
  put({ X, Y, Z, x, y, z, r, bright, own, glow, sits, core }) {
    const { lights } = this; if (lights.n >= lights.most || bright < 0.003) return
    const d = lights.data; let i = lights.n++ * ROW; d[i++] = X; d[i++] = Y; d[i++] = Z; d[i++] = r; d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = bright; d[i++] = own; d[i++] = glow; d[i++] = sits; d[i] = core
  }
  /** What a light throws on leaves beside it. wide: instead the glow of the mist round something as large as that. */
  wide({ x, y, z, bright, own, wide }) {
    const { wides } = this; if (wides.n >= wides.most || bright < 0.003) return
    const d = wides.data; let i = wides.n++ * WIDE; d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = bright; d[i++] = wide; d[i] = own
  }

  show() { this.pass(this.lights, this.mesh); this.pass(this.wides, this.pools); this.halos.visible = this.pools.visible }
  pass(s, mesh) { const { n, list } = s; s.g.instanceCount = n; mesh.visible = n > 0; if (n) { list.clearUpdateRanges(); list.addUpdateRange(0, n * s.row); list.needsUpdate = true } s.n = 0 }
}
