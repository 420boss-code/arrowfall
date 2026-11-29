// Maps: each is a set of overrides on CONFIG.map and CONFIG.forest, plus a few look-and-feel flags.
// The world is rebuilt from a profile (see Game.setMap), so every room or match can use its own map
// without touching the shared CONFIG – the server runs many rooms in one process.
import { CONFIG } from '../config.js';

export const MAPS = {
  classic: {
    name: 'Greenwood',
    blurb: 'Dense mixed forest round an open field.',
  },
  christmas: {
    name: 'Christmas Wood',
    blurb: 'Snow, fairy lights and snowmen. Fewer trees, no clearing – and the knives are candy canes.',
    // no open field: the forest runs right through the middle
    map: { fieldRadius: 0, fieldEdgeSoftness: 0.01, seed: 2512 },
    // fewer trees and bushes; snowmen take the place of the field rocks and logs
    forest: { treeDensity: 0.42, bushDensity: 0.3, rocksInField: 0, logsInField: 0, fernCount: 0 },
    christmas: true,
    snowmen: 46,
    lightsShare: 0.75,       // share of trees hung with fairy lights
  },
};

export const MAP_IDS = Object.keys(MAPS);
export const cleanMapId = (id) => (MAPS[id] ? id : 'classic');

// The full settings for one map: CONFIG.map and CONFIG.forest with the map's overrides on top.
export function mapProfile(id) {
  id = cleanMapId(id);
  const p = MAPS[id];
  return {
    ...p,
    id,
    M: { ...CONFIG.map, ...(p.map || {}) },
    F: { ...CONFIG.forest, ...(p.forest || {}) },
    christmas: !!p.christmas,
  };
}
