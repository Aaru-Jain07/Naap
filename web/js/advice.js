// What to change in a room and why, what it all costs together, and who could do it. Rules use only what was measured or seen; the AI may add what it sees, never a price.
import { esc, ftText } from './ui.js';
import { t } from './i18n.js';
import { THINGS } from './things.js';
import { called } from './mark.js';
const rgb = h => /^#[0-9a-f]{6}$/i.test(h || '') ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : null, lum = h => { const c = rgb(h); return c ? c[0] * .3 + c[1] * .59 + c[2] * .11 : 255; };
/** seen: what the photos showed, with look and why. -> [{k, do, why}] in the order of what changes the room most */
export function tips(r, seen = [], made = () => false) {
  const O = [], T = r.things, add = (k, d, why, worn) => O.push({ k, do: d, why, worn }); for (const q of seen) if (q.look === 'damaged' || q.look === 'worn') add(q.k, q.look === 'damaged' ? 'new' : 'fix', q.why || t('rw_' + q.look), 1);
  const many = T.filter(x => made(x.k) && new Set([...(x.c3 || []), x.c, ...(x.c2 || [])].filter(Boolean)).size > 1); if (many.length) add(many[0].k, 'fix', t('adMany', { n: many.length })); const s = T.find(x => x.k === 'falseceil'); if (s && lum(s.c) < 175) add('falseceil', 'fix', t('adShape')); add('walls', 'fix', t('adAccent')); if (r.floor === 'marble') add('floor', 'keep', t('adMarble'));
  for (const x of T) if (/^(sideboard|tvunit|bookshelf|crockery|mandir)$/.test(x.k) && lum(x.c) < 90) { add(x.k, 'keep', t('adDark')); break; }
  const b = T.find(x => /^bed/.test(x.k) && x.k !== 'bedside'); if (b) { const side = b.a % 180 === 0, near = T.filter(x => x !== b && THINGS[x.k]?.on === 'floor' && x.h > 1.2 && !/^(bedside|chair|stool|officechair|dresser)$/.test(x.k)); let g = 9; for (const x of near) { const e = x.a % 180 === 0 ? [x.w, x.d] : [x.d, x.w], f = side ? [b.w, b.d] : [b.d, b.w], dx = Math.abs(x.x - b.x) - (e[0] + f[0]) / 2, dy = Math.abs(x.y - b.y) - (e[1] + f[1]) / 2; if (Math.min(dx, dy) < 0) g = Math.min(g, Math.max(dx, dy)); } if (g > .1 && g < 1.8) add('bed', 'keep', t('adGap', { d: ftText(g), n: called(b.k) })); }
  return O;
}
const FIX = { walls: 'rn_walls', ceiling: 'rn_ceiling', floor: 'rn_floor' };
export const tipRows = L => L.map(q => `<li class="d_${q.do}"><b>${esc(FIX[q.k] ? t(FIX[q.k]) : called(q.k))}</b><em>${q.do === 'fix' && !q.worn ? t('adDo') : t('rd_' + q.do)}</em><p>${esc(q.why)}</p></li>`).join('');
/** Keep-aside and GST on top of the work. */
export const full = ([a, b], o) => [a, b].map(v => Math.round(v * (o.aside ? 1.1 : 1) * (o.gst ? 1.18 : 1) / 100) * 100);
const WHO = { all: 'interior renovation contractor', paint: 'house painting contractor', lam: 'carpenter laminate furniture work', floor: 'marble floor polishing service' };
export const trades = W => ['all', ...(W.some(x => /paint/.test(x.k)) ? ['paint'] : []), ...(W.some(x => x.k === 'laminate' || x.k === 'door') ? ['lam'] : []), ...(W.some(x => x.k === 'polish') ? ['floor'] : [])];
const q = (who, place) => encodeURIComponent(`${WHO[who]} near ${place}, India`);
export const near = (W, c) => `<h3>${t('adCon')}</h3><p class="afn">${t('adConL')}</p><div class="adp"><label class="f">${t('adPlace')}<input name="place" value="${esc(c.place)}" maxlength="60" placeholder="400056" autocomplete="postal-code"></label><button type="button" class="btn small tape" data-near>${t('adShow')}</button></div>${c.on && c.place ? `<div class="chips">${trades(W).map(k => `<button type="button" class="chip" data-who="${k}" aria-pressed="${k === c.who}">${t('adT_' + k)}</button>`).join('')}</div><iframe class="adm" title="${esc(t('adCon'))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${q(c.who, c.place)}&output=embed"></iframe><p><a class="btn small line" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${q(c.who, c.place)}">${t('adOpen')}</a></p>` : ''}<button type="button" class="btn small line" data-msg>${t('adList')}</button>`;
