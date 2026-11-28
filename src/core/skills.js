// The skill tree: three branches of five skills each, bought with skill points earned by playing.
// A skill needs the ones listed in `req`; the capstone at the end of each branch needs both tier-3
// skills of its branch. Pure data and helpers, shared by the game, the menus, the AI and the server.

// mods are combined with marketplace perks: numbers starting at 1 multiply, others add.
export const SKILLS = {
  // ---------------- Marksman: the bow
  m_draw1:   { branch: 'marksman', tier: 1, cost: 1, name: 'Steady Draw', desc: 'Reach full draw 6% sooner.', req: [], mods: { draw: 0.94 } },
  m_speed:   { branch: 'marksman', tier: 2, cost: 1, name: 'Eagle Eye', desc: 'Arrows fly 4% faster, so they drop less.', req: ['m_draw1'], mods: { arrowSpeed: 1.04 } },
  m_draw2:   { branch: 'marksman', tier: 3, cost: 2, name: 'Practised Release', desc: 'Reach full draw a further 6% sooner.', req: ['m_speed'], mods: { draw: 0.94 } },
  m_damage:  { branch: 'marksman', tier: 3, cost: 2, name: 'Broadheads', desc: 'Arrows deal 8% more damage.', req: ['m_speed'], mods: { damage: 1.08 } },
  m_cap:     { branch: 'marksman', tier: 4, cost: 3, name: 'Deadeye', desc: 'Capstone: arrows scatter 40% less.', req: ['m_draw2', 'm_damage'], mods: { spread: 0.6 } },
  // ---------------- Survivalist: staying alive
  s_tough:   { branch: 'survival', tier: 1, cost: 1, name: 'Tough Hide', desc: 'Take 5% less damage.', req: [], mods: { dmgTaken: 0.95 } },
  s_medic:   { branch: 'survival', tier: 2, cost: 1, name: 'Field Dressing', desc: 'One extra bandage every life.', req: ['s_tough'], mods: { bandages: 1 } },
  s_regen:   { branch: 'survival', tier: 3, cost: 2, name: 'Quick Recovery', desc: 'Start healing naturally 1.5 s sooner.', req: ['s_medic'], mods: { regenDelay: -1.5 } },
  s_herbs:   { branch: 'survival', tier: 3, cost: 2, name: 'Herb Lore', desc: 'Healing herbs heal 30% more.', req: ['s_medic'], mods: { herb: 1.3 } },
  s_cap:     { branch: 'survival', tier: 4, cost: 3, name: 'Iron Will', desc: 'Capstone: take a further 8% less damage.', req: ['s_regen', 's_herbs'], mods: { dmgTaken: 0.92 } },
  // ---------------- Skirmisher: movement and the knife
  k_feet:    { branch: 'skirmish', tier: 1, cost: 1, name: 'Light Feet', desc: 'Move 3% faster.', req: [], mods: { speed: 1.03 } },
  k_lungs:   { branch: 'skirmish', tier: 2, cost: 1, name: 'Second Breath', desc: '15% more stamina.', req: ['k_feet'], mods: { stamina: 1.15 } },
  k_quiver:  { branch: 'skirmish', tier: 3, cost: 2, name: 'Spare Arrows', desc: 'Carry 4 more arrows, and start with them.', req: ['k_lungs'], mods: { quiver: 4 } },
  k_blade:   { branch: 'skirmish', tier: 3, cost: 2, name: 'Blade Dancer', desc: 'Knife: 15% more damage and 20% shorter cooldown.', req: ['k_lungs'], mods: { knifeDmg: 1.15, knifeCd: 0.8 } },
  k_cap:     { branch: 'skirmish', tier: 4, cost: 3, name: 'Momentum', desc: 'Capstone: move 50% faster while drawing, and 3% faster overall.', req: ['k_quiver', 'k_blade'], mods: { drawMove: 1.5, speed: 1.03 } },
};
export const BRANCHES = {
  marksman: { name: 'Marksman', blurb: 'Faster draws, flatter shots, harder hits.' },
  survival: { name: 'Survivalist', blurb: 'Shrug off damage and patch yourself up.' },
  skirmish: { name: 'Skirmisher', blurb: 'Speed, stamina, arrows and the knife.' },
};
export const MAX_POINTS = Object.values(SKILLS).reduce((s, k) => s + k.cost, 0); // 27: everything

// ---------------------------------------------------------------- levels
// Level n needs 80·n more XP than level n−1; every level is one skill point (up to MAX_POINTS).
export const xpForLevel = (n) => 40 * n * (n + 1); // total XP to reach level n+1 from 1
export function levelFor(xp) {
  let n = 0;
  while (xpForLevel(n + 1) <= xp) n++;
  return n + 1;
}
export const pointsFor = (xp) => Math.min(MAX_POINTS, levelFor(xp) - 1);

// ---------------------------------------------------------------- validation
// A set is valid when every skill exists, every prerequisite is in the set, and it fits the points.
export function cleanSkills(list, points = MAX_POINTS) {
  if (!Array.isArray(list)) return [];
  const set = new Set(list.filter((id) => typeof id === 'string' && SKILLS[id]));
  let changed = true;
  while (changed) { // drop anything whose prerequisites are missing (repeat, since drops cascade)
    changed = false;
    for (const id of set) if (!SKILLS[id].req.every((r) => set.has(r))) { set.delete(id); changed = true; }
  }
  const out = [];
  let spent = 0;
  for (const id of Object.keys(SKILLS)) { // tree order keeps prerequisites first
    if (!set.has(id)) continue;
    if (spent + SKILLS[id].cost > points) break;
    spent += SKILLS[id].cost; out.push(id);
  }
  return out;
}

export const spentOn = (list) => list.reduce((s, id) => s + (SKILLS[id] ? SKILLS[id].cost : 0), 0);
export const canLearn = (id, list, points) => {
  const k = SKILLS[id];
  return !!k && !list.includes(id) && k.req.every((r) => list.includes(r)) && spentOn(list) + k.cost <= points;
};

// Fold skill mods into a mods object (from items.js perkMods): additive keys add, the rest multiply.
const ADDITIVE = new Set(['quiver', 'bandages', 'regenDelay']);
export function applySkillMods(mods, list) {
  for (const id of list) {
    const m = SKILLS[id] && SKILLS[id].mods;
    if (!m) continue;
    for (const [k, v] of Object.entries(m)) mods[k] = ADDITIVE.has(k) ? (mods[k] || 0) + v : (mods[k] ?? 1) * v;
  }
  return mods;
}
