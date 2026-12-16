// Story mode's buildings and props, built in code from boxes in the game's blocky style: the walled
// town of Highmarket, the village of Thornbury and Holloway Farm, Ravenhold Castle on its hill,
// bandit camps, the Old Quarry, the North Watchtower, the Shrine of the Dawn, Mirrormere and the
// hunter's lodge. Every settlement is merged into a few meshes (one for solid parts, one for
// glowing ones), and every solid part adds a box obstacle, so walls and houses block movement,
// arrows and sight.
import * as THREE from 'three';
import { box } from '../world/christmas.js';
import { mergeSimple } from '../world/Terrain.js';
import { kindParts } from '../world/decorations.js';
import { boxObstacle } from '../world/Forest.js';
import { WORLD_UNIFORMS } from '../world/foliage.js';
import { mulberry32 } from '../core/utils.js';
import { POIS, TOWN, CASTLE, LAKE, FIELDS } from './world.js';

// ---------------------------------------------------------------- palette
const C = {
  stone: 0x9a978e, stoneDark: 0x7d7a72, stoneLight: 0xb4b0a5, slate: 0x4f5663, tile: 0x9a4a32, thatch: 0xcfa64e, thatchDark: 0xa98437,
  plaster: 0xeadfc6, plasterWarm: 0xe8d2b0, timber: 0x5a3c25, wood: 0x7a5534, woodLight: 0x9a7048, door: 0x4a2e1c, glass: 0x3c4c5a,
  iron: 0x4a4d52, gold: 0xd9b34a, blue: 0x2f6fd6, red: 0xb3312a, black: 0x2a2a30, crimson: 0x8a1c24, canvas: 0xd8cfb4, canvasDark: 0x9e9478,
  straw: 0xd8b24a, grass: 0x5f8f3a, water: 0x3d7fae, ember: 0xff8a2a, flame: 0xffb347,
};

// Glowing parts on ordinary (non-instanced) meshes: brighter than white so the bloom picks them up,
// flickering by position.
function staticGlow(strength = 2.6, flicker = 0.3) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WORLD_UNIFORMS.uTime;
    sh.vertexShader = 'uniform float uTime;\nvarying float vFl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float t = uTime * 8.0 + position.x * 0.9 + position.z * 1.3;
      vFl = 0.5 + 0.25 * sin(t) + 0.25 * sin(t * 2.3 + 1.1);
    `);
    sh.fragmentShader = 'varying float vFl;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.rgb *= ${strength.toFixed(2)} * (1.0 - ${flicker.toFixed(2)} + ${flicker.toFixed(2)} * 2.0 * vFl);
    `);
  };
  m.customProgramCacheKey = () => `static-glow-${strength}-${flicker}`;
  return m;
}

// ---------------------------------------------------------------- building kit
// A piece is built in its own space (origin at ground centre, front facing +z) and then placed.
class Piece {
  constructor(rand) { this.parts = []; this.glow = []; this.obs = []; this.r = rand; }
  b(w, h, d, x, y, z, c, o = {}) { this.parts.push(box(w, h, d, x, y, z, c, { rand: this.r, shade: 0.06, ...o })); return this; }
  g(w, h, d, x, y, z, c, o = {}) { this.glow.push(box(w, h, d, x, y, z, c, o)); return this; }
  // a solid box obstacle in piece space: centre, half sizes, bottom and top
  o(x, z, hx, hz, y0, y1, ang = 0, extra = {}) { this.obs.push({ x, z, hx, hz, y0, y1, ang, extra }); return this; }
  add(geos) { this.parts.push(...geos); return this; }
}

