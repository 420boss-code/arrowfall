// Graphics quality and post-processing. Low draws straight to the screen as before; Medium and up
// draw the world into an HDR, multisampled buffer, add bloom (glowing lights, sun and sparkles),
// tone-map it and finish with a colour grade and a soft vignette. The first-person bow and arms
// are drawn on top afterwards (ViewModel.render), as before.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CONFIG } from '../config.js';

// What each level turns on. bloomScale renders bloom at a fraction of the screen size.
export const QUALITY = {
  low:    { post: false, bloom: 0,    bloomScale: 0,   samples: 0, shadowMap: 1024, shadowRadius: 1, shadowArea: 60,  aniso: 1 },
  medium: { post: true,  bloom: 0.45, bloomScale: 0.5, samples: 0, shadowMap: 2048, shadowRadius: 2, shadowArea: 70,  aniso: 4 },
  high:   { post: true,  bloom: 0.55, bloomScale: 0.5, samples: 4, shadowMap: 2048, shadowRadius: 3, shadowArea: 80,  aniso: 8 },
  ultra:  { post: true,  bloom: 0.6,  bloomScale: 1,   samples: 4, shadowMap: 4096, shadowRadius: 4, shadowArea: 110, aniso: 16 },
};

// Display-space colour grade: a touch more contrast and saturation, warm highlights and cool
// shadows, and a gentle vignette. Tuned per map (Christmas Wood is cooler).
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.06 }, uSaturation: { value: 1.12 },
    uWarm: { value: new THREE.Vector3(1.03, 1.0, 0.95) }, uCool: { value: new THREE.Vector3(0.95, 0.99, 1.05) },
    uVignette: { value: 0.32 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uContrast; uniform float uSaturation; uniform vec3 uWarm; uniform vec3 uCool; uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSaturation);                       // saturation
      col = (col - 0.5) * uContrast + 0.5;                         // contrast round mid-grey
      col *= mix(uCool, uWarm, smoothstep(0.15, 0.85, l));         // split tone: cool shadows, warm lights
      vec2 d = vUv - 0.5;
      col *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2); // vignette
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.level = null;
    this.composer = null;
  }

  get q() { return QUALITY[this.level] || QUALITY.high; }

  // Build (or rebuild) the pass chain for a quality level.
  setQuality(level, game) {
    if (!QUALITY[level]) level = 'high';
    const changed = level !== this.level;
    this.level = level;
    const q = this.q;
    if (changed) {
      if (this.composer) { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.composer = null; }
      if (q.post) this._build(q);
    }
    if (game) this.applyToWorld(game);
    return changed;
  }

  _build(q) {
    const r = this.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q.samples });
    const composer = new EffectComposer(r, rt);
    composer.setPixelRatio(r.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(this.scene, this.camera));
    // bloom only picks up what is brighter than white: lights, the sun, sparkles, berries
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x * q.bloomScale, size.y * q.bloomScale), q.bloom, 0.55, 0.92);
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());          // tone mapping and sRGB
    this.grade = new ShaderPass(GradeShader);
    composer.addPass(this.grade);
    this.composer = composer;
    this._bloomScale = q.bloomScale;
  }

  // Quality settings that live on the world: shadow map size, softness and reach, texture filtering,
  // and the colour grade for the current map.
  applyToWorld(game) {
    const q = this.q, t = game.terrain;
    if (t && t.sun) {
      const sh = t.sun.shadow;
      if (sh.mapSize.x !== q.shadowMap) {
        sh.mapSize.set(q.shadowMap, q.shadowMap);
        if (sh.map) { sh.map.dispose(); sh.map = null; } // re-created at the new size
      }
      sh.radius = q.shadowRadius;
      sh.blurSamples = 8 + q.shadowRadius * 2;
      const s = q.shadowArea / 2, cam = sh.camera;
      cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
      cam.updateProjectionMatrix();
      t.shadowArea = q.shadowArea;
      t.shadowMapSize = q.shadowMap;
      if (t.ground && t.ground.material.map) { t.ground.material.map.anisotropy = Math.min(q.aniso, this.renderer.capabilities.getMaxAnisotropy()); t.ground.material.map.needsUpdate = true; }
    }
    if (this.grade) {
      const u = this.grade.uniforms, xmas = !!(game.map && game.map.christmas);
      u.uSaturation.value = xmas ? 1.05 : 1.12;
      u.uWarm.value.set(...(xmas ? [1.05, 0.99, 0.93] : [1.03, 1.0, 0.95]));
      u.uCool.value.set(...(xmas ? [0.92, 0.97, 1.08] : [0.95, 0.99, 1.05]));
      u.uVignette.value = xmas ? 0.38 : 0.3;
    }
    if (this.bloom) this.bloom.strength = q.bloom * (game.map && game.map.christmas ? 1.35 : 1); // the lights deserve it
  }

  setSize(w, h) {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    // keep bloom at its fraction of the screen
    const pr = this.renderer.getPixelRatio();
    this.bloom.setSize(Math.round(w * pr * this._bloomScale), Math.round(h * pr * this._bloomScale));
  }

  render(dt) {
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }
}

export const DEFAULT_QUALITY = CONFIG.graphics.quality || 'high';
