// Christmas map pieces: blocky snowmen, twinkling fairy lights, falling snow and the candy cane that
// replaces the knife. Everything is built in code in the game's blocky pixel style (no image files).
import * as THREE from 'three';
import { mergeSimple } from './Terrain.js';
import { WORLD_UNIFORMS } from './foliage.js';
import { mulberry32 } from '../core/utils.js';

// A box with flat per-vertex colours (slightly varied per face for a hand-made look), ready to merge.
function box(w, h, d, x, y, z, colour, { rx = 0, rz = 0, ry = 0, rand = null, shade = 0.06 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.deleteAttribute('uv');
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  const c = new THREE.Color(colour), n = g.attributes.position.count, cols = new Float32Array(n * 3);
  for (let f = 0; f < n / 6; f++) {
    const k = 1 - (rand ? rand() * shade : 0);
    for (let v = 0; v < 6; v++) { const i = (f * 6 + v) * 3; cols[i] = c.r * k; cols[i + 1] = c.g * k; cols[i + 2] = c.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

// ---------------------------------------------------------------- snowman
// About 2.3 m to the top of the hat at scale 1, base on y = 0, facing +Z.
let snowmanGeo = null;
export function snowmanGeometry() {
  if (snowmanGeo) return snowmanGeo;
  const r = mulberry32(25);
  const SNOW = 0xf2f6fb, COAL = 0x1b1c22, CARROT = 0xf08a24, SCARF = 0xc8352b, STICK = 0x5b3a22, HAT = 0x22232b;
  const o = { rand: r };
  const parts = [
    box(1.0, 0.85, 1.0, 0, 0.425, 0, SNOW, o),          // base
    box(0.72, 0.62, 0.72, 0, 1.16, 0, SNOW, o),         // middle
    box(0.5, 0.5, 0.5, 0, 1.72, 0, SNOW, o),            // head
    box(0.62, 0.06, 0.62, 0, 2.0, 0, HAT),              // hat brim
    box(0.4, 0.07, 0.4, 0, 2.065, 0, SCARF),            // hat band
    box(0.38, 0.32, 0.38, 0, 2.2, 0, HAT),              // hat crown
    box(0.07, 0.07, 0.04, -0.11, 1.8, 0.25, COAL),      // eyes
    box(0.07, 0.07, 0.04, 0.11, 1.8, 0.25, COAL),
    box(0.07, 0.07, 0.26, 0, 1.71, 0.37, CARROT),       // nose
    box(0.05, 0.05, 0.03, -0.12, 1.6, 0.25, COAL),      // smile
    box(0.05, 0.05, 0.03, -0.04, 1.57, 0.25, COAL),
    box(0.05, 0.05, 0.03, 0.04, 1.57, 0.25, COAL),
    box(0.05, 0.05, 0.03, 0.12, 1.6, 0.25, COAL),
    box(0.8, 0.13, 0.8, 0, 1.48, 0, SCARF, o),          // scarf
    box(0.15, 0.4, 0.06, 0.2, 1.3, 0.4, SCARF, { rz: 0.15 }),
    box(0.08, 0.08, 0.04, 0, 1.3, 0.37, COAL),          // buttons
    box(0.08, 0.08, 0.04, 0, 1.08, 0.37, COAL),
    box(0.08, 0.08, 0.04, 0, 0.6, 0.51, COAL),
    box(0.7, 0.06, 0.06, -0.62, 1.32, 0, STICK, { rz: -0.5 }), // stick arms
    box(0.7, 0.06, 0.06, 0.62, 1.32, 0, STICK, { rz: 0.5 }),
    box(0.2, 0.04, 0.04, -0.9, 1.55, 0, STICK, { rz: 0.4 }),   // twig fingers
    box(0.2, 0.04, 0.04, 0.9, 1.55, 0, STICK, { rz: -0.4 }),
  ];
  snowmanGeo = mergeSimple(parts);
  snowmanGeo.computeBoundingSphere();
  return snowmanGeo;
}
let snowmanMat = null;
export const snowmanMaterial = () => snowmanMat || (snowmanMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2c3038 })); // a little glow keeps snow white at dusk

// ---------------------------------------------------------------- fairy lights
export const LIGHT_COLOURS = [0xff3b3b, 0xffc93c, 0x3cff7a, 0x3cb4ff, 0xfff4d6, 0xff6bd5];
let bulbGeo = null, bulbMat = null;
export const fairyLightGeometry = () => bulbGeo || (bulbGeo = new THREE.OctahedronGeometry(0.1, 0));
// Unlit and unfogged so they glow through the dusk haze; each bulb twinkles at its own pace.
export function fairyLightMaterial() {
  if (bulbMat) return bulbMat;
  bulbMat = new THREE.MeshBasicMaterial({ fog: false });
  bulbMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WORLD_UNIFORMS.uTime;
    sh.vertexShader = 'uniform float uTime;\nvarying float vTw;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz;
      vTw = 0.5 + 0.5 * sin(uTime * (1.0 + fract(ip.x * 0.731 + ip.z * 0.373) * 2.6) + ip.y * 3.1 + ip.x * 1.7 + ip.z);
    `);
    sh.fragmentShader = 'varying float vTw;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.rgb *= 0.7 + vTw * 2.6;   // brighter than white at their peak, so they glow (bloom)
    `);
  };
  bulbMat.customProgramCacheKey = () => 'fairy-lights';
  return bulbMat;
}

