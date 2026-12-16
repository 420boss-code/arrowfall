// Map decorations: each map's own props, built in code in the blocky style. A decoration set lists
// kinds of prop; each kind says how many to place, where, how big, and which parts of it are solid
// (spheres that block movement and arrows, so they work as cover). Placement is seeded, so the
// server and every player put each prop in the same place.
import * as THREE from 'three';
import { box, snowmanGeometry, snowmanMaterial } from './christmas.js';
import { mergeSimple } from './Terrain.js';
import { mulberry32 } from '../core/utils.js';
import { WORLD_UNIFORMS } from './foliage.js';

// where:  anywhere | field (inside the clearing) | ring (round the centre) | centre | clusters
// solid:  [dx, dy, dz, r] spheres in the prop's own units (scaled and turned with it)
// map:    minimap colour for solid props
export const KINDS = {
  snowman:  { where: 'anywhere', count: 46, gap: 9, clear: 1.3, size: [0.95, 1.2], solid: [[0, 0.5, 0, 0.62], [0, 1.2, 0, 0.45]], map: '#ffffff' },
  haybale:  { where: 'anywhere', count: 38, gap: 8, clear: 1.4, size: [0.9, 1.15], solid: [[-0.35, 0.42, 0, 0.5], [0.35, 0.42, 0, 0.5]], map: '#e3c255' },
  scarecrow:{ where: 'field', count: 8, gap: 9, clear: 1.2, size: [0.95, 1.1], solid: [[0, 1.25, 0, 0.42]], map: '#c0603a' },
  pumpkin:  { where: 'clusters', count: 230, per: 8, spread: 2.4, clear: 0.5, size: [0.8, 1.5] },
  lantern:  { where: 'clusters', count: 42, per: 3, spread: 1.8, clear: 0.5, size: [1.0, 1.4] },
  standing: { where: 'ring', count: 12, ring: 15, clear: 0, size: [0.95, 1.2], solid: [[0, 0.6, 0, 0.55], [0, 1.6, 0, 0.48]], map: '#a6aaa3' },
  altar:    { where: 'centre', count: 1, clear: 0, size: [1, 1], solid: [[-0.45, 0.3, 0, 0.5], [0.45, 0.3, 0, 0.5]], map: '#a6aaa3' },
  menhir:   { where: 'anywhere', count: 22, gap: 12, clear: 1.3, size: [0.8, 1.25], solid: [[0, 0.6, 0, 0.55], [0, 1.6, 0, 0.48]], map: '#a6aaa3' },
  wall:     { where: 'anywhere', count: 30, gap: 10, clear: 1.6, size: [0.9, 1.15], solid: [[-1.05, 0.7, 0, 0.62], [0, 0.7, 0, 0.62], [1.05, 0.7, 0, 0.62]], map: '#9c9a90' },
  tower:    { where: 'anywhere', count: 6, gap: 40, clear: 2.6, size: [1, 1.15],
    solid: [[-1.4, 0.8, -1.4, 0.75], [0, 0.8, -1.4, 0.75], [1.4, 0.8, -1.4, 0.75], [-1.4, 0.8, 0, 0.75], [1.4, 0.8, 0, 0.75], [-1.4, 0.8, 1.4, 0.75], [1.4, 0.8, 1.4, 0.75], [-1.4, 2.2, -1.4, 0.75], [1.4, 2.2, -1.4, 0.75]], map: '#8d8b82' },
  campfire: { where: 'anywhere', count: 16, gap: 18, clear: 2.0, size: [1, 1.2] },
};

// Each map's set. Christmas also hangs fairy lights on the trees (Forest._buildLights).
export const DECORATIONS = {
  rocksLogs: { kinds: [] },
  none:      { kinds: [] },        // Greenwood: field rocks and fallen logs (Forest._buildProps)
  christmas: { kinds: ['snowman'] },
  harvest:   { kinds: ['haybale', 'scarecrow', 'pumpkin', 'lantern'] },
  stones:    { kinds: ['standing', 'altar', 'menhir'] },
  ruins:     { kinds: ['wall', 'tower', 'campfire'] },
};

