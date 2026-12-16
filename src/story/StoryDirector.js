// Runs story mode: quest progress, NPCs and dialogue, encounters (bandits, guards and the boss,
// borrowed from the game's pool of bots and given orders to guard their camp), allies, items to
// collect, braziers, the archery range, checkpoints and death, rewards and saving.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { mulberry32 } from '../core/utils.js';
import { AIController } from '../ai/AIController.js';
import { Squad } from '../ai/AIManager.js';
import { DOCTRINES } from '../ai/doctrines.js';
import { POIS, placeAt } from './world.js';
import { NPCS, Npc } from './npcs.js';
import { QUESTS, ENCOUNTERS, ITEMS, BARKS, PROLOGUE, EPILOGUE } from './quests.js';
import { WEAPONS } from './weapons.js';
import { StoryUI } from './StoryUI.js';

const SAVE_KEY = 'arrowfall-story';
const AIC = CONFIG.ai;
const Q = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

// Fighters: look, weapon, toughness and fighting style for each role.
const BLADE = { ...DOCTRINES.chatgpt, knife: { range: 2.5, charge: true, chargeRange: 26 }, skills: [], bonuses: [], huntAfter: 1e9, cover: 'never' };
const BRUTE = { ...BLADE, knife: { range: 3.0, charge: true, chargeRange: 34 }, retreatHp: 0, bandageAt: 0, herbAt: 0 };
const ROLES = {
  bandit:     { name: 'Grey Cloak', main: 0x6f6a62, dark: 0x3e3a34, arrows: 20, toughness: 1 },
  swordsman:  { name: 'Grey Cloak blade', main: 0x58534b, dark: 0x2e2a24, arrows: 4, weapon: 'bandit', doc: BLADE, toughness: 1 },
  captain:    { name: 'Grey Cloak captain', main: 0x4a4038, dark: 0x1e1a16, arrows: 30, weapon: 'bandit', toughness: 0.6 },
  champion:   { name: 'Champion', main: 0x34343c, dark: 0x8a6a2a, arrows: 10, weapon: 'guard', doc: BLADE, toughness: 0.42 },
  guard:      { name: 'Ravenhold guard', main: 0x8a1c24, dark: 0x2a2a30, arrows: 26, toughness: 0.85, hard: true },
  guardsword: { name: 'Ravenhold blade', main: 0x7a1a20, dark: 0x1a1a20, arrows: 4, weapon: 'guard', doc: BLADE, toughness: 0.85, hard: true },
  boss:       { name: 'Lord Varrick', main: 0x2a2a30, dark: 0x8a1c24, arrows: 24, weapon: 'warden', doc: BRUTE, toughness: 0.17, hard: true },
  militia:    { name: 'Militiaman', main: 0x2f6fd6, dark: 0x1d3f7a, arrows: 30, toughness: 0.8, team: 'blue' },
};

const _v = new THREE.Vector3();

export class StoryDirector {
  constructor(game, save) {
    this.game = game;
    this.sc = game.scenery;
    this.s = save || StoryDirector.freshState();
    this.ui = new StoryUI(game, this);
    this.npcs = {};
    for (const [id, def] of Object.entries(NPCS)) {
      const [x, z] = this.spot(def.at);
      this.npcs[id] = new Npc(id, def, x, z, game.terrain.height(x, z), game.scene);
    }
    this.encounters = {};      // id → running encounter
    this.companions = [];      // allies following the player
    this.items = {};           // id → { x, y, z, mesh } markers for things to collect
    this.dialogue = null;
    this.deadT = 0;
    this.place = null;
    this.supplyT = 0;
    this.leashT = 0;
    this.rangeT = null;
    this.bodies = [];
    this.itemGroup = new THREE.Group();
    game.scene.add(this.itemGroup);
    // braziers already lit in an earlier session
    for (const i of this.s.lit) if (this.sc.shrineBraziers[i]) { this.sc.shrineBraziers[i].lit = true; this.sc.shrineBraziers[i].mesh.visible = true; }
    this._refreshAvailability();
  }

