#!/usr/bin/env node
// Claude vs ChatGPT: simulate many 20 v 20 battles headlessly and measure how each faction fights.
//
//   node scripts/faction-battles.mjs                 (100 battles, 4 worker processes)
//   node scripts/faction-battles.mjs --battles 20 --workers 2 --difficulty hard
//
// A battle is one Team Deathmatch round. Sides swap every battle so neither faction always spawns
// on the same side. Prints a side-by-side report and writes the raw numbers to
// faction-battles.json.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const FILE = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(FILE), '..');
const FACTIONS = ['claude', 'chatgpt'];

// ---------------------------------------------------------------- one battle (worker)
async function battle(n, difficulty) {
  const { Game } = await import('../src/core/Game.js');
  const sides = n % 2 === 0 ? { blue: 'claude', red: 'chatgpt' } : { blue: 'chatgpt', red: 'claude' };
  const g = new Game(null, { headless: true });
  g.startMatch({ mode: 'tdm', difficulty, friendlyFire: false, layout: { type: 'teams', red: 20, blue: 20, bots: true }, factions: sides });
  const fOf = (a) => sides[a.team];
  const blank = () => ({ shots: 0, powerSum: 0, fullDraws: 0, hits: 0, kills: 0, knifeKills: 0, killDist: [], hitDist: [], stabs: 0,
    samples: 0, inField: 0, crouched: 0, sprinting: 0, inCover: 0, mateDist: 0, travelled: 0, bandages: 0, herbs: 0, retreating: 0, firstHit: null, survivors: 0 });
  const st = { claude: blank(), chatgpt: blank() };
  // hooks
  const release = g.combat.release.bind(g.combat);
  g.combat.release = (a, dir) => {
    const f = a.drawFrac;
    const arrow = release(a, dir);
    if (arrow) { const s = st[fOf(a)]; s.shots++; s.powerSum += f; if (f >= 1) s.fullDraws++; }
    return arrow;
  };
  const stab = g.combat.stab.bind(g.combat);
  g.combat.stab = (a) => { const ok = stab(a); if (ok) st[fOf(a)].stabs++; return ok; };
  const bandage = g.health.startBandage.bind(g.health);
  g.health.startBandage = (a) => { const ok = bandage(a); if (ok) st[fOf(a)].bandages++; return ok; };
  const herb = g.health.takeHerb.bind(g.health);
  g.health.takeHerb = (h, a) => { st[fOf(a)].herbs++; return herb(h, a); };
  const last = new Map(g.archers.map((a) => [a, a.pos.clone()]));
  const DT = 1 / 60, LIMIT = 60 * 420;
  let step = 0;
  for (; step < LIMIT && !g.roundOver; step++) {
    g.serverStep(DT);
    for (const e of g.events) {
      if ((e.t === 'hit' || e.t === 'kill') && e.s >= 0) {
        const s = g.archers[e.s], v = g.archers[e.v];
        const d = Math.hypot(s.pos.x - v.pos.x, s.pos.z - v.pos.z);
        const S = st[fOf(s)];
        if (e.t === 'hit') { S.hits++; S.hitDist.push(d); if (S.firstHit === null) S.firstHit = g.time; }
        else { S.kills++; S.killDist.push(d); if (e.w === 'k') S.knifeKills++; }
      }
    }
    g.events = [];
    if (step % 30 === 0) { // sample twice a second
      for (const a of g.archers) {
        if (!a.alive || a.active === false) continue;
        const S = st[fOf(a)];
        S.samples++;
        if (g.terrain.isField(a.pos.x, a.pos.z)) S.inField++;
        if (a.crouching) S.crouched++;
        if (a.sprinting) S.sprinting++;
        if (a.ai && (a.ai.cover || a.ai.state === 'cover')) S.inCover++;
        if (a.ai && a.ai.state === 'retreat') S.retreating++;
        let md = Infinity;
        for (const m of g.teams[a.team]) if (m !== a && m.alive) md = Math.min(md, m.pos.distanceTo(a.pos));
        if (md < Infinity) S.mateDist += md;
        S.travelled += Math.hypot(a.pos.x - last.get(a).x, a.pos.z - last.get(a).z);
        last.get(a).copy(a.pos);
      }
    }
  }
  for (const t of ['blue', 'red']) st[sides[t]].survivors = g.aliveCount(t);
  const winnerTeam = g.roundWinner;
  return { n, sides, winner: winnerTeam ? sides[winnerTeam] : null, duration: g.time, timeout: step >= LIMIT, st };
}