// ---------------------------------------------------------------- placement
// `forest` supplies: half, rand-free helpers _nearSpawn, _query, terrain, M (fieldRadius, seed)
export function placeDecorations(forest, setId, addObstacle) {
  const set = DECORATIONS[setId] || DECORATIONS.rocksLogs;
  const out = [];
  set.kinds.forEach((kind, ki) => placeKind(forest, kind, KINDS[kind], ki, out, addObstacle));
  return out;
}

function placeKind(forest, kind, def, ki, out, addObstacle) {
  const rand = mulberry32(forest.M.seed + 555 + ki * 101);
  const R = forest.M.fieldRadius;
  const mine = [];
  const blocked = (x, z, clear) => {
    let hit = false;
    forest._query(x - 3, z - 3, x + 3, z + 3, (o) => { if (!o.canopy && Math.hypot(o.x - x, o.z - z) < o.r + clear) hit = true; });
    return hit;
  };
  const put = (x, z, s, rot) => {
    const y = forest.terrain.height(x, z);
    const item = { kind, x, y, z, s, rot };
    mine.push(item); out.push(item);
    const c = Math.cos(rot), sn = Math.sin(rot);
    for (const [dx, dy, dz, r] of def.solid || []) {
      // the same turn as the drawn prop (rotation about y)
      const ox = (dx * c + dz * sn) * s, oz = (-dx * sn + dz * c) * s;
      addObstacle({ kind: 1, x: x + ox, y: y + dy * s, z: z + oz, r: r * s, solid: true, decor: kind });
    }
  };
  const size = () => def.size[0] + rand() * (def.size[1] - def.size[0]);
  const lim = forest.half - 12;
  if (def.where === 'anywhere' || def.where === 'field') {
    if (def.where === 'field' && R < 6) return;
    for (let tries = 0; mine.length < def.count && tries < def.count * 40; tries++) {
      let x, z;
      if (def.where === 'field') { const r = Math.sqrt(rand()) * R * 0.85, a = rand() * Math.PI * 2; x = Math.cos(a) * r; z = Math.sin(a) * r; }
      else { x = (rand() - 0.5) * 2 * lim; z = (rand() - 0.5) * 2 * lim; }
      if (forest._nearSpawn(x, z, 7)) continue;
      if (blocked(x, z, def.clear) || mine.some((m) => Math.hypot(m.x - x, m.z - z) < def.gap)) continue;
      put(x, z, size(), rand() * Math.PI * 2);
    }
  } else if (def.where === 'ring') {
    const ring = Math.min(def.ring, Math.max(6, R * 0.6));
    for (let i = 0; i < def.count; i++) {
      const a = (i / def.count) * Math.PI * 2 + 0.2;
      const x = Math.cos(a) * ring, z = Math.sin(a) * ring;
      put(x, z, size(), Math.atan2(-x, -z) + (rand() - 0.5) * 0.25); // each stone faces the middle
    }
  } else if (def.where === 'centre') {
    put(0, 0, size(), rand() * Math.PI);
  } else if (def.where === 'clusters') {
    const clusters = Math.ceil(def.count / def.per);
    for (let c = 0, tries = 0; c < clusters && tries < clusters * 30; tries++) {
      const cx = (rand() - 0.5) * 2 * lim, cz = (rand() - 0.5) * 2 * lim;
      if (forest._nearSpawn(cx, cz, 6) || blocked(cx, cz, 1)) continue;
      c++;
      for (let k = 0; k < def.per && mine.length < def.count; k++) {
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * def.spread;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (blocked(x, z, def.clear)) continue;
        put(x, z, size(), rand() * Math.PI * 2);
      }
    }
  }
}

// ---------------------------------------------------------------- looks
const geoCache = {}, matCache = {};
const lambert = () => matCache.lambert || (matCache.lambert = new THREE.MeshLambertMaterial({ vertexColors: true }));

// Glowing parts (lantern faces, flames): brighter than white so the bloom picks them up, with a
// flicker of their own. Unfogged, so they shine through haze.
export function glowMaterial(strength = 2.6, flicker = 0.35) {
  const key = `glow-${strength}-${flicker}`;
  if (matCache[key]) return matCache[key];
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WORLD_UNIFORMS.uTime;
    sh.vertexShader = 'uniform float uTime;\nvarying float vFl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz;
      float t = uTime * 9.0 + ip.x * 3.1 + ip.z * 1.7;
      vFl = 0.5 + 0.25 * sin(t) + 0.25 * sin(t * 2.37 + 1.3);
    `);
    sh.fragmentShader = 'varying float vFl;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.rgb *= ${strength.toFixed(2)} * (1.0 - ${flicker.toFixed(2)} + ${flicker.toFixed(2)} * 2.0 * vFl);
    `);
  };
  m.customProgramCacheKey = () => key;
  return (matCache[key] = m);
}