  static freshState() {
    return { v: 1, quests: {}, weapon: 'knife', bonusArrows: 0, bonusBandages: 0, checkpoint: 'thornbury', time: 0, kills: 0, tracked: 'raid', lit: [], done: false, intro: false };
  }
  static load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 ? s : null; } catch { return null; } }
  static clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch { /* private mode */ } }

  // A named spot (from scenery.js), a POI id, or [x, z].
  spot(at) {
    if (Array.isArray(at)) return at;
    if (this.sc && this.sc.spots[at]) return this.sc.spots[at];
    if (POIS[at]) return [POIS[at].x, POIS[at].z];
    return [0, 0];
  }

  // ------------------------------------------------------------------ start, death, checkpoints
  begin() {
    const g = this.game, me = g.me;
    this.applyKit();
    this.revive(true);
    if (!this.s.intro) this.ui.showText('Eldermoor', PROLOGUE, 'Begin', () => { this.s.intro = true; this.save(); this.ui.banner('Thornbury', 'Speak to Elder Maud'); });
    else this.ui.banner(POIS[this.s.checkpoint] ? POIS[this.s.checkpoint].name : 'Eldermoor', this.currentObjectiveText());
    for (const id of Object.keys(this.s.quests)) if (this.qs(id).status === 'active') this._enterStep(id);
    if (!me.alive) this.revive(true);
  }

  // the player's sword and story bonuses on top of their marketplace kit
  applyKit() {
    const me = this.game.me;
    const w = WEAPONS[this.s.weapon];
    me.melee = this.s.weapon === 'knife' ? null : { ...w, model: this.s.weapon };
    me.mods.quiver += this.s.bonusArrows;
    me.mods.bandages += this.s.bonusBandages;
    this.game.viewModel.setMelee(this.s.weapon === 'knife' ? null : this.s.weapon);
  }

  checkpointPos() {
    const id = this.s.checkpoint;
    const at = id === 'castleHill' ? this.spot('castleHill') : id === 'highmarket' ? this.spot('square') : id === 'lodge' ? this.spot('lodge') : this.spot('green');
    return at;
  }

  revive(first = false) {
    const g = this.game, me = g.me;
    const [x, z] = this.checkpointPos();
    me.reset(_v.set(x, g.terrain.height(x, z), z));
    me.epoch++;
    me.yaw = Math.PI; g.player.lookYaw = me.yaw; g.player.lookPitch = 0; g.player.spectating = null;
    me.homeX = undefined;
    g.projectiles.clearBody(me);
    g.hud.clearDeathRecap();
    this.deadT = 0;
    for (const a of this.companions) if (a.alive) { a.pos.set(x + (Math.random() - 0.5) * 6, g.terrain.height(x, z), z + 4 + Math.random() * 3); }
    if (!first) this.ui.banner('You wake', 'Bruised, but alive.');
  }

  onPlayerDeath() {
    this.deadT = 0.001;
    this.ui.death();
  }

  // ------------------------------------------------------------------ quests
  qs(id) { return this.s.quests[id] || (this.s.quests[id] = { status: 'locked', step: 0, got: [] }); }

  _refreshAvailability() {
    for (const q of QUESTS) {
      const st = this.qs(q.id);
      if (st.status !== 'locked') continue;
      if ((q.after || []).every((a) => this.qs(a).status === 'done')) {
        st.status = 'available';
        // main quests start by themselves; side quests wait for you to speak to their giver
        if (q.main) this._startQuest(q.id, true);
      }
    }
  }

  _startQuest(id, quiet = false) {
    const st = this.qs(id);
    st.status = 'active'; st.step = 0; st.got = [];
    if (Q[id].main) this.s.tracked = id;
    else if (!Q[this.s.tracked] || this.qs(this.s.tracked).status !== 'active') this.s.tracked = id;
    if (!quiet) this.ui.toast(`New quest: <b>${Q[id].title}</b>`);
    this._enterStep(id);
    this.save();
  }

  step(id) { const q = Q[id], st = this.qs(id); return st.status === 'active' ? q.steps[st.step] : null; }

  // set up what a step needs (enemies, items, allies, timers)
  _enterStep(id) {
    const s = this.step(id);
    if (!s) return;
    if (s.type === 'collect') for (const it of s.items) if (!this.qs(id).got.includes(it)) this._showItem(it, s.item);
    if (s.type === 'waves') this._startWaves(s.enc);
    if (s.companions) this._spawnCompanions(s.companions);
    if (s.type === 'targets') { for (const t of this.sc.targets) { t.hit = false; t.mesh.visible = true; } this.rangeT = null; }
  }

  _advance(id) {
    const q = Q[id], st = this.qs(id);
    const s = q.steps[st.step];
    if (s && s.give) this._reward(s.give, true);
    st.step++;
    st.got = [];
    if (st.step >= q.steps.length) { this._complete(id); return; }
    const nx = q.steps[st.step];
    if (this.s.tracked === id) this.ui.objective(nx.text);
    this._enterStep(id);
    this.save();
  }

  _complete(id) {
    const q = Q[id], st = this.qs(id);
    st.status = 'done';
    const got = this._reward(q.reward);
    this.ui.questComplete(q.title, got);
    if (id === 'ravenhold') { this._finale(); return; }
    if (this.s.tracked === id) this.s.tracked = (QUESTS.find((x) => this.qs(x.id).status === 'active' && x.main) || QUESTS.find((x) => this.qs(x.id).status === 'active') || {}).id || null;
    this._refreshAvailability();
    for (const a of [...this.companions]) this._release(a);
    this.companions = [];
    this.save();
  }

  _reward(r, quiet = false) {
    const g = this.game, got = [];
    if (r.silver) { if (g.market) g.market.earn(r.silver, 'quest'); got.push(`+${r.silver} silver`); }
    if (r.xp) { if (g.skillTree) g.skillTree.addXp(r.xp); got.push(`+${r.xp} XP`); }
    if (r.weapon) { this.s.weapon = r.weapon; const w = WEAPONS[r.weapon]; g.me.melee = { ...w, model: r.weapon }; g.viewModel.setMelee(r.weapon); got.push(`<b>${w.name}</b> (F)`); }
    if (r.arrows) {
      if (quiet) { g.me.arrows = Math.min(CONFIG.archer.maxArrows + g.me.mods.quiver, g.me.arrows + r.arrows); got.push(`+${r.arrows} arrows`); }
      else { this.s.bonusArrows += r.arrows; g.me.mods.quiver += r.arrows; g.me.arrows += r.arrows; got.push(`quiver +${r.arrows}`); }
    }
    if (r.bandages) { this.s.bonusBandages += r.bandages; g.me.mods.bandages += r.bandages; g.me.bandages += r.bandages; got.push(`+${r.bandages} bandage a life`); }
    if (quiet && got.length) this.ui.toast(got.join(' · '));
    return got;
  }

  _finale() {
    const g = this.game;
    this.s.done = true;
    this.save();
    const mins = Math.round(this.s.time / 60);
    this.ui.showText('The dawn returns', [...EPILOGUE, `Time in Eldermoor: ${Math.floor(mins / 60)} h ${mins % 60} min · Foes defeated: ${this.s.kills}`], 'Back to the menu', () => g.quitToMenu('Eldermoor is free. Thank you for playing.'));
  }

  currentObjectiveText() { const s = this.s.tracked && this.step(this.s.tracked); return s ? s.text : ''; }

  // Where the tracked quest wants you: { x, z, label } or null.
  target(id = this.s.tracked) {
    const s = id && this.step(id);
    if (!s) return null;
    const P = (at) => { const [x, z] = this.spot(at); return { x, z }; };
    switch (s.type) {
      case 'talk': { const n = this.npcs[s.npc]; return n ? { x: n.x, z: n.z, label: n.name } : null; }
      case 'goto': return { ...P(s.at), label: s.text };
      case 'defeat': case 'boss': case 'waves': return { ...P(ENCOUNTERS[s.enc].home), label: ENCOUNTERS[s.enc].name };
      case 'collect': {
        const st = this.qs(id), left = s.items.filter((it) => !st.got.includes(it));
        const me = this.game.me;
        let best = null, bd = Infinity;
        for (const it of left) { const [x, z] = this.spot(ITEMS[it]); const d = Math.hypot(x - me.pos.x, z - me.pos.z); if (d < bd) { bd = d; best = { x, z, label: s.item }; } }
        return best;
      }
      case 'light': {
        const b = this.sc.shrineBraziers.find((k) => !k.lit);
        return b ? { x: b.x, z: b.z, label: 'Brazier' } : null;
      }
      case 'targets': return { ...P('range'), label: 'The range' };
      default: return null;
    }
  }

  // ------------------------------------------------------------------ talking and interacting
  // The closest thing you could press E on: { kind, id, label, d }.
  _focus() {
    const me = this.game.me;
    if (!me.alive) return null;
    let best = null;
    const consider = (kind, id, x, z, r, label) => {
      const d = Math.hypot(x - me.pos.x, z - me.pos.z);
      if (d < r && (!best || d < best.d)) best = { kind, id, d, label };
    };
    for (const n of Object.values(this.npcs)) consider('npc', n.id, n.x, n.z, 3.2, `talk to ${n.name}`);
    for (const [id, it] of Object.entries(this.items)) consider('item', id, it.x, it.z, 2.6, `pick up the ${it.label}`);
    const lightStep = QUESTS.some((q) => this.step(q.id) && this.step(q.id).type === 'light');
    if (lightStep) this.sc.shrineBraziers.forEach((b, i) => { if (!b.lit) consider('brazier', i, b.x, b.z, 2.6, 'light the brazier'); });
    return best;
  }

  prompt() {
    if (this.dialogue || this.deadT) return '';
    const f = this._focus();
    return f ? `E – ${f.label}` : '';
  }

  // E pressed: returns true if the story used it.
  interact() {
    if (this.dialogue) { this.ui.dialogueNext(); return true; }
    const f = this._focus();
    if (!f) return false;
    if (f.kind === 'npc') this.talk(f.id);
    else if (f.kind === 'item') this._collect(f.id);
    else if (f.kind === 'brazier') this._light(f.id);
    return true;
  }

  talk(npcId) {
    // 1. a quest step waiting on this person
    for (const q of QUESTS) {
      const s = this.step(q.id);
      if (s && s.type === 'talk' && s.npc === npcId) { this._dialogue(s.d, () => this._advance(q.id)); return; }
    }
    // 2. a side quest they can give
    for (const q of QUESTS) {
      const st = this.qs(q.id);
      const first = q.steps[0];
      if (q.giver === npcId && st.status === 'available' && first.type === 'talk' && first.npc === npcId) {
        this._dialogue(first.d, () => { this._startQuest(q.id); this._advance(q.id); }, { offer: q.title });
        return;
      }
    }
    // 3. a word in passing
    const lines = BARKS[npcId] || ['…'];
    this._dialogue([[npcId, lines[Math.floor(Math.random() * lines.length)]]], null);
  }

  _dialogue(lines, done, opts = {}) {
    this.dialogue = { lines, i: 0, done, offer: opts.offer };
    this.ui.dialogue(this.dialogue, (accepted) => {
      const d = this.dialogue;
      this.dialogue = null;
      if (accepted !== false && d.done) d.done();
    });
  }

  _showItem(id, label) {
    if (this.items[id]) return;
    const [x, z] = this.spot(ITEMS[id]);
    const y = this.game.terrain.height(x, z);
    const g = new THREE.Group();
    const col = id === 'shards' ? 0xfff1c2 : id === 'brooch' ? 0x9ad0ff : 0xffd27a;
    const thing = new THREE.Mesh(new THREE.BoxGeometry(id.startsWith('ore') || id === 'cider' ? 0.8 : 0.35, id.startsWith('ore') || id === 'cider' ? 0.8 : 0.12, id.startsWith('ore') || id === 'cider' ? 0.8 : 0.35),
      new THREE.MeshLambertMaterial({ color: id.startsWith('ore') ? 0x7a5534 : id === 'cider' ? 0x8a5a2a : 0xd8dce2, emissive: col, emissiveIntensity: id.startsWith('ore') || id === 'cider' ? 0.15 : 0.9 }));
    thing.position.y = id.startsWith('ore') || id === 'cider' ? 0.4 : 0.35;
    thing.castShadow = true;
    // a pillar of soft light so you can find it
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 14, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 7;
    g.add(thing, beam);
    g.position.set(x, y, z);
    this.itemGroup.add(g);
    this.items[id] = { x, z, y, group: g, thing, label };
  }

  _collect(id) {
    const it = this.items[id];
    if (!it) return;
    this.itemGroup.remove(it.group);
    delete this.items[id];
    this.game.audio.pickup();
    for (const q of QUESTS) {
      const s = this.step(q.id);
      if (s && s.type === 'collect' && s.items.includes(id)) {
        const st = this.qs(q.id);
        st.got.push(id);
        const left = s.items.length - st.got.length;
        this.ui.toast(left ? `Picked up the ${it.label} – ${left} to go` : `Picked up the ${it.label}`);
        if (!left) this._advance(q.id);
      }
    }
    this.save();
  }

  _light(i) {
    const b = this.sc.shrineBraziers[i];
    if (!b || b.lit) return;
    b.lit = true; b.mesh.visible = true;
    this.s.lit.push(i);
    this.game.audio.heal();
    const left = this.sc.shrineBraziers.filter((k) => !k.lit).length;
    this.ui.toast(left ? `The brazier catches – ${left} left` : 'The three fires burn. The stones seem to hum.');
    for (const q of QUESTS) { const s = this.step(q.id); if (s && s.type === 'light' && !left) this._advance(q.id); }
    this.save();
  }

  onTargetHit(obstacle, owner) {
    if (!owner || !owner.isPlayer) return;
    const t = this.sc.targets[obstacle.storyTarget];
    const q = QUESTS.find((x) => this.step(x.id) && this.step(x.id).type === 'targets');
    if (!t || t.hit || !q) return;
    if (this.rangeT === null) this.rangeT = this.step(q.id).time;
    t.hit = true;
    t.mesh.visible = false;
    this.game.hud.hitMarker(true, true);
    const left = this.sc.targets.filter((k) => !k.hit).length;
    this.ui.toast(left ? `Hit! ${left} to go` : 'Five for five!');
    if (!left) { this.rangeT = null; this._advance(q.id); }
  }

  // ------------------------------------------------------------------ fighters
  // Borrow a bot from the pool and make it a story fighter.
  _spawnUnit(role, x, z, homeX, homeZ, name) {
    const g = this.game, R = ROLES[role];
    const team = R.team || 'red';
    let a = g.teams[team].find((b) => !b.active && !b.isPlayer);
    if (!a) {
      // the pool is empty: clear away the oldest bodies first (they hold slots while they lie there)
      for (const b of this.bodies) for (const u of b.units) if (!u.alive && u.active && u.team === team) this._release(u);
      this.bodies = this.bodies.filter((b) => b.units.some((u) => u.active));
      a = g.teams[team].find((b) => !b.active && !b.isPlayer);
    }
    if (!a) return null;
    a.inLayout = true; a.active = true; a.remote = false; a.human = false;
    a.setLoadout(null);
    a.mods.dmgTaken = R.toughness;
    a.melee = R.weapon ? { ...WEAPONS[R.weapon], model: R.weapon } : null;
    a.name = name || R.name;
    a.storyRole = role;
    const y = g.terrain.height(x, z);
    a.reset(_v.set(x, y, z));
    a.arrows = R.arrows;
    a.epoch++;
    a.homeX = homeX; a.homeZ = homeZ;
    a.yaw = Math.atan2(-(homeX - x) || 0.01, -(homeZ - z) || 0.01);
    g.archerRenderer.recolour(a.idx, new THREE.Color(R.main), new THREE.Color(R.dark));
    a.colour = R.main;
    return a;
  }

  _brains(units, home, role) {
    const g = this.game, R = ROLES[role];
    const base = AIC.difficulties[R.hard ? 'hard' : 'normal'];
    const diff = { ...base, aimError: base.aimError * (R.team ? 1 : 1.2), reaction: base.reaction * 1.1, aggression: 0.7 };
    const sq = new Squad(units[0].team, units, g.ai.squads.length, diff.aggression, 'guard', R.doc || null);
    sq.home.x = home.x; sq.home.z = home.z;
    g.ai.squads.push(sq);
    for (const a of units) g.ai.bots.push(new AIController(g, a, sq, diff));
    return sq;
  }

  _release(a) {
    const g = this.game;
    if (a.ai) {
      g.ai.bots = g.ai.bots.filter((b) => b.archer !== a);
      const sq = a.ai.squad;
      if (sq) { sq.members = sq.members.filter((m) => m !== a); if (!sq.members.length) g.ai.squads = g.ai.squads.filter((x) => x !== sq); }
    }
    a.ai = null; a.storyUnit = null; a.storyRole = null; a.melee = null;
    a.active = false; a.alive = false; a.hp = 0; a.drawing = false; a.inLayout = false;
    a.pos.set(0, -500, 0);
    g.projectiles.clearBody(a);
  }

  // Bring an encounter's fighters into the world at its home.
  _spawnEncounter(id, wave = null) {
    const def = ENCOUNTERS[id];
    const enc = this.encounters[id] || (this.encounters[id] = { id, units: [], cleared: false, wave: 0, boss: null, called: false });
    const [hx, hz] = this.spot(def.home);
    const [sx, sz] = def.spawn ? def.spawn : [hx, hz];
    const list = wave ? [...wave] : [...def.units];
    if (!wave && def.leader) list.push([def.leader[0], 1, def.leader[1]]);
    const rand = mulberry32(id.length * 977 + enc.wave * 31 + Math.floor(Math.random() * 1000));
    for (const [role, n, name] of list) {
      const group = [];
      for (let k = 0; k < n; k++) {
        const a = rand() * Math.PI * 2, r = 2 + rand() * def.spread;
        const u = this._spawnUnit(role, sx + Math.cos(a) * r, sz + Math.sin(a) * r, hx + Math.cos(a) * r * 0.5, hz + Math.sin(a) * r * 0.5, name);
        if (!u) continue;
        u.storyUnit = enc;
        group.push(u);
        enc.units.push(u);
        if (role === 'boss') enc.boss = u;
      }
      if (group.length) this._brains(group, { x: hx, z: hz }, role);
    }
    enc.spawned = enc.units.length > 0; // nobody free to send? try again next frame
    if (enc.boss) this.ui.bossBar(enc.boss);
  }

  _despawnEncounter(id) {
    const enc = this.encounters[id];
    if (!enc) return;
    for (const a of enc.units) this._release(a);
    for (const a of enc.allies || []) this._release(a);
    delete this.encounters[id];
  }

  _startWaves(id) {
    const def = ENCOUNTERS[id];
    const enc = this.encounters[id] || (this.encounters[id] = { id, units: [], cleared: false, wave: 0, allies: [] });
    // the militia at the gate
    if (!enc.allies.length) for (const [role, n, at] of def.allies || []) {
      const [ax, az] = this.spot(at);
      const group = [];
      for (let k = 0; k < n; k++) { const u = this._spawnUnit(role, ax - 7 + k * 2.6, az - 3, ax - 7 + k * 2.6, az - 1); if (u) { group.push(u); enc.allies.push(u); } }
      if (group.length) this._brains(group, { x: ax, z: az + 2 }, role);
    }
    enc.wave = 0;
    enc.next = 4;
    this.ui.toast('Hold the gate! The first wave is coming.');
  }

  _spawnCompanions(n) {
    if (this.companions.length) return;
    const me = this.game.me;
    const group = [];
    for (let k = 0; k < n; k++) { const u = this._spawnUnit('militia', me.pos.x - 4 + k * 1.6, me.pos.z + 5, me.pos.x, me.pos.z + 4); if (u) group.push(u); }
    if (group.length) { this.companionSquad = this._brains(group, { x: me.pos.x, z: me.pos.z + 4 }, 'militia'); this.companions = group; }
    this.ui.toast(`${group.length} militiamen march with you.`);
  }

  onKill(victim, killer) {
    if (killer && killer.isPlayer && victim !== killer) this.s.kills++;
    const enc = victim.storyUnit;
    if (enc && enc.boss === victim) { this.ui.bossBar(null); this.ui.banner('The Iron Warden falls', 'Ravenhold is yours.'); }
  }

  // ------------------------------------------------------------------ every frame
  update(dt) {
    const g = this.game, me = g.me;
    this.s.time += dt;
    this.sc.animate(dt);
    for (const n of Object.values(this.npcs)) n.waving = this._hasWork(n.id);
    for (const n of Object.values(this.npcs)) n.update(dt, me);
    for (const it of Object.values(this.items)) { it.thing.rotation.y += dt * 1.5; it.thing.position.y = (it.label.includes('crate') || it.label.includes('barrel') ? 0.4 : 0.45) + Math.sin(g.time * 2) * 0.06; }
    if (g.input.wasPressed('KeyJ')) this.ui.toggleJournal();
    if (g.input.wasPressed('KeyM')) this.ui.toggleMap();
    if (this.dialogue && (g.input.wasPressed('Enter') || g.input.wasPressed('Digit1'))) this.ui.dialogueNext();
    if (this.dialogue && g.input.wasPressed('Digit2')) this.ui.dialogueDecline();

    // death and waking at the last checkpoint
    if (!me.alive) {
      this.deadT += dt;
      if (this.deadT > 4.5) this.revive();
      this.ui.update(dt);
      return;
    }

    // places: banners, checkpoints, resupply in settlements
    const here = placeAt(me.pos.x, me.pos.z);
    if (here !== this.place) {
      this.place = here;
      if (here) this.ui.banner(POIS[here].name, '');
      if (here === 'thornbury' || here === 'highmarket' || here === 'lodge') { this.s.checkpoint = here; this.save(); }
    }
    if (this.qs('ravenhold').status === 'active' && this.qs('ravenhold').step >= 1) this.s.checkpoint = 'castleHill';
    if (here === 'thornbury' || here === 'highmarket' || here === 'lodge') {
      this.supplyT += dt;
      if (this.supplyT > 0.8) {
        this.supplyT = 0;
        if (me.arrows < CONFIG.archer.quiver + me.mods.quiver) me.arrows++;
        if (me.bandages < CONFIG.health.bandages + me.mods.bandages && Math.random() < 0.08) me.bandages++;
      }
    }

    // quest steps that finish by themselves
    for (const q of QUESTS) {
      const s = this.step(q.id);
      if (!s) continue;
      if (s.type === 'goto') {
        const [x, z] = this.spot(s.at);
        if (Math.hypot(me.pos.x - x, me.pos.z - z) < s.r) this._advance(q.id);
      } else if (s.type === 'defeat' || s.type === 'boss') this._runEncounter(q.id, s);
      else if (s.type === 'waves') this._runWaves(q.id, s, dt);
      else if (s.type === 'targets' && this.rangeT !== null) {
        this.rangeT -= dt;
        if (this.rangeT <= 0) {
          this.rangeT = null;
          this.ui.toast('Out of time! Speak to Tamsin to try again.');
          this.qs(q.id).step = 0;
          for (const t of this.sc.targets) { t.hit = false; t.mesh.visible = true; }
          this.save();
        }
      }
    }
    // encounters nobody needs any more go away (far from the player)
    for (const id of Object.keys(this.encounters)) {
      const needed = QUESTS.some((q) => { const s = this.step(q.id); return s && s.enc === id; });
      const enc = this.encounters[id];
      const [hx, hz] = this.spot(ENCOUNTERS[id].home);
      const far = Math.hypot(me.pos.x - hx, me.pos.z - hz) > 330;
      if ((!needed && (far || enc.cleared)) || (needed && far && !enc.cleared && !ENCOUNTERS[id].waves)) this._despawnEncounter(id);
    }
    for (let k = this.bodies.length - 1; k >= 0; k--) {
      const b = this.bodies[k];
      if (this.s.time < b.until) continue;
      for (const a of b.units) if (!a.alive) this._release(a);
      this.bodies.splice(k, 1);
    }
    // companions keep up with you
    if (this.companions.length && this.companionSquad) {
      const h = this.companionSquad.home;
      const behind = _v.set(Math.sin(me.yaw) * 5, 0, Math.cos(me.yaw) * 5);
      h.x = me.pos.x + behind.x; h.z = me.pos.z + behind.z;
      for (const a of this.companions) if (a.alive && a.pos.distanceTo(me.pos) > 70) { a.pos.set(h.x + (Math.random() - 0.5) * 4, g.terrain.height(h.x, h.z), h.z + (Math.random() - 0.5) * 4); }
    }
    // leash: fighters don't chase you across the whole map
    this.leashT += dt;
    if (this.leashT > 2) {
      this.leashT = 0;
      for (const b of g.ai.bots) {
        const a = b.archer;
        if (!a.alive || a.homeX === undefined || a.team === 'blue') continue;
        if (Math.hypot(a.pos.x - a.homeX, a.pos.z - a.homeZ) > 110) { b.target = null; b.setState('advance'); }
      }
    }
    // the boss calls for help at half health
    for (const enc of Object.values(this.encounters)) {
      if (enc.boss && enc.boss.alive && !enc.called && enc.boss.hp < 55) {
        enc.called = true;
        this.ui.toast('"Guards! To me!"');
        this._spawnEncounter(enc.id, [['guardsword', 2], ['guard', 1]]);
      }
    }
    this.ui.update(dt);
  }

  _hasWork(npcId) {
    for (const q of QUESTS) {
      const s = this.step(q.id);
      if (s && s.type === 'talk' && s.npc === npcId) return true;
      if (q.giver === npcId && this.qs(q.id).status === 'available' && q.steps[0].type === 'talk') return true;
    }
    return false;
  }

  _runEncounter(qid, s) {
    const me = this.game.me;
    let enc = this.encounters[s.enc];
    const [hx, hz] = this.spot(ENCOUNTERS[s.enc].home);
    if (!enc || !enc.spawned) {
      if (Math.hypot(me.pos.x - hx, me.pos.z - hz) < 190) this._spawnEncounter(s.enc);
      return;
    }
    if (enc.units.length && enc.units.every((a) => !a.alive)) {
      enc.cleared = true;
      this.ui.toast(`You defeated ${ENCOUNTERS[s.enc].name}.`);
      // bodies stay a while (with their arrows to loot), then the bots go back to the pool
      this.bodies.push({ units: enc.units, until: this.s.time + 40 });
      delete this.encounters[s.enc];
      this._advance(qid);
    }
  }

  _runWaves(qid, s, dt) {
    const enc = this.encounters[s.enc];
    if (!enc) { this._startWaves(s.enc); return; }
    const def = ENCOUNTERS[s.enc];
    const alive = enc.units.filter((a) => a.alive).length;
    if (alive === 0) {
      if (enc.wave >= def.waves.length) {
        for (const a of enc.units) this._release(a);
        for (const a of enc.allies) this._release(a);
        delete this.encounters[s.enc];
        this._advance(qid);
        return;
      }
      enc.next -= dt;
      if (enc.next <= 0) {
        for (const a of enc.units) this._release(a);
        enc.units = [];
        const w = def.waves[enc.wave];
        enc.wave++;
        this._spawnEncounter(s.enc, w);
        this.ui.toast(`Wave ${enc.wave} of ${def.waves.length}!`);
        enc.next = 7;
      }
    }
  }

  // ------------------------------------------------------------------ drawing hooks
  drawOverlay(ctx, ov) { this.ui.drawOverlay(ctx, ov); }
  drawMinimap(ctx, scale, focus, radius) { this.ui.drawMinimap(ctx, scale, focus, radius); }

  dispose() {
    const g = this.game;
    this.save();
    for (const id of Object.keys(this.encounters)) this._despawnEncounter(id);
    for (const b of this.bodies) for (const a of b.units) this._release(a);
    for (const a of this.companions) this._release(a);
    for (const n of Object.values(this.npcs)) n.dispose(g.scene);
    g.scene.remove(this.itemGroup);
    this.ui.dispose();
    g.me.melee = null;
    g.viewModel.setMelee(null);
  }
}
