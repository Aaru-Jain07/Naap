// "See it renovated": the same corner before and after, in a few looks, with what each would cost. Areas come from the measured room; rates are published Indian ranges until the contractor gives his own.
import { area, copy, esc, mem, money, toast } from './ui.js';
import { t } from './i18n.js';
import { unit } from './shared.js';
import { surfaces } from './measure.js';
import { THINGS } from './things.js';
/** Rupees per sq ft, before GST, read on 31 December 2026. laminate = new sheet on the shutters, the old box stays. */
export const RATES = { wall_paint: [14, 22], wall_paint2: [25, 45], ceiling_paint: [14, 22], polish: [25, 60], laminate: [150, 420] };
const FROM = [['Asian Paints', 'https://www.asianpaints.com/blogs/painting-cost-per-sq-ft-india.html'], ['NoBroker, marble polish', 'https://www.nobroker.in/forum/user-polls/how-much-does-it-cost-to-polish-marble-floors/'], ['NoBroker, laminate', 'https://www.nobroker.in/interiors/design-guides/two-color-sunmica-designs-for-wardrobe/']];
export const LOOKS = { calm: { wall: '#f4f0e6', one: '#d8cbb3', lam: '#efe9da', soft: '#a9b8a5' }, wood: { wall: '#f1e8d8', one: '#cdb898', lam: '#8a5a36', soft: '#b0603f' }, green: { wall: '#f0f1e8', one: '#9fae98', lam: '#c9a06a', soft: '#5d7a6c' }, save: { wall: '#f6f2e8', one: '', lam: '', soft: '' } };
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
/** Pieces that get a new sheet: carpenter-made ones and bedside tables. Old solid wood and the mandir are left alone. */
export const made = k => k === 'bedside' || !!(THINGS[k]?.fit && THINGS[k].c) && k !== 'sideboard' && k !== 'mandir';
const SOFT = /^(bed|bedq|bed1|sofa3|sofa2|sofal|curtain)$/, front = x => x.w * x.h, fitted = r => r.things.filter(x => made(x.k));
/** The wall behind the bed or the sofa carries the one stronger shade. */
const mainWall = r => { const b = r.things.find(x => /^(bed|bedq|bed1|sofa3|sofal|tvunit)$/.test(x.k)); return b ? Math.max(0, [0, 270, 180, 90].indexOf(((b.a % 360) + 360) % 360)) : 0; };
/** r: a room (changed in place). k: which look. */
export function dressUp(r, k) {
  const L = LOOKS[k], m = mainWall(r); for (let i = 0; i < 4; i++) r.col[i] = L.one && i === m ? L.one : L.wall; (r.tint ||= {}).c = '#fffdf8'; if (!L.lam) return r;
  for (const x of fitted(r)) { x.c = L.lam; if (x.c2?.length) x.c2 = [L.lam]; } for (const x of r.things) if (SOFT.test(x.k)) x.c = L.soft; return r;
}
/** What a look needs, line by line: [{k, a: sq ft, lo, hi, n}] */
export function work(r, k, fine) {
  const S = surfaces({ rooms: [{ ...r, work: { wall_paint: true, ceiling_paint: true }, off: (r.off || []).filter(o => o[0] === 't') }], rule: { deduct: 'yes' } }), sum = q => S.filter(s => s.kind === q).reduce((n, s) => n + s.area, 0), F = fitted(r), out = [{ k: 'wall_paint', a: sum('wall_paint'), r: RATES[fine ? 'wall_paint2' : 'wall_paint'] }, { k: 'ceiling_paint', a: sum('ceiling_paint'), r: RATES.ceiling_paint }];
  if (r.floor === 'marble') out.push({ k: 'polish', a: r.l * r.w, r: RATES.polish }); if (LOOKS[k].lam && F.length) out.push({ k: 'laminate', a: F.reduce((n, x) => n + front(x), 0), r: RATES.laminate, n: F.length }); return out.filter(x => x.a > 0);
}
/** mine: {kind: rate his contractor said}. -> [low, high] rupees */
export const cost = (W, mine = {}) => W.reduce(([a, b], x) => { const m = +mine[x.k]; return [a + x.a * (m || x.r[0]), b + x.a * (m || x.r[1])]; }, [0, 0]).map(v => Math.round(v / 100) * 100);
/** Which look to start with, and why. */
export function suggest(r, budget, fine, mine) {
  const mixed = fitted(r).filter(x => x.c2?.length).length, order = mixed > 1 ? ['calm', 'green', 'wood', 'save'] : ['wood', 'green', 'calm', 'save'], fits = k => !budget || cost(work(r, k, fine), mine)[1] <= budget, k = order.find(fits); if (!k) return { k: 'save', why: 'afOver' }; return { k, why: k === 'save' && budget ? 'afLess' : budget ? 'afFits' : mixed > 1 ? 'afMixed' : 'afWarm', n: mixed };
}
/** D: dialog. r: the room. H: the 3D house. rooms: all rooms. views: [{url, pose, w, h}] the person's own photos. o.use(look, fine): take it. */
export function after(D, r, H, rooms, views, o) {
  const mine = mem.get('myrates', {}) || {}; let fine = false, budget = +mem.get('budget', '') || 0, S = suggest(r, budget, fine, mine), k = S.k, v = 0, pos = 50; const P = new Map(), wide = matchMedia('(max-width:760px)').matches ? [800, 680] : [1080, 680], V = [...views, { pose: null, w: wide[0], h: wide[1] }];
  const ready = look => P.get(look + v), render = (look, q) => { const id = look + v; if (!P.has(id)) P.set(id, H.shot(look ? rooms.map(x => x === r ? dressUp(structuredClone(r), look) : x) : rooms, r, q.pose, q.w, q.h)); return P.get(id); };
  const range = ([a, b]) => a === b ? money(a) : `${money(a)} – ${money(b)}`;
  const draw = () => { const q = V[v], W = work(r, k, fine), y = D.scrollTop; D.innerHTML = `<div class="af"><h2>${t('afH', { n: esc(r.name) })}</h2><p class="lead">${t(q.url ? 'afL' : 'afL3')}</p>
    <div class="afs" style="aspect-ratio:${q.w}/${q.h};width:min(100%,${Math.round(66 * q.w / q.h)}vh);--p:${pos}%"><img alt="${esc(t('afNow'))}" src="${q.url || ready('') || BLANK}"><img class="b" alt="${esc(t('afThen'))}" src="${ready(k) || BLANK}" ${ready(k) ? '' : 'hidden'}>${ready(k) && (q.url || ready('')) ? '' : `<p role="status">${t('afWait')}</p>`}<b>${t('afNow')}</b><b>${t('afThen')}</b><i></i><input type="range" min="0" max="100" value="${pos}" aria-label="${esc(t('afSlide'))}"></div>
    ${V.length > 1 ? `<div class="mkt">${V.map((x, i) => `<button type="button" data-v="${i}" aria-pressed="${i === v}" ${x.url ? '' : 'class="tx"'}>${x.url ? `<img src="${x.thumb || x.url}" alt="${esc(t('mkPic', { n: i + 1 }))}">` : t('af3d')}</button>`).join('')}</div>` : ''}
    <div class="aflk">${Object.keys(LOOKS).map(x => `<button type="button" data-k="${x}" aria-pressed="${x === k}"><span>${[LOOKS[x].wall, LOOKS[x].one, LOOKS[x].lam, LOOKS[x].soft].filter(Boolean).map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${t('af_' + x)}</b><small>${range(cost(work(r, x, fine), mine))}</small>${x === S.k ? `<em>${t('afPick')}</em>` : ''}</button>`).join('')}</div>
    <p class="afw">${t(S.why, { n: S.n, b: money(budget) })}</p>
    <div class="afc"><label class="f">${t('afBudget')}<input name="budget" inputmode="numeric" value="${budget || ''}" placeholder="50000"></label><label class="f">${t('afPaint')}<select name="fine"><option value="">${t('afBasic')}</option><option value="1" ${fine ? 'selected' : ''}>${t('afFine')}</option></select></label></div>
    <h3>${t('afCost')}</h3><table class="aft"><thead><tr><th>${t('afRate')}</th><th>${t('afHis')}</th><th>₹</th></tr></thead><tbody>${W.map(x => `<tr><th>${t(x.k === 'polish' || x.k === 'laminate' ? 'af_k_' + x.k : x.k, { n: x.n })}<small>${area(x.a)} ${unit('wall_paint')} × ₹${x.r[0]} – ${x.r[1]}</small></th><td><input name="m_${x.k}" inputmode="decimal" value="${mine[x.k] || ''}" aria-label="${esc(t('afHis'))}"></td><td>${range(cost([x], mine))}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="2">${t('afTot')}</th><td><b>${range(cost(W, mine))}</b></td></tr></tfoot></table>
    <p class="afn">${t('afNote')} ${FROM.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</p><div class="acts phgo"><button type="button" class="btn tape" data-ok>${t('afUse')}</button><button type="button" class="btn small line" data-cp>${t('rnCopy')}</button><button type="button" class="btn small line" data-close>${t('close')}</button></div></div>`; D.scrollTop = y; if (!ready(k) || !q.url && !ready('')) setTimeout(() => { if (!D.open || V[v] !== q) return; if (!q.url && !ready('')) render('', q); render(k, q); draw(); }, 60); };
  const again = () => { S = suggest(r, budget, fine, mine); draw(); };
  D.onsubmit = null; D.oninput = e => { if (e.target.type === 'range') { pos = +e.target.value; e.target.parentElement.style.setProperty('--p', pos + '%'); } }; D.onchange = e => { const n = e.target.name, x = +String(e.target.value).replace(/[^\d.]/g, ''); if (n === 'budget') { budget = x; mem.set('budget', x || ''); S = suggest(r, budget, fine, mine); if (x) k = S.k; draw(); } else if (n === 'fine') { fine = !!e.target.value; again(); } else if (n?.startsWith('m_')) { if (x > 0 && x < 1e4) mine[n.slice(2)] = x; else delete mine[n.slice(2)]; mem.set('myrates', mine); again(); } };
  D.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.k) { k = d.k; if (pos > 85 || pos < 15) pos = 50; } else if (d.v) v = +d.v; else if ('cp' in d) { const W = work(r, k, fine); await copy(`${r.name}: ${t('af_' + k)}\n${W.map(x => `- ${t(x.k === 'polish' || x.k === 'laminate' ? 'af_k_' + x.k : x.k, { n: x.n })}: ${area(x.a)} ${unit('wall_paint')}, ${range(cost([x], mine))}`).join('\n')}\n${t('afTot')}: ${range(cost(W, mine))}\n${t('afNote')}`); return toast(t('copied')); } else if ('ok' in d) { D.close(); return o.use(k, fine, range(cost(work(r, k, fine), mine))); } else if ('close' in d) return D.close(); else return; draw(); };
  D.addEventListener('close', () => { D.classList.remove('wide'); D.onclick = D.oninput = D.onchange = null; H.unshot(); }, { once: true }); D.classList.add('wide'); if (!D.open) D.showModal(); draw(); D.scrollTop = 0;
}
