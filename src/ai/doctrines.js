// AI factions: two doctrines with very different ways of fighting. Each adjusts the difficulty's
// numbers and switches behaviours in the squad planner and the bot state machine, and each gives
// its bots a skill-tree build with the same number of points (15), so neither wins on stats alone.
export const DOCTRINES = {
  claude: {
    name: 'Claude',
    motto: 'Patient marksmen: hold the treeline, focus fire, never waste an arrow.',
    colour: 0xd9773f, dark: 0x7a3a1c,
    diff: { aimError: 0.5, reaction: 1.0, aggression: 0.25, leadSkill: 1.15, drawTarget: 1 },
    route: 'forest',        // always work round through the trees; never cross the open field
    cover: 'always',        // every fight starts from cover, crouched
    range: [26, 55],        // keep enemies at this distance: back off if they close in
    draw: 'full',           // only loose at full draw (critical hits)
    focusFire: true,        // the squad shoots at one shared target
    holdTime: 9,            // happy to wait in position
    bandageAt: 75, herbAt: 80, retreatHp: 45,
    knife: { range: 1.6, charge: false },
    crouch: true, sprint: 'rarely',
    skills: ['m_draw1', 'm_speed', 'm_draw2', 'm_damage', 'm_cap', 's_tough', 's_medic', 's_regen', 's_herbs'],
  },
  chatgpt: {
    name: 'ChatGPT',
    motto: 'Relentless swarm: cross the open ground fast, overwhelm with volume, finish with blades.',
    colour: 0x1fa37a, dark: 0x0d5a42,
    diff: { aimError: 1.35, reaction: 0.55, aggression: 1, leadSkill: 0.8, drawTarget: 0.55 },
    route: 'swarm',         // sprint straight across the field, squads splitting into a pincer
    cover: 'never',         // fight in the open, always on the move
    range: [0, 14],         // close the distance and stay close
    draw: 'quick',          // quick partial draws: many arrows, few crits
    focusFire: false,
    holdTime: 1.5,
    bandageAt: 25, herbAt: 30, retreatHp: 0,
    knife: { range: 2.1, charge: true, chargeRange: 18 },
    crouch: false, sprint: 'always',
    skills: ['k_feet', 'k_lungs', 'k_quiver', 'k_blade', 'k_cap', 'm_draw1', 'm_speed', 'm_draw2', 's_tough', 's_medic'],
  },
};

// Spend the same budget for both factions; the lists above already cost 15 points each.
export const doctrineFor = (id) => DOCTRINES[id] || null;
