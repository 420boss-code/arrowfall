// AI factions: each doctrine adjusts the difficulty's numbers, switches behaviours in the squad
// planner and the bot state machine, gives its bots a skill-tree build and adds faction bonuses
// (traits) on top of the skills.
//
// Claude and ChatGPT are the two great powers, balanced against each other (about 50–50 over 100
// battles). Grok, Copilot and DeepSeek are weaker copies of one of them – looser aim, slower
// reactions and smaller builds – each with a gimmick of its own.
export const DOCTRINES = {
  claude: {
    name: 'Claude',
    motto: 'Patient marksmen: hold the treeline, focus fire, never waste an arrow.',
    colour: 0xd9773f, dark: 0x7a3a1c,
    diff: { aimError: 0.4, reaction: 0.9, aggression: 0.25, leadSkill: 1.2, drawTarget: 1 },
    route: 'forest',        // always work round through the trees; never cross the open field
    cover: 'always',        // every fight starts from cover, crouched
    range: [26, 55],        // keep enemies at this distance: back off if they close in
    draw: 'full',           // only loose at full draw (critical hits)
    focusFire: true,        // the squad shoots at one shared target
    holdTime: 9,            // happy to wait in position
    bandageAt: 75, herbAt: 80, retreatHp: 45,
    knife: { range: 1.6, charge: false },
    crouch: true, sprint: 'rarely',
    // 19 points: the whole Claude clan, Copilot's first four, and two ChatGPT skills
    skills: ['c_draw', 'c_eagle', 'c_calm', 'c_broad', 'c_release', 'c_patient', 'c_cap', 'p_tough', 'p_dress', 'p_recover', 'p_herbs', 'g_feet', 'g_lungs'],
    bonuses: [
      { name: 'Measured Aim', desc: 'Arrows deal 10% more damage and scatter 25% less.', mods: { damage: 1.1, spread: 0.75 } },
      { name: 'Steady Nerves', desc: 'Takes 8% less damage.', mods: { dmgTaken: 0.92 } },
    ],
  },
  chatgpt: {
    name: 'ChatGPT',
    motto: 'Relentless swarm: cross the open ground fast, overwhelm with volume, finish with blades.',
    colour: 0x1fa37a, dark: 0x0d5a42,
    diff: { aimError: 1.9, reaction: 0.55, aggression: 1, leadSkill: 0.65, drawTarget: 0.55 },
    route: 'swarm',         // sprint straight across the field, squads splitting into a pincer
    cover: 'never',         // fight in the open, always on the move
    range: [0, 14],         // close the distance and stay close
    draw: 'quick',          // quick partial draws: many arrows, few crits
    focusFire: false,
    holdTime: 1.5,
    bandageAt: 25, herbAt: 30, retreatHp: 0,
    knife: { range: 2.1, charge: true, chargeRange: 18 },
    crouch: false, sprint: 'always',
    // 17 points: the whole ChatGPT clan, three Claude skills and Copilot's first
    skills: ['g_feet', 'g_lungs', 'g_hands', 'g_quiver', 'g_blade', 'g_moment', 'g_cap', 'c_draw', 'c_eagle', 'c_broad', 'p_tough'],
    bonuses: [
      { name: 'Overclocked', desc: 'Moves 6% faster.', mods: { speed: 1.06 } },
      { name: 'Blade Rush', desc: 'Knife deals 35% more damage.', mods: { knifeDmg: 1.35 } },
      { name: 'Swarm Armour', desc: 'Takes 20% less damage.', mods: { dmgTaken: 0.8 } },
      { name: 'Spray and Pray', desc: 'Drawback: arrows scatter 40% more.', mods: { spread: 1.4 } },
    ],
  },
};

// A weaker copy of a parent doctrine: looser aim, slower reactions, no parent bonuses – then the
// faction's own changes and gimmick on top.
function derive(parentId, own) {
  const p = DOCTRINES[parentId];
  return {
    ...p,
    basedOn: parentId,
    diff: { ...p.diff, aimError: p.diff.aimError * 1.3, reaction: p.diff.reaction * 1.25, leadSkill: p.diff.leadSkill * 0.9 },
    knife: { ...p.knife },
    bonuses: [],
    ...own,
  };
}

DOCTRINES.grok = derive('chatgpt', {
  name: 'Grok',
  motto: 'Unhinged berserkers: a rougher swarm that hits harder the more it bleeds, and never stops to heal.',
  colour: 0xaab4c3, dark: 0x3a4049,
  knife: { range: 2.1, charge: true, chargeRange: 26 }, // charges from much further away
  bandageAt: 0, herbAt: 0,                              // never stops to heal
  // 13 points: the whole Grok clan and Light Feet
  skills: ['x_blood', 'x_charge', 'x_head', 'x_frenzy', 'x_swing', 'x_adren', 'x_cap', 'g_feet'],
  bonuses: [
    { name: 'Gimmick – Rage Engine', desc: 'Deals up to 60% more damage as its health falls.', mods: { berserk: 0.6 } },
    { name: 'No Brakes', desc: 'Drawback: takes 10% more damage.', mods: { dmgTaken: 1.1 } },
  ],
});

DOCTRINES.copilot = derive('chatgpt', {
  name: 'Copilot',
  motto: 'Wingmen: a gentler swarm that flies in tight pairs and patches each other up as it goes.',
  colour: 0x9b7cf6, dark: 0x45307f,
  cohesion: 0.35,                                       // squads stay close together
  knife: { range: 2.1, charge: true, chargeRange: 12 },
  bandageAt: 45, herbAt: 50,
  // 13 points: the whole Copilot clan and Light Feet
  skills: ['p_tough', 'p_dress', 'p_recover', 'p_herbs', 'p_touch', 'p_wall', 'p_cap', 'g_feet'],
  bonuses: [
    { name: 'Gimmick – Wingman Link', desc: 'Teammates within 8 m heal a further 1 HP a second (3.5 in all with its clan skills).', mods: { aura: 1 } },
    { name: 'Autocomplete Aim', desc: 'Drawback: arrows scatter 20% more.', mods: { spread: 1.2 } },
  ],
});

DOCTRINES.deepseek = derive('claude', {
  name: 'DeepSeek',
  motto: 'Shadows: a leaner, cheaper marksman school – hard to spot, hard to hear, and wastes nothing.',
  colour: 0x4f6df5, dark: 0x1e2c78,
  range: [22, 50],        // a little closer than Claude's
  huntAfter: 40,          // goes looking sooner
  // 13 points: the whole DeepSeek clan and Steady Draw
  skills: ['d_steps', 'd_camo', 'd_frugal', 'd_ghillie', 'd_recycle', 'd_silent', 'd_cap', 'c_draw'],
  bonuses: [
    { name: 'Gimmick – Shadow Protocol', desc: 'Bots spot it from 10% less far (about 40% less with its clan skills); it makes half the noise.', mods: { stealth: 0.9, noise: 0.5 } },
    { name: 'Efficient', desc: 'A further 20% of its shots are free.', mods: { frugal: 0.2 } },
    { name: 'Distilled Aim', desc: 'Arrows deal 5% more damage.', mods: { damage: 1.05 } },
    { name: 'Thin Armour', desc: 'Drawback: takes 5% more damage.', mods: { dmgTaken: 1.05 } },
  ],
});

export const FACTION_IDS = ['claude', 'chatgpt', 'grok', 'copilot', 'deepseek'];
export const doctrineFor = (id) => DOCTRINES[id] || null;
