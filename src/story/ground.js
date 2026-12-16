// Story mode's ground: one big colour map painted at about 1.4 pixels a metre, shown with nearest
// filtering so it stays blocky, with the usual 16-pixel speckle tile laid over it per metre.
// Forest floor fades to grass round the settlements; then roads, cobbled streets, the castle yard,
// crop fields and the lake bed are drawn on top with the canvas API.
import { POIS, ROADS, ROAD_HALF, TOWN, CASTLE, LAKE, FIELDS, STORY_SIZE, openness } from './world.js';
import { mulberry32 } from '../core/utils.js';

const hex = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function paintGround(terrain, N = 2048) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d');
  const S = STORY_SIZE, half = S / 2, k = N / S; // pixels per metre
  const look = terrain.look.ground;
  const grassA = hex(look.field[0]), grassB = hex(look.field[1]), floorA = hex(look.floor[0]), floorB = hex(look.floor[1]);
  // openness on a coarse grid (it's smooth), noise per pixel
  const C = 256, cs = S / C, open = new Float32Array((C + 1) * (C + 1));
  for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) open[j * (C + 1) + i] = openness(-half + i * cs, -half + j * cs);
  const img = ctx.createImageData(N, N), d = img.data;
  for (let py = 0; py < N; py++) {
    const z = -half + (py + 0.5) / k, gj = Math.min(C - 1, Math.floor((z + half) / cs)), fz = (z + half) / cs - gj;
    for (let px = 0; px < N; px++) {
      const x = -half + (px + 0.5) / k, gi = Math.min(C - 1, Math.floor((x + half) / cs)), fx = (x + half) / cs - gi;
      const o00 = open[gj * (C + 1) + gi], o10 = open[gj * (C + 1) + gi + 1], o01 = open[(gj + 1) * (C + 1) + gi], o11 = open[(gj + 1) * (C + 1) + gi + 1];
      const o = (o00 * (1 - fx) + o10 * fx) * (1 - fz) + (o01 * (1 - fx) + o11 * fx) * fz;
      const n1 = terrain.noise2(x / 6, z / 6) * 0.5 + 0.5, n2 = terrain.noise(x / 9, z / 9) * 0.5 + 0.5;
      const c = mix(mix(floorA, floorB, n2), mix(grassA, grassB, n1), Math.min(1, o * 1.25));
      const q = (py * N + px) * 4;
      d[q] = Math.min(255, c[0] * 1.18); d[q + 1] = Math.min(255, c[1] * 1.18); d[q + 2] = Math.min(255, c[2] * 1.18); d[q + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const P = (x, z) => [(x + half) * k, (z + half) * k];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // lake bed: sand at the edge, dark silt in the middle
  const [lx, lz] = P(LAKE.x, LAKE.z);
  for (const [r, col] of [[LAKE.r + 4, '#a89870'], [LAKE.r - 2, '#7d6e4c'], [LAKE.r - 14, '#5a5240']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx, lz, r * k, 0, Math.PI * 2); ctx.fill();
  }
  // roads: packed dirt with darker wheel ruts
  const path = (pts) => { ctx.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = P(x, z); if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); }); };
  for (const r of ROADS) {
    path(r); ctx.strokeStyle = '#7d6748'; ctx.lineWidth = (ROAD_HALF * 2 + 1.2) * k; ctx.stroke();
    path(r); ctx.strokeStyle = '#9a8258'; ctx.lineWidth = ROAD_HALF * 2 * k; ctx.stroke();
  }
  // Highmarket: cobbled square and streets inside the walls
  const cobble = cobblePattern(ctx, '#8f8a80', '#7a756c');
  const [tx, tz] = P(TOWN.x, TOWN.z);
  ctx.fillStyle = cobble;
  ctx.beginPath(); ctx.arc(tx, tz, 16 * k, 0, Math.PI * 2); ctx.fill();
  for (const [w, h] of [[TOWN.wallR * 2 + 10, 6], [6, TOWN.wallR * 2 + 10]]) ctx.fillRect(tx - (w / 2) * k, tz - (h / 2) * k, w * k, h * k);
  // Ravenhold's yard: flagstones
  const [cx, cz] = P(CASTLE.x, CASTLE.z);
  ctx.fillStyle = cobblePattern(ctx, '#7b7a76', '#67665f');
  ctx.fillRect(cx - CASTLE.half * k, cz - CASTLE.half * k, CASTLE.half * 2 * k, CASTLE.half * 2 * k);
  // Thornbury's green and the farm's fields in rows
  const crops = { wheat: ['#c9a84a', '#a98a34'], cabbage: ['#5f8a3a', '#6b5636'], carrot: ['#7d9a3a', '#6b5636'] };
  for (const [fx, fz, w, dd, crop] of FIELDS) {
    const [x0, z0] = P(fx - w / 2, fz - dd / 2);
    ctx.fillStyle = '#6b5636'; ctx.fillRect(x0, z0, w * k, dd * k);
    ctx.fillStyle = crops[crop][0];
    for (let row = 0; row < w; row += 2) ctx.fillRect(x0 + row * k, z0, Math.max(1, 1.1 * k), dd * k);
  }
  // the camps: trampled earth
  for (const p of Object.values(POIS)) if (p.kind === 'camp' || p.kind === 'quarry') {
    const [px, pz] = P(p.x, p.z); ctx.fillStyle = 'rgba(110, 92, 62, 0.75)';
    ctx.beginPath(); ctx.arc(px, pz, (p.r - 6) * k, 0, Math.PI * 2); ctx.fill();
  }
  return cv;
}

function cobblePattern(ctx, a, b) {
  const t = document.createElement('canvas'); t.width = t.height = 4;
  const c = t.getContext('2d'), r = mulberry32(9);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = r() < 0.5 ? a : b; c.fillRect(x, y, 1, 1); }
  return ctx.createPattern(t, 'repeat');
}