// Collects placed pieces for one area and turns them into meshes and obstacles.
class Area {
  constructor() { this.parts = []; this.glow = []; this.obstacles = []; }
  place(piece, x, y, z, ang = 0) {
    const tf = (list, out) => { for (const g of list) { const c = g.clone(); if (ang) c.rotateY(ang); c.translate(x, y, z); out.push(c); } };
    tf(piece.parts, this.parts);
    tf(piece.glow, this.glow);
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const o of piece.obs) {
      const wx = x + o.x * c + o.z * s, wz = z - o.x * s + o.z * c;
      this.obstacles.push(boxObstacle(wx, wz, o.hx, o.hz, y + o.y0, y + o.y1, ang + o.ang, o.extra));
    }
  }
  meshes(name) {
    const out = [];
    if (this.parts.length) {
      const m = new THREE.Mesh(mergeSimple(this.parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
      m.geometry.computeBoundingSphere();
      out.push(m);
    }
    if (this.glow.length) {
      const m = new THREE.Mesh(mergeSimple(this.glow), staticGlow(2.8, 0.35));
      m.name = name + ' (glow)'; m.matrixAutoUpdate = false;
      m.geometry.computeBoundingSphere();
      out.push(m);
    }
    return out;
  }
}

// A gable roof of stepped slabs along x, over a w × d footprint, starting at height y.
function roof(p, w, d, y, colour, overhang = 0.45) {
  const step = 0.5;
  for (let k = 0; ; k++) {
    const depth = d + overhang * 2 - k * 1.0;
    if (depth < 0.6) { p.b(w + overhang * 2, 0.25, 0.6, 0, y + k * step + 0.12, 0, colour); break; }
    p.b(w + overhang * 2, step, depth, 0, y + k * step + step / 2, 0, colour);
  }
  return Math.ceil((d + overhang * 2) / 1.0) * step;
}

// A house: foundation, walls (timber-framed, plaster or stone), door and windows on the front (+z),
// windows on the back, a gable roof and maybe a chimney. Returns the piece.
export function house(rand, { w = 7, d = 6, floors = 1, wall = 'timber', roofC = C.tile, chimney = true, lantern = true, door = 0 } = {}) {
  const p = new Piece(rand);
  const H = floors * 2.8, base = 0.4;
  const wallC = wall === 'stone' ? C.stone : wall === 'plaster' ? C.plasterWarm : C.plaster;
  p.b(w + 0.4, 1.0, d + 0.4, 0, -0.1, 0, C.stoneDark);                    // foundation (into the slope)
  p.b(w, H, d, 0, base + H / 2, 0, wallC, { shade: 0.03 });
  if (wall === 'timber') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.b(0.24, H, 0.24, sx * w / 2, base + H / 2, sz * d / 2, C.timber);
    for (let f = 1; f <= floors; f++) p.b(w + 0.06, 0.22, d + 0.06, 0, base + f * 2.8 - 0.11, 0, C.timber);
    for (let x = -w / 2 + 1.4; x < w / 2 - 0.6; x += 2.2) p.b(0.16, H, 0.06, x, base + H / 2, d / 2 + 0.02, C.timber);
  }
  // door with frame and step
  p.b(1.4, 2.3, 0.1, door, base + 1.15, d / 2 + 0.03, C.timber).b(1.1, 2.1, 0.12, door, base + 1.05, d / 2 + 0.06, C.door);
  p.b(1.6, 0.2, 0.6, door, base - 0.05, d / 2 + 0.35, C.stoneDark);
  // windows: front, back and sides, each floor
  for (let f = 0; f < floors; f++) {
    const y = base + f * 2.8 + 1.55;
    for (let x = -w / 2 + 1.2; x <= w / 2 - 1.1; x += 2.3) {
      if (f === 0 && Math.abs(x - door) < 1.3) continue;
      for (const sz of [1, -1]) p.b(0.8, 0.9, 0.1, x, y, sz * (d / 2 + 0.03), C.glass).b(1.0, 0.12, 0.16, x, y - 0.5, sz * (d / 2 + 0.06), C.timber);
    }
    for (const sx of [1, -1]) if (d > 4.5) p.b(0.1, 0.9, 0.8, sx * (w / 2 + 0.03), y, 0, C.glass);
  }
  const rh = roof(p, w, d, base + H, roofC);
  if (chimney) p.b(0.8, rh + 1.4, 0.8, w / 2 - 1.0, base + H + (rh + 1.4) / 2, -d / 4, C.stoneDark);
  if (lantern) p.b(0.12, 0.12, 0.4, door + 1.0, base + 2.35, d / 2 + 0.25, C.iron).g(0.22, 0.3, 0.22, door + 1.0, base + 2.15, d / 2 + 0.45, C.flame);
  p.o(0, 0, w / 2 + 0.05, d / 2 + 0.05, -1, base + H + rh, 0, { wood: wall !== 'stone' });
  return p;
}

// A wall run along x from -len/2 to len/2, with crenellations; thick t, high h.
function wallRun(p, len, h, t, x, z, ang, colour = C.stone, crenel = true) {
  const sub = new Piece(p.r);
  sub.b(len, h, t, 0, h / 2, 0, colour, { shade: 0.05 });
  if (crenel) for (let u = -len / 2 + 0.5; u < len / 2 - 0.3; u += 1.6) sub.b(0.85, 0.9, t + 0.1, u, h + 0.45, 0, colour);
  sub.b(len, 0.3, t + 0.3, 0, 0.15, 0, C.stoneDark);
  // obstacle pieces no longer than 20 m
  const n = Math.ceil(len / 20);
  for (let k = 0; k < n; k++) sub.o(-len / 2 + (k + 0.5) * (len / n), 0, len / n / 2, t / 2, -1, h + 0.9);
  attach(p, sub, x, z, ang);
}

// Copy a sub-piece into a piece at (x, z) turned by ang (both in the piece's space).
function attach(p, sub, x, z, ang = 0, y = 0) {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (const g of sub.parts) { const k = g.clone(); if (ang) k.rotateY(ang); k.translate(x, y, z); p.parts.push(k); }
  for (const g of sub.glow) { const k = g.clone(); if (ang) k.rotateY(ang); k.translate(x, y, z); p.glow.push(k); }
  for (const o of sub.obs) p.obs.push({ ...o, x: x + o.x * c + o.z * s, z: z - o.x * s + o.z * c, ang: o.ang + ang, y0: o.y0 + y, y1: o.y1 + y });
}

// A square tower with crenellations and an optional stepped slate cap and banner.
function tower(rand, { w = 5, h = 10, colour = C.stone, cap = true, banner = null } = {}) {
  const p = new Piece(rand);
  p.b(w + 0.6, 0.8, w + 0.6, 0, 0, 0, C.stoneDark).b(w, h, w, 0, h / 2, 0, colour, { shade: 0.05 });
  for (let k = 0; k < 4; k++) for (let u = -w / 2 + 0.45; u <= w / 2 - 0.3; u += 1.5) {
    const a = (k * Math.PI) / 2, cx = Math.cos(a), sz = Math.sin(a);
    p.b(0.8, 0.9, 0.8, u * sz + (w / 2) * cx, h + 0.45, u * cx + (w / 2) * sz, colour);
  }
  for (let y = 2.5; y < h - 1; y += 3) p.b(0.25, 1.0, 0.12, 0, y, w / 2 + 0.03, C.black); // arrow slits
  if (cap) for (let k = 0; k < 5; k++) { const s = w * (0.95 - k * 0.2); if (s < 0.6) break; p.b(s, 0.6, s, 0, h + 1.1 + k * 0.6, 0, C.slate); }
  if (banner) p.b(0.12, 4, 0.12, 0, h + 3.5, 0, C.iron).b(0.05, 1.6, 1.2, 0.08, h + 4.4, 0.62, banner);
  p.o(0, 0, w / 2 + 0.3, w / 2 + 0.3, -1, h + 1);
  return p;
}

