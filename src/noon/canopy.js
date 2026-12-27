// What stands above the gorge and behind everything: the canopy with the light in it, the gap the creek has kept open, and the sky of midday in that.
import * as THREE from 'three'
import { EXACT, light } from '../glsl.js'
import { film } from '../skin.js'

const SKY = [`${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; in vec3 position; out vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 2250.0, 1.0); }`, /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform float uWorld, uNear; in vec3 vWay; out vec4 colour;
${light}
${film}
float leafy(vec3 p) { return 0.44 * grain(p, 1.0) + 0.26 * grain(p + 7.0, 2.3) + 0.18 * grain(p + 3.0, 5.1) + 0.12 * grain(p + 5.0, 11.0); }
void main() {
  vec3 d = normalize(vWay); float high = d.y; vec2 over = d.xz / max(high, 0.06), p = over + vec2(0.0, 0.0012 * cameraPosition.z);      // what is overhead, as if it were a ceiling; it moves a little as we fly
  // the sky: deep above, white towards the sun, with the towering clouds of the hour
  float c = max(dot(d, SUN), 0.0), heap = 0.6 * grain(vec3(p * 0.8, 2.0), 1.0) + 0.28 * grain(vec3(p * 0.8, 5.0), 2.7) + 0.12 * grain(vec3(p * 0.8, 9.0), 6.5), cloud = smoothstep(0.50, 0.66, heap), core = smoothstep(0.56, 0.80, heap);
  vec3 sky = mix(vec3(0.72, 1.06, 1.60), vec3(0.30, 0.56, 1.18), smoothstep(0.2, 0.9, high)) * 1.25; sky = mix(sky, mix(vec3(2.9, 2.9, 2.8), vec3(1.5, 1.6, 1.75), core), cloud); sky += vec3(3.0, 2.7, 2.0) * (0.35 * pow(c, 12.0) + 2.2 * pow(c, 160.0));
  // the crowns on both sides reach towards each other over the creek; seen from below the sun shines through them
  float bend = 0.30 * sin(p.y * 1.3 + 0.6) + 0.14 * sin(p.y * 3.1), edge = abs(over.x - bend) - 0.62 - 0.9 * (leafy(vec3(p * 2.4, 0.5)) - 0.5) - 0.9 * (grain(vec3(p * 1.2, 7.7), 0.42) - 0.5), open_ = smoothstep(0.03, -0.03, edge) * smoothstep(0.16, 0.34, high);
  vec3 e = d + vec3(0.0, 0.0, 0.0011 * cameraPosition.z); float near = leafy(e * 9.0), layer = leafy(e * 19.0 + 4.0), clump = grain(e * 3.1 + 9.0, 1.0), dots = smoothstep(0.62, 0.69, 0.75 * leafy(e * 26.0 + 13.0) + 0.30 * clump) * smoothstep(0.12, 0.45, high);
  vec3 leaf = mix(vec3(0.016, 0.038, 0.013), vec3(0.150, 0.290, 0.045), smoothstep(0.32, 0.68, near) * smoothstep(0.20, 0.70, clump)); leaf = mix(leaf, vec3(0.42, 0.62, 0.10), 0.60 * smoothstep(0.52, 0.66, layer) * smoothstep(0.35, 0.65, clump) * (0.4 + 0.6 * pow(c, 2.0))); leaf += vec3(0.9, 0.95, 0.75) * 1.1 * dots;
  // and lower down the forest stands in the haze
  float trunk = smoothstep(0.62, 0.70, grain(vec3(atan(d.x, -d.z) * 9.0, 0.3, high * 0.6), 1.0)) * smoothstep(0.45, 0.05, high), fog = smoothstep(0.42, -0.02, high); vec3 wood = mix(vec3(0.150, 0.215, 0.130), vec3(0.075, 0.105, 0.065), 0.7 * trunk) * (0.75 + 0.6 * leafy(vec3(d * 5.0)));
  // behind the start nothing grows any more, so there the forest is painted: three rows of trunks with leaves at their feet, each row nearer, darker and larger than the one before
  float back = smoothstep(-0.10, 0.30, d.z); if (back > 0.0 && high < 0.5) {
    vec3 row = vec3(0.175, 0.250, 0.150); vec2 way = normalize(d.xz);
    for (int k = 0; k < 3; k++) {
      float f = float(k); vec3 q = vec3(way * (15.0 - 4.0 * f), 7.0 * f + 0.5 * high); float bush = 0.115 - 0.045 * f + 0.20 * (leafy(vec3(way * (9.0 - 2.0 * f), 3.0 * f)) - 0.5) + 0.07 * (grain(vec3(way * 34.0, 14.0 * high + 5.0 * f), 1.0) - 0.5), leaves = smoothstep(0.35, 0.68, leafy(vec3(way * 14.0, 11.0 * high + 9.0 * f)));
      row = mix(row, vec3(0.120, 0.165, 0.100) - vec3(0.036, 0.048, 0.031) * f, smoothstep(0.645, 0.675, grain(q, 1.0) + 0.05 * smoothstep(0.12, -0.05, high)) * (0.55 + 0.2 * f));
      row = mix(row, mix(vec3(0.100, 0.150, 0.075), vec3(0.200, 0.300, 0.110), leaves) * (1.0 - 0.22 * f), smoothstep(0.010, -0.010, high - bush) * (0.6 + 0.15 * f));
    }
    wood = mix(wood, row, back);
  }
  // where the sun looks in over the rim the haze shines, and beams spread out from it
  vec3 X = normalize(cross(SUN, vec3(0.0, 1.0, 0.0))), Y = cross(X, SUN); float a = atan(dot(d, X), -dot(d, Y)), rays = smoothstep(0.36, 0.72, 0.58 * grain(vec3(a * 3.2, 0.5, 0.05 * uWorld), 1.0) + 0.42 * grain(vec3(a * 10.0, 3.5, 0.09 * uWorld), 1.0)), shine = pow(c, 2.6);
  vec3 all = mix(mix(leaf, sky, open_), wood, fog); all += vec3(1.0, 0.95, 0.66) * shine * (0.20 + 0.85 * rays) * (1.0 - 0.7 * open_ * (1.0 - fog)); colour = vec4(all, mix(1.0, gl_FragCoord.w, uNear));
}`]

export class Canopy {
  static async open(base, places, shared) { return new Canopy(shared) }
  constructor(shared) { this.scene = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { ...shared }, vertexShader: SKY[0], fragmentShader: SKY[1] })); this.scene.frustumCulled = false; this.scene.renderOrder = 9 }
  update() {}
}
