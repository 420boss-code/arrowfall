// Story mode's screens and markers: the quest tracker, dialogue, place-name banners, toasts, the
// journal (J), the world map (M), the boss's health bar, the death notice, the prologue and ending
// pages, and markers over people and objectives (on screen and on the minimap).
import * as THREE from 'three';
import { escapeHtml } from '../core/utils.js';
import { POIS, STORY_SIZE } from './world.js';
import { NPCS } from './npcs.js';
import { QUESTS } from './quests.js';

const _p = new THREE.Vector3();
const el = (tag, id, cls, html = '') => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; e.innerHTML = html; return e; };

export class StoryUI {
  constructor(game, director) {
    this.game = game; this.d = director;
    const root = this.root = el('div', 'storyUi', '');
    root.append(
      this.tracker = el('div', 'stTracker', ''),
      this.bannerEl = el('div', 'stBanner', ''),
      this.toasts = el('div', 'stToasts', ''),
      this.dlg = el('div', 'stDialogue', 'hidden'),
      this.boss = el('div', 'stBoss', 'hidden', '<b></b><div class="stBossBar"><i></i></div>'),
      this.deathEl = el('div', 'stDeath', 'hidden', '<h2>You have fallen</h2><p>The last road you remember swims back into view…</p>'),
      this.journal = el('div', 'stJournal', 'overlay menu hidden'),
      this.mapEl = el('div', 'stMap', 'overlay menu hidden'),
      this.textEl = el('div', 'stText', 'overlay menu hidden'),
    );
    document.getElementById('gameRoot').append(root);
    document.getElementById('hud').classList.add('story');
    this.bannerT = 0;
    this.mapCanvas = document.createElement('canvas');
    this.mapEl.innerHTML = '<div class="panel stMapPanel"><h2>Eldermoor</h2><canvas id="stMapCanvas"></canvas><p class="note">M – close · gold diamond: your objective</p></div>';
    this.mapEl.querySelector('canvas').replaceWith(this.mapCanvas);
  }

  dispose() {
    this.root.remove();
    document.getElementById('hud').classList.remove('story');
  }

  // ------------------------------------------------------------------ small messages
  toast(html) {
    const t = el('div', null, 'stToast', html);
    this.toasts.prepend(t);
    setTimeout(() => t.classList.add('out'), 4200);
    setTimeout(() => t.remove(), 5000);
    while (this.toasts.children.length > 4) this.toasts.lastChild.remove();
  }

  banner(title, sub) {
    this.bannerEl.innerHTML = `<h2>${escapeHtml(title)}</h2>${sub ? `<p>${escapeHtml(sub)}</p>` : ''}`;
    this.bannerEl.classList.remove('show'); void this.bannerEl.offsetWidth; this.bannerEl.classList.add('show');
    this.bannerT = 4;
  }

  objective(text) { this.toast(`<span class="stNew">New objective</span> ${escapeHtml(text)}`); }

  questComplete(title, got) {
    this.banner('Quest complete', title);
    if (got.length) this.toast(`<b>${escapeHtml(title)}</b> · ${got.join(' · ')}`);
    this.game.audio.pickup();
  }

  death() { this.deathEl.classList.remove('hidden'); }

  bossBar(a) { this.bossArcher = a; this.boss.classList.toggle('hidden', !a); if (a) this.boss.querySelector('b').textContent = a.name; }