// ---------------------------------------------------------------- small props
function well(rand) {
  const p = new Piece(rand);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.b(0.9, 0.9, 0.5, Math.cos(a) * 1.1, 0.45, Math.sin(a) * 1.1, C.stone, { ry: -a + Math.PI / 2 }); }
  p.b(1.6, 0.1, 1.6, 0, 0.2, 0, 0x2c3a44);
  for (const sx of [-1, 1]) p.b(0.18, 2.4, 0.18, sx * 1.15, 1.2, 0, C.wood);
  p.b(2.8, 0.15, 0.2, 0, 2.3, 0, C.wood);
  roof(p, 2.4, 2.0, 2.4, C.tile, 0.2);
  p.b(0.3, 0.35, 0.3, 0.3, 1.4, 0, C.woodLight); // bucket
  p.o(0, 0, 1.4, 1.4, -1, 0.95);
  return p;
}

function stall(rand, awning) {
  const p = new Piece(rand);
  p.b(3, 0.9, 1.4, 0, 0.45, 0, C.wood).b(3.1, 0.1, 1.5, 0, 0.95, 0, C.woodLight);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.b(0.12, 2.5, 0.12, sx * 1.45, 1.25, sz * 0.7, C.wood);
  for (let u = -1.4; u < 1.5; u += 0.7) p.b(0.7, 0.12, 1.9, u + 0.35, 2.55, 0.15, Math.round(u / 0.7) % 2 ? awning : 0xf1e8d4, { rx: -0.25 });
  // wares: produce crates and pots
  const goods = [0xd2602c, 0x6b9a3a, 0xe0b84a, 0x8a5a9a, 0xc23a3a];
  for (let k = 0; k < 4; k++) p.b(0.55, 0.3, 0.55, -1.1 + k * 0.72, 1.15, 0, goods[Math.floor(rand() * goods.length)]);
  p.o(0, 0, 1.55, 0.75, -1, 1.0);
  return p;
}

function lampPost(rand) {
  const p = new Piece(rand);
  p.b(0.5, 0.4, 0.5, 0, 0.2, 0, C.stoneDark).b(0.16, 3.2, 0.16, 0, 1.8, 0, C.iron).b(0.5, 0.1, 0.5, 0, 3.4, 0, C.iron);
  p.g(0.3, 0.42, 0.3, 0, 3.15, 0, C.flame);
  p.o(0, 0, 0.25, 0.25, -1, 3.4);
  return p;
}

function fence(rand, len) {
  const p = new Piece(rand);
  for (let u = -len / 2; u <= len / 2 + 0.01; u += 2) p.b(0.16, 1.2, 0.16, u, 0.6, 0, C.wood);
  for (const y of [0.45, 0.95]) p.b(len, 0.12, 0.08, 0, y, 0, C.woodLight);
  p.o(0, 0, len / 2, 0.12, -1, 1.25, 0, { wood: true });
  return p;
}

function tent(rand, colour = C.canvas) {
  const p = new Piece(rand);
  for (let k = 0; k < 5; k++) { const w = 3.6 - k * 0.8; p.b(w, 0.5, 4.2, 0, 0.25 + k * 0.5, 0, k % 2 ? colour : C.canvasDark); }
  p.b(1.2, 1.5, 0.1, 0, 0.75, 2.12, 0x3a2e22); // the open flap
  p.b(0.1, 0.4, 4.6, 0, 2.6, 0, C.wood);
  p.o(0, 0, 1.8, 2.1, -1, 2.4, 0, { wood: true });
  return p;
}

function crates(rand, n = 3) {
  const p = new Piece(rand);
  for (let k = 0; k < n; k++) {
    const s = 0.8 + rand() * 0.3, x = (k % 2) * 0.9 - 0.4, y = Math.floor(k / 2) * 0.85;
    p.b(s, s, s, x, y + s / 2, (rand() - 0.5) * 0.4, C.woodLight, { ry: rand() * 0.4 }).b(s + 0.02, 0.1, s + 0.02, x, y + s / 2, 0, C.wood);
  }
  p.o(0, 0, 1.0, 0.6, -1, 1.7, 0, { wood: true });
  return p;
}

function barrels(rand, n = 3) {
  const p = new Piece(rand);
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * 0.8;
    p.b(0.65, 0.95, 0.65, x, 0.48, 0, C.wood).b(0.7, 0.1, 0.7, x, 0.25, 0, C.iron).b(0.7, 0.1, 0.7, x, 0.75, 0, C.iron);
  }
  p.o(0, 0, n * 0.4, 0.4, -1, 1.0, 0, { wood: true });
  return p;
}

function campfire(rand) {
  const p = new Piece(rand);
  for (const part of kindParts('campfire')) (part.mat.type === 'MeshBasicMaterial' ? p.glow : p.parts).push(part.geo.clone());
  return p;
}

function brazier(rand, lit = true) {
  const p = new Piece(rand);
  p.b(0.5, 1.0, 0.5, 0, 0.5, 0, C.iron).b(0.9, 0.3, 0.9, 0, 1.15, 0, C.iron);
  if (lit) p.g(0.5, 0.5, 0.5, 0, 1.5, 0, C.ember).g(0.25, 0.45, 0.25, 0.05, 1.85, 0, C.flame);
  p.o(0, 0, 0.45, 0.45, -1, 1.3);
  return p;
}

function bannerPole(rand, colour) {
  const p = new Piece(rand);
  p.b(0.14, 5, 0.14, 0, 2.5, 0, C.wood).b(0.06, 1.8, 1.3, 0.08, 4.0, 0.68, colour);
  return p;
}

// ---------------------------------------------------------------- the places
// Returns { group, obstacles, animate(dt), targets, braziers, spots } for the whole world.
export function buildScenery(terrain) {
  const group = new THREE.Group();
  group.name = 'Story scenery';
  const obstacles = [];
  const animated = [];
  const spots = {};         // named positions for NPCs, quest items and markers
  const targets = [];       // archery targets (hunter's challenge)
  const shrineBraziers = [];
  const ground = (x, z) => terrain.height(x, z);
  const finish = (area, name) => { for (const m of area.meshes(name)) group.add(m); obstacles.push(...area.obstacles); };

  buildTown(ground, finish, spots);
  buildVillage(ground, finish, spots, animated, group);
  buildCastle(ground, finish, spots);
  buildCamps(ground, finish, spots);
  buildQuarry(ground, finish, spots);
  buildWatchtower(ground, finish, spots);
  buildShrine(ground, finish, spots, shrineBraziers, group);
  buildLake(ground, finish, spots, group);
  buildLodge(ground, finish, spots, targets, group);

  return {
    group, obstacles, spots, targets, shrineBraziers,
    animate(dt) { for (const f of animated) f(dt); },
  };
}

