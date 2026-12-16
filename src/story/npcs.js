// The people of Eldermoor: quest-givers and townsfolk. They don't fight; they stand at their posts,
// breathe, turn to face you when you come near and wave when they have something for you.
// Each is a small group of boxes in the same blocky style as the archers.
import * as THREE from 'three';
import { box } from '../world/christmas.js';
import { mergeSimple } from '../world/Terrain.js';
import { faceTexture } from '../world/pixelArt.js';

// at: a named spot from scenery.js, or [x, z]; face: the direction they look when idle (radians)
export const NPCS = {
  maud:    { name: 'Elder Maud', title: 'Elder of Thornbury', at: 'elder', face: 0, look: { body: 0x4f7a3a, legs: 0x5a4632, skin: 0xd9a77c, hair: 0xd8d8d0, hat: null, cape: 0x3a5a2a } },
  will:    { name: 'Farmer Will', title: 'Holloway Farm', at: 'farmhouse', face: Math.PI, look: { body: 0x8a6a3a, legs: 0x4a5a7a, skin: 0xc98e64, hair: 0x6b4a2a, hat: 0xd8b24a } },
  tamsin:  { name: 'Tamsin', title: 'Huntress of the lodge', at: 'lodge', face: -2.2, look: { body: 0x3f6a3a, legs: 0x5a3c25, skin: 0xe0b48a, hair: 0xb3412a, hat: null, cape: 0x2f4f2a } },
  hale:    { name: 'Captain Hale', title: 'Captain of the Highmarket Watch', at: 'southGate', face: 0, look: { body: 0x2f6fd6, legs: 0x3a3a44, skin: 0xd9a77c, hair: 0x2a2018, hat: 0x8e959c, cape: 0x1d3f7a } },
  brannoc: { name: 'Brannoc', title: 'Smith of Highmarket', at: 'smithy', face: Math.PI, look: { body: 0x7a4a2a, legs: 0x3a3028, skin: 0xc98e64, hair: 0x8a3a1c, hat: null, apron: 0x4a3a2a } },
  rosa:    { name: 'Rosa', title: 'Keeper of the Crooked Arrow', at: 'inn', face: 0, look: { body: 0xb3312a, legs: 0x8a2a22, skin: 0xe8c0a0, hair: 0x2a1a12, hat: null, apron: 0xf0e6d0 } },
  mira:    { name: 'Mira', title: 'Weaver', at: 'square', face: 2.5, look: { body: 0x7a4aa0, legs: 0x5a3a7a, skin: 0xe0b48a, hair: 0xd9b34a, hat: null } },
  osric:   { name: 'Osric', title: 'Hermit of the Shrine', at: 'hermit', face: Math.PI / 2, look: { body: 0x6b5a44, legs: 0x6b5a44, skin: 0xd0a07a, hair: 0xf2f2ea, hat: null, cape: 0x4a3e2e, beard: 0xf2f2ea } },
  // townsfolk with a word or two
  guardN:  { name: 'Watchman Corin', title: 'North gate', at: 'northGate', face: Math.PI, look: { body: 0x2f6fd6, legs: 0x3a3a44, skin: 0xc98e64, hair: 0x4a3020, hat: 0x8e959c } },
  baker:   { name: 'Old Bess', title: 'Baker', at: [112, 132], face: 0.7, look: { body: 0xe8dcc0, legs: 0x8a6a4a, skin: 0xe8c0a0, hair: 0xb0b0a8, hat: 0xf2efe6 } },
  boy:     { name: 'Little Jory', title: 'Thornbury', at: [-424, 480], face: -1, look: { body: 0x3a6ab3, legs: 0x6b4a2a, skin: 0xe0b48a, hair: 0xd9b34a, hat: null }, small: true },
  priest:  { name: 'Brother Aldo', title: 'Chapel of Highmarket', at: 'chapel', face: -Math.PI / 2, look: { body: 0x3a3a44, legs: 0x3a3a44, skin: 0xd9a77c, hair: 0x6b4a2a, hat: null, cape: 0x2a2a30 } },
};