  // ------------------------------------------------------------------ dialogue
  dialogue(d, done) {
    this.dlgState = d; this.dlgDone = done;
    this._showLine();
  }
  _showLine() {
    const d = this.dlgState, [who, text] = d.lines[d.i];
    const n = NPCS[who];
    const last = d.i === d.lines.length - 1;
    const keys = last && d.offer ? '<kbd>E</kbd> or <kbd>1</kbd> Accept <kbd>2</kbd> Not now' : `<kbd>E</kbd> ${last ? 'Close' : 'Continue'}`;
    this.dlg.innerHTML = `<div class="stWho"><b>${escapeHtml(n ? n.name : who)}</b>${n ? `<small>${escapeHtml(n.title)}</small>` : ''}</div>
      <p>${escapeHtml(text)}</p>${last && d.offer ? `<div class="stOffer">Quest: <b>${escapeHtml(d.offer)}</b></div>` : ''}<div class="stKeys">${keys}</div>`;
    this.dlg.classList.remove('hidden');
  }
  dialogueNext() {
    const d = this.dlgState;
    if (!d) return;
    if (d.i < d.lines.length - 1) { d.i++; this._showLine(); return; }
    this._closeDialogue(true);
  }
  dialogueDecline() { if (this.dlgState && this.dlgState.offer) this._closeDialogue(false); }
  _closeDialogue(ok) {
    this.dlg.classList.add('hidden');
    const done = this.dlgDone;
    this.dlgState = null; this.dlgDone = null;
    if (done) done(ok);
  }

  // ------------------------------------------------------------------ full-screen pages
  showText(title, paras, button, done) {
    this.textEl.innerHTML = `<div class="panel stTextPanel"><h1>${escapeHtml(title)}</h1>${paras.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      <button id="stTextBtn" class="play">${escapeHtml(button)}</button><p class="note"><kbd>Enter</kbd> to continue</p></div>`;
    this.textEl.classList.remove('hidden');
    this.textDone = done;
    this.textEl.querySelector('#stTextBtn').addEventListener('click', () => this._closeText());
  }
  _closeText() {
    if (this.textEl.classList.contains('hidden')) return;
    this.textEl.classList.add('hidden');
    const f = this.textDone; this.textDone = null;
    if (f) f();
    this.game.input.lock();
  }

  toggleJournal() {
    const show = this.journal.classList.contains('hidden');
    this.journal.classList.toggle('hidden', !show);
    if (show) this._renderJournal();
  }
  _renderJournal() {
    const d = this.d;
    const active = QUESTS.filter((q) => d.qs(q.id).status === 'active');
    const done = QUESTS.filter((q) => d.qs(q.id).status === 'done');
    const avail = QUESTS.filter((q) => d.qs(q.id).status === 'available' && !q.main);
    const row = (q) => {
      const st = d.qs(q.id);
      const steps = q.steps.map((s, i) => `<li class="${i < st.step || st.status === 'done' ? 'done' : i === st.step && st.status === 'active' ? 'now' : ''}">${escapeHtml(s.text)}</li>`).join('');
      return `<div class="stQuest ${q.id === d.s.tracked ? 'tracked' : ''} ${q.main ? 'main' : 'side'}"><h3>${q.main ? '★ ' : ''}${escapeHtml(q.title)}</h3><p>${escapeHtml(q.summary)}</p><ol>${steps}</ol></div>`;
    };
    const mins = Math.round(d.s.time / 60);
    this.journal.innerHTML = `<div class="panel wide stJournalPanel"><div class="mkHead"><h2>Journal</h2><div class="mkBal">${Math.floor(mins / 60)} h ${mins % 60} min · ${d.s.kills} foes</div></div>
      ${active.length ? `<h3>Under way</h3>${active.map(row).join('')}` : ''}
      ${avail.length ? `<h3>People who need help</h3><p class="note">${avail.map((q) => `${escapeHtml(NPCS[q.giver].name)} – ${escapeHtml(q.title)}`).join('<br>')}</p>` : ''}
      ${done.length ? `<h3>Done</h3><p class="note">${done.map((q) => escapeHtml(q.title)).join(' · ')}</p>` : ''}
      <p class="note"><kbd>T</kbd> track the next quest · <kbd>J</kbd> close</p></div>`;
  }

