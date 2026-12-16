// The story of Eldermoor: "The Iron Warden". Seven main quests and four side quests, about one to
// two hours in all. Every quest is a list of steps; each step has a type the director knows how to
// run, and dialogue keyed by quest and step.
//
// Step types
//   talk      speak to an NPC (the step's dialogue plays; Accept / Continue)
//   goto      reach a place (spot name or [x, z]) within r metres
//   defeat    beat an encounter (see ENCOUNTERS)
//   collect   pick up the listed items (E beside each glowing marker)
//   light     light the listed braziers (E beside each)
//   targets   hit all five archery targets within the time limit
//   waves     hold a gate against waves (an encounter with several waves)
//   boss      beat the boss encounter
// Rewards: silver, xp, weapon (sword kind), arrows (+ quiver size), bandages (+ per life), allies.

export const PROLOGUE = [
  'Eldermoor, in the summer of the long drought.',
  'Six months ago Lord Varrick, called the Iron Warden, rode out of the north and took Ravenhold Castle. His Grey Cloaks now hold the roads, burn the farms and tax the towns with fire.',
  'In the village of Thornbury lives an archer who has never fired at anything but deer and straw. That is about to change.',
];

export const EPILOGUE = [
  'Ravenhold\'s banners came down at dusk. The Grey Cloaks scattered into the hills, and the Iron Warden\'s greatsword was hung, broken, above the gate of Highmarket.',
  'The roads opened. Holloway Farm was rebuilt by the harvest. Rosa named a stew after you, and Brannoc swore he had always known.',
  'And in Thornbury, Elder Maud tells the children that the dawn came back to Eldermoor on the end of an arrow.',
];

// Encounters: who stands where. units: [role, count]; leader: a named unit; waves for defence.
// home: where they hold (spot name or [x, z]); spawn: where they appear if not at home.
export const ENCOUNTERS = {
  farm_raid:  { home: 'farm', spread: 9, units: [['bandit', 3], ['swordsman', 1]], name: 'Grey Cloak raiders' },
  wolfstooth: { home: 'wolfstooth', spread: 11, units: [['bandit', 4], ['swordsman', 2]], leader: ['captain', 'Ketch One-Ear'], name: 'the Wolfstooth ambush' },
  quarry:     { home: 'quarry', spread: 13, units: [['bandit', 5], ['swordsman', 2]], leader: ['captain', 'Foreman Grall'], name: 'the quarry gang' },
  deserters:  { home: 'watchtower', spread: 12, units: [['bandit', 4], ['swordsman', 2]], leader: ['captain', 'Sergeant Mott'], name: 'the deserters' },
  blackfen:   { home: 'blackfen', spread: 12, units: [['bandit', 6], ['swordsman', 2]], leader: ['champion', 'Black Nell'], name: 'Blackfen Camp' },
  foxden:     { home: 'foxden', spread: 10, units: [['bandit', 4], ['swordsman', 1]], leader: ['champion', 'Grimble the Fox'], name: "the Fox's band" },
  siege: {
    home: 'southGate', spawn: [120, 320], spread: 14, name: 'the Grey Cloak host', allies: [['militia', 6, 'southGate']],
    waves: [[['bandit', 4], ['swordsman', 1]], [['bandit', 4], ['swordsman', 2]], [['bandit', 5], ['swordsman', 2], ['captain', 1]]],
  },
  gate_guards: { home: 'castleGate', spread: 10, units: [['guard', 5], ['guardsword', 3]], name: 'the gate guard', companions: true },
  courtyard:   { home: 'castleYard', spread: 14, units: [['guard', 5], ['guardsword', 3]], leader: ['champion', 'Captain Severn'], name: 'the castle garrison', companions: true },
  warden:      { home: 'keepDoor', spread: 4, units: [], leader: ['boss', 'Lord Varrick, the Iron Warden'], name: 'the Iron Warden', boss: true, companions: true },
};