// --- Highmarket: an octagon of walls with four gatehouses round a market square
function buildTown(ground, finish, spots) {
  const A = new Area(), rand = mulberry32(101);
  const T = TOWN, R = T.wallR, y0 = ground(T.x, T.z);
  const town = new Piece(rand);
  const verts = [];
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; verts.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (let k = 0; k < 8; k++) {
    const [ax, az] = verts[k], [bx, bz] = verts[(k + 1) % 8];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az);
    const th = Math.atan2(bz - az, bx - ax), ang = -th;   // the run's own x axis lies along the side
    // gates sit in the sides facing east, south, west and north (k = 7, 1, 3, 5)
    if ([7, 1, 3, 5].includes(k)) {
      const side = (len - 8) / 2, u = side / 2 + 4;
      for (const sg of [-1, 1]) wallRun(town, side, 7, 1.8, mx + Math.cos(th) * sg * u, mz + Math.sin(th) * sg * u, ang);
      gatehouse(town, rand, mx, mz, ang);
    } else wallRun(town, len, 7, 1.8, mx, mz, ang);
  }
  // corner towers with blue banners
  for (const [vx, vz] of verts) attach(town, tower(rand, { w: 5, h: 10, banner: C.blue }), vx, vz, 0);
  A.place(town, T.x, y0, T.z);

  // the market square: well, stalls, lamps
  A.place(well(rand), T.x, y0, T.z);
  const awnings = [C.red, C.blue, 0x3f8f4a, 0xd9a03a, 0x8a4aa0, C.red];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.52, r = 11.5;
    A.place(stall(rand, awnings[k]), T.x + Math.cos(a) * r, y0, T.z + Math.sin(a) * r, -a - Math.PI / 2);
  }
  for (const [dx, dz] of [[8, 8], [-8, 8], [8, -8], [-8, -8], [3.8, 30], [-3.8, -30], [30, -3.8], [-30, 3.8], [3.8, 48], [-3.8, -48], [48, -3.8], [-48, 3.8]]) A.place(lampPost(rand), T.x + dx, y0, T.z + dz);

  // landmark buildings round the square
  const inn = house(rand, { w: 13, d: 9, floors: 2, wall: 'timber', roofC: C.tile });
  inn.b(0.14, 2.2, 0.14, -4.5, 4.8, 5.6, C.iron).b(1.8, 1.0, 0.12, -4.5, 3.6, 5.6, 0x6b3a1c).b(1.2, 0.18, 0.14, -4.5, 3.6, 5.68, C.gold); // the Crooked Arrow's sign
  A.place(inn, T.x + 22, y0, T.z - 22, 0);
  spots.inn = [T.x + 22, T.z - 22 + 6.5];
  // the smithy: an open shed with a glowing forge and an anvil
  const smith = new Piece(rand);
  smith.b(9, 0.4, 7, 0, 0.2, 0, C.stoneDark);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) smith.b(0.35, 3.4, 0.35, sx * 4.2, 1.9, sz * 3.2, C.timber);
  roof(smith, 9, 7, 3.6, C.slate);
  smith.b(2.4, 1.4, 2.0, -2.6, 1.1, -2.0, C.stoneDark).g(1.6, 0.4, 1.2, -2.6, 1.85, -2.0, C.ember).b(0.9, 5, 0.9, -2.6, 4.2, -2.6, C.stoneDark);
  smith.b(1.1, 0.5, 0.5, 1.2, 1.0, 0.5, C.iron).b(0.6, 0.6, 0.4, 1.2, 0.5, 0.5, C.stoneDark); // anvil
  smith.b(1.6, 1.0, 0.8, 3.0, 0.9, -2.4, C.wood); // bench
  for (let k = 0; k < 3; k++) smith.b(0.08, 1.1, 0.25, 2.5 + k * 0.4, 1.95, -2.75, C.iron); // swords on the rack
  smith.o(-2.6, -2.0, 1.2, 1.0, -1, 1.8).o(3.0, -2.4, 0.8, 0.4, -1, 1.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) smith.o(sx * 4.2, sz * 3.2, 0.2, 0.2, -1, 3.6);
  A.place(smith, T.x + 22, y0, T.z + 24, Math.PI);
  spots.smithy = [T.x + 22, T.z + 21];
  // the chapel with its bell tower
  const chapel = house(rand, { w: 8, d: 13, floors: 2, wall: 'stone', roofC: C.slate, chimney: false, lantern: false });
  attach(chapel, tower(rand, { w: 4, h: 12, cap: true }), 0, -7.5, 0);
  chapel.g(0.9, 1.6, 0.1, 0, 4.6, 6.56, 0xffd27a); // a rose window catching the light
  A.place(chapel, T.x - 24, y0, T.z - 24, Math.PI / 2);
  spots.chapel = [T.x - 17, T.z - 24];
  // the barracks
  A.place(house(rand, { w: 14, d: 7, floors: 1, wall: 'stone', roofC: C.slate }), T.x - 24, y0, T.z + 24, Math.PI / 2);
  spots.barracks = [T.x - 19.5, T.z + 24];
  spots.southGate = [T.x, T.z + R - 6];
  spots.northGate = [T.x, T.z - R + 6];
  spots.eastGate = [T.x + R - 6, T.z];
  spots.westGate = [T.x - R + 6, T.z];
  spots.square = [T.x + 3, T.z + 4];

  // houses filling the four quarters, facing the nearest street
  const roofs = [C.tile, C.tile, C.slate, 0x7a3a2a];
  for (let qx = -1; qx <= 1; qx += 2) for (let qz = -1; qz <= 1; qz += 2) {
    for (let gx = 0; gx < 4; gx++) for (let gz = 0; gz < 4; gz++) {
      const lx = qx * (9.5 + gx * 11.5), lz = qz * (9.5 + gz * 11.5);
      if (Math.hypot(lx, lz) > R - 9 || Math.hypot(lx, lz) < 20) continue;
      if (Math.abs(lx - 22 * Math.sign(lx)) < 9 && Math.abs(lz - 22 * Math.sign(lz)) < 9) continue; // the landmarks
      const facesX = Math.abs(lx) < Math.abs(lz);
      const ang = facesX ? (lx > 0 ? -Math.PI / 2 : Math.PI / 2) : (lz > 0 ? Math.PI : 0);
      const w = 6 + Math.floor(rand() * 3), d = 5.5 + Math.floor(rand() * 2);
      A.place(house(rand, { w, d, floors: rand() < 0.45 ? 2 : 1, wall: rand() < 0.75 ? 'timber' : 'plaster', roofC: roofs[Math.floor(rand() * roofs.length)] }), T.x + lx, y0, T.z + lz, ang);
    }
  }
  finish(A, 'Highmarket');
}