  toggleMap() {
    const show = this.mapEl.classList.contains('hidden');
    this.mapEl.classList.toggle('hidden', !show);
    if (show) this._renderMap();
  }
  _renderMap() {
    const g = this.game, cv = this.mapCanvas;
    const N = Math.min(window.innerHeight * 0.74, window.innerWidth * 0.86, 900);
    cv.width = cv.height = Math.round(N * (window.devicePixelRatio > 1 ? 1.5 : 1));
    cv.style.width = cv.style.height = `${Math.round(N)}px`;
    const c = cv.getContext('2d'), W = cv.width, k = W / STORY_SIZE, half = STORY_SIZE / 2;
    c.imageSmoothingEnabled = true;
    if (g.minimap && g.minimap.bg) c.drawImage(g.minimap.bg, 0, 0, W, W);
    const P = (x, z) => [(x + half) * k, (z + half) * k];
    c.textAlign = 'center';
    for (const p of Object.values(POIS)) {
      const [x, y] = P(p.x, p.z);
      c.font = `${Math.round(W / 38)}px system-ui`; c.fillText(p.icon, x, y);
      c.font = `600 ${Math.round(W / 70)}px Fredoka Variable, system-ui`;
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(p.name, x, y + W / 40); c.fillStyle = '#fff6dc'; c.fillText(p.name, x, y + W / 40);
    }
    const t = this.d.target();
    if (t) { const [x, y] = P(t.x, t.z); this._diamond(c, x, y - W / 60, W / 70); }
    const me = g.me, [mx, my] = P(me.pos.x, me.pos.z);
    c.save(); c.translate(mx, my); c.rotate(-me.yaw); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -W / 70); c.lineTo(-W / 110, W / 110); c.lineTo(W / 110, W / 110); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  _diamond(c, x, y, r) {
    c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#ffc53d'; c.strokeStyle = '#3a2600'; c.lineWidth = 2;
    c.fillRect(-r / 2, -r / 2, r, r); c.strokeRect(-r / 2, -r / 2, r, r); c.restore();
  }