if (process.env.FB_WORKER) {
  process.on('message', async ({ list, difficulty }) => {
    for (const n of list) process.send({ result: await battle(n, difficulty) });
    process.send({ done: true });
  });
} else {
  const N = Number(opt('battles', 100)), W = Math.max(1, Number(opt('workers', 4))), difficulty = opt('difficulty', 'normal');
  const results = [];
  const started = Date.now();
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((resolve) => {
    const child = fork(FILE, args, { env: { ...process.env, FB_WORKER: '1' }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    child.on('message', (m) => {
      if (m.result) { results.push(m.result); process.stdout.write(`\r  ${results.length}/${N} battles…`); }
      if (m.done) { child.kill(); resolve(); }
    });
    child.send({ list: Array.from({ length: N }, (_, i) => i).filter((i) => i % W === w), difficulty });
  })));
  console.log(`\r  ${N} battles in ${((Date.now() - started) / 1000).toFixed(0)} s (${difficulty}).          \n`);
  fs.writeFileSync(path.join(ROOT, 'faction-battles.json'), JSON.stringify(results, null, 1));

  // ---------------------------------------------------------------- report
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const sum = (f, k) => results.reduce((t, r) => t + r.st[f][k], 0);
  const all = (f, k) => results.flatMap((r) => r.st[f][k]);
  const row = (label, fn, fmt = (x) => x.toFixed(1)) => console.log(`  ${label.padEnd(34)}${fmt(fn('claude')).padStart(12)}${fmt(fn('chatgpt')).padStart(12)}`);
  const pct = (x) => `${(x * 100).toFixed(0)}%`;
  const wins = (f) => results.filter((r) => r.winner === f).length;
  console.log(`  ${''.padEnd(34)}${'Claude'.padStart(12)}${'ChatGPT'.padStart(12)}`);
  console.log('  Results');
  row('Battles won', wins, (x) => String(x));
  row('Kills per battle', (f) => sum(f, 'kills') / N);
  row('Survivors when the battle ends', (f) => sum(f, 'survivors') / N);
  console.log('  How they shoot');
  row('Arrows loosed per battle', (f) => sum(f, 'shots') / N, (x) => x.toFixed(0));
  row('Average draw when loosing', (f) => sum(f, 'powerSum') / Math.max(1, sum(f, 'shots')), pct);
  row('Shots at full draw (critical)', (f) => sum(f, 'fullDraws') / Math.max(1, sum(f, 'shots')), pct);
  row('Accuracy (hits per arrow)', (f) => sum(f, 'hits') / Math.max(1, sum(f, 'shots')), pct);
  row('Arrows per kill', (f) => sum(f, 'shots') / Math.max(1, sum(f, 'kills') - sum(f, 'knifeKills')));
  row('Median distance of a hit (m)', (f) => median(all(f, 'hitDist')));
  row('Median distance of a kill (m)', (f) => median(all(f, 'killDist')));
  row('Kills with the knife', (f) => sum(f, 'knifeKills') / Math.max(1, sum(f, 'kills')), pct);
  row('Stabs per battle', (f) => sum(f, 'stabs') / N);
  console.log('  How they move');
  row('Time in the open field', (f) => sum(f, 'inField') / Math.max(1, sum(f, 'samples')), pct);
  row('Time crouched', (f) => sum(f, 'crouched') / Math.max(1, sum(f, 'samples')), pct);
  row('Time sprinting', (f) => sum(f, 'sprinting') / Math.max(1, sum(f, 'samples')), pct);
  row('Time fighting from cover', (f) => sum(f, 'inCover') / Math.max(1, sum(f, 'samples')), pct);
  row('Time retreating', (f) => sum(f, 'retreating') / Math.max(1, sum(f, 'samples')), pct);
  row('Distance to nearest ally (m)', (f) => sum(f, 'mateDist') / Math.max(1, sum(f, 'samples')));
  row('Ground covered (m per archer-minute)', (f) => (sum(f, 'travelled') / Math.max(1, sum(f, 'samples'))) * 120);
  console.log('  Staying alive');
  row('Bandages used per battle', (f) => sum(f, 'bandages') / N);
  row('Herbs eaten per battle', (f) => sum(f, 'herbs') / N);
  row('First hit landed (s into battle)', (f) => avg(results.map((r) => r.st[f].firstHit).filter((x) => x !== null)));
  console.log(`\n  Average battle length: ${avg(results.map((r) => r.duration)).toFixed(0)} s · ended on time: ${results.filter((r) => r.timeout).length} · drawn: ${results.filter((r) => !r.winner).length}`);
}
