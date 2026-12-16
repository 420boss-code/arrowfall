// Heading-up circular minimap. The terrain/forest layer is pre-rendered once; only dots are drawn per frame.
import { CONFIG } from '../config.js';

const PX = 2;
const VIEW_M = 130; // metres across the minimap

export class Minimap {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.timer = 0;
    this._prerender();
  }

  // Called again when the map changes (Game.setMap).
  _prerender() {
    const M = this.game.terrain.M, mm = this.game.terrain.look.minimap; // the season's colours
    this.mapSize = M.size;
    // big maps (story mode) get fewer pixels a metre so the picture stays a sensible size
    const PX_PER_M = this.px = Math.min(PX, 2100 / M.size);
    const size = Math.round(M.size * PX_PER_M);
    const bg = document.createElement('canvas');
    bg.width = bg.height = size;
    const c = bg.getContext('2d');
    c.fillStyle = mm.floor;
    c.fillRect(0, 0, size, size);
    const half = M.size / 2;
    if (this.game.terrain.groundCanvas) c.drawImage(this.game.terrain.groundCanvas, 0, 0, size, size); // story: the painted ground
    if (M.fieldRadius > 0) {
      c.fillStyle = mm.field;
      c.beginPath();
      c.arc(size / 2, size / 2, M.fieldRadius * PX_PER_M, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = mm.trees;
    for (const t of this.game.forest.trees) {
      c.beginPath();
      c.arc((t.x + half) * PX_PER_M, (t.z + half) * PX_PER_M, Math.max(1.2, t.canopyW * 0.35 * PX_PER_M), 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#9a9a92';
    for (const r of this.game.forest.fieldRocks) {
      c.beginPath(); c.arc((r.x + half) * PX_PER_M, (r.z + half) * PX_PER_M, r.s * 1.2 * PX_PER_M, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = '#6b4d33'; c.lineWidth = 3;
    for (const l of this.game.forest.logs) {
      const dx = Math.cos(l.ang) * l.len / 2, dz = Math.sin(l.ang) * l.len / 2;
      c.beginPath();
      c.moveTo((l.x - dx + half) * PX_PER_M, (l.z - dz + half) * PX_PER_M);
      c.lineTo((l.x + dx + half) * PX_PER_M, (l.z + dz + half) * PX_PER_M);
      c.stroke();
    }
    // story mode: buildings and walls as roofs seen from above
    if (this.game.scenery) {
      c.fillStyle = '#5a4f47';
      for (const o of this.game.scenery.obstacles) {
        if (o.kind !== 3 || o.r < 0.8) continue;
        c.save(); c.translate((o.x + half) * PX_PER_M, (o.z + half) * PX_PER_M); c.rotate(-o.ang);
        c.fillRect(-o.hx * PX_PER_M, -o.hz * PX_PER_M, o.hx * 2 * PX_PER_M, o.hz * 2 * PX_PER_M); c.restore();
      }
    }
    // solid props (snowmen, hay bales, standing stones, ruins…): a dot each, outlined so they show
    c.strokeStyle = 'rgba(20, 24, 30, 0.7)'; c.lineWidth = 1.5;
    for (const d of this.game.forest.decor || []) {
      const col = this.game.forest.constructor.decorColour(d.kind);
      if (!col) continue;
      c.fillStyle = col;
      c.beginPath(); c.arc((d.x + half) * PX_PER_M, (d.z + half) * PX_PER_M, d.kind === 'tower' ? 4.5 : 2.6, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    this.bg = bg;
  }

  update(dt) {
    // 30 Hz is plenty for a minimap
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 1 / 30;
    const g = this.game;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const scale = W / VIEW_M;
    const me = g.player.archer;
    const focus = me.alive || !g.player.spectating ? me : g.player.spectating;
    const S = this.mapSize || CONFIG.map.size, half = S / 2;
    const yaw = me.alive ? me.yaw : g.player.specYaw;
    ctx.save();
    ctx.clearRect(0, 0, W, W);
    ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2 - 1, 0, Math.PI * 2); ctx.clip();
    ctx.translate(W / 2, W / 2);
    // heading-up: rotate so the facing direction (-Z at yaw 0) points to the top
    ctx.rotate(yaw);
    ctx.scale(scale, scale);
    ctx.translate(-focus.pos.x, -focus.pos.z);
    ctx.drawImage(this.bg, -half, -half, S, S);
    if (g.mode === 'kotf') {
      ctx.strokeStyle = g.zoneColour(); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, CONFIG.rules.kotfZoneRadius, 0, Math.PI * 2); ctx.stroke();
    }
    const dot = (x, z, col, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, z, r, 0, Math.PI * 2); ctx.fill(); };
    for (const h of g.health.herbs) if (h.ready) dot(h.x, h.z, '#ff7a96', 1.3);
    const myTeam = me.team;
    for (const a of g.archers) {
      if (a === me || !a.active) continue;
      if (g.ffa) {
        // free-for-all: only rivals close enough to hear
        if (a.alive && a.pos.distanceTo(me.pos) < 22) dot(a.pos.x, a.pos.z, `#${(a.colour || 0xff4a3a).toString(16).padStart(6, '0')}`, 1.5);
        continue;
      }
      if (a.team === myTeam) {
        const fc = g.factions && a.colour !== undefined ? a.colour : null;
        const c = fc !== null ? `${(fc >> 16) & 255},${(fc >> 8) & 255},${fc & 255}` : myTeam === 'blue' ? '90,160,255' : '255,110,90';
        dot(a.pos.x, a.pos.z, `rgba(${c},${a.alive ? 1 : 0.35})`, a.human ? 1.9 : 1.4);
      } else if (a.alive && g.isSpotted(a, myTeam)) {
        dot(a.pos.x, a.pos.z, g.factions && a.colour !== undefined ? `#${a.colour.toString(16).padStart(6, '0')}` : myTeam === 'blue' ? '#ff4a3a' : '#4a8fff', 1.5);
      }
    }
    if (g.story) g.story.drawMinimap(ctx, scale, focus, VIEW_M / 2);
    ctx.restore();
    // player marker (always centre, pointing up)
    ctx.fillStyle = me.alive ? '#ffffff' : '#888';
    ctx.beginPath();
    ctx.moveTo(W / 2, W / 2 - 7); ctx.lineTo(W / 2 - 5, W / 2 + 5); ctx.lineTo(W / 2 + 5, W / 2 + 5);
    ctx.closePath(); ctx.fill();
  }
}
