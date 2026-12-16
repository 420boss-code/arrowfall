# Arrowfall

A bow-and-arrow battle in the browser (20 v 20, 10 v 10, 5 v 5, free-for-all or any size you like), built with Three.js and Vite, with public online servers. There are no asset files: models are low-poly and generated in code, animation is procedural and every sound comes from the Web Audio API.

## The front page

The site opens as **Numberwell**, a working maths helper:
- **A step-by-step solver** for sums (with exact fractions, powers, roots, percentages such as "15% of 80", π and trigonometry in degrees) and for **linear equations** such as 3(x − 2) = 2x + 5. Equations are solved the way you would on paper, ending with a check.
- **Quick practice:** seven topics, including equations, with a streak and a count of questions answered today.
- **Printable worksheets:** pick a topic and a length. Each sheet has a name and date line, and its answer key prints on a separate page.
- **Interactive resources** on sets, pi, trigonometry, angles, statistics (mean, median, mode, range), Pythagoras and ratio.
- **Twelve revision notes**, a times-table grid, and About, Help and Privacy pages in the footer.

Type **1+1** and press Solve (spaces and a trailing "=" are fine). The answer, 2, appears like any other sum. A moment later a **class sign-in** card opens, asking for a "student code" (the player code). The page source contains no trace of the game: its markup, code, Three.js and models are a separate download, sent only after sign-in. The tab title stays the same.

### Staying signed in

The sign-in card has **Keep me signed in on this device**, ticked by default. With it ticked, the login lasts 90 days and renews itself as it is used, so typing 1+1 goes straight into the game without the code. Unticked, the login ends when the browser closes (or after 12 hours). Guest logins last a day. Logins are signed tokens rather than server memory, so they survive Render's restarts and sleeps. **Log out** in the game's start menu ends a login straight away. Revoking a code or banning a player still takes effect immediately.

## Running it

```bash
npm install && npm run dev
```

