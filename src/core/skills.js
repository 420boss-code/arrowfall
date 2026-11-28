// The skill tree: five clan branches of seven skills each, bought with skill points earned by
// playing. A skill needs the ones listed in `req`. Pure data and helpers, shared by the game, the
// menus, the AI and the server.

// mods are combined with marketplace perks: numbers starting at 1 multiply, others add.
// Five branches, one for each clan (the AI factions). Each has seven skills in five tiers: one to
// start, then two side by side, a skill that needs both of the tier-3 pair, and a capstone.
const T = (branch, tier, cost, name, desc, req, mods) => ({ branch, tier, cost, name, desc, req, mods });
export const SKILLS = {
  // ---------------- Claude clan – the Marksmen: precision from afar
  c_draw:    T('claude', 1, 1, 'Steady Draw', 'Reach full draw 5% sooner.', [], { draw: 0.95 }),
  c_eagle:   T('claude', 2, 1, 'Eagle Eye', 'Arrows fly 4% faster, so they drop less.', ['c_draw'], { arrowSpeed: 1.04 }),
  c_calm:    T('claude', 2, 1, 'Calm Breath', 'Arrows scatter 15% less.', ['c_draw'], { spread: 0.85 }),
  c_broad:   T('claude', 3, 2, 'Broadheads', 'Arrows deal 6% more damage.', ['c_eagle'], { damage: 1.06 }),
  c_release: T('claude', 3, 2, 'Practised Release', 'Reach full draw a further 6% sooner.', ['c_calm'], { draw: 0.94 }),
  c_patient: T('claude', 4, 2, 'Patient Hunter', 'Take 5% less damage.', ['c_broad', 'c_release'], { dmgTaken: 0.95 }),
  c_cap:     T('claude', 5, 3, 'Deadeye', 'Capstone: arrows scatter 40% less and deal 4% more damage.', ['c_patient'], { spread: 0.6, damage: 1.04 }),
  // ---------------- ChatGPT clan – the Swarm: speed and blades
  g_feet:    T('chatgpt', 1, 1, 'Light Feet', 'Move 3% faster.', [], { speed: 1.03 }),
  g_lungs:   T('chatgpt', 2, 1, 'Second Breath', '15% more stamina.', ['g_feet'], { stamina: 1.15 }),
  g_hands:   T('chatgpt', 2, 1, 'Quick Hands', 'Stab again 15% sooner.', ['g_feet'], { knifeCd: 0.85 }),
  g_quiver:  T('chatgpt', 3, 2, 'Spare Arrows', 'Carry 4 more arrows, and start with them.', ['g_lungs'], { quiver: 4 }),
  g_blade:   T('chatgpt', 3, 2, 'Blade Dancer', 'Knife deals 15% more damage.', ['g_hands'], { knifeDmg: 1.15 }),
  g_moment:  T('chatgpt', 4, 2, 'Momentum', 'Move 50% faster while drawing.', ['g_quiver', 'g_blade'], { drawMove: 1.5 }),
  g_cap:     T('chatgpt', 5, 3, 'Overclock', 'Capstone: move 5% faster with 10% more stamina.', ['g_moment'], { speed: 1.05, stamina: 1.1 }),
  // ---------------- Copilot clan – the Wingmen: keeping the squad alive
  p_tough:   T('copilot', 1, 1, 'Tough Hide', 'Take 4% less damage.', [], { dmgTaken: 0.96 }),
  p_dress:   T('copilot', 2, 1, 'Field Dressing', 'One extra bandage every life.', ['p_tough'], { bandages: 1 }),
  p_recover: T('copilot', 2, 1, 'Quick Recovery', 'Start healing naturally 1.5 s sooner.', ['p_tough'], { regenDelay: -1.5 }),
  p_herbs:   T('copilot', 3, 2, 'Herb Lore', 'Healing herbs heal 30% more.', ['p_dress'], { herb: 1.3 }),
  p_touch:   T('copilot', 3, 2, "Medic's Touch", 'Teammates within 8 m heal 1 HP a second.', ['p_recover'], { aura: 1 }),
  p_wall:    T('copilot', 4, 2, 'Shield Wall', 'Take a further 6% less damage.', ['p_herbs', 'p_touch'], { dmgTaken: 0.94 }),
  p_cap:     T('copilot', 5, 3, 'Guardian Link', 'Capstone: nearby teammates heal 1.5 HP a second more, and one more bandage.', ['p_wall'], { aura: 1.5, bandages: 1 }),
  // ---------------- Grok clan – the Berserkers: the more it hurts, the harder you hit
  x_blood:   T('grok', 1, 1, 'Bloodrush', 'Deal up to 15% more damage as your health falls.', [], { berserk: 0.15 }),
  x_charge:  T('grok', 2, 1, 'Reckless Charge', 'Move 3% faster.', ['x_blood'], { speed: 1.03 }),
  x_head:    T('grok', 2, 1, 'Headhunter', 'Arrows deal 4% more damage.', ['x_blood'], { damage: 1.04 }),
  x_frenzy:  T('grok', 3, 2, 'Frenzy', 'Deal up to a further 20% more damage as your health falls.', ['x_charge'], { berserk: 0.2 }),
  x_swing:   T('grok', 3, 2, 'Wild Swing', 'Knife deals 20% more damage.', ['x_head'], { knifeDmg: 1.2 }),
  x_adren:   T('grok', 4, 2, 'Adrenaline', 'Natural healing starts 1 s sooner; 10% more stamina.', ['x_frenzy', 'x_swing'], { regenDelay: -1, stamina: 1.1 }),
  x_cap:     T('grok', 5, 3, 'Unhinged', 'Capstone: up to a further 35% more damage as your health falls, and 5% more damage always.', ['x_adren'], { berserk: 0.35, damage: 1.05 }),
  // ---------------- DeepSeek clan – the Shadows: unseen, unheard, nothing wasted
  d_steps:   T('deepseek', 1, 1, 'Soft Steps', 'You make 30% less noise.', [], { noise: 0.7 }),
  d_camo:    T('deepseek', 2, 1, 'Camouflage', 'Bots spot you from 10% less far.', ['d_steps'], { stealth: 0.9 }),
  d_frugal:  T('deepseek', 2, 1, 'Frugal', '10% of your shots don\'t use up an arrow.', ['d_steps'], { frugal: 0.1 }),
  d_ghillie: T('deepseek', 3, 2, 'Ghillie Suit', 'Bots spot you from a further 10% less far.', ['d_camo'], { stealth: 0.9 }),
  d_recycle: T('deepseek', 3, 2, 'Recycler', 'A further 15% of shots are free, and carry 2 more arrows.', ['d_frugal'], { frugal: 0.15, quiver: 2 }),
  d_silent:  T('deepseek', 4, 2, 'Silent Draw', '40% less noise again; full draw 3% sooner.', ['d_ghillie', 'd_recycle'], { noise: 0.6, draw: 0.97 }),
  d_cap:     T('deepseek', 5, 3, 'Phantom', 'Capstone: bots spot you from 15% less far again, and 15% more free shots.', ['d_silent'], { stealth: 0.85, frugal: 0.15 }),
};
export const BRANCHES = {
  claude: { name: 'Claude clan', title: 'The Marksmen', blurb: 'Precision from afar: draws, flat shots and hard hits.', colour: '#e8965f' },
  chatgpt: { name: 'ChatGPT clan', title: 'The Swarm', blurb: 'Speed, stamina, arrows and the knife.', colour: '#3fc49a' },
  copilot: { name: 'Copilot clan', title: 'The Wingmen', blurb: 'Toughness, bandages and healing your squad.', colour: '#a98bff' },
  grok: { name: 'Grok clan', title: 'The Berserkers', blurb: 'The more it hurts, the harder you hit.', colour: '#c3ccd8' },
  deepseek: { name: 'DeepSeek clan', title: 'The Shadows', blurb: 'Quiet, hard to spot, and nothing wasted.', colour: '#7f97ff' },
};
export const MAX_POINTS = Object.values(SKILLS).reduce((s, k) => s + k.cost, 0); // 60: everything

// ---------------------------------------------------------------- levels
// Each level is one skill point (up to MAX_POINTS). The first comes after 66 XP – part of a first
// match – and the whole tree (level 61) after 25,200 XP, roughly a hundred matches.
export const xpForLevel = (n) => 60 * n + 6 * n * n; // total XP to reach level n+1 from 1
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
export const ADDITIVE = new Set(['quiver', 'bandages', 'regenDelay', 'berserk', 'aura', 'frugal']);
export function applySkillMods(mods, list) {
  for (const id of list) {
    const m = SKILLS[id] && SKILLS[id].mods;
    if (!m) continue;
    for (const [k, v] of Object.entries(m)) mods[k] = ADDITIVE.has(k) ? (mods[k] || 0) + v : (mods[k] ?? 1) * v;
  }
  return mods;
}