// A gatehouse in a wall run at (x, z) turned by ang: two towers and an arch you walk under.
function gatehouse(p, rand, x, z, ang) {
  const g = new Piece(rand);
  for (const s of [-1, 1]) attach(g, tower(rand, { w: 4, h: 9, cap: false }), s * 5.5, 0, 0);
  g.b(7.4, 2.4, 2.4, 0, 6.2, 0, C.stone).b(7, 0.5, 2.6, 0, 7.7, 0, C.stoneDark);
  for (let u = -3; u <= 3; u += 1) g.b(0.12, 1.1, 0.12, u, 4.6, 0, C.iron); // the raised portcullis
  g.o(0, 0, 3.7, 1.2, 4.9, 7.95);
  attach(p, g, x, z, ang);
}

// --- Thornbury and Holloway Farm: thatched cottages round a green, a longhouse, a barn, fields
//     with fences and a windmill whose sails turn
function buildVillage(ground, finish, spots, animated, group) {
  const A = new Area(), rand = mulberry32(202);
  const V = POIS.thornbury, y0 = ground(V.x, V.z);
  A.place(well(rand), V.x, y0, V.z);
  // a maypole on the green
  const may = new Piece(rand);
  may.b(0.22, 7, 0.22, 0, 3.5, 0, C.woodLight).b(1.2, 0.3, 1.2, 0, 6.6, 0, 0x3f8f4a);
  const ribbons = [C.red, C.blue, 0xf2d34a, 0xf5a3c7];
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; may.b(0.06, 6.2, 0.06, Math.cos(a) * 1.6, 3.4, Math.sin(a) * 1.6, ribbons[k], { rz: Math.cos(a) * 0.25, rx: -Math.sin(a) * 0.25 }); }
  A.place(may, V.x + 9, y0, V.z + 6);
  spots.green = [V.x + 4, V.z + 3];
  const cottages = [[-24, -14], [-26, 10], [-12, 26], [12, 28], [28, 12], [26, -16], [10, -30], [-12, -30], [-36, -2]];
  for (const [dx, dz] of cottages) {
    const ang = Math.atan2(dx, dz) + Math.PI; // the door faces the green
    A.place(house(rand, { w: 6 + Math.floor(rand() * 2), d: 5, wall: rand() < 0.6 ? 'plaster' : 'timber', roofC: rand() < 0.5 ? C.thatch : C.thatchDark, chimney: rand() < 0.7 }), V.x + dx, ground(V.x + dx, V.z + dz), V.z + dz, ang);
  }
  // the elder's longhouse at the head of the green
  A.place(house(rand, { w: 15, d: 7, wall: 'timber', roofC: C.thatch }), V.x, ground(V.x, V.z - 44), V.z - 44, 0);
  spots.elder = [V.x + 1.5, V.z - 39];
  spots.thornbury = [V.x, V.z];
  // Holloway Farm: a barn, fences round the fields, hay bales and a scarecrow
  const F = POIS.farm;
  const barn = house(rand, { w: 12, d: 9, wall: 'plaster', roofC: 0x8a2e22, chimney: false });
  A.place(barn, F.x + 26, ground(F.x + 26, F.z - 8), F.z - 8, -Math.PI / 2);
  spots.farm = [F.x + 6, F.z];
  spots.farmhouse = [F.x + 18, F.z + 26];
  A.place(house(rand, { w: 8, d: 6, wall: 'timber', roofC: C.thatch }), F.x + 22, ground(F.x + 22, F.z + 30), F.z + 30, Math.PI);
  for (const [fx, fz, w, d] of FIELDS) {
    const y = ground(fx, fz);
    A.place(fence(rand, w + 1), fx, y, fz - d / 2 - 0.6, 0);
    A.place(fence(rand, (w + 1) / 2 - 1.6), fx - (w + 1) / 4 - 0.8, y, fz + d / 2 + 0.6, 0); // a gap to walk in
    A.place(fence(rand, (w + 1) / 2 - 1.6), fx + (w + 1) / 4 + 0.8, y, fz + d / 2 + 0.6, 0);
  }
  for (let k = 0; k < 6; k++) {
    const hb = new Piece(rand); hb.add(kindParts('haybale')[0] ? [kindParts('haybale')[0].geo.clone()] : []); hb.o(0, 0, 0.7, 0.5, -1, 0.85, 0, { wood: true });
    const x = F.x - 6 + k * 3.4, z = F.z - 46 + (k % 2) * 2;
    A.place(hb, x, ground(x, z), z, k * 0.7);
  }
  const sc = new Piece(rand); sc.add([kindParts('scarecrow')[0].geo.clone()]);
  A.place(sc, F.x - 20, ground(F.x - 20, F.z - 15), F.z - 15, 0.4);
  // the windmill: a stone tower and a cap; the sails are their own mesh so they can turn
  const wx = F.x + 42, wz = F.z + 8, wy = ground(wx, wz);
  const mill = new Piece(rand);
  mill.b(6, 9, 6, 0, 4.5, 0, C.stoneLight).b(5, 2.5, 5, 0, 10.2, 0, C.timber).b(0.6, 0.6, 1.4, 0, 10.2, 3.1, C.iron);
  mill.b(1.2, 2.1, 0.12, 0, 1.05, 3.06, C.door);
  roof(mill, 5, 5, 11.4, C.thatchDark, 0.3);
  mill.o(0, 0, 3.1, 3.1, -1, 12);
  A.place(mill, wx, wy, wz, -Math.PI / 2);
  const sails = new Piece(rand);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    sails.b(0.25, 6.5, 0.2, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0, C.wood, { rz: a - Math.PI / 2 });
    sails.b(1.4, 5.2, 0.08, Math.cos(a) * 3.8 + Math.cos(a + Math.PI / 2) * 0.75, Math.sin(a) * 3.8 + Math.sin(a + Math.PI / 2) * 0.75, 0.05, C.canvas, { rz: a - Math.PI / 2 });
  }
  const sailMesh = new THREE.Mesh(mergeSimple(sails.parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  sailMesh.castShadow = true;
  const hub = new THREE.Group();
  hub.position.set(wx + 3.9, wy + 10.2, wz);
  hub.rotation.y = -Math.PI / 2;
  hub.add(sailMesh);
  group.add(hub);
  animated.push((dt) => { sailMesh.rotation.z -= dt * 0.55; });
  finish(A, 'Thornbury');
}

// --- Ravenhold: curtain walls and towers on the hill, a gatehouse facing the road, the keep
function buildCastle(ground, finish, spots) {
  const A = new Area(), rand = mulberry32(303);
  const K = CASTLE, h = K.half, y0 = ground(K.x, K.z);
  const c = new Piece(rand);
  const H = 11, T = 2.6;
  // north, east and west walls whole; the south wall split round the gate
  wallRun(c, h * 2, H, T, 0, -h, 0, C.stoneDark);
  wallRun(c, h * 2, H, T, h, 0, Math.PI / 2, C.stoneDark);
  wallRun(c, h * 2, H, T, -h, 0, Math.PI / 2, C.stoneDark);
  const side = h - 5;
  for (const s of [-1, 1]) wallRun(c, side, H, T, s * (5 + side / 2), h, 0, C.stoneDark);
  const gate = new Piece(rand);
  for (const s of [-1, 1]) attach(gate, tower(rand, { w: 6, h: 14, colour: C.stoneDark, cap: false, banner: C.crimson }), s * 7, 0, 0);
  gate.b(9, 4.5, 3.2, 0, 9.0, 0, C.stoneDark).b(8.4, 0.6, 3.4, 0, 11.4, 0, C.black);
  for (let u = -3.5; u <= 3.5; u += 0.9) gate.b(0.14, 1.6, 0.14, u, 6.2, 0, C.iron);
  gate.o(0, 0, 4.5, 1.6, 6.6, 11.6);
  attach(c, gate, 0, h, 0);
  // corner and mid towers with crimson banners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) attach(c, tower(rand, { w: 9, h: 16, colour: C.stoneDark, banner: C.crimson }), sx * h, sz * h, 0);
  for (const [x, z] of [[h, 0], [-h, 0], [0, -h]]) attach(c, tower(rand, { w: 7, h: 14, colour: C.stoneDark, cap: false, banner: C.black }), x, z, 0);
  // the keep
  const kp = new Piece(rand);
  kp.b(22, 18, 18, 0, 9, 0, C.stone, { shade: 0.05 });
  for (let u = -10.4; u <= 10.5; u += 1.7) for (const sz of [-1, 1]) kp.b(0.9, 1.0, 0.9, u, 18.5, sz * 9, C.stone);
  for (let u = -8.4; u <= 8.5; u += 1.7) for (const sx of [-1, 1]) kp.b(0.9, 1.0, 0.9, sx * 11, 18.5, u, C.stone);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) attach(kp, tower(rand, { w: 5, h: 22, colour: C.stone, banner: C.crimson }), sx * 11, sz * 9, 0);
  kp.b(3.4, 5, 0.4, 0, 2.5, 9.15, C.door).b(4.4, 0.6, 0.6, 0, 5.3, 9.2, C.stoneDark);
  kp.o(0, 0, 11, 9, -1, 19);
  attach(c, kp, 0, -h + 16, 0);
  // courtyard: braziers, weapon racks, tents and barrels
  for (const [x, z] of [[-14, 8], [14, 8], [-14, 24], [14, 24], [-5, 30], [5, 30]]) attach(c, brazier(rand), x, z, 0);
  attach(c, tent(rand, C.crimson), -24, 20, Math.PI / 2);
  attach(c, tent(rand, C.crimson), 24, 20, -Math.PI / 2);
  attach(c, barrels(rand, 4), -26, 6, 0.3);
  attach(c, crates(rand, 4), 26, 4, -0.4);
  A.place(c, K.x, y0, K.z);
  spots.castleGate = [K.x, K.z + h + 8];
  spots.castleYard = [K.x, K.z + 14];
  spots.keepDoor = [K.x, K.z - h + 16 + 12];
  spots.castleHill = [K.x - 12, K.z + h + 30];
  finish(A, 'Ravenhold');
}

