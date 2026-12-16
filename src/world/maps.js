// Maps. Each map is a recipe of six settings:
//   season      summer, autumn, winter or spring: ground, grass, foliage colours, light and sky
//   trees       how much of the forest is filled, in per cent (82 is the original dense wood)
//   decoration  the map's own props (see decorations.js): rocks and logs, snowmen and fairy lights…
//   clearing    radius of the open field in the middle, in metres (0 = the forest runs through)
//   hills       how hilly the forest floor is: the height of its rolls, in metres
//   weather     clear, snow, rain, falling leaves or fog: particles, cloud, haze and light
// The world is rebuilt from a profile (Game.setMap), so every room or match can use its own map
// without touching the shared CONFIG – the server runs many rooms in one process.
import { CONFIG } from '../config.js';

export const MAPS = {
  classic: {
    name: 'Greenwood', icon: '🌲', blurb: 'Dense mixed forest round an open field.',
    season: 'summer', trees: 82, decoration: 'rocksLogs', clearing: 40, hills: 2.2, weather: 'clear', seed: 1337,
  },
  christmas: {
    name: 'Christmas Wood', icon: '🎄', blurb: 'Snow, fairy lights and snowmen – and the knives are candy canes.',
    season: 'winter', trees: 42, decoration: 'christmas', clearing: 0, hills: 2.2, weather: 'snow', seed: 2512,
    forest: { bushDensity: 0.3 },
  },
  autumn: {
    name: 'Ember Hollow', icon: '🍂', blurb: 'A golden autumn afternoon: falling leaves, hay bales, scarecrows and glowing jack-o\'-lanterns.',
    season: 'autumn', trees: 60, decoration: 'harvest', clearing: 30, hills: 4.5, weather: 'leaves', seed: 3101,
  },
  spring: {
    name: 'Blossom Vale', icon: '🌸', blurb: 'A wide, flat meadow in spring rain, with blossom trees and an ancient stone circle.',
    season: 'spring', trees: 35, decoration: 'stones', clearing: 58, hills: 1.2, weather: 'rain', seed: 4207,
  },
  highlands: {
    name: 'Misty Highlands', icon: '⛰️', blurb: 'Steep wooded hills lost in fog, with crumbling ruins and campfires.',
    season: 'summer', trees: 55, decoration: 'ruins', clearing: 22, hills: 9, weather: 'fog', seed: 5309,
  },
  // Story mode's world (not in the map picker): 1.5 km across, 25 times a battle map's area. The
  // forest is the same recipe as Greenwood's, grown over the whole land; src/story shapes the rest.
  story: {
    name: 'Eldermoor', icon: '📖', blurb: 'The story-mode world.', hidden: true,
    season: 'summer', trees: 80, decoration: 'none', clearing: 0, hills: 7, weather: 'clear', seed: 7771,
    size: 1500, story: true, viewDistance: 290,
    // haze thick enough in the open that forest beyond the view distance is never seen popping in
    atmo: { fogField: 0.0068, fogForest: 0.0135 },
  },
};

export const MAP_IDS = Object.keys(MAPS);
export const cleanMapId = (id) => (MAPS[id] ? id : 'classic');
// for online rooms: hidden maps (story mode's world) can't be chosen
export const cleanPublicMapId = (id) => (MAPS[id] && !MAPS[id].hidden ? id : 'classic');

