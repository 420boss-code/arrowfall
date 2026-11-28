#!/usr/bin/env node
// AI factions: simulate many 20 v 20 battles headlessly and measure how each faction fights.
//
//   node scripts/faction-battles.mjs                          (Claude v ChatGPT, 100 battles, 4 workers)
//   node scripts/faction-battles.mjs --a grok --b deepseek --battles 50
//   node scripts/faction-battles.mjs --tournament --battles 20 (every pairing of the five factions)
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

// ---------------------------------------------------------------- one battle (worker)
async function battle(n, difficulty, fa, fb) {
  const { Game } = await import('../src/core/Game.js');
  const sides = n % 2 === 0 ? { blue: fa, red: fb } : { blue: fb, red: fa };
  const g = new Game(null, { headless: true });
  g.startMatch({ mode: 'tdm', difficulty, friendlyFire: false, layout: { type: 'teams', red: 20, blue: 20, bots: true }, factions: sides });
  const fOf = (a) => sides[a.team];
  const blank = () => ({ shots: 0, powerSum: 0, fullDraws: 0, hits: 0, kills: 0, knifeKills: 0, killDist: [], hitDist: [], stabs: 0,
    samples: 0, inField: 0, crouched: 0, sprinting: 0, inCover: 0, mateDist: 0, travelled: 0, bandages: 0, herbs: 0, retreating: 0, firstHit: null, survivors: 0 });
  const st = { [fa]: blank(), [fb]: blank() };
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
  const DT = 1 / 60, LIMIT = 60 * 520; // past the 480 s round limit, so the game decides every battle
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
  process.on('message', async ({ jobs, difficulty }) => {
    for (const [n, fa, fb] of jobs) process.send({ result: await battle(n, difficulty, fa, fb) });
    process.send({ done: true });
  });
} else {
  const { DOCTRINES, FACTION_IDS } = await import('../src/ai/doctrines.js');
  const tournament = args.includes('--tournament');
  const N = Number(opt('battles', tournament ? 20 : 100)), W = Math.max(1, Number(opt('workers', 4))), difficulty = opt('difficulty', 'normal');
  const pairs = tournament ? FACTION_IDS.flatMap((x, i) => FACTION_IDS.slice(i + 1).map((y) => [x, y])) : [[opt('a', 'claude'), opt('b', 'chatgpt')]];
  for (const [x, y] of pairs) if (!DOCTRINES[x] || !DOCTRINES[y] || x === y) { console.error(`Pick two different factions from: ${FACTION_IDS.join(', ')}`); process.exit(1); }
  const jobs = pairs.flatMap(([x, y]) => Array.from({ length: N }, (_, n) => [n, x, y]));
  const results = [];
  const started = Date.now();
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((resolve) => {
    const child = fork(FILE, args, { env: { ...process.env, FB_WORKER: '1' }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    child.on('message', (m) => {
      if (m.result) { results.push(m.result); process.stdout.write(`\r  ${results.length}/${jobs.length} battles…`); }
      if (m.done) { child.kill(); resolve(); }
    });
    child.send({ jobs: jobs.filter((_, i) => i % W === w), difficulty });
  })));
  console.log(`\r  ${jobs.length} battles in ${((Date.now() - started) / 1000).toFixed(0)} s (${difficulty}).          \n`);
  fs.writeFileSync(path.join(ROOT, 'faction-battles.json'), JSON.stringify(results, null, 1));

  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const pct = (x) => `${(x * 100).toFixed(0)}%`;
  const name = (f) => DOCTRINES[f].name;
  // per-faction totals across every battle it fought
  const of = (f) => results.filter((r) => r.st[f]);
  const sum = (f, k) => of(f).reduce((t, r) => t + r.st[f][k], 0);
  const all = (f, k) => of(f).flatMap((r) => r.st[f][k]);
  const metrics = [
    ['Battles won', (f) => of(f).filter((r) => r.winner === f).length / Math.max(1, of(f).length), pct],
    ['Kills per battle', (f) => sum(f, 'kills') / Math.max(1, of(f).length), (x) => x.toFixed(1)],
    ['Survivors when the battle ends', (f) => sum(f, 'survivors') / Math.max(1, of(f).length), (x) => x.toFixed(1)],
    ['Arrows loosed per battle', (f) => sum(f, 'shots') / Math.max(1, of(f).length), (x) => x.toFixed(0)],
    ['Average draw when loosing', (f) => sum(f, 'powerSum') / Math.max(1, sum(f, 'shots')), pct],
    ['Shots at full draw (critical)', (f) => sum(f, 'fullDraws') / Math.max(1, sum(f, 'shots')), pct],
    ['Accuracy (hits per arrow)', (f) => sum(f, 'hits') / Math.max(1, sum(f, 'shots')), pct],
    ['Arrows per arrow kill', (f) => sum(f, 'shots') / Math.max(1, sum(f, 'kills') - sum(f, 'knifeKills')), (x) => x.toFixed(0)],
    ['Median distance of a kill (m)', (f) => median(all(f, 'killDist')), (x) => x.toFixed(1)],
    ['Kills with the knife', (f) => sum(f, 'knifeKills') / Math.max(1, sum(f, 'kills')), pct],
    ['Time in the open field', (f) => sum(f, 'inField') / Math.max(1, sum(f, 'samples')), pct],
    ['Time crouched', (f) => sum(f, 'crouched') / Math.max(1, sum(f, 'samples')), pct],
    ['Time sprinting', (f) => sum(f, 'sprinting') / Math.max(1, sum(f, 'samples')), pct],
    ['Time fighting from cover', (f) => sum(f, 'inCover') / Math.max(1, sum(f, 'samples')), pct],
    ['Distance to nearest ally (m)', (f) => sum(f, 'mateDist') / Math.max(1, sum(f, 'samples')), (x) => x.toFixed(1)],
    ['Ground covered (m per archer-minute)', (f) => (sum(f, 'travelled') / Math.max(1, sum(f, 'samples'))) * 120, (x) => x.toFixed(0)],
    ['Bandages used per battle', (f) => sum(f, 'bandages') / Math.max(1, of(f).length), (x) => x.toFixed(1)],
  ];
  const factions = [...new Set(pairs.flat())];
  const W0 = 36, CW = 11;
  if (tournament) {
    console.log('  Head to head (row faction\'s wins against column faction)');
    console.log(`  ${''.padEnd(12)}${factions.map((f) => name(f).padStart(CW)).join('')}`);
    for (const f of factions) {
      console.log(`  ${name(f).padEnd(12)}${factions.map((g) => {
        if (f === g) return '–'.padStart(CW);
        const rs = results.filter((r) => r.st[f] && r.st[g]);
        return `${rs.filter((r) => r.winner === f).length}/${rs.length}`.padStart(CW);
      }).join('')}`);
    }
    console.log('');
  }
  console.log(`  ${''.padEnd(W0)}${factions.map((f) => name(f).padStart(CW)).join('')}`);
  for (const [label, fn, fmt] of metrics) console.log(`  ${label.padEnd(W0)}${factions.map((f) => fmt(fn(f)).padStart(CW)).join('')}`);
  console.log(`\n  Average battle length: ${avg(results.map((r) => r.duration)).toFixed(0)} s · ended on time: ${results.filter((r) => r.timeout).length} · drawn: ${results.filter((r) => !r.winner).length}`);
}