// --- bandit camps: tents round a fire, a palisade, crates and the Grey Cloaks' banner
function buildCamps(ground, finish, spots) {
  const A = new Area(), rand = mulberry32(404);
  for (const id of ['wolfstooth', 'blackfen', 'foxden']) {
    const P = POIS[id], y0 = ground(P.x, P.z);
    A.place(campfire(rand), P.x, y0, P.z);
    const n = id === 'blackfen' ? 5 : 4;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.4, r = 9 + rand() * 3;
      const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      A.place(tent(rand, k % 2 ? 0x7d7468 : C.canvas), x, ground(x, z), z, Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI);
    }
    for (let k = 0; k < 3; k++) { const a = rand() * Math.PI * 2, r = 5 + rand() * 3; A.place(k % 2 ? crates(rand) : barrels(rand), P.x + Math.cos(a) * r, y0, P.z + Math.sin(a) * r, rand() * 3); }
    // palisade arc of stakes on the far side from the road
    const stakes = new Piece(rand);
    for (let k = 0; k < 26; k++) {
      const a = Math.PI * 0.15 + (k / 25) * Math.PI * 1.3, r = P.r - 5;
      stakes.b(0.35, 2.4 + rand() * 0.6, 0.35, Math.cos(a) * r, 1.2, Math.sin(a) * r, C.wood);
      if (k % 3 === 0) stakes.o(Math.cos(a) * r, Math.sin(a) * r, 0.9, 0.3, -1, 2.6, -a + Math.PI / 2, { wood: true });
    }
    A.place(stakes, P.x, y0, P.z, rand() * Math.PI * 2);
    A.place(bannerPole(rand, 0x6f6a62), P.x + 4, y0, P.z - 3);
    spots[id] = [P.x, P.z];
  }
  finish(A, 'Camps');
}

