// Terrain heightfield, ground mesh, field grass, sky dome, lighting and atmosphere.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { makeNoise2D, smoothstep, clamp, lerp, mulberry32 } from '../core/utils.js';
import { addWind, WORLD_UNIFORMS } from './foliage.js';
import { mapProfile } from './maps.js';
import { crossQuadGeometry, grassTexture, flowerTexture, groundTexture, snowTexture } from './pixelArt.js';
import { openness, extraHeight, GRASS_PATCHES, bareGround } from '../story/world.js';
import { paintGround } from '../story/ground.js';
const WHITE = new THREE.Color(1, 1, 1);


export class Terrain {
  constructor(scene, { visual = true, models = null, profile = null } = {}) {
    this.profile = profile || mapProfile('classic');
    const M = this.M = this.profile.M;
    this.look = this.profile.seasonLook;        // the season's palette and light
    this.snowy = this.profile.season === 'winter';
    this.story = !!this.profile.story;          // story mode's world: settlements, roads and hills
    this.grassModel = models && models.grass && models.grass[0] ? models.grass[0] : null;
    this.scene = scene;
    this.noise = makeNoise2D(M.seed);
    this.noise2 = makeNoise2D(M.seed + 7);
    this.half = M.size / 2;
    this.time = 0;
    this.forestBlend = 1;
    this.grassUniforms = WORLD_UNIFORMS; // shared wind clock (and snow switch) for grass and foliage
    if (!visual) return; // headless server: heights only
    this._buildGround();
    if (this.look.grass && (M.fieldRadius > 0 || this.story)) this._buildGrass(); // no grass under snow, or without a field
    this._buildSky();
    this._buildLights();
  }

  // 0 in the open field, 1 in the forest
  forestFactor(x, z) {
    if (this.story) return 1 - openness(x, z);  // settlements and clearings are the "field"
    const r = Math.hypot(x, z);
    return smoothstep(this.M.fieldRadius - 1, this.M.fieldRadius + this.M.fieldEdgeSoftness, r);
  }

  isField(x, z) { return this.story ? openness(x, z) > 0.5 : x * x + z * z < this.M.fieldRadius * this.M.fieldRadius; }

  height(x, z) {
    const f = this.forestFactor(x, z);
    const n = this.noise(x / 38, z / 38) + 0.5 * this.noise(x / 14, z / 14);
    const fieldRoll = 0.25 * this.noise2(x / 22, z / 22);
    // gently raise the map edge so the boundary feels enclosed
    if (this.story) return f * this.M.terrainAmplitude * n + (1 - f) * fieldRoll + extraHeight(x, z); // hills, lake, mountains
    const edge = Math.max(Math.abs(x), Math.abs(z));
    const rim = smoothstep(this.half - 25, this.half, edge) * 4;
    return f * this.M.terrainAmplitude * n + (1 - f) * fieldRoll + rim;
  }

  normalAt(x, z, out = new THREE.Vector3()) {
    const e = 0.5;
    const hL = this.height(x - e, z), hR = this.height(x + e, z);
    const hD = this.height(x, z - e), hU = this.height(x, z + e);
    return out.set(hL - hR, 2 * e, hD - hU).normalize();
  }