export const QUESTS = [
  // ------------------------------------------------------------------ main story
  {
    id: 'raid', main: true, title: 'Smoke over Holloway', giver: 'maud',
    summary: 'Grey Cloaks are raiding Holloway Farm, just east of Thornbury.',
    steps: [
      { type: 'talk', npc: 'maud', text: 'Speak to Elder Maud in Thornbury', d: [
        ['maud', 'There you are. Look east – that smoke is Holloway Farm. Grey Cloaks, four of them, helping themselves to Will\'s harvest.'],
        ['maud', 'The Watch won\'t come this far out any more. You\'re the best shot in Thornbury, and the only one who isn\'t eighty.'],
        ['maud', 'Drive them off. Keep to the fences – they\'re poor shots but there are more of them than of you.'],
      ] },
      { type: 'defeat', enc: 'farm_raid', text: 'Drive the raiders off Holloway Farm' },
      { type: 'talk', npc: 'will', text: 'See Farmer Will at the farmhouse', d: [
        ['will', 'You did that? With a hunting bow? I\'d have hidden in the barn till Michaelmas.'],
        ['will', 'Here – a bundle of good arrows I took off one of them. And a clean bandage. Tell the Elder we\'re all right.'],
      ], give: { arrows: 10 } },
      { type: 'talk', npc: 'maud', text: 'Return to Elder Maud', d: [
        ['maud', 'Four Grey Cloaks. I\'ll be telling that one at harvest supper for the rest of my life.'],
        ['maud', 'But they\'ll be back, and with more. Someone has to go to Highmarket and make the Watch listen.'],
      ] },
    ],
    reward: { silver: 50, xp: 150 },
  },
  {
    id: 'road', main: true, title: 'The Road to Highmarket', giver: 'maud', after: ['raid'],
    summary: 'Take word to Captain Hale of the Highmarket Watch. The road runs past Wolfstooth Crossing.',
    steps: [
      { type: 'talk', npc: 'maud', text: 'Speak to Elder Maud', d: [
        ['maud', 'Follow the road north-east to Highmarket and ask for Captain Hale at the south gate. He owes me a favour, and a goat.'],
        ['maud', 'Mind Wolfstooth Crossing. Travellers stopped coming back from it in the spring.'],
      ] },
      { type: 'goto', at: 'wolfstooth', r: 40, text: 'Follow the road to Wolfstooth Crossing' },
      { type: 'defeat', enc: 'wolfstooth', text: 'Survive the ambush at Wolfstooth Crossing' },
      { type: 'goto', at: 'southGate', r: 14, text: 'Reach Highmarket\'s south gate' },
      { type: 'talk', npc: 'hale', text: 'Speak to Captain Hale', d: [
        ['hale', 'Thornbury? You came through Wolfstooth? Alone? … And you\'re still standing.'],
        ['hale', 'I\'ve twelve men to hold a town of two thousand, and Varrick knows it. Every week the Grey Cloaks bleed us a little more.'],
        ['hale', 'If you can shoot like that, I can use you. But you\'ll want more than a skinning knife when they get close.'],
      ] },
    ],
    reward: { silver: 60, xp: 200 },
  },
  {
    id: 'steel', main: true, title: 'Steel for the Archer', giver: 'hale', after: ['road'],
    summary: 'Brannoc the smith will forge you a sword – if someone brings him iron ore from the Old Quarry.',
    steps: [
      { type: 'talk', npc: 'brannoc', text: 'Find Brannoc at the smithy', d: [
        ['brannoc', 'Hale sent you? Then you want a sword, and I want ore. The Grey Cloaks took the Old Quarry east of town and my forge has been cold a month.'],
        ['brannoc', 'Bring me three crates of ore and I\'ll make you something better than that letter-opener.'],
      ] },
      { type: 'goto', at: 'quarry', r: 50, text: 'Travel east to the Old Quarry' },
      { type: 'defeat', enc: 'quarry', text: 'Clear the quarry gang' },
      { type: 'collect', items: ['oreA', 'oreB', 'oreC'], item: 'crate of iron ore', text: 'Gather three crates of ore' },
      { type: 'talk', npc: 'brannoc', text: 'Bring the ore to Brannoc', d: [
        ['brannoc', 'Good, honest ore. Give me a moment … and a moment more …'],
        ['brannoc', 'There. Iron, balanced for one hand, so you can keep your bow on your back. Press F and mean it.'],
      ] },
    ],
    reward: { xp: 250, weapon: 'iron' },
  },
  {
    id: 'tower', main: true, title: 'Silence at the Watchtower', giver: 'hale', after: ['steel'],
    summary: 'Hale\'s scouts at the North Watchtower stopped reporting three days ago.',
    steps: [
      { type: 'talk', npc: 'hale', text: 'Report to Captain Hale', d: [
        ['hale', 'A sword suits you. Now I need it. My scouts at the North Watchtower stopped sending word three days ago.'],
        ['hale', 'Take the north road. If they\'re dead, find out why. If they ran, find out where.'],
      ] },
      { type: 'goto', at: 'watchtower', r: 45, text: 'Go north to the watchtower' },
      { type: 'defeat', enc: 'deserters', text: 'Defeat the deserters at the tower' },
      { type: 'collect', items: ['scoutLetter'], item: 'scout\'s letter', text: 'Search the camp for the scouts\' report' },
      { type: 'talk', npc: 'hale', text: 'Bring the letter to Captain Hale', d: [
        ['hale', '"Varrick musters at Ravenhold. Two hundred. He means to take Highmarket before the harvest." … And this, at the bottom.'],
        ['hale', '"The hermit at the old shrine still keeps the hilt of Dawnbringer." Dawnbringer. The blade that broke the last tyrant of Eldermoor.'],
        ['hale', 'Take my own sword – it\'s better steel than Brannoc\'s first try, don\'t tell him – and go and see that hermit.'],
      ] },
    ],
    reward: { silver: 80, xp: 250, weapon: 'steel' },
  },
  {
    id: 'dawn', main: true, title: 'The Blade of the Dawn', giver: 'hale', after: ['tower'],
    summary: 'Find Osric the hermit at the Shrine of the Dawn, far to the north-west.',
    steps: [
      { type: 'goto', at: 'shrine', r: 40, text: 'Find the Shrine of the Dawn (west road, then north)' },
      { type: 'talk', npc: 'osric', text: 'Speak to Osric the hermit', d: [
        ['osric', 'Dawnbringer? Hah. I keep the hilt. The blade lies in three shards, and the Grey Cloaks of Blackfen dug two of them up last winter.'],
        ['osric', 'First light the three braziers round the stones. The shrine will remember what the blade was. Then fetch the shards back from Blackfen.'],
      ] },
      { type: 'light', items: [0, 1, 2], text: 'Light the three braziers round the stone circle' },
      { type: 'goto', at: 'blackfen', r: 55, text: 'Travel to Blackfen Camp, south-west' },
      { type: 'defeat', enc: 'blackfen', text: 'Defeat Black Nell and her camp' },
      { type: 'collect', items: ['shards'], item: 'shards of Dawnbringer', text: 'Recover the shards of Dawnbringer' },
      { type: 'talk', npc: 'osric', text: 'Return the shards to Osric', d: [
        ['osric', 'The stones remember. Feel that? The shards are warm.'],
        ['osric', 'Take them and the hilt to your smith. Only a forge that has never been fed a stolen coal can mend it – I imagine his is the only one left.'],
      ] },
      { type: 'talk', npc: 'brannoc', text: 'Bring the shards and hilt to Brannoc', d: [
        ['brannoc', 'Dawnbringer. My grandfather used to tell me … never mind what he told me. Stand back.'],
        ['brannoc', 'It\'s whole. It\'s glowing. I don\'t know why it\'s glowing. Please take it out of my smithy.'],
      ] },
    ],
    reward: { xp: 400, weapon: 'dawnbringer', bandages: 1 },
  },
  {
    id: 'siege', main: true, title: 'The Siege of Highmarket', giver: 'hale', after: ['dawn'],
    summary: 'Varrick\'s host is marching on Highmarket. Hold the south gate.',
    steps: [
      { type: 'talk', npc: 'hale', text: 'Speak to Captain Hale', d: [
        ['hale', 'They\'re coming. Smoke on the south road, three columns of it. Varrick wants this town before the harvest is in.'],
        ['hale', 'I\'ve six militiamen with bows at the gate. You and that sword of light are the rest of the plan. Hold the south gate.'],
      ] },
      { type: 'waves', enc: 'siege', text: 'Hold the south gate' },
      { type: 'talk', npc: 'hale', text: 'Speak to Captain Hale', d: [
        ['hale', 'They broke! They actually broke! Three waves, and the gate never opened.'],
        ['hale', 'Now we end it. Gather at the foot of Ravenhold\'s hill. The militia march with you.'],
      ] },
    ],
    reward: { silver: 120, xp: 400 },
  },
  {
    id: 'ravenhold', main: true, title: 'The Iron Warden', giver: 'hale', after: ['siege'],
    summary: 'Storm Ravenhold Castle, north of Highmarket, and face Lord Varrick.',
    steps: [
      { type: 'goto', at: 'castleHill', r: 22, text: 'Meet the militia below Ravenhold (north road)', companions: 6 },
      { type: 'defeat', enc: 'gate_guards', text: 'Take the castle gate' },
      { type: 'defeat', enc: 'courtyard', text: 'Clear the courtyard' },
      { type: 'boss', enc: 'warden', text: 'Defeat Lord Varrick, the Iron Warden' },
      { type: 'goto', at: 'castleYard', r: 18, text: 'Raise Highmarket\'s banner in the courtyard', end: true },
    ],
    reward: { silver: 300, xp: 800 },
  },

  // ------------------------------------------------------------------ side quests
  {
    id: 'range', side: true, title: 'The Huntress\'s Challenge', giver: 'tamsin', repeatable: true,
    summary: 'Tamsin bets you can\'t hit all five targets on her range in 45 seconds.',
    steps: [
      { type: 'talk', npc: 'tamsin', text: 'Speak to Tamsin at the hunter\'s lodge', d: [
        ['tamsin', 'You\'re the one who saw off the raiders? Prove it. Five targets, forty-five seconds, from behind the line.'],
        ['tamsin', 'Hit them all and I\'ll give you my spare quiver. Miss, and you buy the ale.'],
      ] },
      { type: 'targets', time: 45, text: 'Hit all five targets', at: 'range' },
      { type: 'talk', npc: 'tamsin', text: 'Collect your prize from Tamsin', d: [
        ['tamsin', 'Well. I\'ll be needing a new bet. Here – my spare quiver. It holds more than yours ever did.'],
      ] },
    ],
    reward: { xp: 150, arrows: 8 },
  },
  {
    id: 'cider', side: true, title: 'A Barrel for the Crooked Arrow', giver: 'rosa', after: ['road'],
    summary: 'Rosa\'s inn has run dry. Thornbury\'s cider is the best in Eldermoor.',
    steps: [
      { type: 'talk', npc: 'rosa', text: 'Speak to Rosa at the Crooked Arrow', d: [
        ['rosa', 'You\'re from Thornbury? Then you know their cider. My last barrel went to the Grey Cloaks as "tax".'],
        ['rosa', 'Fetch me a barrel from Holloway Farm and you\'ll eat here free till the war\'s over.'],
      ] },
      { type: 'collect', items: ['cider'], item: 'barrel of cider', text: 'Collect a barrel of cider from Holloway Farm' },
      { type: 'talk', npc: 'rosa', text: 'Bring the cider to Rosa', d: [
        ['rosa', 'Oh, that smell. Sit down, sit down. There\'s stew. You\'ll carry one more bandage out of here than you came in with, mark me.'],
      ] },
    ],
    reward: { silver: 60, xp: 120, bandages: 1 },
  },
  {
    id: 'brooch', side: true, title: 'Mira\'s Brooch', giver: 'mira', after: ['road'],
    summary: 'Mira lost her mother\'s brooch on the shore of Mirrormere.',
    steps: [
      { type: 'talk', npc: 'mira', text: 'Speak to Mira in the market square', d: [
        ['mira', 'I dropped my mother\'s brooch by Mirrormere – the far, western shore – when the Grey Cloaks chased us off. I can\'t go back there.'],
        ['mira', 'It\'s silver, with a blue stone. Please. It\'s all I have of her.'],
      ] },
      { type: 'collect', items: ['brooch'], item: 'silver brooch', text: 'Find the brooch on Mirrormere\'s western shore' },
      { type: 'talk', npc: 'mira', text: 'Return the brooch to Mira', d: [
        ['mira', 'You found it. You actually found it. Thank you – take this, it\'s not much, but it\'s honest.'],
      ] },
    ],
    reward: { silver: 70, xp: 150 },
  },
  {
    id: 'fox', side: true, title: 'Wanted: Grimble the Fox', giver: 'guardN', after: ['steel'],
    summary: 'The Watch has a bounty on Grimble the Fox, who robs the road east of Ravenhold.',
    steps: [
      { type: 'talk', npc: 'guardN', text: 'Speak to Watchman Corin at the north gate', d: [
        ['guardN', 'Bounty\'s up: Grimble the Fox. Robs anyone on the east track past the castle, laughs while he does it.'],
        ['guardN', 'His den\'s out east, past the castle hill. A hundred and fifty silver says you can wipe the grin off.'],
      ] },
      { type: 'defeat', enc: 'foxden', text: 'Defeat Grimble the Fox at his den' },
      { type: 'talk', npc: 'guardN', text: 'Claim the bounty from Watchman Corin', d: [
        ['guardN', 'Grimble? Done for? I\'ll drink to that, after my shift. Here\'s your silver.'],
      ] },
    ],
    reward: { silver: 150, xp: 300 },
  },
];