// --- the Old Quarry: a U of cut rock walls, stone blocks, a cart, tents and the ore store
function buildQuarry(ground, finish, spots) {
  const A = new Area(), rand = mulberry32(505);
  const Q = POIS.quarry, y0 = ground(Q.x, Q.z);
  const q = new Piece(rand);
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.75 + (k / 8) * Math.PI * 1.5, r = 26;
    const hh = 7 + rand() * 6;
    q.b(10, hh, 5, Math.cos(a) * r, hh / 2, Math.sin(a) * r, k % 2 ? C.stone : C.stoneLight, { ry: -a + Math.PI / 2 });
    q.o(Math.cos(a) * r, Math.sin(a) * r, 5, 2.5, -1, hh, -a + Math.PI / 2);
  }
  for (let k = 0; k < 7; k++) { const x = (rand() - 0.5) * 30, z = (rand() - 0.5) * 24, s = 1 + rand() * 1.2; q.b(s * 1.4, s, s, x, s / 2, z, C.stoneLight, { ry: rand() * 3 }); q.o(x, z, s * 0.7, s * 0.5, -1, s); }
  q.b(2.2, 0.9, 1.3, 6, 0.9, 6, C.wood).b(0.5, 0.5, 0.2, 5.3, 0.3, 6.7, C.iron).b(0.5, 0.5, 0.2, 6.7, 0.3, 6.7, C.iron).b(1.8, 0.4, 1.0, 6, 1.5, 6, 0x5a5550); // a cart of ore
  q.o(6, 6, 1.2, 0.7, -1, 1.6, 0, { wood: true });
  A.place(q, Q.x, y0, Q.z);
  for (const [dx, dz] of [[-9, 9], [9, 12]]) A.place(tent(rand, 0x7d7468), Q.x + dx, y0, Q.z + dz, rand() * 3);
  A.place(campfire(rand), Q.x, y0, Q.z + 4);
  spots.quarry = [Q.x, Q.z];
  spots.oreA = [Q.x - 12, Q.z - 8];
  spots.oreB = [Q.x + 14, Q.z - 6];
  spots.oreC = [Q.x + 2, Q.z - 16];
  finish(A, 'Old Quarry');
}

// --- the North Watchtower: a ruined tower with broken walls and a deserters' fire
function buildWatchtower(ground, finish, spots) {
  const A = new Area(), rand = mulberry32(606);
  const W = POIS.watchtower, y0 = ground(W.x, W.z);
  const t = new Piece(rand);
  const tg = kindParts('tower')[0].geo.clone(); tg.scale(1.7, 1.6, 1.7); t.parts.push(tg);
  for (const [x, z] of [[-2.4, -2.4], [0, -2.4], [2.4, -2.4], [-2.4, 0], [2.4, 0], [-2.4, 2.4], [2.4, 2.4]]) t.o(x, z, 1.3, 1.3, -1, 6);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.6, r = 12;
    const wg = kindParts('wall')[0].geo.clone(); wg.scale(1.4, 1.4, 1.4); wg.rotateY(-a); wg.translate(Math.cos(a) * r, 0, Math.sin(a) * r); t.parts.push(wg);
    t.o(Math.cos(a) * r, Math.sin(a) * r, 2.3, 0.5, -1, 2.2, -a);
  }
  A.place(t, W.x, y0, W.z);
  A.place(campfire(rand), W.x + 7, y0, W.z + 5);
  A.place(tent(rand, 0x6a6a5a), W.x - 8, y0, W.z + 7, 0.5);
  spots.watchtower = [W.x, W.z];
  spots.scoutLetter = [W.x + 3.5, W.z + 6];
  finish(A, 'Watchtower');
}