  _buildGround() {
    const seg = this.M.terrainSegments;
    const geo = new THREE.PlaneGeometry(this.M.size, this.M.size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colours = new Float32Array(pos.count * 3);
    // the season's ground: field greens (or snow) fading into the forest floor
    const gl = this.look.ground;
    const grass = new THREE.Color(gl.field[0]), grass2 = new THREE.Color(gl.field[1]);
    const floor = new THREE.Color(gl.floor[0]), floor2 = new THREE.Color(gl.floor[1]);
    const c = new THREE.Color(), c2 = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.height(x, z));
      const f = this.forestFactor(x, z);
      const n = this.noise2(x / 6, z / 6) * 0.5 + 0.5;
      c.copy(grass).lerp(grass2, n);
      c2.copy(floor).lerp(floor2, this.noise(x / 9, z / 9) * 0.5 + 0.5);
      c.lerp(c2, f);
      colours[i * 3] = c.r; colours[i * 3 + 1] = c.g; colours[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geo.computeVertexNormals();
    if (this.story) { this._storyGround(geo); return; }
    // blocky look: a 16-pixel tile per metre over the ground colours (brightened to make up for it)
    if (gl.texture !== 'snow') for (let i = 0; i < colours.length; i++) colours[i] = Math.min(1, colours[i] * 1.18);
    const tex = gl.texture === 'snow' ? snowTexture() : groundTexture();
    tex.repeat.set(this.M.size, this.M.size);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex });
    this.ground = new THREE.Mesh(geo, mat);
    this.ground.receiveShadow = true;
    this.ground.matrixAutoUpdate = false;
    this.scene.add(this.ground);
  }

  // Story mode: a painted colour map (roads, streets, fields) instead of vertex colours, with the
  // speckle tile multiplied over it per metre.
  _storyGround(geo) {
    geo.deleteAttribute('color');
    this.groundCanvas = paintGround(this);
    const map = new THREE.CanvasTexture(this.groundCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    map.anisotropy = 8;
    const detail = groundTexture();
    const mat = new THREE.MeshLambertMaterial({ map });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uDetail = { value: detail };
      sh.uniforms.uDetailRepeat = { value: this.M.size };
      sh.fragmentShader = 'uniform sampler2D uDetail;\nuniform float uDetailRepeat;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        diffuseColor.rgb *= texture2D(uDetail, vMapUv * uDetailRepeat).rgb;
      `);
    };
    mat.customProgramCacheKey = () => 'story-ground';
    this.ground = new THREE.Mesh(geo, mat);
    this.ground.receiveShadow = true;
    this.ground.matrixAutoUpdate = false;
    this.scene.add(this.ground);
  }

  _buildGrass() {
    // Field grass in 20 m tiles: each tile is one instanced draw. Tiles near the camera draw every
    // tuft; distant ones draw only the first fraction (instances are in random order, so the
    // thinning is even). Colour drifts between lush and dry patches by low-frequency noise.
    // The built-in tufts form a dense base layer; a loaded grass model (e.g. from Meshy) adds
    // larger clumps scattered through it.
    const G = CONFIG.graphics;
    this.grassTiles = [];
    // blocky look: pixel-art tufts on crossed quads
    const baseRand = mulberry32(this.M.seed + 99);
    const grassMat = addWind(new THREE.MeshLambertMaterial({ map: grassTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), { amp: 0.06, gust: 0.08, twoSided: true, uniforms: this.grassUniforms });
    this._grassLayer({
      rand: baseRand,
      total: Math.round(G.grassCount * 0.55 * this._fieldArea()),
      looks: [{ geo: crossQuadGeometry(), mat: grassMat }],
      tuftH: 0.55, tuftW: 0.6, tint: null, whiten: 0.1,
    });
    // wildflowers scattered through the field
    const rand = mulberry32(this.M.seed + 299);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const fgeo = crossQuadGeometry();
    const fmat = addWind(new THREE.MeshLambertMaterial({ map: flowerTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), { amp: 0.07, gust: 0.08, twoSided: true, uniforms: this.grassUniforms });
    const flowerCount = Math.max(1, Math.round(G.flowerCount * this.look.grass.flowers * this._fieldArea()));
    const flowers = new THREE.InstancedMesh(fgeo, fmat, flowerCount);
    const palette = this.look.grass.palette;
    for (let i = 0; i < flowerCount; i++) {
      // flowers grow in loose drifts
      const [x, z] = this._grassSpot(rand, this.M.fieldRadius - 3);
      p.set(x, this.height(x, z) - 0.02, z);
      q.setFromAxisAngle(up, rand() * 6.28);
      const s = (0.7 + rand() * 0.7) * 0.42;
      sc.set(s, s, s);
      m.compose(p, q, sc);
      flowers.setMatrixAt(i, m);
      const drift = Math.floor((this.noise(x / 12, z / 12) * 0.5 + 0.5) * palette.length * 0.999);
      col.set(palette[rand() < 0.75 ? drift : Math.floor(rand() * palette.length)]);
      flowers.setColorAt(i, col);
    }
    flowers.computeBoundingSphere();
    this.scene.add(flowers);
  }

  // the clearing's area relative to Greenwood's 40 m one (grass and flowers keep their density)
  _fieldArea() {
    if (this.story) return GRASS_PATCHES.reduce((s, p) => s + (p.r * p.r - (p.ring || 0) ** 2), 0) / 1600 * 0.8;
    return Math.min(2.4, Math.max(0.25, (this.M.fieldRadius / 40) ** 2));
  }

  // A random spot where grass grows: in the clearing, or (story mode) in one of the grass patches.
  _grassSpot(rand, R) {
    if (!this.story) { const r = Math.sqrt(rand()) * R, a = rand() * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, r]; }
    if (!this._patchW) { let t = 0; this._patchW = GRASS_PATCHES.map((p) => (t += p.r * p.r - (p.ring || 0) ** 2)); }
    const u = rand() * this._patchW[this._patchW.length - 1];
    const p = GRASS_PATCHES[this._patchW.findIndex((w) => u <= w)];
    const inner = (p.ring || 0) / p.r;
    const r = Math.sqrt(inner * inner + rand() * (1 - inner * inner)) * p.r, a = rand() * Math.PI * 2;
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    return [x, z, bareGround(x, z) ? Infinity : 0];
  }

  _grassLayer({ rand, total, looks, tuftH, tuftW, tint, whiten = 0 }) {
    const TILE = 20, R = this.M.fieldRadius + 4;
    const tiles = new Map();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const g = this.look.grass;
    const col = new THREE.Color(), lush = new THREE.Color(g.lush), dry = new THREE.Color(g.dry), deep = new THREE.Color(g.deep);
    for (let i = 0; i < total; i++) {
      const [x, z, r] = this._grassSpot(rand, R);
      if (r === Infinity) continue; // a road, street or field
      // thin out towards the treeline
      if (!this.story && r > this.M.fieldRadius - 2 && rand() < (r - this.M.fieldRadius + 2) / 6) continue;
      const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      if (!tiles.has(key)) tiles.set(key, []);
      tiles.get(key).push([x, z, rand(), rand(), rand(), rand()]);
    }
    for (const list of tiles.values()) for (const { geo, mat } of looks) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      let cx = 0, cz = 0;
      list.forEach(([x, z, r1, r2, r3, r4], i) => {
        p.set(x, this.height(x, z) - 0.02, z);
        q.setFromAxisAngle(up, r1 * Math.PI * 2);
        const s = 0.8 + r2 * 0.6;
        sc.set(s * tuftW, s * (0.75 + r3 * 0.6) * tuftH, s * tuftW);
        m.compose(p, q, sc);
        mesh.setMatrixAt(i, m);
        const patch = this.noise2(x / 18 + 40, z / 18) * 0.5 + 0.5;
        col.copy(lush).lerp(deep, this.noise(x / 7, z / 7) * 0.5 + 0.5).lerp(dry, Math.max(0, patch - 0.55) * 1.6);
        col.offsetHSL((r4 - 0.5) * 0.03, 0, (r4 - 0.5) * 0.06);
        // a textured model carries its own greens: tint gently around white, brightened
        if (tint) col.lerp(WHITE, 0.72).multiplyScalar(tint);
        if (whiten) col.lerp(WHITE, whiten);
        mesh.setColorAt(i, col);
        cx += x; cz += z;
      });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      this.grassTiles.push({ mesh, full: list.length, x: cx / list.length, z: cz / list.length });
    }
  }

  // Thin distant grass tiles; called each frame with the camera position.
  _updateGrassLOD(cam) {
    const G = CONFIG.graphics;
    const d2 = G.grassNearDistance * G.grassNearDistance;
    for (const t of this.grassTiles) {
      const dx = t.x - cam.x, dz = t.z - cam.z;
      t.mesh.count = dx * dx + dz * dz < d2 ? t.full : Math.max(1, Math.floor(t.full * G.grassFarFraction));
    }
  }

  // Sky dome: gradient, a sun with a halo (bright enough to bloom), drifting fbm clouds lit from the
  // sun's side, and twinkling stars on the dusk map. Colours are linear and the shader tone-maps
  // itself, so it looks the same with or without post-processing.
  _buildSky() {
    const geo = new THREE.SphereGeometry(300, 32, 16);
    const sk = this.profile.sky;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(sk.top) },
        horizon: { value: new THREE.Color(0xcfe0e8) },
        sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunColour: { value: new THREE.Color(sk.sun) },
        uTime: WORLD_UNIFORMS.uTime,
        cover: { value: sk.cover },                   // lower = more cloud
        cloudTint: { value: new THREE.Color(sk.cloud) },
        stars: { value: sk.stars },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColour; uniform float uTime;
        uniform float cover; uniform vec3 cloudTint; uniform float stars;
        varying vec3 vP;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
        void main() {
          vec3 d = normalize(vP);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(horizon, top, pow(h, 0.5));
          float sd = max(dot(d, normalize(sunDir)), 0.0);
          // stars (dusk map): a sparse twinkling field, fading towards the horizon
          if (stars > 0.0 && d.y > 0.0) {
            vec2 g = floor(vec2(atan(d.z, d.x) * 180.0, d.y * 260.0));
            float s = step(0.996, hash(g)) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(g + 3.0) * 30.0));
            col += vec3(s * stars * smoothstep(0.05, 0.4, d.y) * 1.6);
          }
          // clouds: noise projected on a flat layer above, drifting with time
          float c = 0.0;
          if (d.y > 0.0) {
            vec2 uv = d.xz / (d.y + 0.15) * 0.75 + vec2(uTime * 0.006, uTime * 0.0025);
            float n = fbm(uv * 1.4);
            c = smoothstep(cover, cover + 0.3, n) * smoothstep(0.0, 0.2, d.y);
            float lit = 0.55 + 0.45 * pow(sd, 3.0) + 0.25 * smoothstep(cover + 0.1, cover + 0.4, n);
            vec3 cloud = cloudTint * lit + sunColour * pow(sd, 8.0) * 0.6;
            col = mix(col, cloud, c * 0.88);
          }
          // the sun and its glow, dimmed by cloud in front of it
          col += sunColour * (pow(sd, 1400.0) * 30.0 + pow(sd, 90.0) * 1.2 + pow(sd, 6.0) * 0.18) * (1.0 - c * 0.85);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  _buildLights() {
    const L = this.look.light;
    this.hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(L.sun, 2.2);
    this.sunDir = new THREE.Vector3(...L.dir).normalize(); // low in winter and autumn
    if (CONFIG.graphics.shadows) {
      this.sun.castShadow = true;
      const s = CONFIG.graphics.shadowArea / 2;
      const cam = this.sun.shadow.camera;
      cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s;
      cam.near = 1; cam.far = 160;
      this.sun.shadow.mapSize.set(CONFIG.graphics.shadowMapSize, CONFIG.graphics.shadowMapSize);
      this.sun.shadow.bias = -0.0008;
      this.sun.shadow.normalBias = 0.04;
      this.sun.shadow.camera.layers.enable(1); // coarse shadow proxies of loaded tree models
    }
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.scene.fog = new THREE.FogExp2(0xa9bfae, 0.014);
    // haze and light from the season, thickened or dimmed by the weather (maps.js)
    this.forestFog = new THREE.Color(this.profile.fog.forest);
    this.fieldFog = new THREE.Color(this.profile.fog.field);
    this.atmo = this.profile.atmo;
  }

  // Blend fog, sky and light between forest gloom and open-field brightness.
  updateAtmosphere(focus, dt) {
    this.time += dt;
    this.grassUniforms.uTime.value = this.time;
    if (this.grassTiles) this._updateGrassLOD(focus);
    const target = this.forestFactor(focus.x, focus.z);
    this.forestBlend = lerp(this.forestBlend, target, clamp(dt * 1.5, 0, 1));
    const f = this.forestBlend;
    const at = this.atmo;
    this.scene.fog.density = lerp(at.fogField, at.fogForest, f);
    this.scene.fog.color.copy(this.fieldFog).lerp(this.forestFog, f);
    this.hemi.intensity = lerp(at.hemiField, at.hemiForest, f);
    this.sun.intensity = lerp(at.sunField, at.sunForest, f);
    this.sky.material.uniforms.horizon.value.copy(this.scene.fog.color);
    // shadow camera follows the focus point, snapped to texels to avoid shimmering
    const snap = (this.shadowArea || CONFIG.graphics.shadowArea) / (this.shadowMapSize || CONFIG.graphics.shadowMapSize) * 4;
    const fx = Math.round(focus.x / snap) * snap, fz = Math.round(focus.z / snap) * snap;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + this.sunDir.x * 80, this.sunDir.y * 80, fz + this.sunDir.z * 80);
    this.sky.position.set(focus.x, 0, focus.z);
    this.sky.material.uniforms.sunDir.value.copy(this.sunDir);
  }
}

// Merge non-indexed geometries with identical attributes (avoids the addons import for this tiny case).
export function mergeSimple(geos) {
  const names = Object.keys(geos[0].attributes);
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const item = geos[0].attributes[n].itemSize;
    let total = 0;
    for (const g of geos) total += g.attributes[n].count * item;
    const arr = new Float32Array(total);
    let o = 0;
    for (const g of geos) { arr.set(g.attributes[n].array, o); o += g.attributes[n].array.length; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, item));
  }
  return out;
}