let faceMat = null;
function figureGeometry(look, small) {
  const s = small ? 0.72 : 1;
  const parts = [
    box(0.2, 0.8, 0.22, -0.12, 0.4, 0, look.legs), box(0.2, 0.8, 0.22, 0.12, 0.4, 0, look.legs),
    box(0.22, 0.08, 0.3, -0.12, 0.04, 0.03, 0x3a2a1c), box(0.22, 0.08, 0.3, 0.12, 0.04, 0.03, 0x3a2a1c),
    box(0.5, 0.7, 0.28, 0, 1.15, 0, look.body),
    box(0.52, 0.08, 0.3, 0, 0.84, 0, 0x4a3020), // belt
  ];
  if (look.apron) parts.push(box(0.4, 0.7, 0.04, 0, 0.95, 0.16, look.apron));
  if (look.cape) parts.push(box(0.56, 0.95, 0.06, 0, 1.0, -0.17, look.cape));
  parts.push(box(0.4, 0.12, 0.42, 0, 1.92, -0.02, look.hair)); // hair on top of the head
  parts.push(box(0.4, 0.3, 0.1, 0, 1.75, -0.19, look.hair));
  if (look.beard) parts.push(box(0.3, 0.22, 0.06, 0, 1.6, 0.2, look.beard));
  if (look.hat) parts.push(box(0.5, 0.08, 0.5, 0, 2.0, 0, look.hat), box(0.36, 0.18, 0.36, 0, 2.1, 0, look.hat));
  const g = mergeSimple(parts);
  if (s !== 1) g.scale(s, s, s);
  return g;
}
function armGeometry(look) {
  return mergeSimple([box(0.15, 0.62, 0.17, 0, -0.29, 0, look.body), box(0.13, 0.14, 0.14, 0, -0.66, 0, look.skin)]);
}

export class Npc {
  constructor(id, def, x, z, y, scene) {
    this.id = id; this.def = def; this.name = def.name;
    this.x = x; this.z = z; this.y = y;
    this.face = def.face || 0;
    this.yaw = this.face;
    this.small = !!def.small;
    this.height = this.small ? 1.5 : 2.1;
    const g = new THREE.Group();
    const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
    const body = new THREE.Mesh(figureGeometry(def.look, this.small), lambert);
    body.castShadow = true;
    g.add(body);
    // the head: a cube with the archers' pixel face at the front
    if (!faceMat) faceMat = new THREE.MeshLambertMaterial({ map: faceTexture() });
    const skin = new THREE.MeshLambertMaterial({ color: def.look.skin });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), [skin, skin, skin, skin, faceMat, skin]);
    const k = this.small ? 0.72 : 1;
    head.position.set(0, 1.72 * k, 0.01); head.scale.setScalar(k);
    head.castShadow = true;
    g.add(head);
    this.head = head;
    this.arms = [-1, 1].map((sx) => {
      const a = new THREE.Mesh(armGeometry(def.look), lambert);
      a.position.set(sx * 0.33 * k, 1.47 * k, 0); a.scale.setScalar(k);
      a.castShadow = true;
      g.add(a);
      return a;
    });
    g.position.set(x, y, z);
    g.rotation.y = this.yaw;
    scene.add(g);
    this.group = g;
    this.t = Math.random() * 10;
    this.waving = false;
  }

  // Breathe, turn towards the player when near, wave when there's something to say.
  update(dt, player) {
    this.t += dt;
    const dx = player.pos.x - this.x, dz = player.pos.z - this.z, d = Math.hypot(dx, dz);
    const want = d < 7 ? Math.atan2(dx, dz) : this.face;
    let diff = want - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 4);
    this.group.rotation.y = this.yaw;
    this.group.position.y = this.y + Math.sin(this.t * 2) * 0.01;
    this.head.rotation.x = Math.sin(this.t * 0.7) * 0.05;
    const wave = this.waving && d < 25 ? Math.max(0, Math.sin(this.t * 8)) : 0;
    this.arms[1].rotation.z = this.waving && d < 25 ? 2.6 + wave * 0.4 : Math.sin(this.t * 1.5) * 0.04;
    this.arms[0].rotation.z = -Math.sin(this.t * 1.5) * 0.04;
    return d;
  }

  dispose(scene) { scene.remove(this.group); }
}