// Where the collectable items lie (spot names from scenery.js, or [x, z]).
export const ITEMS = {
  oreA: 'oreA', oreB: 'oreB', oreC: 'oreC', scoutLetter: 'scoutLetter', shards: [-516, -164], cider: [-321, 459], brooch: 'brooch', // the cider waits by the barn door
};

// One-liners for townsfolk with no quest to give.
export const BARKS = {
  baker: ['Fresh bread! Well, Tuesday\'s bread.', 'They took my flour and left the weevils.', 'If you see Varrick, ask him who\'s paying for my ovens.'],
  boy: ['Are you going to fight the Iron Warden? Can I come?', 'Mum says I\'m not allowed past the well.', 'I can shoot a pinecone at twenty paces!'],
  priest: ['The bell hasn\'t rung since spring. Perhaps soon.', 'Go with the light, archer.', 'The old stories say Dawnbringer chooses its bearer. I suspect it just chooses whoever is holding it.'],
  guardN: ['North gate, all quiet.', 'Mind the road past the watchtower.', 'Captain Hale\'s at the south gate.'],
  maud: ['Thornbury will be here when you come back.', 'Mind your feet and your fletching.'],
  will: ['The barn\'s still standing, thanks to you.', 'Best cider in Eldermoor, this.'],
  tamsin: ['Wind\'s from the west today.', 'Draw till it shakes, then a breath more.'],
  hale: ['Watch the walls.', 'Twelve men. Thirteen, counting you.'],
  brannoc: ['Hot work. Mind the anvil.', 'A blade\'s only as good as the arm behind it.'],
  rosa: ['Stew\'s on.', 'Mind the third step, it bites.'],
  mira: ['The market\'s half empty. Everyone\'s scared.', 'Thank you, again.'],
  osric: ['The stones are patient. I am less so.', 'Dawn comes. It always does.'],
};