This starts two things side by side: the game server on port 8787 and the Vite dev server. Open the URL Vite prints (normally http://localhost:5173). Vite forwards `/api` and `/ws` to the game server.

Click the game window to capture the mouse. Press Esc for the menu.

## Meshy prop models

The knife and the quiver come from Meshy too: `public/models/props/knife.glb` and `quiver.glb`, made with `scripts/meshy-props.mjs` (untextured meshes at 5 credits each; the game paints them itself – steel, brass and a wrapped handle for the knife, leather with dark bands for the quiver, which also gets a few fletched arrows standing out of it). If either file is missing, built-in shapes are used.

```bash
MESHY_API_KEY=your-key node scripts/meshy-props.mjs --yes
```

## Meshy tree models

The game can use AI-generated tree models from [Meshy](https://www.meshy.ai) instead of its built-in trees. Put GLB files in `public/models/trees/` (`pine_1.glb`, `broadleaf_1.glb`, `bush_1.glb` and so on) and they replace the matching built-in trees and bushes. Anything missing keeps the built-in version.

**Included models.** `public/models/trees/` holds a low-poly pine converted from the owner's own `PineTree1.blend` with Blender, plus a Meshy oak and grass clump (see `CREDITS.md` there for the details). Every bush is [Bush](https://poly.pizza/m/d6STyhH76Qe) by [Jarlan Perez](https://poly.pizza/u/Jarlan%20Perez) [CC-BY] via Poly Pizza; press **E** beside one in the game to see this credit (Esc frees the mouse to click its links). Arrows on the ground take priority: E picks those up first. The pine is kept whole (its own cap, `modelMaxTrisPine`, is 1,500 triangles); other tree models are simplified to 800. The Meshy grass is scattered through the built-in grass rather than replacing it, so the field stays dense.

**Generating more.** Creating a Meshy API key needs a paid Meshy plan. In a cloud session where the key is injected by a network proxy, run the script with `NODE_USE_ENV_PROXY=1` so Node's `fetch` uses the proxy. Each model costs about 30 credits (20 for the mesh, 10 for the texture). Run the script on your own machine; it shows the plan and cost and spends nothing until you add `--yes`:

```bash
MESHY_API_KEY=your-key npm run meshy
```

```bash
MESHY_API_KEY=your-key npm run meshy -- --yes
```

Options: `--only pine,broadleaf,bush`, `--variants 2` (default: 2 of each kind, about 180 credits) and `--polycount 1000`. The script saves the models, updates `manifest.json`, and records each prompt and task ID in `CREDITS.md`. The key is read from the environment and never written to disk. You can also make trees in Meshy's web app and export them as GLB with the same names.

**How the game uses them.** Each model is:

- rebased so its trunk sits at the origin, and scaled to the tree it replaces;
- simplified to at most 800 triangles (300 for bushes), with a coarser version at about a fifth of that for distance;
- given a cheap material that sways in the wind;
- shadowed using the coarse version.

Thousands of trees are drawn at once, so these limits matter; they're in `config.js` under `forest`. Check Meshy's terms for how you may use and must credit the models.

## Hosting it on more sites

There are two editions, and both are built from this repository.

### Full online edition (any host that runs a Dockerfile)

The `Dockerfile` packs everything: the maths site, sign-in, servers, parties, friends and the marketplace. It works on any host that builds from a Dockerfile, for example Koyeb, Northflank, Fly.io, Railway, Render or SnapDeploy. On the host:
1. Create a new web service from this GitHub repository and choose **Dockerfile** as the build method.
2. Set the environment variables `ADMIN_PASSWORD` and `CODE_SECRET`. Use the **same** `CODE_SECRET` as your other copies and every player code works on all of them.
3. The port is whatever the host sets in `PORT` (8080 otherwise). The container already sets `TRUST_PROXY=1`, which is right behind these hosts' proxies.

Each copy is its own server: players on one site don't see the rooms on another. Free plans change often. Check each host's pricing page, since some ask for a card even on free tiers, and most put idle free services to sleep.

### Offline edition (any static host)

```bash
npm run build:static
```

This makes `dist-static/` and `arrowfall-offline.zip`. It needs no server. Typing 1+1 opens the game straight away, with play against bots, the marketplace and settings. Online play, friends, sign-in and the admin panel are hidden, because they need the server. All paths are relative, so it runs from any folder:
- **itch.io:** make a new project, choose **HTML** as the kind, upload `arrowfall-offline.zip`, and tick "This file will be played in the browser".
- **Netlify Drop**, **Cloudflare Pages**, **Vercel**, **GitHub Pages** or **Neocities:** upload the contents of `dist-static/` (or the zip, where the site accepts one).



The maths page is public. Typing **1+1** asks for a code, and the server sends nothing else (the game itself, the tree models, the server list and multiplayer) without a login.

- **Players** each have their own 8-digit **player code**: 3 digits of player number (001–999) and a 5-digit check, e.g. `007 70397`. Codes are calculated from the secret `CODE_SECRET` rather than stored, so they keep working on hosts whose disk is wiped on restart. The same number always gives the same code; changing `CODE_SECRET` changes every code.
- **Anyone can make their own code:** the login card has a **New here? Get your own code** button. Self-made codes are 11 digits (a 6-digit player number plus the 5-digit check, e.g. `473040 71934`), and the new player is logged straight in. Each address can make 3 codes an hour, with at most 60 an hour overall. While the server runs, every number is different. After a restart, a repeat is very unlikely but possible, because nothing is stored. The admin can switch sign-up off in the admin panel; setting `ALLOW_SIGNUP=0` keeps it closed at every start.
- **Email accounts:** the student code stays the main way in, but the sign-in card also has **Sign in with email instead**. **Create one with email** makes an account from an email address and a password (8 characters or more), with no confirmation email, and signs you straight in.
  - Each account gets its own player number, so friends, invites, bans and revoking work as for codes.
  - Each account also gets a student code, shown once at sign-up as a way back in if you forget the password. The admin can also set a new password from the admin panel, where accounts are listed with their emails partly hidden.
  - Sign-up shares the self sign-up switch and limits; sign-in shares the wrong-guess lockout.
  - **Where accounts are kept:** with `DATABASE_URL` set to a PostgreSQL database (for example a free Neon or Supabase database), they're kept there and survive restarts. Without it, they're saved in `data/auth.json`, which **Render's free tier wipes whenever the service restarts or sleeps**. So on Render, connect a database before relying on email accounts.
- **Guests** can choose **Continue without a code** on the sign-in card. A guest gets a one-day session with no player number: they can play offline, join public servers and join parties by code, but cannot start servers or parties, or use friends. Each address can start 10 guest sessions an hour, with at most 300 an hour overall. Guest play starts switched on; setting `ALLOW_GUESTS=0` keeps it off at every start.
- **The admin** logs in with the admin password: a 5-letter word and 2 digits, e.g. `otter58`. This adds an **Admin panel** to the start and pause menus, where the admin can:
  - **Create player codes:** pick a number (the next free one is suggested) and an optional name, then hand the code to that player.
  - **Revoke or restore a code:** revoking logs that player out at once.
  - **See who's online,** with their player numbers, and kick or ban them. A ban revokes only that player's code. Banning a guest blocks guest logins from their address, but leaves anyone there with their own code alone (useful on a shared school or office network).
  - **Switch guest play on or off.** Switching it off logs every guest out at once.
  - **Change the admin password** (until the next restart; set `ADMIN_PASSWORD` to change it for good).
  - **Create and delete factions:** each has a name, a tag of up to 5 letters, and a colour. The tag appears before members' names and members are put on the same team.

**Security:** passwords are stored only as salted scrypt hashes, logins are HMAC-signed tokens in an HttpOnly cookie (90 days with "Keep me signed in", otherwise until the browser closes), and after 5 wrong attempts an address is locked out for 1 minute, growing to 10 minutes with repeated failures. The admin password format is short, so the lockout matters: keep it private.

**Settings (environment variables):**

| Variable | What it does |
| --- | --- |
| `ADMIN_PASSWORD` | The admin password (5 letters + 2 digits) |
| `CODE_SECRET` | Long random secret that player codes are calculated from. Keep it private. |
| `REVOKED_PLAYERS` | Optional: player numbers blocked for good, e.g. `7,12` |
| `ALLOW_SIGNUP` | `0` closes self sign-up at every start; otherwise it starts open |
| `ALLOW_GUESTS` | `0` switches guest play off at every start; otherwise it starts on |
| `DATABASE_URL` | Optional: a PostgreSQL connection string; email accounts are kept there so they survive restarts |
| `DATA_DIR` | Optional: where admin-panel changes are saved |

Changes made in the admin panel (names, revocations, factions, admin password) are saved to `data/auth.json`, which Render's free tier wipes on every restart. Player codes themselves are never lost. For a block that must survive restarts, add the number to `REVOKED_PLAYERS`.

## Story mode: Eldermoor

**📖 Story mode** on the start menu opens a single-player story of one to two hours, **The Iron Warden**, set in Eldermoor: a land 1.5 km across, 25 times the area of a battle map. It saves in this browser, so you can stop and carry on later (Continue), or start again (New story).

**The land** (`src/story/world.js`, `scenery.js`). Most of it is the battle maps' forest, grown over the whole land from the same recipe: 78,000 trees and 49,000 bushes. Through it run dirt roads, and along them:

- **Thornbury**, your village: thatched cottages round a green with a maypole and a well, the elder's longhouse, and **Holloway Farm** with fenced crop fields, a barn, hay bales and a windmill whose sails turn.
- **Highmarket**, a walled town: an octagon of crenellated walls with corner towers and four gatehouses you walk under, a cobbled market square with stalls, lamps and a well, the Crooked Arrow inn, a smithy with a glowing forge, a chapel with a bell tower, barracks and streets of timber-framed houses.
- **Ravenhold Castle** on a 24 m hill: curtain walls with towers and crimson banners, a gatehouse with a raised portcullis, and a keep.
- Bandit camps (**Wolfstooth Crossing**, **Blackfen**, the **Fox's Den**), the **Old Quarry**, the ruined **North Watchtower**, the **Shrine of the Dawn** (a stone circle on a knoll, with a hermit's hut), the lake **Mirrormere** with a jetty and boat, and the **hunter's lodge** with an archery range. Mountains ring the edge.

Buildings and walls block movement, arrows and sight like everything else (a new box obstacle in `Forest.js`). The ground is a painted colour map, with roads, cobbles, crop rows and the lake bed, under the usual blocky speckle. Forest chunks out of sight range are skipped, and the haze is tuned so you never see them pop in, so the big land draws about as much as a battle map.

**The story** (`src/story/quests.js`). Lord Varrick, the Iron Warden, has taken Ravenhold, and his Grey Cloaks hold the roads. Seven main quests take you from driving raiders off Holloway Farm, through an ambush on the road to Highmarket, the Old Quarry, the deserters at the watchtower, the hermit Osric and the shards of the legendary blade **Dawnbringer**, to holding Highmarket's south gate against three waves with the militia, and storming Ravenhold with them to face Varrick in the yard. Four side quests: Tamsin's archery challenge (five targets in 45 seconds; you win a bigger quiver), a barrel of cider for the inn (one more bandage per life), Mira's lost brooch, and a bounty on Grimble the Fox.

**Swords** (`src/story/weapons.js`). You start with your knife (F). Quests give you an **iron sword**, then a **steel sword**, then **Dawnbringer**, which glows. Each has more damage, longer reach and a wider swing; in first person a sword sweeps across the screen instead of stabbing. Enemy swordsmen charge with blades of their own, and Varrick has a greatsword.

**People and fights** (`src/story/StoryDirector.js`, `npcs.js`). Twelve people stand at their posts, turn to face you and wave when they have work for you (a gold **!** or **?** over their heads). Press **E** to talk, pick things up and light braziers. Bandits, castle guards and the boss are borrowed from the game's pool of bots and ordered to guard their camp: they shoot, charge with swords, take cover and won't chase you across the map. The militia fight beside you at the gate and follow you into Ravenhold. Captains and champions are tougher, and Varrick calls for guards at half health. If you fall, you wake at the last village or town you passed. Settlements refill your quiver.

**Finding your way.** The tracker shows the quest, the objective and how far it is; a gold diamond marks the objective on screen and on the minimap. **M** opens a map of the whole land, **J** the journal, and **T** switches the tracked quest. Quest rewards add silver for the marketplace and XP for the skill tree.

## Maps

Pick a map on the start menu (or when you create an online server). Under the map buttons, a line spells out the map's six settings. Your choice for bot battles is remembered in this browser.

Every map is a recipe of six settings (`src/world/maps.js`):

| Setting | What it changes |
|---|---|
| **Season** | Summer, autumn, winter or spring: ground and grass colours, flowers, the sun's colour and height, the sky and haze. In autumn the broadleaf trees, bushes and ferns turn red, orange and gold, tree by tree; in spring about two in five broadleaf trees blossom pink; in winter snow settles on top of everything. Pines stay green. |
| **Trees** | How full the forest is, in per cent (82% is the original dense wood) |
| **Decoration** | The map's own props, built in code in the blocky style (`src/world/decorations.js`). The solid ones block movement and arrows, so they work as cover, and they show on the minimap. |
| **Clearing** | Radius of the open field in the middle, in metres (0 means the wood runs straight through) |
| **Hills** | How far the forest floor rises and falls, in metres |
| **Weather** | Clear, snow, rain, falling leaves or fog: particles, cloud cover, haze and light |

| Map | Season | Trees | Decoration | Clearing | Hills | Weather |
|---|---|---|---|---|---|---|
| 🌲 **Greenwood** | Summer | 82% (3,208) | Rocks and fallen logs | 40 m | 2.2 m, gentle | Clear |
| 🎄 **Christmas Wood** | Winter dusk | 42% (1,753) | 46 snowmen; fairy lights and gold stars on the trees; candy-cane knives | None | 2.2 m, gentle | Snowfall |
| 🍂 **Ember Hollow** | Autumn, golden afternoon | 60% (2,440) | 38 hay bales and 8 scarecrows (cover), 221 pumpkins and 41 glowing jack-o'-lanterns | 30 m | 4.5 m, rolling | Falling leaves |
| 🌸 **Blossom Vale** | Spring | 35% (1,223) | A stone circle of 12 standing stones round an altar in the meadow, and 22 lone standing stones in the wood | 58 m, wide | 1.2 m, flat | Rain |
| ⛰️ **Misty Highlands** | Summer | 55% (2,250) | 30 ruined walls and 6 crumbling towers (cover), and 16 campfires with flickering flames | 22 m, small | 9 m, steep (the floor spans about 24 m from lowest to highest) | Fog |

The glowing parts (Christmas lights, jack-o'-lanterns, flames) are brighter than white, so on Medium graphics and above they bloom, and they flicker or twinkle on their own. Rain falls as thin streaks under heavy grey cloud; fog shortens how far you can see, which makes the highlands a game of ambushes; leaves drift and flutter down in autumn colours.

Online, one always-on public server, **Frostholm**, runs Christmas Wood. The server list tags every non-Greenwood room with its map. The server and every player build the map from the same seed, so herbs, props and cover line up for everyone.

How it works: `mapProfile()` turns a recipe into settings for the terrain and forest, plus one look made by merging the season's and the weather's (sky, haze, light, colour grade, glow). `Game.setMap()` rebuilds the terrain, forest, props, herbs and minimap between matches; the server runs many rooms at once, so the shared config is never changed. The season reaches the trees through three switches in the shared foliage shader (`uSnow`, `uAutumn`, `uBlossom`); weather particles live in `src/world/weather.js`. A new map is one entry in `MAPS`.

## Unity version (starter)

`unity/` holds a starter Unity 6 (URP) project. It is a first-person archery range on the real Greenwood map, grown from the same seed (the same 3,208 trees and 1,917 bushes), with the same Minecraft-style bow, training dummies and post-processing. It isn't the full game: there are no bots or online play yet. See [`unity/README.md`](unity/README.md) for the steps to open it in Unity Hub.

## Match sizes

The start menu and the party menu both offer **Free-for-all, 5 v 5, 10 v 10, 20 v 20 or Custom**.

- **Teams** can be any size from 1 to 20 a side, and need not be even (3 v 7 is fine). Unused places simply aren't in the match.
- **Free-for-all** takes 2 to 40 archers, each in their own colour, spread round a ring at the edge of the clearing. There are no teammates: the minimap shows only rivals within earshot, and every hit counts. It is a single round won by the last archer standing, or by whoever has the most kills when time runs out. King of the Field needs teams, so it is greyed out for free-for-all.
- **Round length** scales with the number of archers: 4 minutes for up to 10, 6 minutes for up to 20, and 8 minutes above that. In small games bots go hunting after 40 seconds of quiet, and standing near your own spawn slowly refills your quiver, so small matches don't stall.

## Online play

From the game's start menu choose **Play online – servers and parties**:

- **Public servers:** three always-on 20 v 20 rooms (Greenwood – Team Deathmatch; Hollow Oak – King of the Field; Blackthorn – Hard bots with friendly fire). They sleep while empty and start a fresh match when the first player arrives. The list shows each server's layout and how many people are in it.
- **Parties:** under **Start a game**, leave "Who can join" on **Party**, pick the match size, mode, bot difficulty and friendly fire, and choose **Create party**. You get a five-letter **party code** to send to friends; they enter it under **Join a party**. The code also shows in the Esc menu while you play. Parties are never listed publicly. Choose **Public** instead to make a listed server. Empty player-made games close after two minutes.
- **Bots:** with **Fill empty places with bots** ticked, bots take every place a human isn't in, so the match is always full. Joining takes over a living bot; leaving hands the archer back. Untick it for people only: the match waits until there is someone on each side (or two people in a free-for-all) and grows as friends arrive.

## Marketplace

**Marketplace** on the start menu sells six items each week. The stock changes every Monday at 00:00 UTC, is the same for everyone (it is picked by a generator seeded with the week number), and one item each week is a 30% deal. There are 35 items in all, so things come back round in later weeks.

- **Cosmetics**, seen by everyone, online too: bow finishes, hood colours, knife finishes, arrow trails (sparkles behind every arrow you shoot) and kill effects (the colour of the burst when you take someone down). Common 150, rare 300, epic 500 silver.
- **Perks**: one equipped at a time, 500–900 silver:
  - Deep Quiver: 6 more arrows at the start of each life, and 6 more carried.
  - Field Medic: 3 bandages a life instead of 2.
  - Fleet Foot: 5% faster.
  - Iron Lungs: 20% more stamina.
  - Steady Hands: full draw in 0.9 s instead of 1 s.
  - Herbalist: herbs heal 60 instead of 40.
  - Quick Blade: stab again 25% sooner.
  - Second Wind: natural healing starts after 4 s instead of 6.
- **Silver** is earned in every match, offline or online: 2 for a hit, 20 for a takedown (+10 with the knife), 10 for surviving a round, 30 for a round win, 75 more for winning the match, 100 for winning a free-for-all. New players start with 250. A small "+20 ◆" shows as you earn, and the round screen shows the total.
- **Your kit** (in the same panel) lets you choose what to wear from what you own; a purchase is equipped straight away.

Silver and items are saved in the browser, like the settings, so they stay on that device and are not shared between devices. Because of that, they can be edited by anyone who knows how, and an online server accepts whichever perk a player says they have. The perks are kept small for that reason. The marketplace data is in `src/core/items.js`.

## Skill tree

**Skill tree** on the start menu. Every match earns XP, from the same deeds that earn silver and at the same rates. Each level is a skill point: the first comes during your first match, and the whole tree (60 points) takes roughly a hundred matches. **Refund all points** gives every point back, and skills apply from your next match.

The tree has **five branches, one for each clan** (the AI factions), with seven skills each. A branch starts with one skill, splits into two paths of two skills, joins again in a tier-4 skill that needs both paths, and ends in a capstone. Costs are 1, 1+1, 2+2, 2 and 3 points, so 12 per clan. You can mix clans freely.

| Clan | Theme | Highlights |
| --- | --- | --- |
| **Claude – the Marksmen** | precision from afar | faster draws, flatter and tighter shots, Broadheads (+6% damage); capstone *Deadeye*: 40% less scatter |
| **ChatGPT – the Swarm** | speed and blades | speed, stamina, quicker and harder stabs, spare arrows, Momentum (draw on the move); capstone *Overclock* |
| **Copilot – the Wingmen** | keeping the squad alive | damage reduction, bandages, faster healing; *Medic's Touch* heals teammates within 8 m; capstone *Guardian Link* |
| **Grok – the Berserkers** | the more it hurts, the harder you hit | *Bloodrush* and *Frenzy*: more damage as your health falls; capstone *Unhinged* |
| **DeepSeek – the Shadows** | unseen, unheard, nothing wasted | quieter steps, camouflage (bots spot you later), free shots that don't use an arrow; capstone *Phantom* |

Skills stack with your marketplace perk. Healing auras from several teammates don't add up: you get the strongest one near you. Like the marketplace, the tree is saved in the browser. Online, the server checks that a build is a valid tree, but it can't check the points were earned. Skills learned on the old three-branch tree were refunded when the tree changed.

## AI factions

On the start menu, **AI factions** turns an offline match into a war between two of five AI factions: pick the one you fight for and the one you fight against. Each has its own doctrine, colours, skill build and faction bonuses. **Claude** and **ChatGPT** are the two great powers, balanced against each other. **Grok**, **Copilot** and **DeepSeek** are weaker copies of one of them: aim 30% looser, reactions 25% slower, a 13-point build and none of the parent's bonuses. Each also has a gimmick of its own.

- **Claude – patient marksmen** (amber):
  - **Movement:** always works round through the forest and never crosses the open field.
  - **Fighting:** fights from cover at 26–55 m and gives ground if enemies close in.
  - **Shooting:** only looses at full draw and focuses the squad's fire on one target.
  - **Healing:** heals early and retreats when badly hurt.
  - **Build (19 points):** the whole Claude clan, the first four Copilot skills, Light Feet and Second Breath.
  - **Bonuses:** *Measured Aim* (+10% arrow damage, 25% less scatter) and *Steady Nerves* (8% less damage taken).
- **ChatGPT – relentless swarm** (jade):
  - **Movement:** sprints across the field in a pincer.
  - **Fighting:** never takes cover and closes to under 14 m.
  - **Shooting:** snaps off quick shots, and charges with knives from 18 m.
  - **Healing:** barely heals and never retreats.
  - **Aim:** very loose.
  - **Build (17 points):** the whole ChatGPT clan, Steady Draw, Eagle Eye, Broadheads and Tough Hide.
  - **Bonuses:** *Overclocked* (6% faster), *Blade Rush* (knife +35%) and *Swarm Armour* (20% less damage taken), with a drawback, *Spray and Pray* (40% more scatter).
- **Grok – unhinged berserkers** (steel), a weaker ChatGPT:
  - **Fighting:** charges with knives from 26 m and never stops to heal.
  - **Build:** the whole Grok clan and Light Feet.
  - **Gimmick – Rage Engine:** up to +60% damage as its health falls, on top of the clan's own berserk skills.
  - **Drawback – No Brakes:** takes 10% more damage.
- **Copilot – wingmen** (violet), a weaker ChatGPT:
  - **Fighting:** squads fly in tight formation and heal at 45 HP.
  - **Build:** the whole Copilot clan and Light Feet.
  - **Gimmick – Wingman Link:** teammates within 8 m heal 3.5 HP a second in all, with its clan skills.
  - **Drawback – Autocomplete Aim:** 20% more scatter.
- **DeepSeek – shadows** (indigo), a weaker Claude:
  - **Fighting:** fights at 22–50 m and goes hunting after 40 seconds.
  - **Build:** the whole DeepSeek clan and Steady Draw.
  - **Gimmick – Shadow Protocol:** bots spot it about 40% less far, with its clan skills, and noticing it to charge needs them closer too. It makes half the noise.
  - **Other bonuses:** *Efficient* (more free shots; about 60% of its arrows come back) and *Distilled Aim* (+5% damage).
  - **Drawback – Thin Armour:** takes 5% more damage.

### Simulated battles

`node scripts/faction-battles.mjs` runs headless 20 v 20 battles (one Team Deathmatch round each, normal difficulty, sides swapped every battle) and measures how each faction fights. Battles run past the 480-second round limit, so the game itself decides every one. Add `--a grok --b deepseek` to pick a pairing, or `--tournament` to play every pairing of the five.

**Claude v ChatGPT** on the clan tree: two separate runs of 100 battles ended **51–49 and 56–44**. The first:

| | Claude | ChatGPT |
| --- | ---: | ---: |
| Battles won | 51 | 49 |
| Kills per battle | 16.0 | 15.3 |
| Arrows loosed per battle | 178 | 951 |
| Shots at full draw (critical) | 99% | 16% |
| Accuracy (hits per arrow) | 42% | 12% |
| Median distance of a kill | 29.5 m | 1.7 m |
| Kills with the knife | 4% | 53% |
| Time in the open field | 9% | 43% |
| Time fighting from cover | 66% | 0% |
| Bandages used per battle | 10.7 | 2.6 |

**Tournament** (`--tournament`, 20 battles for each of the 10 pairings; row faction's wins against the column faction):

| | Claude | ChatGPT | Grok | Copilot | DeepSeek | Overall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Claude** | – | 12 | 20 | 20 | 15 | 84% |
| **ChatGPT** | 8 | – | 19 | 20 | 20 | 84% |
| **Grok** | 0 | 1 | – | 14 | 6 | 26% |
| **Copilot** | 0 | 0 | 6 | – | 6 | 15% |
| **DeepSeek** | 5 | 0 | 14 | 14 | – | 41% |

Each copy loses to its parent: DeepSeek to Claude 5–15, and Grok and Copilot to ChatGPT 1–19 and 0–20. The gimmicks shape the rest. DeepSeek's camouflage beats both rushing copies, while Grok's rage edges Copilot's healing. Styles carry over from the parents: DeepSeek fights from cover 75% of the time at a median 29 m, and Grok gets 54% of its kills with the knife and never bandages. Copilot squads stay closest together, and DeepSeek wastes the fewest arrows (24 per arrow kill).

Balance history: equal builds with no bonuses ended 51–49. Strengthening Claude and loosening ChatGPT's aim made it 80–20, and ChatGPT's extra bonuses brought it back to 49–51. Moving to the clan tree gave Claude about 60%, and Swarm Armour went from 18% to 20% to centre it again. The raw numbers of the last run go to `faction-battles.json`.

## Friends

Everyone with a player code has a **player number** (shown in the start menu and in the Friends panel). It is not the login code, so it is safe to share.

- Open **Friends** from the start or Esc menu, enter a friend's number and, if you like, a nickname.
- Once you have **both** added each other, you see whether they are offline, online in the menus, or in a game, with its name, size and head count. A **Join** button takes you straight into their game, parties included. Until they add you back they show as "has not added you back yet", and you see nothing about them; they see nothing about you either.
- **Party invites:** while you're in an online game (a party or a server), open **Friends** from the Esc menu and press **Invite** next to any friend who has added you back and is online. They get a pop-up wherever they are – in the menus or in the middle of a match – saying who invited them and to what. **Join** (or **J** mid-match) takes them straight into your game, on your side; **Not now** dismisses it. Invites last two minutes, and you can send the same friend one every 15 seconds.
- Joining a friend from the **Join** button in the list also puts you on their side.
- **Hearts:** friends playing in the same game as you have a **♥** by their name in the scoreboard (Tab), the kill feed, the death recap and the end-of-round tables, and a pink "♥ name" label above their head (within 60 m, even on the other side). When a friend joins your game, "♥ name joined your game" appears, and the Friends panel marks them with a heart.
- Your list is kept in this browser (up to 100 friends). The server only keeps it in memory for working out who may see whom, and the game checks in every 8 seconds while you're signed in, which is also how invites arrive.

## Settings

**Settings** (start menu or Esc menu) holds mouse sensitivity, invert Y, crouch as toggle or hold, field of view (60–100°), starting in first person, fullscreen on start, shadows, render resolution (automatic or fixed at full, three quarters or half), death particles, health bars, damage numbers, the performance readout and volume. Changes apply at once and are saved in the browser.

How it works: the server runs the real game simulation headlessly (one copy per room, 60 ticks a second) and is the authority on hits, damage, deaths, arrow counts, rounds and scores. Clients move their own archer immediately and send their position 30 times a second. The server sends compact binary snapshots 20 times a second, plus events for shots, hits, kills, pick-ups and rounds. Every shot a client sends is checked by the server for origin, speed, cooldown and remaining arrows. Between rounds the server waits 10 seconds (15 after a match) and then carries on automatically. The Esc menu doesn't pause an online game.

Abuse limits: names are cleaned to letters, digits, spaces, `_` and `-`. Each IP may make one server every 10 seconds, run at most 3 at once and hold at most 8 connections. Messages are capped at 4 KB and about 120 per second, and the server holds at most 30 rooms. All of these are in `config.js` under `server`.

### Putting the servers on the internet

One Node process serves the site, the API and the WebSockets:

```bash
npm install
```

```bash
npm run build
```

```bash
PORT=8787 npm start
```

Any host that runs a long-lived Node process with WebSockets will do, for example a small VPS, Render, Railway or Fly.io. Use `npm install && npm run build` as the build command and `npm start` as the start command. The host's `PORT` variable is respected. Behind a reverse proxy or platform load balancer, set `TRUST_PROXY=1` so the per-IP limits see real addresses. `/api/health` reports the number of rooms and players. Static hosts such as GitHub Pages can serve the page and offline mode, but not the game server.

## Controls

| Action | Key |
| --- | --- |
| Move | WASD |
| Sprint (uses stamina) | Shift |
| Crouch (quieter, steadier aim, lower view) | C toggles (or hold C, if chosen in Settings), or hold Ctrl; sprinting or jumping stands you up |
| Jump | Space |
| Draw / loose | Hold / release left mouse |
| Zoom while drawing | Right mouse |
| Pick up arrows (ground, trees, fallen archers); beside a bush with no arrows about, show the bush model's credit | E |
| Bandage (kneel to heal; moving, drawing or being hit interrupts) | Q |
| Knife stab (close quarters) | F |
| Switch first person (default) / third person | V |
| Scoreboard | Tab |
| While dead: next / previous archer to watch | Click (or Space) / right-click |
| While dead: look around them / see through their eyes | Mouse / V |
| Performance overlay | F3 |

**Ctrl+W:** browsers treat Ctrl+W as "close tab", so holding Ctrl to crouch while walking forwards can close the game. Use **C** instead, or tick **Fullscreen on start** in Settings. Fullscreen turns on the Keyboard Lock API, which captures Ctrl+W in Chromium-based browsers.

**Spectating:** when you fall, the camera stays on your body for a couple of seconds, then follows the teammate nearest to where you fell. If your whole team is down, it follows anyone still standing, and in a free-for-all anyone at all. The camera sits over their shoulder and the mouse swings it round. **V** shows exactly what they see, and click or right-click switches between archers. A bar at the bottom shows whom you're watching, their health and arrows, and how many archers are left to watch. If the archer you're watching falls, it moves on to the next.

**First person** is the default view. Your arms and bow are drawn in a separate pass on top of the world, so they never clip into trees. The string comes back to your cheek as you draw, the view bobs as you walk, the bow kicks on release and drops when you sprint. The HUD shows when you're crouched.

## The look

Archers, bows and the field have a blocky pixel-art style, all original to Arrowfall and drawn in code (`src/world/pixelArt.js`), with no image files. Every texture is shown with nearest-neighbour filtering, so texels stay crisp squares:
- **Archers:** square limbs and a cube head with an 8×8 pixel face (hair fringe, eyes, mouth) and hair at the back. The hood is a cap in team colour, or in your marketplace hood colour. Clothes have a speckled pixel weave tinted with team colours.
- **Bow:** built from small cubes along a stepped curve, with a darker wrapped grip and lighter tips. Marketplace finishes recolour it. The first-person arms are chunkier and pixel-textured to match.
- **Field:** grass tufts are crossed pixel-art quads that still sway in the wind. The wildflowers are pixel sprites, and the ground has a 16-pixel tile per metre over its colours.

The trees, rocks and logs keep their earlier look.

**Graphics quality** (Settings ▸ Graphics quality; `src/world/PostFX.js`). Low draws straight to the screen, as the game always did. Medium and up draw the world into an HDR buffer and add:

- **Bloom.** Anything brighter than white glows: the sun, the Christmas fairy lights and stars, the herbs' berries and sparkles.
- **Filmic tone mapping and a colour grade**, with a touch more contrast and colour, cool shadows, warm highlights and a soft vignette. Christmas Wood gets a cooler grade and stronger glow.
- **Soft-edged shadows**, with larger, sharper shadow maps and a longer shadow reach at higher levels, and sharper ground textures at a slant (anisotropic filtering).

| Level | Glow | Smooth edges (MSAA) | Shadow map | Shadow reach |
|---|---|---|---|---|
| Low | – | browser default | 1024 | 60 m |
| Medium | half resolution | – | 2048 | 70 m |
| High (default) | half resolution | 4× | 2048 | 80 m |
| Ultra | full resolution | 4× | 4096 | 110 m |

The sky is a shader now: a sun with a halo, clouds that drift across it (lit from the sun's side, and thicker and greyer on Christmas Wood), and twinkling stars at the Christmas dusk. It tone-maps itself, so it looks the same at every level. The first-person bow is drawn on top after the effects, as before, and automatic render resolution still works.

**Menus and HUD.** A modern, playful interface (`src/ui/styles.css`): frosted-glass panels, chunky buttons that press down when clicked, toggle switches, and keycaps for the controls. The start menu has two columns: the logo, Play online and big tiles for the marketplace, skill tree, friends and settings on the left; the bot-battle setup with a big Play button on the right. Short option lists (map, mode, difficulty, who can join) are tap-to-pick chips (`src/ui/segmented.js`); the real `<select>` stays underneath, so keyboard users and code still use it. The HUD uses rounded pills and cards, and the kill feed slides in. Headings, buttons and numbers use Fredoka and the text uses Nunito, both bundled from `@fontsource` (Open Font Licence), so they also work in the offline edition. Only the menu panels blur what's behind them; in-game elements don't, because re-blurring the moving 3D scene every frame costs frame rate. Animations respect the system's reduced-motion setting.

## The game

- **Map:** 300 × 300 m (see [Maps](#maps) for Christmas Wood). Dense mixed forest (pines, broadleaves, bushes, gentle hills) surrounds an open circular field 80 m across, with rocks and two fallen logs for cover. Red spawns in the west and Blue in the east.
- **Archery (Minecraft-style bow):** hold to draw. Power follows Minecraft's curve, (f² + 2f) / 3, where f is the fraction of a 1-second draw. That gives about 19% power after 0.25 s, 42% after 0.5 s and full power at 1 s. A tap under 10% power fires nothing and keeps the arrow.
  - Arrows leave at power × 60 m/s (3 blocks a tick) plus your own movement.
  - In flight they lose 1% of their speed every 1/20 s and fall at 20 m/s², so long shots drop a lot: about 1.3 m at 20 m, 5 m at 40 m and 12 m at 60 m.
  - Damage depends on how fast the arrow is going when it lands. Full power deals 6, and every full-power arrow is critical, adding a random bonus for 6–11 in Minecraft terms. These numbers are scaled ×5 because archers here have 100 HP rather than Minecraft's 20, so it's still 2–4 good hits to kill.
  - Critical arrows leave a sparkle trail.
  - Hits knock the target back. For half a second afterwards they can only be hurt by a harder hit, and weaker arrows bounce off.
  - There are no headshots and no hold sway. Accuracy is the same small random scatter whatever you're doing.
  - Drawing slows you to a fifth of walking speed, and the view narrows by up to 15% as you draw; right mouse still zooms further.
  - Stuck arrows can be picked up and despawn after a minute. Trunks and canopies block arrows and sight; bushes block sight only.
  - All of this is in `config.js` under `bow` and `arrows`. Setting `headshotMultiplier` to 2 or `swayMax` above 0 brings those features back.
- **Knife:** every archer carries a small blade on the right hip. Press **F** to stab the nearest enemy within about 2 m in front of you: 30 damage, doubled (and critical) from behind: four stabs from the front, or two from behind, finish an archer at full health. A stab takes 0.45 s, cancels your draw, and you can stab again after 0.75 s. Bots use it when you get too close, and charge with it once their quivers are empty. Online, the server decides whether a stab lands, as it does for arrows. Values are in `config.js` under `knife`.
- **Health:** 100 HP.
  - You start healing naturally (3 HP/s) after 6 seconds without being hit.
  - Each life has 2 bandages: kneel for 3 seconds to heal 35. Moving, drawing, jumping or being hit stops it, keeping whatever was healed.
  - Glowing red-berried healing herbs (12 around the map, shown in pink on the minimap) heal 40 when you walk over them while hurt, and regrow after 35 seconds.
  - Below 30 HP you limp.
  - The HUD shows a segmented health bar where lost health lingers briefly, a regeneration glow, floating damage numbers, health bars over teammates and enemies you've recently hit, and a heartbeat with a red pulse at low health. When you die, a recap shows who killed you and every hit.
  - All values are in `config.js` under `health`.
- **Animations** (procedural):
  - Legs swing in the direction you're actually moving (strafing, walking backwards), feet shuffle when turning on the spot, and idle archers breathe and look around.
  - Archers turn side-on to shoot, with the bow arm straight out and the string drawn back to the cheek, the elbow high behind. On release the string snaps forward and quivers. The drawing hand then reaches over the right shoulder to the quiver, pulls out the next arrow and carries it round to the string.
  - Knife stabs wind up at the hip and drive forward with a twist of the body.
  - They crouch to pick up arrows and kneel to bandage.
  - Hits make them flinch, jumps end in a landing squash, wounded archers limp, and the winning team cheers at the end of a round.
  - There are four deaths: falling backwards or forwards, toppling sideways, crumpling to the knees, or spinning down.
  - In first person the bow comes up with the arrow lying on the line to the crosshair, your hand pulls the string back to your cheek, flies out of view on release and returns from over your shoulder with the next arrow. The knife thrusts up from the lower right. You also see the bandage gesture; the camera shakes when you're hit, dips on landing and pickups, and falls to the ground when you die.
- **AI:** each bot runs a state machine (patrol → advance → take cover → engage → retreat, plus hold and scavenge). Bots move in squads of four. Cautious squads skirt round the field through the forest; bold ones regroup at the treeline and cross together at a sprint. In the forest they fight from behind trunks, drawing in cover and stepping out to shoot. They lead moving targets with a proper ballistic solution. Difficulty changes aim error, reaction time, aggression, how far ahead they lead and how often they think.
- **Modes:** Team Deathmatch is best of five rounds, won by wiping out the other team (or having more survivors when the round timer runs out). King of the Field puts a capture zone in the middle of the clearing: holding it uncontested scores points, fallen archers respawn after 6 s, and the first team to 120 wins.

## Code layout

```
scripts/    meshy-trees.mjs generates tree models with the Meshy API (run locally with your own key)
public/models/trees/        drop-in tree models (GLB) + manifest.json
server/     index.js        HTTP (site, servers, parties, guests, friends, admin) + WebSocket, rooms, fixed-step loop
            Room.js         one server: headless authoritative Game, slots, snapshots and events
src/
  config.js                 every tunable: damage, speeds, map and team size, AI difficulty, graphics, server limits
  main.js                   the Numberwell maths page and the 1+1 trigger
  game-entry.js             loaded on demand: game styles and bootstrap
  site/     solver.js       step-by-step exact-fraction arithmetic solver; site.css
  net/      protocol.js     wire format shared by server and client; NetClient.js (browser WebSocket)
  core/     Game.js         main loop, rounds, modes; offline, server (headless) and client roles
            Input.js        keyboard, mouse, pointer lock
            utils.js        seeded RNG, value noise, intersection maths
  world/    Terrain.js      heightfield, ground, wind-swayed grass, sky, lighting, forest/field fog blend
            Forest.js       chunked instanced trees, bushes and ferns with two LODs, props, collision grid, LOS, cover search
            foliage.js      tiered pines, leafy broadleaves, flared trunks, curved grass, ferns, flowers, wind shader
            treeModels.js   loads Meshy (or any GLB) tree models: rebase, simplify, LOD, wind
            maps.js         the maps (Greenwood, Christmas Wood) as overrides on the map and forest settings
            christmas.js    snowmen, fairy lights, falling snow and the candy-cane knife
  story/    world.js        Eldermoor's layout: places, roads, hills, the lake, where trees may grow
            ground.js       the painted ground (roads, cobbles, fields, lake bed)
            scenery.js      town, village, castle, camps and the rest, merged into a few meshes, with box obstacles
            npcs.js         the people of Eldermoor
            quests.js       the story: quests, dialogue, encounters, items, prologue and epilogue
            StoryDirector.js runs it: quests, encounters, allies, items, checkpoints, rewards, saving
            StoryUI.js      tracker, dialogue, banners, journal, world map, boss bar, markers
            weapons.js      the knife and swords: stats and models
  entities/ Archer.js       shared archer state and movement physics
            ArcherRenderer.js  all 40 archers in 2 instanced draw calls with procedural animation and IK
            Player.js       player controls, crouch toggle, aiming and the first/third-person camera
            ViewModel.js    first-person arms, bow, string and arrow
  ai/       AIController.js state machine, perception, ballistic aiming
            AIManager.js    squads, routes, time-sliced thinking
  combat/   Projectiles.js  pooled instanced arrows: flight, sticking, pick-ups
            Combat.js       shot release, damage, headshots, friendly fire, kills
  ui/       HUD.js, Minimap.js, Menus.js, LayoutPicker.js, Settings.js, Market.js, SkillTree.js, WorldOverlay.js, styles.css
  audio/    Audio.js        procedural bowstring, whoosh, thuds, footsteps by surface, wind and birdsong
```

## Performance notes

- Trees, bushes, grass, arrows and archer bodies are all drawn with `InstancedMesh`. The forest is split into 50 m chunks, which gives per-chunk frustum culling. Each chunk switches between high- and low-detail geometry depending on its distance from the camera.
- Arrows come from a fixed pool of 1,600. When the pool runs dry, the oldest stuck arrow is recycled.
- AI "thinking" (perception, line-of-sight rays and decisions) is time-sliced: no more than 4 bots think in any one frame, each roughly every 0.2–0.55 s depending on difficulty. Steering and aiming run every frame because they are cheap.
- Distant archers animate at half rate.
- **Adaptive resolution** lowers the render resolution if the frame rate drops below about 50 fps and raises it again when there is headroom. Untick **Shadows** in Settings for a further boost on weak GPUs, or fix the resolution there.
- Press **F3** in-game to see the frame rate, CPU time per frame, draw calls, triangles, active arrows and AI thinks per frame.

### Measured results

These figures come from a headless Chromium test with Hard bots. All 40 archers were kept alive and fighting in and around the field for 2,400 frames (40 s of battle), which put about 720 arrows into the world:

| Per-frame CPU cost | Average | 99th percentile | Worst frame |
| --- | --- | --- | --- |
| Whole simulation (AI, physics, arrows, animation, HUD) | 0.31 ms | 2.8 ms | 9.0 ms |
| AI only | 0.08 ms | 1.1 ms | 8.3 ms |

- No more than 4 bots ever thought in a single frame, against a 60 fps budget of 16.7 ms.
- The worst views drew 113–166 draw calls and 344–451k triangles, plus the shadow pass.

The test machine has no GPU, so the true GPU frame rate couldn't be measured there. Use F3 on your own machine to check it. If it drops below about 50 fps, adaptive resolution steps in automatically.
