// Weather particles: snow, rain or falling leaves. The particles are fixed in the world but wrapped
// into a box round the camera, so they never run out and never swim as you move; all the motion is
// in the vertex shader, so they cost almost nothing on the CPU.
import * as THREE from 'three';
import { WORLD_UNIFORMS } from './foliage.js';
import { mulberry32 } from '../core/utils.js';

const KINDS = {
  //            count  fall m/s      drift  size (m)         look
  snow:   { count: 5000, fall: [0.8, 1.8], drift: 0.7, breeze: 0.35, size: [0.045, 0.095], shape: 'square', alpha: 0.9 },
  rain:   { count: 9000, fall: [11, 15],   drift: 0.0, breeze: 1.2,  size: [0.35, 0.55],   shape: 'streak', alpha: 0.42 },
  leaves: { count: 1400, fall: [0.5, 1.1], drift: 1.6, breeze: 0.6,  size: [0.09, 0.15],   shape: 'leaf',   alpha: 1.0 },
};
const LEAF_COLOURS = [[0.86, 0.32, 0.08], [0.95, 0.55, 0.1], [0.9, 0.74, 0.18], [0.7, 0.18, 0.08], [0.6, 0.42, 0.14]];

export class WeatherParticles {
  constructor(scene, kind = 'snow', { box = 70, height = 34 } = {}) {
    const K = KINDS[kind] || KINDS.snow;
    this.kind = kind;
    const r = mulberry32(1225);
    const n = K.count;
    const pos = new Float32Array(n * 3), speed = new Float32Array(n), size = new Float32Array(n), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = r() * box; pos[i * 3 + 1] = r() * height; pos[i * 3 + 2] = r() * box;
      speed[i] = K.fall[0] + r() * (K.fall[1] - K.fall[0]);
      size[i] = K.size[0] + r() * (K.size[1] - K.size[0]);
      const c = kind === 'leaves' ? LEAF_COLOURS[Math.floor(r() * LEAF_COLOURS.length)] : kind === 'rain' ? [0.72, 0.8, 0.9] : [0.97, 0.98, 1.0];
      col.set(c, i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aColour', new THREE.BufferAttribute(col, 3));
    this.uniforms = {
      uTime: WORLD_UNIFORMS.uTime, uCam: { value: new THREE.Vector3() }, uBox: { value: box }, uH: { value: height }, uScale: { value: 500 },
      uDrift: { value: K.drift }, uBreeze: { value: K.breeze }, uAlpha: { value: K.alpha },
    };
    const shape = {
      square: '',
      // a thin vertical line through the middle of the sprite
      streak: 'if (abs(gl_PointCoord.x - 0.5) > 0.045) discard; a *= smoothstep(0.0, 0.35, gl_PointCoord.y) * smoothstep(1.0, 0.65, gl_PointCoord.y);',
      // a small diamond that flutters (its width pulses as it turns)
      leaf: 'vec2 q = abs(gl_PointCoord - 0.5); if (q.x * (1.6 + vTurn) + q.y * 1.6 > 0.8) discard;',
    }[K.shape];
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, fog: false,
      vertexShader: `
        uniform float uTime; uniform vec3 uCam; uniform float uBox; uniform float uH; uniform float uScale; uniform float uDrift; uniform float uBreeze;
        attribute float aSpeed; attribute float aSize; attribute vec3 aColour;
        varying float vAlpha; varying vec3 vColour; varying float vTurn;
        void main() {
          vec3 p = position;
          p.y -= uTime * aSpeed;
          p.x += sin(uTime * 0.7 * (0.5 + aSpeed * 0.3) + position.z) * uDrift + uTime * uBreeze;
          p.z += cos(uTime * 0.5 * (0.5 + aSpeed * 0.3) + position.x) * uDrift;
          vec3 w;
          w.xz = uCam.xz + mod(p.xz - uCam.xz + uBox * 0.5, uBox) - uBox * 0.5;
          w.y = uCam.y + mod(p.y - uCam.y + uH * 0.35, uH) - uH * 0.35;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, aSize * uScale / -mv.z);
          float d = length(w.xz - uCam.xz);
          vAlpha = 1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d);
          vColour = aColour;
          vTurn = abs(sin(uTime * 3.0 * aSpeed + position.x)) * 2.0;
        }`,
      fragmentShader: `
        uniform float uAlpha;
        varying float vAlpha; varying vec3 vColour; varying float vTurn;
        void main() {
          float a = vAlpha * uAlpha;
          ${shape}
          gl_FragColor = vec4(vColour, a);
        }`,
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