// --- the Shrine of the Dawn: a stone circle round an altar on a knoll, three cold braziers and
//     the hermit's hut. The braziers' fire is separate so the quest can light them.
function buildShrine(ground, finish, spots, braziers, group) {
  const A = new Area(), rand = mulberry32(707);
  const S = POIS.shrine, y0 = ground(S.x, S.z);
  const s = new Piece(rand);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2, r = 12;
    const st = kindParts('standing')[0].geo.clone(); st.rotateY(Math.atan2(-Math.cos(a), -Math.sin(a))); st.translate(Math.cos(a) * r, 0, Math.sin(a) * r); s.parts.push(st);
    s.o(Math.cos(a) * r, Math.sin(a) * r, 0.5, 0.3, -1, 2.6, -a);
  }
  const al = kindParts('altar')[0].geo.clone(); s.parts.push(al); s.o(0, 0, 0.9, 0.5, -1, 0.6);
  A.place(s, S.x, y0, S.z);
  const fireMat = staticGlow(3.2, 0.4);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6, r = 20;
    const x = S.x + Math.cos(a) * r, z = S.z + Math.sin(a) * r, y = ground(x, z);
    A.place(brazier(rand, false), x, y, z);
    const f = new Piece(rand); f.g(0.5, 0.5, 0.5, 0, 1.5, 0, C.ember).g(0.25, 0.5, 0.25, 0.05, 1.9, 0, C.flame);
    const m = new THREE.Mesh(mergeSimple(f.glow), fireMat);
    m.position.set(x, y, z); m.visible = false;
    group.add(m);
    braziers.push({ x, z, mesh: m, lit: false });
  }
  const hut = house(rand, { w: 6, d: 5, wall: 'stone', roofC: C.thatchDark });
  A.place(hut, S.x - 26, ground(S.x - 26, S.z + 14), S.z + 14, Math.PI / 2);
  spots.shrine = [S.x, S.z];
  spots.hermit = [S.x - 21.5, S.z + 14];
  finish(A, 'Shrine');
}

// --- Mirrormere: water over the lake's bowl, a jetty and a moored boat
function buildLake(ground, finish, spots, group) {
  const A = new Area(), rand = mulberry32(808);
  const geo = new THREE.CircleGeometry(LAKE.r + 6, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color: C.water, transparent: true, opacity: 0.8, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WORLD_UNIFORMS.uTime;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vWp;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float w = sin(vWp.x * 0.9 + uTime * 1.3) * sin(vWp.z * 0.7 - uTime * 1.1);
      float glint = smoothstep(0.82, 0.98, w);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.93, 1.0), glint * 0.55) * (0.94 + 0.06 * w);
    `);
  };
  mat.customProgramCacheKey = () => 'mirrormere';
  const water = new THREE.Mesh(geo, mat);
  water.position.set(LAKE.x, LAKE.level, LAKE.z);
  water.renderOrder = 1;
  group.add(water);
  // a jetty from the eastern shore by the road
  const j = new Piece(rand);
  for (let u = 0; u < 14; u += 1.0) j.b(0.9, 0.12, 2.6, -u, 0, 0, u % 2 ? C.woodLight : C.wood);
  for (let u = 0; u < 14; u += 3) for (const s of [-1, 1]) j.b(0.2, 2.2, 0.2, -u, -0.9, s * 1.2, C.timber);
  const jx = LAKE.x + LAKE.r - 2, jz = LAKE.z + 10;
  A.place(j, jx, LAKE.level + 0.35, jz, 0);
  const boat = new Piece(rand);
  boat.b(3.6, 0.5, 1.4, 0, 0.25, 0, C.wood).b(3.8, 0.3, 0.2, 0, 0.6, 0.7, C.woodLight).b(3.8, 0.3, 0.2, 0, 0.6, -0.7, C.woodLight).b(0.2, 0.3, 1.4, 1.8, 0.6, 0, C.woodLight);
  A.place(boat, jx - 10, LAKE.level - 0.05, jz + 2.4, 0.15);
  spots.jetty = [jx - 12, jz];
  spots.lakeShore = [LAKE.x + LAKE.r + 6, LAKE.z + 10];
  spots.brooch = [LAKE.x - LAKE.r + 8, LAKE.z - 22];
  finish(A, 'Mirrormere');
}

// --- the hunter's lodge: a log cabin, drying racks and an archery range of five targets
function buildLodge(ground, finish, spots, targets, group) {
  const A = new Area(), rand = mulberry32(909);
  const L = POIS.lodge, y0 = ground(L.x, L.z);
  const cabin = new Piece(rand);
  for (let y = 0; y < 3.2; y += 0.4) cabin.b(8, 0.42, 6, 0, 0.3 + y, 0, y % 0.8 < 0.4 ? C.wood : C.woodLight);
  roof(cabin, 8, 6, 3.5, C.thatchDark);
  cabin.b(1.1, 2.1, 0.12, 0, 1.25, 3.05, C.door).b(0.6, 0.6, 0.4, 2.6, 2.6, 3.2, 0xe8e0c8); // door and a stag's skull
  cabin.o(0, 0, 4.05, 3.05, -1, 5.5, 0, { wood: true });
  A.place(cabin, L.x, y0, L.z, Math.PI * 0.85);
  spots.lodge = [L.x + 4, L.z - 2];
  // five targets in a row, 18 m to 40 m from the shooting line
  const line = [L.x + 14, L.z + 10];
  spots.range = line;
  const tgtMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (let k = 0; k < 5; k++) {
    const x = line[0] + 18 + k * 5.5, z = line[1] - 4 + k * 2.2 * (k % 2 ? 1 : -1), y = ground(x, z);
    const t = new Piece(rand);
    t.b(0.12, 1.8, 0.12, -0.5, 0.9, -0.2, C.wood).b(0.12, 1.8, 0.12, 0.5, 0.9, -0.2, C.wood);
    t.b(1.3, 1.3, 0.3, 0, 1.4, 0, C.straw).b(1.0, 1.0, 0.05, 0, 1.4, 0.17, 0xf2efe6).b(0.65, 0.65, 0.05, 0, 1.4, 0.19, C.red).b(0.3, 0.3, 0.05, 0, 1.4, 0.21, 0xf2d34a);
    const m = new THREE.Mesh(mergeSimple(t.parts), tgtMat);
    m.position.set(x, y, z); m.rotation.y = -Math.PI / 2; m.castShadow = true;
    group.add(m);
    targets.push({ id: k, x, y: y + 1.4, z, r: 0.75, mesh: m, hit: false });
    A.obstacles.push({ kind: 1, x, y: y + 1.4, z, r: 0.75, solid: true, wood: true, storyTarget: k });
  }
  finish(A, 'Lodge');
}
