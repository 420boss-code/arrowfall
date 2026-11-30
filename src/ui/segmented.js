// Turns a <select> with a few options into a row of chips you tap to pick. The select stays in the
// page (visually hidden but focusable) as the source of truth, so code that reads or sets
// select.value, keyboard users and tests all keep working; the chips follow it.
import { escapeHtml } from '../core/utils.js';

// looked up on first use: this module is also imported (never run) by the Node server
let VALUE = null;

export function segmented(select, labels = {}) {
  if (!select || select.dataset.seg) return;
  VALUE = VALUE || Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  select.dataset.seg = '1';
  select.classList.add('segSource');
  const wrap = document.createElement('div');
  wrap.className = 'seg';
  wrap.setAttribute('role', 'radiogroup');
  select.after(wrap);
  const sync = () => {
    wrap.innerHTML = [...select.options].map((o) =>
      `<button type="button" role="radio" class="segBtn${o.value === VALUE.get.call(select) ? ' on' : ''}" data-v="${escapeHtml(o.value)}" aria-checked="${o.value === VALUE.get.call(select)}" ${o.disabled ? 'disabled' : ''} title="${escapeHtml(o.textContent)}">${labels[o.value] || escapeHtml(o.textContent)}</button>`).join('');
  };
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('.segBtn');
    if (!b || b.disabled) return;
    VALUE.set.call(select, b.dataset.v);
    select.dispatchEvent(new Event('change', { bubbles: true }));
    sync();
  });
  // follow changes made from code: value set directly, or an option disabled
  Object.defineProperty(select, 'value', { configurable: true, get() { return VALUE.get.call(this); }, set(v) { VALUE.set.call(this, v); sync(); } });
  select.addEventListener('change', sync);
  new MutationObserver(sync).observe(select, { subtree: true, attributes: true, attributeFilter: ['disabled'] });
  sync();
}

import { MAPS } from '../world/maps.js';
export const MAP_LABELS = Object.fromEntries(Object.entries(MAPS).map(([id, m]) => [id, `${m.icon} ${m.name}`]));
export const MODE_LABELS = { tdm: '⚔️ Team Deathmatch', kotf: '👑 King of the Field' };
export const DIFF_LABELS = { easy: '🙂 Easy', normal: '😐 Normal', hard: '😈 Hard' };
