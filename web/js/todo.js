// "What is left": a different list for each way people come in, worked out from the job itself. Tapping an item goes there and explains it.
import { $, esc } from './ui.js';
import { t } from './i18n.js';
import { tour } from './tour.js';
import { problems } from './plan.js';
export const PATHS = ['plan', 'quote', 'work', 'bill', 'design'];
const sized = j => j.sample || j.touched || j.rooms.length > 1 || j.rooms.some(r => r.l !== 12 || r.w !== 10 || r.h !== 10 || (r.things || []).length);
const DO = { // key: [step in the app, where it is, is it done?]
  size: [1, '.dims', j => sized(j)], open: [1, '#gop', j => j.rooms.every(r => r.openings.some(o => o.type === 'door')) && j.rooms.some(r => r.openings.some(o => o.type !== 'door'))], what: [1, '#gwork', j => j.rooms.every(r => Object.values(r.work).some(Boolean)) && (j.sample || j.seenwork || j.rooms.some(r => Object.values(r.work).filter(Boolean).length > 1))], rule: [1, '#grule', j => j.rule.deduct !== 'unsaid'],
  furn: [1, '.dgo', j => j.rooms.some(r => (r.things || []).length > 2) && !j.rooms.some(r => problems(r).length)], q1: [2, '#gbids, .quo, [data-do=addquo]', j => j.quotes.some(q => q.rate > 0) || j.bids?.length > 0], q2: [2, '#gbids, [data-do=addquo]', j => j.quotes.filter(q => q.rate > 0).length + (j.bids?.length || 0) > 1],
  link: [3, '[data-do=link], .share', j => !!j.link], steps: [3, '.stepsr', (j, c, p) => p.want > 0 && p.done >= p.want], snag: [3, '#snags', (j, c, p) => (j.snags.length ? j.snags.every(s => s.state === 'ok') : p.want > 0 && p.done >= p.want)], extra: [3, '#gextra', j => !j.extras.some(e => e.state === 'asked' && e.by === 'contractor')],
  bill: [4, '#paste', j => j.bill.lines.some(l => l.amount > 0)], ask: [4, '.plate', (j, c) => j.bill.lines.length > 0 && !(c.doubt > 0)], agree: [5, '.surf', (j, c) => c.count > 0 && c.agreed >= c.count], pay: [5, '#paybox', (j, c) => c.billed > 0 && !(c.now > 0)], slip: [5, '.foot .tape', j => !!j.slipped] };
const LIST = { plan: ['size', 'open', 'what', 'rule', 'q1', 'q2', 'link', 'agree'], quote: ['size', 'open', 'what', 'q1', 'q2', 'rule', 'link', 'agree'], work: ['size', 'open', 'what', 'link', 'steps', 'extra', 'snag', 'agree', 'pay'], bill: ['size', 'open', 'rule', 'bill', 'ask', 'link', 'agree', 'pay', 'slip'], design: ['furn', 'what', 'rule', 'q1', 'q2', 'link', 'agree'] };
export const pathOf = j => PATHS.includes(j.path) ? j.path : j.bill?.lines?.length ? 'bill' : j.link ? 'work' : j.quotes?.length ? 'quote' : 'plan';
export const todo = (j, chk, p) => LIST[pathOf(j)].map(k => ({ k, step: DO[k][0], at: DO[k][1], done: !!DO[k][2](j, chk, p) }));
/** One line above every step: how much is left and what comes next. */
export function bar(items) { const n = items.filter(x => !x.done), d = items.length - n.length; return `<div class="left"><button data-left aria-label="${esc(t('leftH'))}"><span class="ring" style="--p:${d / items.length * 100}"><b>${d}/${items.length}</b></span><span><small>${n.length ? t('leftN', { n: n.length }) : t('leftAll')}</small><b>${n.length ? t('do_' + n[0].k) : t('leftDone')}</b></span></button>${n.length ? `<button class="btn small" data-next1>${t('leftGo')}</button>` : ''}</div>`; }
export function panel(D, j, items, o) { // o.go(item), o.path(name), o.all()
  const p = pathOf(j); D.innerHTML = `<h2>${t('leftH')}</h2><p class="lead" style="margin-bottom:.6rem">${t('leftL')}</p><div class="chips">${PATHS.map(k => `<button class="chip" data-path="${k}" aria-pressed="${k === p}">${t('pa_' + k)}</button>`).join('')}</div><ol class="todo">${items.map((x, i) => `<li class="${x.done ? 'done' : ''}"><button data-i="${i}"><i>${x.done ? '✓' : i + 1}</i><span><b>${t('do_' + x.k)}</b>${x.done ? '' : `<small>${t('dg_' + x.k)}</small>`}</span></button></li>`).join('')}</ol><div class="acts"><button class="btn small tape" data-all>${t('leftTour')}</button><button class="btn small line" data-close>${t('close')}</button></div>`;
  D.onclick = e => { if (e.target === D) return D.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.path) { o.path(b.dataset.path); return; } if ('close' in b.dataset) return D.close(); D.close(); if (b.dataset.i) o.go(items[b.dataset.i]); else o.all(); }; if (!D.open) D.showModal();
}
/** Walk through only what this person still has to do. */
export const walk = (items, step, first = []) => tour('left', [...first, ...items.filter(x => !x.done).map(x => ({ at: x.at, k: 'dg_' + x.k, h: 'do_' + x.k, go: () => step(x.step) }))]);