// Largest horizontal radius of a loaded tree model in each of 12 height bands (model units: unit
// height, before the per-tree width scale). Used to wrap the lights round its outline.
export function radialProfile(model, bands = 12) {
  const out = new Array(bands).fill(0);
  for (const part of model.parts) {
    const p = part.hi.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const b = Math.min(bands - 1, Math.max(0, Math.floor(p.getY(i) * bands)));
      out[b] = Math.max(out[b], Math.hypot(p.getX(i), p.getZ(i)));
    }
  }
  return out;
}

// ---------------------------------------------------------------- falling snow
// Square pixel flakes fixed in the world but wrapped into a box round the camera, so the snow
// never runs out and never swims as you move. All motion is in the vertex shader.
export class Snowfall {
  constructor(scene, { count = 5000, box = 70, height = 34 } = {}) {
    const r = mulberry32(1225);
    const pos = new Float32Array(count * 3), speed = new Float32Array(count), size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = r() * box; pos[i * 3 + 1] = r() * height; pos[i * 3 + 2] = r() * box;
      speed[i] = 0.6 + r() * 0.8;
      size[i] = 0.045 + r() * 0.05;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.uniforms = { uTime: WORLD_UNIFORMS.uTime, uCam: { value: new THREE.Vector3() }, uBox: { value: box }, uH: { value: height }, uScale: { value: 500 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, fog: false,
      vertexShader: `
        uniform float uTime; uniform vec3 uCam; uniform float uBox; uniform float uH; uniform float uScale;
        attribute float aSpeed; attribute float aSize;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y -= uTime * aSpeed * 1.3;
          p.x += sin(uTime * 0.7 * aSpeed + position.z) * 0.7 + uTime * 0.35;   // a light breeze
          p.z += cos(uTime * 0.5 * aSpeed + position.x) * 0.7;
          vec3 w;
          w.xz = uCam.xz + mod(p.xz - uCam.xz + uBox * 0.5, uBox) - uBox * 0.5;
          w.y = uCam.y + mod(p.y - uCam.y + uH * 0.35, uH) - uH * 0.35;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, aSize * uScale / -mv.z);
          float d = length(w.xz - uCam.xz);
          vAlpha = 1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d);
        }`,
      fragmentShader: `
        varying float vAlpha;
        void main() { gl_FragColor = vec4(0.97, 0.98, 1.0, vAlpha * 0.9); }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    scene.add(this.points);
    this.scene = scene;
  }

  update(camera, renderer) {
    this.uniforms.uCam.value.copy(camera.position);
    const h = renderer.domElement ? renderer.domElement.height : 720;
    this.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  dispose() {
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

// ---------------------------------------------------------------- candy cane (the Christmas knife)
// Same frame as the knife: grip at the origin, shaft along -Z, hook curling up at the far end.
let caneGeo = null;
export function candyCaneGeometry() {
  if (caneGeo) return caneGeo;
  const RED = 0xd6202a, WHITE = 0xf7f3ee, T = 0.024;
  const parts = [];
  let k = 0;
  const seg = (y, z, len, angle) => parts.push(box(T, T, len, 0, y, z, k++ % 2 ? RED : WHITE, { rx: angle }));
  // straight shaft: from just behind the grip to the start of the hook
  const z0 = 0.065, z1 = -0.16, n = 8, L = (z0 - z1) / n;
  for (let i = 0; i < n; i++) seg(0, z0 - L * (i + 0.5), L * 1.04, 0);
  // the hook: a half circle up and back over the shaft
  const R = 0.045, m = 7;
  for (let i = 0; i < m; i++) {
    const a = ((i + 0.5) / m) * Math.PI;
    const y = R * (1 - Math.cos(a)), z = z1 - R * Math.sin(a);
    seg(y, z, (Math.PI * R / m) * 1.15, a);
  }
  seg(2 * R, z1 + 0.012, 0.026, Math.PI); // the end of the hook
  caneGeo = mergeSimple(parts);
  caneGeo.computeBoundingSphere();
  return caneGeo;
}