// ---------------------------------------------------------------- seasons and weather
// Colours are hex; atmosphere numbers blend between the open field and deep forest.
export const SEASONS = {
  summer: {
    name: 'Summer',
    ground: { field: [0x6c9a3c, 0x87ad48], floor: [0x5c5134, 0x4b5a2e], texture: 'ground' },
    grass: { lush: 0x5f9a34, dry: 0xa7a24e, deep: 0x3f7a2a, flowers: 1, palette: [0xf4f1e6, 0xf2d34a, 0xa77ad8, 0xe98fb4, 0xf2f2f2, 0xe8b23a] },
    foliage: { snow: 0, autumn: 0, blossom: 0 },
    ferns: 1,
    sky: { top: 0x3f7fd6, sun: 0xfff2d8, cover: 0.56, cloud: 0xf4f6fa, stars: 0 },
    light: { sun: 0xfff1d6, dir: [-0.45, 0.8, 0.35], hemiSky: 0xcfe6ff, hemiGround: 0x7a7650 },
    fog: { forest: 0x8fa592, field: 0xc4d6dc },
    atmo: { fogField: 0.0045, fogForest: 0.017, hemiField: 1.15, hemiForest: 0.95, sunField: 2.6, sunForest: 2.0 },
    grade: { saturation: 1.12, warm: [1.03, 1.0, 0.95], cool: [0.95, 0.99, 1.05], vignette: 0.3, bloom: 1 },
    minimap: { floor: '#26381f', field: '#7fa651', trees: 'rgba(18, 40, 14, 0.9)' },
  },
  autumn: {
    name: 'Autumn',
    ground: { field: [0x8f8a3e, 0xa39446], floor: [0x6b4a2a, 0x7a5226], texture: 'ground' },
    grass: { lush: 0xb8a548, dry: 0xd9ac55, deep: 0x96883a, flowers: 0.35, palette: [0xe8a23a, 0xd2602c, 0xf2d34a, 0xb3412a] },
    foliage: { snow: 0, autumn: 1, blossom: 0 },
    ferns: 1,
    sky: { top: 0x4a78c0, sun: 0xffc070, cover: 0.5, cloud: 0xfbe9d2, stars: 0 },
    light: { sun: 0xffcf96, dir: [-0.62, 0.5, 0.3], hemiSky: 0xffe6c8, hemiGround: 0x7a5a3a },
    fog: { forest: 0xa08a6a, field: 0xdcc8a2 },
    atmo: { fogField: 0.0055, fogForest: 0.016, hemiField: 1.05, hemiForest: 0.9, sunField: 2.4, sunForest: 1.9 },
    grade: { saturation: 1.16, warm: [1.07, 0.99, 0.9], cool: [0.97, 0.98, 1.03], vignette: 0.32, bloom: 1.15 },
    minimap: { floor: '#4a3620', field: '#9a8f45', trees: 'rgba(120, 52, 18, 0.85)' },
  },
  winter: {
    name: 'Winter',
    ground: { field: [0xf4f8ff, 0xdfe8f5], floor: [0xf2f6fc, 0xcfdcee], texture: 'snow' },
    grass: null, // under the snow
    foliage: { snow: 1, autumn: 0, blossom: 0 },
    ferns: 0,
    sky: { top: 0x1d3160, sun: 0xffa060, cover: 0.42, cloud: 0x8d97ad, stars: 1 },
    light: { sun: 0xffd9b0, dir: [-0.6, 0.45, 0.4], hemiSky: 0xd6e4ff, hemiGround: 0xb8c4d6 },
    fog: { forest: 0x9fb0c8, field: 0xb7c6da },
    atmo: { fogField: 0.009, fogForest: 0.013, hemiField: 0.85, hemiForest: 0.8, sunField: 1.5, sunForest: 1.4 },
    grade: { saturation: 1.05, warm: [1.05, 0.99, 0.93], cool: [0.92, 0.97, 1.08], vignette: 0.38, bloom: 1.35 },
    minimap: { floor: '#cfd9e6', field: '#e8eef6', trees: 'rgba(34, 70, 52, 0.85)' },
  },
  spring: {
    name: 'Spring',
    ground: { field: [0x6fb04a, 0x8cc45a], floor: [0x4f6a35, 0x5c5a34], texture: 'ground' },
    grass: { lush: 0x5fb03a, dry: 0x9cc25a, deep: 0x3f8a2a, flowers: 2.6, palette: [0xf4f1e6, 0xf2d34a, 0xc79af0, 0xf5a3c7, 0xffffff, 0xffc3d9] },
    foliage: { snow: 0, autumn: 0, blossom: 1 },
    ferns: 1,
    sky: { top: 0x5b94dc, sun: 0xfff6e0, cover: 0.55, cloud: 0xf6f8fb, stars: 0 },
    light: { sun: 0xfff6e6, dir: [-0.4, 0.75, 0.4], hemiSky: 0xd8f0ff, hemiGround: 0x7c8a50 },
    fog: { forest: 0x90ab92, field: 0xcfe0e2 },
    atmo: { fogField: 0.0045, fogForest: 0.016, hemiField: 1.15, hemiForest: 0.95, sunField: 2.5, sunForest: 2.0 },
    grade: { saturation: 1.15, warm: [1.03, 1.0, 0.97], cool: [0.96, 1.0, 1.04], vignette: 0.28, bloom: 1 },
    minimap: { floor: '#2e4424', field: '#86b65a', trees: 'rgba(30, 60, 24, 0.85)' },
  },
};