const merged = (key, build) => geoCache[key] || (geoCache[key] = (() => { const g = mergeSimple(build()); g.computeBoundingSphere(); return g; })());

function pumpkinBody(r) {
  const o = { rand: r };
  return [
    box(0.5, 0.36, 0.5, 0, 0.18, 0, 0xe07a1f, o),
    box(0.3, 0.4, 0.56, 0, 0.2, 0, 0xd36a14, o),
    box(0.56, 0.4, 0.3, 0, 0.2, 0, 0xd36a14, o),
    box(0.07, 0.12, 0.07, 0, 0.44, 0, 0x4b6b23),
  ];
}

// The parts drawn for each kind: [{ geo, mat, shadow }]
export function kindParts(kind) {
  const r = mulberry32(77);
  switch (kind) {
    case 'snowman': return [{ geo: snowmanGeometry(), mat: snowmanMaterial(), shadow: true }];
    case 'haybale': return [{ geo: merged(kind, () => [
      box(1.3, 0.8, 0.9, 0, 0.4, 0, 0xd8b24a, { rand: r, shade: 0.1 }),
      box(0.06, 0.82, 0.92, -0.35, 0.4, 0, 0x8a6a2a), box(0.06, 0.82, 0.92, 0.35, 0.4, 0, 0x8a6a2a),
      box(0.2, 0.08, 0.2, 0.5, 0.84, 0.25, 0xe8c860), box(0.16, 0.06, 0.24, -0.4, 0.83, -0.2, 0xe8c860), // loose straw
    ]), mat: lambert(), shadow: true }];
    case 'scarecrow': return [{ geo: merged(kind, () => [
      box(0.1, 2.0, 0.1, 0, 1.0, 0, 0x6b4a2a), box(1.4, 0.08, 0.08, 0, 1.42, 0, 0x6b4a2a),
      box(0.5, 0.62, 0.26, 0, 1.22, 0, 0xb3412a, { rand: r }), box(1.3, 0.17, 0.17, 0, 1.43, 0, 0xc4552f),
      box(0.14, 0.14, 0.14, -0.72, 1.43, 0, 0xe3c46a), box(0.14, 0.14, 0.14, 0.72, 1.43, 0, 0xe3c46a),
      box(0.32, 0.32, 0.32, 0, 1.75, 0, 0xe3c46a), box(0.06, 0.06, 0.03, -0.07, 1.8, 0.16, 0x2b1d12), box(0.06, 0.06, 0.03, 0.07, 1.8, 0.16, 0x2b1d12),
      box(0.62, 0.05, 0.62, 0, 1.93, 0, 0x6b4a2a), box(0.3, 0.22, 0.3, 0, 2.06, 0, 0x5a3c22),
      box(0.3, 0.1, 0.27, 0, 0.92, 0, 0x4a5a8a), // patched trousers
    ]), mat: lambert(), shadow: true }];
    case 'pumpkin': return [{ geo: merged(kind, () => pumpkinBody(r)), mat: lambert(), shadow: true }];
    case 'lantern': return [
      { geo: merged(kind, () => pumpkinBody(r)), mat: lambert(), shadow: true },
      { geo: merged('lanternFace', () => [ // carved eyes and a grin, glowing candle-orange
        box(0.09, 0.08, 0.02, -0.12, 0.25, 0.285, 0xffb347), box(0.09, 0.08, 0.02, 0.12, 0.25, 0.285, 0xffb347),
        box(0.06, 0.05, 0.02, 0, 0.19, 0.285, 0xffb347), box(0.26, 0.06, 0.02, 0, 0.11, 0.285, 0xffb347),
      ]), mat: glowMaterial(3.2, 0.3), shadow: false },
    ];
    case 'standing':
    case 'menhir': return [{ geo: merged('stone', () => [
      box(0.95, 1.0, 0.55, 0, 0.5, 0, 0xb4b8b0, { rand: r, shade: 0.12 }),
      box(0.85, 1.0, 0.5, 0.03, 1.5, 0, 0xbabdb5, { rand: r, shade: 0.12 }),
      box(0.7, 0.55, 0.45, -0.02, 2.27, 0, 0xaeb2aa, { rand: r, shade: 0.12 }),
      box(0.72, 0.1, 0.47, -0.02, 2.58, 0, 0x7f9e55), // moss on top
      box(0.3, 0.3, 0.06, 0.2, 0.6, 0.29, 0x7f9e55),  // and a patch on the face
    ]), mat: lambert(), shadow: true }];
    case 'altar': return [{ geo: merged(kind, () => [
      box(1.7, 0.5, 1.0, 0, 0.25, 0, 0xb4b8b0, { rand: r, shade: 0.1 }), box(1.5, 0.08, 0.8, 0, 0.54, 0, 0x7f9e55),
    ]), mat: lambert(), shadow: true }];
    case 'wall': return [{ geo: merged(kind, () => {
      // a broken run of stone: five columns of different heights, with the odd fallen block
      const parts = [], heights = [1.7, 1.25, 1.9, 0.9, 0.45];
      heights.forEach((h, i) => {
        for (let y = 0; y < h; y += 0.42) {
          const bh = Math.min(0.42, h - y), shade = 0xb2afa4 + ((i + Math.round(y * 10)) % 3) * 0x050505;
          parts.push(box(0.64, bh, 0.6, -1.28 + i * 0.64, y + bh / 2, 0, shade, { rand: r, shade: 0.12 }));
        }
      });
      parts.push(box(0.5, 0.35, 0.45, 1.6, 0.18, 0.7, 0xaaa79c, { rand: r, ry: 0.4 }));
      parts.push(box(0.64, 0.12, 0.62, -0.64, 1.31, 0, 0x7f9e55)); // moss
      return parts;
    }), mat: lambert(), shadow: true }];
    case 'tower': return [{ geo: merged(kind, () => {
      // a hollow square tower, crumbled to different heights, with a doorway
      const parts = [];
      const side = (cx, cz, along, n, heights) => heights.forEach((h, i) => {
        if (h <= 0) return;
        const off = (i - (n - 1) / 2) * 0.72;
        const x = along === 'x' ? cx + off : cx, z = along === 'z' ? cz + off : cz;
        parts.push(box(along === 'x' ? 0.72 : 0.6, h, along === 'z' ? 0.72 : 0.6, x, h / 2, z, 0xb0ada2, { rand: r, shade: 0.12 }));
      });
      side(0, -1.5, 'x', 5, [4.6, 5.2, 3.8, 4.4, 3.2]);
      side(0, 1.5, 'x', 5, [2.6, 3.4, 0, 2.2, 1.6]);   // the doorway
      side(-1.5, 0, 'z', 3, [3.6, 2.8, 2.0]);
      side(1.5, 0, 'z', 3, [4.0, 4.8, 3.0]);
      parts.push(box(0.8, 0.14, 0.66, -0.72, 5.27, -1.5, 0x7f9e55));
      return parts;
    }), mat: lambert(), shadow: true }];
    case 'campfire': return [
      { geo: merged(kind, () => {
        const parts = [];
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; parts.push(box(0.2, 0.16, 0.2, Math.cos(a) * 0.5, 0.08, Math.sin(a) * 0.5, 0xa29f97, { rand: r, ry: a })); }
        parts.push(box(0.9, 0.12, 0.12, 0, 0.1, 0, 0x5b3a22, { ry: 0.6 }), box(0.9, 0.12, 0.12, 0, 0.16, 0, 0x4a2e1a, { ry: -0.7 }));
        parts.push(box(0.5, 0.03, 0.5, 0, 0.02, 0, 0x2a2420)); // ash
        return parts;
      }), mat: lambert(), shadow: true },
      { geo: merged('flames', () => [
        box(0.3, 0.32, 0.3, 0, 0.32, 0, 0xff6a1a), box(0.2, 0.28, 0.2, 0.03, 0.56, -0.02, 0xff9a2a),
        box(0.1, 0.2, 0.1, -0.02, 0.76, 0.02, 0xffd24a), box(0.06, 0.06, 0.06, 0.12, 0.9, 0.05, 0xffe27a),
      ]), mat: glowMaterial(3.0, 0.45), shadow: false },
    ];
    default: return [];
  }
}

