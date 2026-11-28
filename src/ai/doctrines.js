// AI factions: two doctrines with very different ways of fighting. Each adjusts the difficulty's
// numbers and switches behaviours in the squad planner and the bot state machine. Each gives its
// bots a skill-tree build and faction bonuses (traits) layered on top of the skills.
// Claude has the bigger build (20 points to 17) and much better archery; ChatGPT's archers scatter
// their arrows badly but are fast, tough and deadly with the knife. Tuned so that 100 simulated
// battles come out about even (49–51 in two separate runs).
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
    // 20 points: all of Marksman and Survivalist, plus the first two Skirmisher skills
    skills: ['m_draw1', 'm_speed', 'm_draw2', 'm_damage', 'm_cap', 's_tough', 's_medic', 's_regen', 's_herbs', 's_cap', 'k_feet', 'k_lungs'],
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
    // 17 points: all of Skirmisher, the first Marksman skills, and a little Survivalist
    skills: ['k_feet', 'k_lungs', 'k_quiver', 'k_blade', 'k_cap', 'm_draw1', 'm_speed', 'm_draw2', 's_tough', 's_medic', 's_regen'],
    bonuses: [
      { name: 'Overclocked', desc: 'Moves 6% faster.', mods: { speed: 1.06 } },
      { name: 'Blade Rush', desc: 'Knife deals 35% more damage.', mods: { knifeDmg: 1.35 } },
      { name: 'Swarm Armour', desc: 'Takes 18% less damage.', mods: { dmgTaken: 0.82 } },
      { name: 'Spray and Pray', desc: 'Drawback: arrows scatter 40% more.', mods: { spread: 1.4 } },
    ],
  },
};

export const doctrineFor = (id) => DOCTRINES[id] || null;
