// Melee weapons for story mode. The knife is every archer's sidearm; swords replace it with more
// reach, a wider swing and heavier blows. Stats are read by Combat (stabTarget / updateMelee).
// Models are built from boxes in the knife's frame: grip at the origin, blade along -Z.
import * as THREE from 'three';
import { box } from '../world/christmas.js';
import { mergeSimple } from '../world/Terrain.js';

export const WEAPONS = {
  knife:       { name: 'Hunting knife', damage: 30, reach: 2.1, arc: 55, cooldown: 0.75, desc: 'Your old knife. Quick, but you have to get close.' },
  iron:        { name: 'Iron sword', damage: 42, reach: 2.6, arc: 65, cooldown: 0.8, desc: 'Brannoc\'s honest work: longer reach and a heavier blow.' },
  steel:       { name: 'Steel sword', damage: 54, reach: 2.75, arc: 72, cooldown: 0.75, desc: 'Highmarket steel, folded and tempered.' },
  dawnbringer: { name: 'Dawnbringer', damage: 72, reach: 2.95, arc: 85, cooldown: 0.68, glow: true, desc: 'The legendary blade of the dawn, reforged. It shines with its own light.' },
  bandit:      { name: 'Rusty sword', damage: 34, reach: 2.4, arc: 60, cooldown: 0.9 },
  guard:       { name: 'Castle sword', damage: 40, reach: 2.6, arc: 62, cooldown: 0.85 },
  warden:      { name: 'The Iron Warden\'s greatsword', damage: 48, reach: 3.0, arc: 80, cooldown: 1.0 },
};

const cache = {};
// A sword: pommel, wrapped grip, crossguard and a long blade with a fuller down the middle.
export function swordGeometry(kind) {
  if (cache[kind]) return cache[kind];
  const blade = { iron: 0x9aa1a8, steel: 0xc9d2da, dawnbringer: 0xe8d48a, bandit: 0x8a7f72, guard: 0x8e959c, warden: 0x3e4148 }[kind] || 0xb0b6bc;
  const fuller = { dawnbringer: 0xffd27a, warden: 0x8a1c24 }[kind] || 0x7d848b;
  const guard = { dawnbringer: 0xd9b34a, steel: 0xb08a3a, warden: 0x2a2a30 }[kind] || 0x5a5f66;
  const grip = { dawnbringer: 0x5a2a5a, warden: 0x1a1a1e }[kind] || 0x4a2e1c;
  const len = kind === 'warden' ? 1.05 : kind === 'dawnbringer' ? 0.95 : 0.82;
  const w = kind === 'warden' ? 0.085 : 0.06;
  const parts = [
    box(0.05, 0.05, 0.05, 0, 0, 0.1, guard),               // pommel
    box(0.035, 0.035, 0.16, 0, 0, 0.02, grip),            // grip
    box(0.24, 0.04, 0.045, 0, 0, -0.07, guard),            // crossguard
    box(0.03, 0.03, 0.03, 0.12, 0.01, -0.07, guard), box(0.03, 0.03, 0.03, -0.12, 0.01, -0.07, guard),
    box(w, 0.016, len, 0, 0, -0.09 - len / 2, blade),      // blade
    box(w * 0.3, 0.02, len * 0.75, 0, 0, -0.09 - len * 0.4, fuller),
    box(w * 0.55, 0.016, 0.06, 0, 0, -0.1 - len - 0.02, blade), // the point
  ];
  if (kind === 'dawnbringer') parts.push(box(0.04, 0.04, 0.04, 0, 0, -0.07, 0xff6a3a)); // a sunstone in the guard
  const g = mergeSimple(parts);
  g.computeBoundingSphere();
  return (cache[kind] = g);
}

// First-person material for a weapon: Dawnbringer glows (bright enough for the bloom).
export function weaponMaterial(kind) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (WEAPONS[kind] && WEAPONS[kind].glow) { m.emissive.set(0xffc860); m.emissiveIntensity = 0.75; }
  return m;
}
