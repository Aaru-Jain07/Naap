// "What should change?": every thing found in the room, one by one, with its own picture: keep it, repair it, replace it or take it out. The answers go into the 3D room, the work list and the contractor's page.
import { copy, esc, ftText, toast } from './ui.js';
import { t } from './i18n.js';
import { called } from './mark.js';
import { THINGS } from './things.js';
export const CALM = ['#efe9da', '#d8cbb3', '#a9b8a5', '#8a5a36', '#c9a06a', '#4a3022'], FIXED = ['walls', 'ceiling', 'floor'], DO = ['keep', 'fix', 'new', 'out'];
const nm = k => FIXED.includes(k) ? t('rn_' + k) : called(k), can = k => k === 'walls' ? DO.slice(0, 2) : FIXED.includes(k) || k === 'door' || k === 'window' ? DO.slice(0, 3) : DO;
/** Facts that can be seen or worked out, never a guess about damage. -> {do, why} or null */
export function hint(q, room) {
  if (q.look === 'damaged' || q.look === 'worn') return { do: q.look === 'damaged' && !q.m ? 'new' : 'fix', why: q.why || t('rw_' + q.look) }; const n = new Set([q.c, ...(q.c2 || [])].filter(Boolean)).size;
  if (THINGS[q.k]?.fit && n > 1) return { do: 'fix', why: t('rw_many', { n }) }; if (q.k === 'floor' && room.floor === 'marble') return { do: 'keep', why: t('rw_marble') }; if (q.k === 'wardrobe' && q.h && q.h < room.h - 1.5) return { do: 'keep', why: t('rw_loft', { h: ftText(room.h - q.h) }) }; return null;
}
/** The list of one room as plain lines, for a message or for the contractor. */
export const lines = r => (r.renew || []).map(x => `${nm(x.k)}: ${t('rd_' + x.do)}${x.why ? '. ' + x.why : ''}`);
/** D: dialog. list: [{room, items: [{k, id, pic, c, c2, w, h, look, why}]}]. o.done(list of answers): called once, after "Show it". */
export function renew(D, list, o) {
  let calm = CALM[0]; for (const L of list) for (const q of L.items) { q.m = !!THINGS[q.k]?.fit; q.do ||= 'keep'; q.tip = hint(q, L.room); }
  const all = () => list.flatMap(L => L.items), many = all().filter(q => q.tip?.do === 'fix' && q.m && q.c2?.length);
  const draw = () => { const y = D.scrollTop, n = all().filter(q => q.do !== 'keep').length; D.innerHTML = `<div class="rn"><h2>${t('rnH')}</h2><p class="lead">${t('rnL', { n: all().length })}</p>
    ${many.length > 1 ? `<div class="rn1"><b>${t('rnMany', { n: many.length })}</b><p>${t('rnManyL')}</p><div class="rnc">${CALM.map(c => `<button type="button" data-calm="${c}" aria-pressed="${c === calm}" aria-label="${c}" style="background:${c}"></button>`).join('')}<button type="button" class="btn small" data-one>${t('rnOne')}</button></div></div>` : ''}
    ${list.map((L, a) => `<section><h3>${esc(L.room.name)}</h3>${L.items.map((q, b) => `<div class="rni d_${q.do}">${q.pic ? `<img src="${q.pic}" alt="">` : `<i style="background:${q.c || '#d8cbb3'}"></i>`}<div><b>${esc(nm(q.k))}</b><small>${q.w && !FIXED.includes(q.k) ? ftText(q.w) + (q.h && q.h > .5 ? ' × ' + ftText(q.h) : '') : ''}</small>${q.tip ? `<p>${esc(q.tip.why)}${q.tip.do !== q.do && q.tip.do !== 'keep' ? ` <button type="button" class="link" data-tip="${a}:${b}">${t('rnTry', { d: t('rd_' + q.tip.do) })}</button>` : ''}</p>` : ''}</div><div class="rnd" role="group" aria-label="${esc(nm(q.k))}">${can(q.k).map(d => `<button type="button" data-do="${a}:${b}:${d}" aria-pressed="${q.do === d}">${t('rd_' + d)}</button>`).join('')}</div>${q.do === 'fix' && q.m || q.do === 'new' && THINGS[q.k]?.c || q.k === 'walls' && q.do !== 'keep' ? `<div class="rnc">${CALM.map(c => `<button type="button" data-col="${a}:${b}:${c}" aria-pressed="${(q.to || calm) === c}" aria-label="${c}" style="background:${c}"></button>`).join('')}</div>` : ''}</div>`).join('')}</section>`).join('')}
    <div class="acts phgo"><button type="button" class="btn tape" data-ok>${n ? t('rnOk', { n }) : t('rnOk0')}</button>${n ? `<button type="button" class="btn small line" data-cp>${t('rnCopy')}</button>` : ''}</div></div>`; D.scrollTop = y; };
  const at = s => { const [a, b, v] = s.split(':'); return [list[a].items[b], v]; }, close = () => { D.classList.remove('wide'); D.onclick = null; };
  const answers = () => list.map(L => ({ room: L.room, items: L.items, renew: L.items.filter(q => q.do !== 'keep').map(q => ({ k: q.k, do: q.do, c: q.do === 'out' ? '' : q.to || (q.m || q.k === 'walls' ? calm : ''), why: q.tip && q.tip.do === q.do ? q.tip.why : '' })) }));
  D.onsubmit = D.oninput = D.onchange = null; D.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.calm) calm = d.calm; else if ('one' in d) for (const q of many) { q.do = 'fix'; q.to = calm; } else if (d.do) { const [q, v] = at(d.do); q.do = v; } else if (d.tip) { const [q] = at(d.tip); q.do = q.tip.do; } else if (d.col) { const [q, v] = at(d.col); q.to = v; } else if ('cp' in d) { await copy(answers().filter(L => L.renew.length).map(L => L.room.name + '\n' + lines(L).map(s => '- ' + s).join('\n')).join('\n\n')); return toast(t('copied')); } else if ('ok' in d) { const A = answers(); D.close(); return o.done(A); } else return; draw(); };
  D.addEventListener('close', close, { once: true }); D.classList.add('wide'); draw(); D.scrollTop = 0; if (!D.open) D.showModal();
}
/** The answers become the room: new colours, things taken out, and the measured work each one needs. */
export function carryOut(A, finish) {
  for (const { room: r, items, renew: N } of A) { r.renew = N; for (const q of items) { const x = r.things.find(x => x.id === q.id), c = q.to || N.find(n => n.k === q.k)?.c;
    if (q.k === 'walls') { r.work.wall_paint = q.do !== 'keep'; if (q.do !== 'keep') for (let i = 0; i < 4; i++) { r.col[i] = c; finish(r, i, 'p', true); } } else if (q.k === 'ceiling') { r.work.ceiling_paint = q.do === 'fix'; r.work.false_ceiling = q.do === 'new'; } else if (q.k === 'floor') r.work.floor_tile = r.work.skirting = q.do === 'new'; if (!x) continue;
    if (q.do === 'out') r.things = r.things.filter(y => y !== x); else if (q.do !== 'keep') { if (THINGS[x.k].c && c) { x.c = c; delete x.c3; delete x.sk; if (x.c2?.length) x.c2 = [c]; } if (THINGS[x.k].fit) x.m = true; } else if (THINGS[x.k].fit) x.m = false; } r.work.wardrobe = r.things.some(x => x.m && THINGS[x.k].fit); }
}
