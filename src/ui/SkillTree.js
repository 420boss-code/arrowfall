// The skill tree screen: XP and levels earned by playing, points to spend, and three branches of
// skills with prerequisites. Saved in this browser (localStorage), like the marketplace.
import { SKILLS, BRANCHES, MAX_POINTS, xpForLevel, levelFor, pointsFor, cleanSkills, spentOn, canLearn } from '../core/skills.js';
import { escapeHtml } from '../core/utils.js';

const KEY = 'arrowfall-skills';
const $ = (id) => document.getElementById(id);

export class SkillTree {
  constructor(game) {
    this.game = game;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = null; }
    this.xp = Math.max(0, Math.floor(Number(s && s.xp) || 0));
    this.learned = cleanSkills(s && s.learned, this.points);
  }

  get level() { return levelFor(this.xp); }
  get points() { return pointsFor(this.xp); }
  get unspent() { return this.points - spentOn(this.learned); }

  save() { try { localStorage.setItem(KEY, JSON.stringify({ xp: this.xp, learned: this.learned })); } catch { /* private mode */ } }

  addXp(n) {
    if (!(n > 0)) return;
    const before = this.level;
    this.xp += n;
    this.save();
    if (this.level > before && this.game.hud && this.game.state === 'playing') {
      this.game.hud.centre(`Level ${this.level}! <small>${this.points < MAX_POINTS ? 'A skill point is ready in the skill tree.' : 'Every skill can now be learned.'}</small>`, 2.5);
    }
    this.badge();
  }

  learn(id) {
    if (!canLearn(id, this.learned, this.points)) return false;
    this.learned = cleanSkills([...this.learned, id], this.points);
    this.save();
    return true;
  }

  respec() { this.learned = []; this.save(); }

  badge() {
    const b = $('skBadge');
    if (b) { b.textContent = this.unspent; b.parentElement.classList.toggle('hidden', this.unspent <= 0); }
  }

  render() {
    const lvl = this.level, have = this.xp - xpForLevel(lvl - 1), need = xpForLevel(lvl) - xpForLevel(lvl - 1);
    $('skLevel').textContent = lvl;
    $('skXpFill').style.width = `${this.points >= MAX_POINTS ? 100 : Math.min(100, (have / need) * 100)}%`;
    $('skXpText').textContent = this.points >= MAX_POINTS ? `${this.xp} XP – every point earned` : `${have} / ${need} XP to level ${lvl + 1}`;
    $('skPoints').textContent = this.unspent;
    $('skPointsWord').textContent = this.unspent === 1 ? 'point' : 'points';
    $('skTree').innerHTML = Object.entries(BRANCHES).map(([bid, br]) => {
      const nodes = Object.entries(SKILLS).filter(([, k]) => k.branch === bid);
      const tiers = [1, 2, 3, 4, 5].map((t) => nodes.filter(([, k]) => k.tier === t));
      const spent = spentOn(this.learned.filter((id) => SKILLS[id].branch === bid));
      return `<div class="skBranch ${bid}" style="--clan:${br.colour}"><h3>${br.name} <small>${spent} ${spent === 1 ? "pt" : "pts"}</small></h3><p class="skTitle">${br.title}</p><p class="skBlurb">${br.blurb}</p>` +
        tiers.map((row) => `<div class="skTier">${row.map(([id, k]) => {
          const got = this.learned.includes(id), can = canLearn(id, this.learned, this.points);
          const missing = k.req.filter((r) => !this.learned.includes(r)).map((r) => SKILLS[r].name);
          const state = got ? 'got' : can ? 'can' : 'locked';
          const why = got ? 'Learned' : missing.length ? `Needs ${missing.join(' and ')}` : this.unspent < k.cost ? `Needs ${k.cost} point${k.cost > 1 ? 's' : ''}` : 'Click to learn';
          return `<button class="skNode ${state}${k.tier === 5 ? ' cap' : ''}" data-skill="${id}" ${can ? '' : 'aria-disabled="true"'}>
            <span class="skCost">${k.cost}</span><b>${escapeHtml(k.name)}</b><small>${escapeHtml(k.desc)}</small><em>${why}</em></button>`;
        }).join('')}</div>`).join('<div class="skLink"></div>') + '</div>';
    }).join('');
    $('skTree').querySelectorAll('.skNode.can').forEach((b) => b.addEventListener('click', () => {
      if (this.learn(b.dataset.skill)) { $('skStatus').textContent = `Learned ${SKILLS[b.dataset.skill].name}. It applies from your next match.`; this.render(); }
    }));
    this.badge();
  }
}
