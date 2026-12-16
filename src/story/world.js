// Eldermoor: the story-mode world. A 1.5 km square of forest (25 times the area of a battle map)
// with a walled town, a farming village, a castle on a hill, bandit camps, a lake and an old shrine,
// joined by dirt roads. This file is pure layout: where things are, how the land is shaped round
// them, and where trees may not grow. scenery.js builds what stands there.
//
// Coordinates: x east, z south (the web game's frame), metres, centred on 0.
import { smoothstep } from '../core/utils.js';

export const STORY_SIZE = 1500;
export const STORY_HALF = STORY_SIZE / 2;

// Places. r: fully open ground; fade: how far the forest takes to close in again.
export const POIS = {
  thornbury:  { name: 'Thornbury', kind: 'village', x: -430, z: 470, r: 62, fade: 30, icon: '🏡' },
  farm:       { name: 'Holloway Farm', kind: 'farm', x: -340, z: 470, r: 40, fade: 24, icon: '🌾' },
  highmarket: { name: 'Highmarket', kind: 'town', x: 120, z: 120, r: 92, fade: 30, icon: '🏰' },
  ravenhold:  { name: 'Ravenhold Castle', kind: 'castle', x: 380, z: -470, r: 72, fade: 34, icon: '🏯', hill: 24 },
  wolfstooth: { name: 'Wolfstooth Crossing', kind: 'camp', x: -150, z: 300, r: 26, fade: 18, icon: '⛺' },
  quarry:     { name: 'Old Quarry', kind: 'quarry', x: 520, z: 270, r: 36, fade: 18, icon: '⛏️' },
  blackfen:   { name: 'Blackfen Camp', kind: 'camp', x: -520, z: -170, r: 32, fade: 18, icon: '⛺' },
  watchtower: { name: 'North Watchtower', kind: 'ruin', x: 190, z: -190, r: 26, fade: 15, icon: '🗼' },
  shrine:     { name: 'Shrine of the Dawn', kind: 'shrine', x: -330, z: -470, r: 30, fade: 15, icon: '⛩️', hill: 6 },
  mirrormere: { name: 'Mirrormere', kind: 'lake', x: -130, z: -140, r: 66, fade: 20, icon: '🌊', water: 54 },
  lodge:      { name: "Hunter's Lodge", kind: 'lodge', x: -580, z: 330, r: 22, fade: 14, icon: '🏹' },
  foxden:     { name: "Fox's Den", kind: 'camp', x: 560, z: -110, r: 24, fade: 15, icon: '🦊' },
};

// Town geometry shared by the builder and the quests (gate positions, wall radius).
export const TOWN = { x: POIS.highmarket.x, z: POIS.highmarket.z, wallR: 62 };
export const CASTLE = { x: POIS.ravenhold.x, z: POIS.ravenhold.z, half: 36, keep: 11 };
export const LAKE = { x: POIS.mirrormere.x, z: POIS.mirrormere.z, r: POIS.mirrormere.water, level: -1.1 };

// Dirt roads, as polylines.
export const ROADS = [
  // Thornbury → Highmarket (south gate), past Wolfstooth Crossing
  [[-430, 470], [-372, 432], [-282, 396], [-195, 346], [-112, 300], [-22, 250], [60, 205], [120, 186]],
  // Highmarket (north gate) → the watchtower → Ravenhold's gate
  [[120, 54], [128, 0], [158, -100], [190, -168], [240, -262], [300, -340], [356, -398], [380, -430]],
  // Highmarket (east gate) → the Old Quarry
  [[186, 120], [262, 152], [352, 200], [440, 238], [512, 262]],
  // Highmarket (west gate) → Mirrormere's shore → Blackfen
  [[54, 120], [0, 100], [-58, 42], [-84, -40], [-130, -210], [-232, -210], [-332, -176], [-440, -172], [-505, -170]],
  // the shrine path
  [[-332, -176], [-342, -282], [-336, -382], [-330, -446]],
  // Thornbury → the hunter's lodge
  [[-430, 470], [-500, 410], [-560, 345]],
  // the fox's den track
  [[300, -340], [420, -260], [540, -130]],
];
export const ROAD_HALF = 2.2;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t - px, z = az + dz * t - pz;
  return Math.sqrt(x * x + z * z);
}

// road segments with bounding boxes, for quick distance queries
const SEGS = [];
for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
  const [ax, az] = r[i], [bx, bz] = r[i + 1];
  SEGS.push({ ax, az, bx, bz, x0: Math.min(ax, bx) - 14, x1: Math.max(ax, bx) + 14, z0: Math.min(az, bz) - 14, z1: Math.max(az, bz) + 14 });
}
const POI_LIST = Object.values(POIS);