  // ------------------------------------------------------------------ every frame
  update(dt) {
    const g = this.game, d = this.d;
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.bannerEl.classList.remove('show'); }
    if (!this.textEl.classList.contains('hidden') && (g.input.wasPressed('Enter') || g.input.wasPressed('Space'))) this._closeText();
    if (g.input.wasPressed('KeyT')) this._trackNext();
    if (g.me.alive) this.deathEl.classList.add('hidden');
    if (this.bossArcher) {
      const a = this.bossArcher;
      this.boss.querySelector('i').style.width = `${Math.max(0, a.hp)}%`;
      if (!a.alive) this.bossBar(null);
    }
    // tracker: the quest, the objective, how far
    const q = QUESTS.find((x) => x.id === d.s.tracked);
    const st = q && d.qs(q.id);
    if (q && st.status === 'active') {
      const s = q.steps[st.step], t = d.target();
      const dist = t ? Math.round(Math.hypot(t.x - g.me.pos.x, t.z - g.me.pos.z)) : null;
      let extra = '';
      if (s.type === 'collect') extra = ` (${st.got.length}/${s.items.length})`;
      if (s.type === 'targets' && d.rangeT !== null) extra = ` – ${Math.ceil(d.rangeT)} s left`;
      if (s.type === 'waves' && d.encounters[s.enc]) extra = ` – wave ${d.encounters[s.enc].wave || 1} of 3`;
      const html = `<small>${q.main ? 'Main quest' : 'Side quest'}</small><b>${escapeHtml(q.title)}</b><p>${escapeHtml(s.text)}${extra}${dist !== null && dist > 8 ? ` <span>· ${dist} m</span>` : ''}</p>`;
      if (html !== this._trk) { this.tracker.innerHTML = html; this._trk = html; }
      this.tracker.classList.remove('hidden');
    } else this.tracker.classList.add('hidden');
    if (!this.mapEl.classList.contains('hidden')) { this._mapT = (this._mapT || 0) + dt; if (this._mapT > 0.25) { this._mapT = 0; this._renderMap(); } }
  }

  _trackNext() {
    const d = this.d;
    const act = QUESTS.filter((q) => d.qs(q.id).status === 'active');
    if (!act.length) return;
    const i = act.findIndex((q) => q.id === d.s.tracked);
    d.s.tracked = act[(i + 1) % act.length].id;
    this.toast(`Tracking <b>${escapeHtml(act[(i + 1) % act.length].title)}</b>`);
    if (!this.journal.classList.contains('hidden')) this._renderJournal();
  }

  // names and !/? over people, and the objective marker (clamped to the screen edge)
  drawOverlay(ctx, ov) {
    const g = this.game, d = this.d, dpr = ov.dpr, cam = g.camera;
    ctx.textAlign = 'center';
    for (const n of Object.values(d.npcs)) {
      const dist = Math.hypot(n.x - cam.position.x, n.z - cam.position.z);
      if (dist > 45) continue;
      const sp = ov._project(n.x, n.y + n.height + 0.35, n.z);
      if (!sp) continue;
      const work = n.waving;
      ctx.globalAlpha = Math.min(1, 1.6 - dist / 45);
      if (work) {
        const talkStep = QUESTS.some((q) => { const s = d.step(q.id); return s && s.type === 'talk' && s.npc === n.id; });
        ctx.font = `700 ${26 * dpr}px Fredoka Variable, system-ui`;
        ctx.lineWidth = 4 * dpr; ctx.strokeStyle = 'rgba(40,24,0,.85)';
        ctx.strokeText(talkStep ? '?' : '!', sp[0], sp[1] - 16 * dpr); ctx.fillStyle = talkStep ? '#ffe9a8' : '#ffc53d'; ctx.fillText(talkStep ? '?' : '!', sp[0], sp[1] - 16 * dpr);
      }
      if (dist < 16) {
        ctx.font = `600 ${12 * dpr}px Fredoka Variable, system-ui`;
        ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(n.name, sp[0], sp[1]); ctx.fillStyle = '#fff6dc'; ctx.fillText(n.name, sp[0], sp[1]);
      }
    }
    ctx.globalAlpha = 1;
    // the tracked objective
    const t = d.target();
    if (!t || !g.me.alive) return;
    const ty = g.terrain.height(t.x, t.z) + 2.6;
    _p.set(t.x, ty, t.z).project(cam);
    const W = ov.canvas.width, H = ov.canvas.height;
    let x = (_p.x * 0.5 + 0.5) * W, y = (-_p.y * 0.5 + 0.5) * H;
    const behind = _p.z > 1;
    if (behind) { x = W - x; y = H - 40 * dpr; }
    const m = 34 * dpr;
    const off = behind || x < m || x > W - m || y < m || y > H - m;
    x = Math.min(W - m, Math.max(m, x)); y = Math.min(H - m, Math.max(m, y));
    const dist = Math.round(Math.hypot(t.x - g.me.pos.x, t.z - g.me.pos.z));
    if (dist < 4 && !off) return;
    this._diamond(ctx, x, y, 13 * dpr);
    ctx.font = `700 ${12 * dpr}px Fredoka Variable, system-ui`;
    ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.strokeText(`${dist} m`, x, y + 22 * dpr); ctx.fillStyle = '#ffe9a8'; ctx.fillText(`${dist} m`, x, y + 22 * dpr);
  }

  // places, people with work for you and the objective on the minimap (world units, rotated already)
  drawMinimap(ctx, scale, focus, radius) {
    const d = this.d;
    ctx.textAlign = 'center';
    ctx.font = `${12 / scale}px system-ui`;
    for (const p of Object.values(POIS)) if (Math.hypot(p.x - focus.pos.x, p.z - focus.pos.z) < radius + 20) ctx.fillText(p.icon, p.x, p.z);
    for (const n of Object.values(d.npcs)) if (n.waving) { ctx.fillStyle = '#ffc53d'; ctx.beginPath(); ctx.arc(n.x, n.z, 2.2, 0, Math.PI * 2); ctx.fill(); }
    const t = d.target();
    if (!t) return;
    let tx = t.x, tz = t.z;
    const dx = tx - focus.pos.x, dz = tz - focus.pos.z, l = Math.hypot(dx, dz);
    if (l > radius - 6) { tx = focus.pos.x + (dx / l) * (radius - 6); tz = focus.pos.z + (dz / l) * (radius - 6); }
    ctx.save(); ctx.translate(tx, tz); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffc53d'; ctx.strokeStyle = '#3a2600'; ctx.lineWidth = 0.8;
    ctx.fillRect(-2.6, -2.6, 5.2, 5.2); ctx.strokeRect(-2.6, -2.6, 5.2, 5.2); ctx.restore();
  }
}