// Weather changes the sky, haze and light on top of the season, and adds particles.
export const WEATHER = {
  clear: { name: 'Clear', particles: null },
  snow: { name: 'Snowfall', particles: 'snow' },
  leaves: { name: 'Falling leaves', particles: 'leaves', sky: { cover: 0.5 } },
  rain: {
    name: 'Rain', particles: 'rain',
    sky: { top: 0x5a6b82, cover: 0.24, cloud: 0x77808c },
    fog: { forest: 0x86929a, field: 0xa4aeb5 },
    scale: { fog: 1.7, sun: 0.5, hemi: 0.92 },
    grade: { saturation: 0.95, vignette: 0.36 },
  },
  fog: {
    name: 'Fog', particles: null,
    sky: { cover: 0.36, cloud: 0xdfe4e6 },
    fog: { forest: 0xa9b4b0, field: 0xc3cccc },
    scale: { fog: 2.6, sun: 0.72, hemi: 1.0 },
    grade: { saturation: 0.98, vignette: 0.34 },
  },
};

// ---------------------------------------------------------------- describing a map
const hillsWord = (h) => (h < 1.5 ? 'flat' : h < 3.5 ? 'gentle slopes' : h < 6 ? 'rolling hills' : 'steep hills');
const clearingWord = (c) => (c <= 0 ? 'no clearing' : c < 30 ? 'small clearing' : c < 50 ? 'clearing' : 'wide clearing');
export const DECORATION_NAMES = {
  rocksLogs: 'rocks and logs', christmas: 'snowmen and fairy lights', harvest: 'hay bales, scarecrows and pumpkins',
  stones: 'a stone circle', ruins: 'ruins and campfires', none: 'none',
};
// e.g. "Autumn · 60% trees · hay bales, scarecrows and pumpkins · small clearing · rolling hills · falling leaves"
export function mapSummary(id) {
  const m = MAPS[cleanMapId(id)];
  return [SEASONS[m.season].name, `${m.trees}% trees`, DECORATION_NAMES[m.decoration] || m.decoration, clearingWord(m.clearing), hillsWord(m.hills), WEATHER[m.weather].name.toLowerCase()].join(' · ');
}

// The full settings for one map: CONFIG.map and CONFIG.forest with the recipe applied, plus the
// season's and weather's looks merged into one atmosphere.
export function mapProfile(id) {
  id = cleanMapId(id);
  const p = MAPS[id];
  const season = SEASONS[p.season], weather = WEATHER[p.weather];
  const size = p.size || CONFIG.map.size, area = (size / CONFIG.map.size) ** 2;
  const M = {
    ...CONFIG.map, seed: p.seed, fieldRadius: p.clearing, fieldEdgeSoftness: p.clearing > 0 ? CONFIG.map.fieldEdgeSoftness : 0.01, terrainAmplitude: p.hills,
    size, terrainSegments: p.size ? Math.round(size / 4) : CONFIG.map.terrainSegments, // a vertex every 4 m on big maps
  };
  const F = {
    ...CONFIG.forest,
    treeDensity: p.trees / 100,
    bushDensity: CONFIG.forest.bushDensity,
    rocksInField: p.decoration === 'rocksLogs' && p.clearing > 0 ? CONFIG.forest.rocksInField : 0,
    logsInField: p.decoration === 'rocksLogs' && p.clearing > 0 ? CONFIG.forest.logsInField : 0,
    fernCount: Math.round(Math.min(CONFIG.forest.fernCount * area, 60000) * season.ferns),
    ...(p.forest || {}),
  };
  const sc = { fog: 1, sun: 1, hemi: 1, ...(weather.scale || {}) };
  sc.fog *= p.fogScale || 1;
  const atmo = { ...season.atmo };
  atmo.fogField *= sc.fog; atmo.fogForest *= sc.fog; atmo.sunField *= sc.sun; atmo.sunForest *= sc.sun; atmo.hemiField *= sc.hemi; atmo.hemiForest *= sc.hemi;
  Object.assign(atmo, p.atmo || {});
  return {
    ...p, id, M, F,
    christmas: p.decoration === 'christmas',
    seasonLook: season,
    sky: { ...season.sky, ...(weather.sky || {}) },
    fog: { ...season.fog, ...(weather.fog || {}) },
    atmo,
    grade: { ...season.grade, ...(weather.grade || {}) },
    particles: weather.particles,
    lightsShare: p.decoration === 'christmas' ? 0.75 : 0,
  };
}