export function roadDistance(x, z) {
  let d = Infinity;
  for (const s of SEGS) {
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
    const e = segDist(x, z, s.ax, s.az, s.bx, s.bz);
    if (e < d) d = e;
  }
  return d;
}

// 1 in a settlement or clearing, 0 deep in the forest. The terrain treats this like the battle
// maps' open field: flatter ground, grass, thinner trees, lighter haze, longer sight.
export function openness(x, z) {
  let o = 0;
  for (const p of POI_LIST) {
    const dx = x - p.x, dz = z - p.z;
    const lim = p.r + p.fade;
    if (dx > lim || dx < -lim || dz > lim || dz < -lim) continue;
    const v = 1 - smoothstep(p.r, lim, Math.sqrt(dx * dx + dz * dz));
    if (v > o) o = v;
  }
  if (o < 0.55) {
    const rd = roadDistance(x, z);
    if (rd < 12) o = Math.max(o, 0.55 * (1 - smoothstep(5, 12, rd)));
  }
  return o;
}

// Shapes added on top of the base terrain: the castle's hill, the shrine's knoll, the lake's bowl
// and mountains round the edge of the world.
export function extraHeight(x, z) {
  let h = 0;
  for (const p of POI_LIST) {
    if (!p.hill) continue;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 60) h += p.hill * smoothstep(p.r + 48, p.r * 0.62, d);
  }
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < LAKE.r + 20) h -= 4.2 * smoothstep(LAKE.r + 16, LAKE.r - 14, ld);
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(STORY_HALF - 70, STORY_HALF - 5, edge) * 18;
  return h;
}

// No trees or bushes on roads or in the lake.
export function keepClear(x, z) {
  if (roadDistance(x, z) < ROAD_HALF + 2.6) return true;
  return Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4;
}

// Where grass tufts grow (round the settlements and clearings).
export const GRASS_PATCHES = [
  { x: POIS.thornbury.x, z: POIS.thornbury.z, r: 66 },
  { x: POIS.farm.x + 8, z: POIS.farm.z - 52, r: 30 },
  { x: TOWN.x, z: TOWN.z, r: 92, ring: 66 },     // outside the walls only
  { x: CASTLE.x, z: CASTLE.z + 52, r: 30 },
  { x: POIS.shrine.x, z: POIS.shrine.z, r: 30 },
  { x: POIS.watchtower.x, z: POIS.watchtower.z, r: 24 },
  { x: LAKE.x, z: LAKE.z, r: 74, ring: LAKE.r + 2 },
  { x: POIS.lodge.x, z: POIS.lodge.z, r: 22 },
];

// Crop fields at Holloway Farm: [x, z, width, depth, crop]
export const FIELDS = [
  [-360, 455, 26, 30, 'wheat'], [-326, 455, 22, 30, 'cabbage'], [-360, 492, 26, 22, 'carrot'], [-326, 492, 22, 22, 'wheat'],
];

// Places grass shouldn't grow: roads, the town square and streets, crop fields, the lake.
export function bareGround(x, z) {
  if (roadDistance(x, z) < ROAD_HALF + 0.8) return true;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1) return true;
  if (Math.abs(x - TOWN.x) < 66 && Math.abs(z - TOWN.z) < 66 && Math.hypot(x - TOWN.x, z - TOWN.z) < 66) return true;
  for (const [fx, fz, w, d] of FIELDS) if (Math.abs(x - fx) < w / 2 + 1 && Math.abs(z - fz) < d / 2 + 1) return true;
  if (Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.half + 3) return true;
  return false;
}

// Healing herbs scattered along the roads and round the camps.
export function herbSpots(rand) {
  const out = [];
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i += 1) {
    const [ax, az] = r[i], [bx, bz] = r[i + 1];
    const t = 0.3 + rand() * 0.4, side = rand() < 0.5 ? -1 : 1;
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    out.push([ax + dx * t + (-dz / l) * side * (7 + rand() * 6), az + dz * t + (dx / l) * side * (7 + rand() * 6)]);
  }
  for (const p of POI_LIST) if (p.kind === 'camp' || p.kind === 'quarry' || p.kind === 'ruin') {
    for (let k = 0; k < 2; k++) { const a = rand() * Math.PI * 2; out.push([p.x + Math.cos(a) * (p.r + 8), p.z + Math.sin(a) * (p.r + 8)]); }
  }
  return out;
}

// Which place (if any) is at (x, z): the nearest whose open ground you're on.
export function placeAt(x, z) {
  let best = null, bd = Infinity;
  for (const [id, p] of Object.entries(POIS)) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 6 && d < bd) { bd = d; best = id; }
  }
  return best;
}
