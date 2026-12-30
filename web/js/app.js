import { nav } from './nav.js';
import { $, $$, LOGO, api, area, copy, esc, feet, ftText, mem, money, pack, toast, uid, unpack } from './ui.js';
import { apply, langBar, speech, t } from './i18n.js';
import { KINDS, boxes, check, lineArea, material, progress, quotes } from './measure.js';
import { NAMES, bidTable, extrasHTML, formula, logHTML, roomLabel, shrink, states, stepsHTML, surfName, unit, whySize } from './shared.js';
import { RoomView } from './views.js';
import { advisor, quoteLink } from './advise.js';
import { ai, askAi, badge, deal, local, say as aiSay } from './deal.js';
import { floorOf, PAINTS, SHADES as TINTS } from './wallart.js';
import { INCHI, chat } from './inchi.js';
import { fresh, tour } from './tour.js';
import { photoRoom } from './photo.js';
import { adopt } from './plan.js';
import { bell } from './bell.js';
import { bar, panel, pathOf, todo, walk } from './todo.js';
import { home, lively } from './sample.js';
import qrcode from '../vendor/qrcode.mjs';

$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply();
const P = $('#panel'), qs = new URLSearchParams(location.search);
const newRoom = (name, l = 12, w = 10, h = 10) => ({ id: uid(), name, l, w, h, tileH: 0, proofH: 1, items: [], work: { wall_paint: true }, openings: [{ id: uid(), wall: 3, type: 'door', w: 3, h: 7 }] });
const newJob = () => ({ key: uid() + uid(), title: '', rooms: [newRoom(t('hall'))], rule: { deduct: 'unsaid' }, bill: { lines: [], total: 0, paid: 0 }, answers: {}, extras: [], log: [], quotes: [], done: {}, payments: [], upi: '', snags: [], plan: [30, 40, 30], mat: { cover: 130, coats: 2, tw: 24, th: 24, per: 4 }, colour: PAINTS[0], step: 1, at: Date.now() });
function sampleJob() {
  const j = newJob(); j.sample = true; j.rule.deduct = 'yes'; j.step = 4;
  Object.assign(j, home(t('hall'), t('bedroom'))); j.bids = [{ id: 'b1', name: 'Shree Painting', rates: { wall_paint: 24, ceiling_paint: 16 }, has: { putty: true, primer: true, coat2: true, material: true } }, { id: 'b2', name: 'Raju bhai', rates: { wall_paint: 27, ceiling_paint: 15 }, has: { putty: true, primer: true, coat2: true, material: true } }, { id: 'b3', name: 'Quick Paints', rates: { wall_paint: 21, ceiling_paint: 14 }, has: { primer: true, coat2: true, material: true } }]; j.picked = 'b1';
  return j;
}
const fix = j => { const d = newJob(); for (const k of ['quotes', 'done', 'payments', 'upi', 'snags', 'plan', 'mat', 'colour']) j[k] ??= d[k]; for (const r of j.rooms) { r.items ??= []; r.proofH ??= 1; } return adopt(j); };
let all = mem.get('jobs', []), job, ri = 0, chk, V, sel = null, busy = false, poll;
if (!Array.isArray(all)) all = [];
const h = qs.get('j'); if (qs.get('demo')) all = all.filter(j => !j.sample || j.token); job = qs.get('demo') ? Object.assign(sampleJob(), lively(t)) : qs.get('sample') ? (all.find(j => j.sample && !j.token) || sampleJob()) : all.find(j => j.key === (h || mem.get('last', ''))) || all[0] || newJob(); all.forEach(fix); fix(job);
if (qs.get('sample')) job.step = Math.min(5, +qs.get('step') || (qs.get('demo') ? 1 : 4));
history.replaceState(null, '', '/app' + location.hash); adopt(job);

const room = () => job.rooms[ri = Math.min(ri, job.rooms.length - 1)];
const body = () => ({ title: job.title, rooms: job.rooms, rule: job.rule, bill: job.bill, quotes: job.quotes, v: job.v });
let st; function save(push = true) {
  job.at = Date.now(); if (!all.includes(job)) all.unshift(job);
  if (!mem.set('jobs', all.slice(0, 40))) toast(t('offline')); mem.set('last', job.key);
  if (push && job.token) { clearTimeout(st); job.dirty = true; st = setTimeout(sync, 700); }
}
function take(r) { const { answers, extras, log, v, rooms, rule, bill, done, payments, upi, snags, msgs, offer } = r.job; Object.assign(job, { answers, extras, log, v, done, payments, upi, snags: snags || [], msgs: msgs || [], offer: offer || null }); if (!job.dirty) Object.assign(job, { rooms, rule, bill }); job.sealed = r.sealed; N?.tick(); }
let N; const live = () => job.token && !job.sample ? [{ token: job.token, name: job.rooms.map(r => r.name).slice(0, 3).join(', '), url: '/app?j=' + job.key, log: job.log || [] }] : [];
const redraw = () => job.step > 1 && !(P.contains(document.activeElement) && document.activeElement.matches('input,select,textarea')) ? draw() : view();
async function sync() { if (!job.token || !job.dirty || busy) return; const j = job; busy = true; try { j.dirty = false; const r = await api('/jobs/' + j.token, body(), 'PUT'); if (j === job) take(r); save(false); redraw(); } catch (e) { if (e.stale) { toast(t('stale')); const r = await api('/jobs/' + j.token).catch(() => null); if (r && j === job) { take(r); draw(); } } else { j.dirty = true; if (e.offline) toast(t('offline')); else toast(e.message); } } finally { busy = false; } }
async function pull() { if (!job.token || document.hidden || busy) return; if (job.dirty) return sync(); const j = job; try { const r = await api('/jobs/' + j.token); if (j === job && r.job.v !== j.v && !j.dirty) { take(r); save(false); redraw(); } } catch { /* tries again */ } }

function view() {
  chk = check(job); if (!V) return; const r = room();
  V.holesOn(job.step === 4 && chk.lines.some(l => l.why && /openings/.test(l.why.why)) ? 1 : 0);
  V.set(r, states(chk, r.id), { label: roomLabel(chk, r.id, sel), done: job.step < 3 });
}
const DL = deal(P, { role: 'owner', get: () => ({ job, chk }), act: d => act(d), token: () => job.token }); DL.on(() => { if (P.contains(document.activeElement)) document.activeElement.blur(); draw(); });
const chips = () => job.rooms.length > 1 || job.step === 1 ? `<div class="chips">${job.rooms.map((r, i) => `<button class="chip" data-room="${i}" aria-pressed="${i === ri}">${esc(r.name)}</button>`).join('')}${job.step === 1 ? `<button class="chip" data-do="addroom">+ ${t('addroom')}</button>` : ''}</div>` : '';
const foot = (n, label) => `<div class="foot">${n > 1 ? `<button class="btn line" data-step="${n - 1}">${t('back')}</button>` : ''}${n < 5 ? `<button class="btn tape" data-step="${n + 1}">${label || t('next')}</button>` : `<a class="btn tape" data-slip href="/slip?j=${job.key}" target="_blank">${t('slipB')}</a>`}</div>`;
const F = (label, name, val, x = '') => `<label class="f">${label}<input name="${name}" value="${esc(val)}" inputmode="text" autocomplete="off" ${x}></label>`;
const snagBox = () => `<div class="grp" id="snags"><h3>${t('snagH')}</h3><p class="lead">${t('snagL')}</p>${job.snags.map(g => `<div class="surf"><div><b>${esc(g.label)}</b><small class="${g.state === 'ok' ? 'good' : g.state === 'open' ? 'bad' : ''}">${t('sg_' + g.state)}</small></div>${g.state === 'fixed' ? `<span class="acts"><button class="btn small" data-snag="ok" data-id="${g.id}">${t('sgOk')}</button><button class="btn small line" data-snag="again" data-id="${g.id}">${t('sgNo')}</button></span>` : ''}</div>`).join('')}<form class="three" id="sf" style="grid-template-columns:1fr auto"><label class="f">${t('label')}<input name="label" maxlength="80" required placeholder="${esc(t('snagP'))}"></label><button class="btn small line">${t('snagAdd')}</button></form></div>`;

function stepRooms() {
  const r = room(), W = [0, 1, 2, 3].map(i => t('wallN', { x: NAMES[i] }));
  return `<h2>${t('roomsH')}</h2><p class="lead">${t('roomsL')}</p><a class="dgo" href="/design?j=${job.key}" data-design><svg viewBox="0 0 48 40" aria-hidden="true"><path d="M3 3h42v34H3zM3 21h15M27 21h18M27 3v8M27 17v20"/><path d="M7 25h9v9H7zM32 26h9v5h-9z" class="b"/></svg><span><b>${t('dzGo')}</b><small>${t('dzGoL')}</small></span></a>${chips()}
  <div class="say"><label class="f">${t('sayH')}<textarea id="say" rows="2" maxlength="300" placeholder="${esc(t('sayP'))}"></textarea></label><button class="btn small line" data-do="mic">${t('speak')}</button><button class="btn small" data-do="say">${t('fill')}</button></div>
  <div style="height:1.1rem"></div>${F(t('rname'), 'name', r.name, 'maxlength="40"')}<div class="dims" style="margin-top:.8rem">${F(t('L'), 'l', ftText(r.l))}${F(t('W'), 'w', ftText(r.w))}${F(t('H'), 'h', ftText(r.h))}</div><button class="btn small line" data-do="photo" style="margin-top:.7rem">${t('pmB')}</button>
  <div class="grp" id="gop"><h3>${t('opens')}</h3>${r.openings.map((o, i) => `<div class="op" data-op="${i}"><label class="f">${t('type')}<select name="otype"><option value="door" ${o.type === 'door' ? 'selected' : ''}>${t('door')}</option><option value="window" ${o.type !== 'door' ? 'selected' : ''}>${t('window')}</option></select></label><label class="f">${t('onwall')}<select name="owall">${W.map((n, k) => `<option value="${k}" ${o.wall === k ? 'selected' : ''}>${NAMES[k]}</option>`).join('')}</select></label>${F(t('W'), 'ow', ftText(o.w))}${F(t('H'), 'oh', ftText(o.h))}<button class="x" data-delop="${i}" aria-label="${t('del')}">×</button></div>`).join('')}
  <div class="acts"><button class="btn small line" data-do="door">${t('adddoor')}</button><button class="btn small line" data-do="window">${t('addwin')}</button></div></div>
  <div class="grp" id="gwork"><h3>${t('workH')}</h3><button class="advb" data-do="advise"><b>${t('adH')}</b><small>${t('adBs')}</small></button><div class="chips">${KINDS.slice(0, 8).map(k => `<button class="chip" data-work="${k}" aria-pressed="${!!r.work[k]}">${t(k)}</button>`).join('')}</div>${r.work.wall_tile ? F(t('tileH'), 'tileH', ftText(r.tileH || 7), 'style="max-width:9rem"') : ''}${r.work.waterproof ? F(t('proofH'), 'proofH', ftText(r.proofH || 1), 'style="max-width:9rem"') : ''}
  ${['p', 't'].map(k => r.work[k === 'p' ? 'wall_paint' : 'wall_tile'] ? `<div class="onw"><span>${t(k === 'p' ? 'onP' : 'onT')}</span>${[0, 1, 2, 3].map(i => `<button class="chip" data-off="${k + i}" aria-pressed="${!r.off.includes(k + i)}">${NAMES[i]}</button>`).join('')}</div>` : '').join('')}
  ${r.work.wardrobe ? `${r.items.map((o, i) => `<div class="op" data-it="${i}" style="grid-template-columns:1.6fr 1fr 1fr 44px"><b style="padding-bottom:.6em">${t('wardrobe')} ${i + 1}</b>${F(t('W'), 'iw', ftText(o.w))}${F(t('H'), 'ih', ftText(o.h))}<button class="x" data-delit="${i}" aria-label="${t('del')}">×</button></div>`).join('')}<button class="btn small line" data-do="ward">${t('addward')}</button>` : ''}</div>
  <div class="grp" id="grule"><h3>${t('ruleH')}</h3><div class="chips">${['yes', 'no', 'unsaid'].map(k => `<button class="chip" data-rule="${k}" aria-pressed="${job.rule.deduct === k}">${t(k)}</button>`).join('')}</div></div>
  <div class="grp"><h3>${t('totalsH')}</h3><dl class="tot" id="tot">${totals()}</dl></div><div class="grp"><h3>${t('matH')}</h3><p class="lead">${t('matL')}</p>${materials()}</div>
  ${job.rooms.length > 1 ? `<button class="link" data-do="delroom">${t('del')}: ${esc(r.name)}</button>` : ''}${foot(1)}`;
}
const kindsUsed = () => KINDS.filter(k => k !== 'other' && chk.surfaces.some(s => s.kind === k)), sumOf = k => chk.surfaces.filter(s => s.kind === k).reduce((a, s) => a + s.use, 0);
const totals = () => kindsUsed().map(k => `<dt>${t(k)}</dt><dd>${area(sumOf(k))} ${unit(k)}</dd>`).join('');
const litresText = a => t('litres', { n: material(a, job.mat.coats, job.mat.cover) }), boxText = a => { const b = boxes(a, job.mat.tw, job.mat.th, job.mat.per); return t('boxesN', { b: b.boxes, n: b.tiles }); };
function matOut() { const p = sumOf('wall_paint') + sumOf('ceiling_paint'), f = sumOf('floor_tile') + sumOf('wall_tile'); return { p: p ? litresText(p) : '', f: f ? boxText(f) : '' }; }
function materials() { const p = sumOf('wall_paint') + sumOf('ceiling_paint'), f = sumOf('floor_tile') + sumOf('wall_tile'), m = job.mat, o = matOut(); return (p ? `<div class="dims" style="grid-template-columns:2.4fr 1fr">${F(t('cover'), 'm_cover', m.cover, 'inputmode="decimal"')}${F(t('coatsN'), 'm_coats', m.coats, 'inputmode="numeric"')}</div><p class="good" id="o_p" style="margin:.6rem 0 1rem">${o.p}</p>` : '') + (f ? `<div class="dims">${F(t('tileS'), 'm_size', m.tw + ' x ' + m.th)}${F(t('perbox'), 'm_per', m.per, 'inputmode="numeric"')}</div><p class="good" id="o_f" style="margin-top:.6rem">${o.f}</p>` : ''); }
// one list, many prices: every contractor fills his rate against the same measured walls
const askLink = () => quoteLink(job), picked = () => job.offer?.state === 'yes' ? { name: job.offer.name || t('he'), rates: job.offer.rates } : (job.bids || []).find(b => b.id === job.picked);
function bids() {
  const { K, B, low } = bidTable(job); if (!K.length) return ''; return `<div class="grp" id="gbids"><h3>${t('bdH')}</h3><p class="lead">${t('bdL')}</p><div class="acts" style="margin:0 0 .9rem"><button class="btn small tape" data-do="askwa">${t('bdAsk')}</button><button class="btn small line" data-do="askcopy">${t('copylink')}</button><a class="link" href="${esc(askLink())}" target="_blank" rel="noopener">${t('tryhis')}</a></div>
  ${B.length ? `<div class="bidw"><table class="bid"><thead><tr><th></th>${B.map(b => `<th>${esc(b.name)}<button class="x" data-delbid="${b.id}" aria-label="${t('del')}">×</button></th>`).join('')}</tr></thead><tbody>${K.map(x => { const R = B.map(b => b.rates[x.k] || 0), m = Math.min(...R.filter(Boolean)); return `<tr><th>${t(x.k)}<small>${area(x.a)} ${unit(x.k)}</small></th>${R.map(r => `<td class="${r && r === m && Math.max(...R) > m ? 'lo' : ''}">${r ? '₹' + r : '–'}</td>`).join('')}</tr>`; }).join('')}<tr class="sum"><th>${t('mqTot')}</th>${B.map(b => `<td class="${b.sum === low ? 'lo' : ''}">${money(b.sum)}${b.gaps.length ? `<small class="bad">${t('bdGap', { n: b.gaps.length })}</small>` : ''}</td>`).join('')}</tr><tr><th>${t('bdOut')}</th>${B.map(b => { const o = ['putty', 'primer', 'coat2', 'material'].filter(k => !b.has?.[k]); return `<td><small class="${o.length ? 'bad' : ''}">${o.map(k => t({ material: 'materialW' }[k] || k)).join(', ') || t('bdNil')}</small></td>`; }).join('')}</tr><tr><th></th>${B.map(b => `<td><button class="btn small ${b.id === job.picked ? '' : 'line'}" data-bid="${b.id}" aria-pressed="${b.id === job.picked}">${t(b.id === job.picked ? 'bdYes' : 'bdPick')}</button></td>`).join('')}</tr></tbody></table></div>` : ''}</div>`; }
function stepQuotes() {
  const q = quotes(job), miss = r => r.missing.map(k => t({ material: 'materialW' }[k] || k)).join(', ');
  return `<h2>${t('quoH')}</h2><p class="lead">${t('quoL')}</p>${!q.area ? `<p class="note">${t('noquo')}</p>` : `<dl class="tot"><dt>${t('wall_paint')} + ${t('ceiling_paint')}</dt><dd>${area(q.area)} ${t('sqft')}</dd></dl>`}
  ${DL.offer() || `<div class="grp deal"><h3>${t('dlOne')}</h3><p class="lead">${t('dlOneL')}</p>${linkBox()}</div>`}${bids()}<div class="grp"><h3>${t('bdOther')}</h3><p class="lead" style="margin:0">${t('quoHow')}</p></div>${job.quotes.map((x, i) => { const r = q.rows[i]; return `<div class="quo" data-q="${i}"><div class="two">${F(t('who'), 'qname', x.name, 'maxlength="40" placeholder="Raju Painter"')}<label class="f">${t('basis')}<select name="basis">${['measured', 'carpet', 'lump'].map(b => `<option value="${b}" ${x.basis === b ? 'selected' : ''}>${t('b_' + b)}</option>`).join('')}</select></label>${F(t('price'), 'qrate', x.rate || '', `inputmode="decimal" placeholder="${{ measured: 24, carpet: 105, lump: 24500 }[x.basis]}"`)}<button class="x" data-delq="${i}" aria-label="${t('del')}">×</button></div>
    <p class="qhint">${t('quoTap')}</p><div class="chips" role="group" aria-label="${t('incl')}">${['putty', 'primer', 'coat2', 'material'].map(k => `<button class="chip" data-has="${k}" aria-pressed="${!!x.has[k]}">${t({ material: 'materialW' }[k] || k)}</button>`).join('')}</div><div class="qo">${quoOut(r, q)}</div></div>`; }).join('')}
  <button class="btn small line" data-do="addquo" style="margin-top:1rem">${t('addquo')}</button>${foot(2)}`;
}
const quoOut = (r, q) => r.total ? `<div class="out"><b>${money(r.total)}</b><span>${t('perft', { m: '₹' + r.per })}</span>${q.best === r.id ? `<span class="best">${t(q.like ? 'lowest' : r.missing.length ? 'lowest' : 'lowfull')}</span>` : ''}</div>${r.missing.length ? `<p class="bad" style="margin-top:.3rem">${t('notin', { x: r.missing.map(k => t({ material: 'materialW' }[k] || k)).join(', ') })}</p>` : ''}` : '';
const linkBox = () => linkIn() + (job.token && N ? N.ask() : ''), linkIn = () => !job.link ? `<button class="btn tape wide" data-do="link" ${chk.count ? '' : 'disabled'}>${t('makelink')}</button>` : `<div class="share"><div class="qr" ${job.token ? '' : 'hidden'}>${job.token ? qr(job.link) : ''}</div><div style="${job.token ? '' : 'grid-column:1/3'}"><a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(message())}">${t('wa')}</a><button class="btn small line" data-do="copylink">${t('copylink')}</button><a class="link" target="_blank" rel="noopener" href="${esc(job.link)}">${t('tryhis')}</a></div></div>${job.token || job.sample ? '' : `<p class="note">${t('carry')}</p>`}`;
function stepWork() {
  const p = progress(job); return `<h2>${t('workT')}</h2><p class="lead">${t('workL')}</p>${linkBox()}${DL.offer()}${DL.talk()}<div class="grp"><h3>${t('stepsN', { n: p.done, m: p.want })}</h3><div class="meter"><i style="width:${p.want ? p.done / p.want * 100 : 0}%"></i></div>${chips()}${stepsHTML(job, chk, room().id)}</div>${snagBox()}<div class="grp" id="gextra"><h3>${t('extraH')}</h3><p class="lead">${t('extraL')}</p>${job.link ? extrasHTML(job.extras, 'owner') : `<p>${t('linkfirst')}</p>`}</div>${foot(3)}`;
}
function stepBill() {
  const b = job.bill;
  return `<h2>${t('billH')}</h2><p class="lead">${t('billL')}</p><label class="f">${t('pasteL')}<textarea id="paste" placeholder="${esc(t('pasteP'))}" maxlength="6000"></textarea></label>
  <div class="acts"><button class="btn small" data-do="read">${t('readit')}</button><label class="btn small line" tabindex="0">${t('photo')}<input type="file" id="photo" accept="image/*" hidden></label></div>
  <div class="grp">${b.lines.map((l, i) => `<div class="ln" data-ln="${i}"><div class="k"><label class="f">${t('label')}<select name="kind">${KINDS.map(k => `<option value="${k}" ${l.kind === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select></label></div><button class="x" data-delln="${i}" aria-label="${t('del')}">×</button>${l.kind === 'other' ? `<label class="f" style="grid-column:1/3">${t('rname')}<input name="label" value="${esc(l.label)}" maxlength="60"></label>` : F(t('qty'), 'qty', l.qty || '', 'inputmode="decimal"') + F(t('rate'), 'rate', l.rate || '', 'inputmode="decimal"')}${F(t('amount'), 'amount', l.amount || '', 'inputmode="decimal"')}</div>`).join('')}
  <button class="btn small line" data-do="addline" style="margin-top:.8rem">${t('addline')}</button></div>
  <div class="dims" style="grid-template-columns:1fr 1fr;margin-top:1.2rem">${F(t('total'), 'total', b.total || '', 'inputmode="decimal"')}${F(t('paid'), 'paid', b.paid || '', 'inputmode="decimal"')}</div><div class="grp" id="answer">${answer()}</div>${foot(4)}`;
}
const rateUp = r => { const b = picked(), q = b?.rates[r.kind]; return q && r.rate > q * 1.004 && r.qty ? `<p class="bad">${t('rateUp', { n: esc(b.name), q: '₹' + q, r: '₹' + r.rate, m: money((r.rate - q) * r.qty) })}</p>` : ''; };
const WHY = { foot: 'w_foot' };
function answer() {
  const v = chk.verdict, L = Object.fromEntries(job.bill.lines.map(l => [l.id, l]));
  if (v === 'none') return `<p class="lead">${t('noneP')}</p>`;
  const own = job.bill.lines.reduce((a, l) => a + (l.amount || 0), 0);
  return `${job.sample ? `<p class="lead">${t('samplenote')}</p>` : ''}<div class="plate ${v}"><strong>${t(v)}</strong><p>${t(v + 'P')}</p><dl><dt>${t('billed')}</dt><dd>${money(chk.billed)}</dd><dt>${t('sure')}</dt><dd>${money(chk.sure)}</dd>${chk.doubt ? `<dt>${t('doubt')}</dt><dd>${money(chk.doubt)}</dd>` : ''}${chk.paid ? `<dt>${t('minus')}</dt><dd>− ${money(chk.paid)}</dd>` : ''}<dt>${chk.overpaid ? t('over') : t('nowpay')}</dt><dd>${money(chk.overpaid || chk.now)}</dd></dl></div>
  ${chk.addup ? `<p class="note bad">${t('addup', { x: money(own), t: money(job.bill.total) })}</p>` : ''}
  ${chk.lines.map(r => { const l = L[r.id], mx = Math.max(r.qty || 0, r.area || 0) || 1; return `<div class="res"><div class="top"><span>${esc(r.kind === 'other' ? l.label || t('other') : t(r.kind))}</span><span>${money(r.amount)}</span></div>
    ${r.kind === 'other' ? (r.state === 'ask' ? `<p class="why">${t('otherq')}</p>` : '') + `<label style="display:flex;gap:.6rem;align-items:center;min-height:44px"><input type="checkbox" data-okline="${r.id}" ${l.ok ? 'checked' : ''} style="width:22px;height:22px">${t('okother')}</label>` : r.missing ? `<p class="why bad">${t(r.missing === 'area' ? 'missarea' : 'miss')}</p>` : `<div class="cmp"><div class="row b"><span>${t('barB')}</span><i style="width:${r.qty / mx * 100}%"></i><span>${area(r.qty)} ${unit(r.kind)}</span></div><div class="row"><span>${t('barM')}</span><i style="width:${r.area / mx * 100}%"></i><span>${area(r.area)} ${unit(r.kind)}</span></div></div>
    ${rateUp(r)}${r.badsum ? `<p class="bad">${t('badsum', { q: area(r.qty), r: r.rate, x: money(r.qty * r.rate), a: money(r.amount) })}</p>` : ''}${r.state === 'pay' ? `<p class="good">${r.under ? t('under') : t('match')}</p>` : r.over > r.area * .03 ? `<p class="bad">${t('extraft', { n: area(r.over), m: money(r.amount - r.fair) })}</p><p class="why">${r.why ? t(WHY[r.why.why] || r.why.why, { a: area(r.why.area) }) : t('nowhy')}</p>` : ''}`}</div>`; }).join('')}
  <div class="grp"><h3>${t('msgH')}</h3><div class="msg" id="msg">${esc(message())}</div><button class="btn small line" data-do="copymsg">${t('copy')}</button></div>`;
}
function message() {
  const bad = chk.lines.filter(r => r.state === 'ask' && r.over > 0);
  return [t('m1', { b: money(chk.billed) }), ...bad.map(r => t('m2', { k: t(r.kind), q: area(r.qty), a: area(r.area) })), t(chk.doubt ? 'm3' : 'm4', { n: money(chk.now) }), job.link || ''].filter(Boolean).join('\n');
}
function stepAgree() {
  const left = chk.count - chk.agreed;
  return `<h2>${t('agreeH')}</h2><p class="lead">${t('agreeL')}</p>${linkBox()}
  <div class="grp"><h3>${left || !chk.count ? t('agreed', { n: chk.agreed, m: chk.count }) : t('alldone')}</h3>${chips()}${chk.surfaces.filter(s => s.room === room().id).map(s => `<div class="surf" id="s-${s.id.replace(':', '-')}"><div><b>${surfName(s.id)}${s.wall !== null && room().work.wall_tile ? ': ' + t(s.kind) : ''}</b><small>${formula(room(), s)}</small>${s.state === 'fix' ? `<div class="note"><span class="bad">${t('hesays', { a: area(s.said) })}</span>${s.note ? '<br>' + esc(s.note) : ''}<p class="rsn">${whySize(room(), s, s.said)}</p><div class="acts"><button class="btn small" data-settle="${s.id}" data-take="1">${t('take')}</button><button class="btn small line" data-settle="${s.id}">${t('again')}</button></div></div>` : ''}${s.state === 'settled' ? `<small>${t('hesays', { a: area(s.use) })}</small>` : ''}</div>${s.state === 'ok' || s.state === 'settled' ? `<span class="good">${t('sOk')}</span>` : s.state === 'open' && job.link ? `<small>${t('waiting')}</small>` : ''}</div>`).join('')}</div>
  ${payBox()}
  ${job.log.length ? `<div class="grp"><h3>${t('record')}</h3><p class="lead">${t(job.sealed === false ? 'broken' : 'sealed')}</p>${logHTML(job.log, 'owner')}</div>` : ''}<div class="grp"><h3>${t('slip')}</h3><p class="lead">${t('slipL')}</p></div>${foot(5)}`;
}
function payBox() {
  if (!chk.billed) return ''; const names = ['st1', 'st2', 'st3'], base = chk.sure, upi = job.upi;
  const op = job.snags.filter(g => g.state !== 'ok').length; return `<div class="grp" id="paybox"><h3>${t('payH')}</h3>${op ? `<p class="note bad">${t('snagWarn', { n: op })}</p>` : ''}<dl class="tot"><dt>${t('sure')}</dt><dd>${money(chk.sure)}</dd><dt>${t('minus')}</dt><dd>${money(chk.paid)}</dd><dt><b>${t('nowpay')}</b></dt><dd>${money(chk.now)}</dd></dl>
  <h3 style="margin-top:1.3rem">${t('planH')}</h3><p class="lead">${t('planL')}</p>${job.plan.map((p, i) => { const amt = Math.min(chk.now, Math.round(base * p / 100)); return `<div class="stg"><span><b>${t(names[i])}</b></span><label><input name="plan${i}" value="${p}" inputmode="numeric" aria-label="${t(names[i])} %"></label><b>${money(base * p / 100)}</b>${amt > 0 ? `<div class="acts">${upi ? `<a class="btn small" href="${esc(upiLink(amt))}">${t('openupi')}</a>` : ''}<button class="btn small line" data-paid="${amt}" data-label="${esc(t(names[i]))}">${t('ipaid')}: ${money(amt)}</button></div>` : ''}</div>`; }).join('')}
  <p class="lead" style="margin-top:.8rem">${upi ? `${t('upiL').replace(/^\S+\s/, '')}: <b>${esc(upi)}</b>. ${t('checkname')}` : t('noupi')}</p>
  <form class="three" id="pf" style="grid-template-columns:1fr auto"><label class="f">${t('other_amt')}<input name="amount" inputmode="decimal" required></label><button class="btn small line">${t('ipaid')}</button></form>
  ${job.payments.map(p => `<div class="surf"><div><b>${money(p.amount)}</b><small>${esc(p.label)}</small></div><span class="${p.state === 'got' ? 'good' : p.state === 'no' ? 'bad' : ''}">${t(p.state === 'got' ? 'got' : p.state === 'no' ? 'nogot' : 'sent')}</span></div>`).join('')}</div>`;
}
const upiLink = a => `upi://pay?pa=${encodeURIComponent(job.upi)}&am=${a}&cu=INR&tn=${encodeURIComponent('Naap ' + (job.rooms[0]?.name || ''))}`;
function qr(s) { const q = qrcode(0, 'M'); q.addData(s); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }

const left = () => todo(job, chk, progress(job)), toStep = n => { if (job.step !== n) { job.step = n; sel = null; V?.measure(null); save(false); draw(true); } };
const goItem = x => { toStep(x.step); setTimeout(() => tour('one', [{ at: x.at, k: 'dg_' + x.k, h: 'do_' + x.k }]), 60); };
const openLeft = () => panel($('#dlg'), job, left(), { go: goItem, all: () => walk(left(), toStep), path: p => { job.path = p; save(false); draw(); openLeft(); } });
function draw(top) {
  const keep = document.activeElement, id = keep?.name && P.contains(keep) ? [keep.name, keep.closest('[data-op],[data-ln]')?.outerHTML.slice(0, 40)] : null, sc = P.scrollTop;
  if (id && !top && job.step > 2) { chk = check(job); view(); return; }
  view(); shades(); const s = job.step; document.body.dataset.s = s;
  P.innerHTML = `<div class="tapebar" style="--n:${s}">${[1, 2, 3, 4, 5].map(i => `<button class="${i <= s ? 'on' : ''}" data-step="${i}" ${i === s ? 'aria-current="step"' : ''}>${t('k5').split('|')[i - 1]}</button>`).join('')}</div>` + `<div id="left">${bar(left())}</div>` + [stepRooms, stepQuotes, stepWork, stepBill, stepAgree][s - 1]();
  P.scrollTop = top ? 0 : sc;
}
const advice = () => advisor($('#dlg'), job, { keep: () => save(false), done: n => { save(); setStep(1); toast(t('adDone')); requestAnimationFrame(() => $('#gwork')?.scrollIntoView({ block: 'center' })); } });
const setStep = n => { job.step = n; sel = null; V?.measure(null); save(false); draw(true); if (innerWidth < 901) scrollTo({ top: 0, behavior: 'smooth' }); greet(); };

P.addEventListener('input', e => {
  const el = e.target, n = el.name, v = el.value, r = room(); if (!n || el.closest('#xf, #pf, #sf')) return;
  const dim = (o, k, lo, hi, txt = v) => { const x = feet(txt), ok = x >= lo && x <= hi; el.classList.toggle('bad', !ok); el.setAttribute('aria-invalid', !ok); if (ok) o[k] = x; return ok; };
  const num = () => { const x = parseFloat(v.replace(/[₹,\s]/g, '')); return x >= 0 && x < 1e8 ? x : 0; };
  const op = el.closest('[data-op]'), ln = el.closest('[data-ln]'), it = el.closest('[data-it]'), qu = el.closest('[data-q]');
  if (n.startsWith('m_')) { const m = job.mat; if (n === 'm_size') { const z = v.match(/(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/); if (z) { m.tw = +z[1]; m.th = +z[2]; } } else m[n.slice(2)] = num() || m[n.slice(2)]; save(false); const o = matOut(); if ($('#o_p')) $('#o_p').textContent = o.p; if ($('#o_f')) $('#o_f').textContent = o.f; return; }
  if (n.startsWith('plan')) { job.plan[+n[4]] = Math.min(100, num()); save(false); return; }
  if (it) { const o = r.items[it.dataset.it]; dim(o, n === 'iw' ? 'w' : 'h', .5, n === 'iw' ? 40 : 30); const T = r.things?.find(t => t.id === o.id); if (T) { T.w = o.w; T.h = Math.min(o.h, r.h); } }
  if (qu) { const x = job.quotes[qu.dataset.q]; if (n === 'qname') x.name = v; if (n === 'qrate') x.rate = num(); if (n === 'basis') x.basis = v; const q = quotes(job); $$('.quo .qo').forEach((e, i) => e.innerHTML = quoOut(q.rows[i], q)); return save(); }
  if (n === 'name') r.name = v.slice(0, 40) || t('hall');
  else if (n === 'l' || n === 'w') { if (dim(r, n, 2, 100)) { view(); V?.measure(null); requestAnimationFrame(() => V?.measure(n === 'l' ? 0 : 1)); } }
  else if (n === 'h') dim(r, 'h', 5, 30); else if (n === 'tileH') dim(r, 'tileH', 1, 30); else if (n === 'proofH') dim(r, 'proofH', .5, 30);
  else if (op) { const o = r.openings[op.dataset.op]; if (n === 'otype') { o.type = v; if (v === 'door' && o.h < 6) { o.w = 3; o.h = 7; } save(); return draw(); } if (n === 'owall') { o.wall = +v; delete o.x; } if (n === 'ow') dim(o, 'w', .5, 40); if (n === 'oh') dim(o, 'h', .5, 30); }
  else if (ln) { const l = job.bill.lines[ln.dataset.ln]; if (n === 'kind') { l.kind = v; save(); return draw(); } if (n === 'label') l.label = v; else { l[n] = num(); if (n !== 'amount' && l.qty && l.rate) { l.amount = Math.round(l.qty * l.rate * 100) / 100; ln.querySelector('[name=amount]').value = l.amount; } } }
  else if (n === 'total' || n === 'paid') job.bill[n] = num();
  if (n === 'l' || n === 'w' || n === 'h' || n.startsWith('o')) job.touched = 1; save(); view(); if ($('#left')) $('#left').innerHTML = bar(left()); if ($('#tot')) { $('#tot').innerHTML = totals(); const o = matOut(); if ($('#o_p')) $('#o_p').textContent = o.p; if ($('#o_f')) $('#o_f').textContent = o.f; } if ($('#answer')) $('#answer').innerHTML = answer();
});
P.addEventListener('focusout', e => { if (/^plan/.test(e.target.name || '')) setTimeout(() => draw(), 60); });
P.addEventListener('click', async e => {
  if (e.target.closest('[data-design]')) { save(); return; } if (e.target.closest('[data-slip]')) { job.slipped = 1; save(false); setTimeout(() => $('#left') && ($('#left').innerHTML = bar(left())), 0); return; }
  const b = e.target.closest('button,[data-okline]'); if (!b) return; const d = b.dataset, r = room();
  if ('left' in d) return openLeft(); if ('next1' in d) { const x = left().find(x => !x.done); return x && goItem(x); }
  if (d.step) return setStep(+d.step);
  if (d.room) { ri = +d.room; sel = null; return draw(); }
  if (d.work) { job.seenwork = 1; r.work[d.work] = !r.work[d.work]; if (d.work === 'wall_tile') r.tileH = r.work.wall_tile ? Math.min(7, r.h) : 0; if (d.work === 'wardrobe' && r.work.wardrobe && !r.items.length) r.items.push({ id: uid(), w: 6, h: 7 }); if (d.work === 'wardrobe') adopt(job); if (!r.work[d.work]) { if (d.work === 'wall_paint') r.col = ['', '', '', '']; const k = { ceiling_paint: 'c', floor_tile: 'f' }[d.work]; if (k && r.tint) r.tint[k] = ''; } if (d.work === 'floor_tile') r.floor = r.work.floor_tile ? r.floor && r.floor !== 'bare' ? r.floor : 'tile' : 'bare'; save(); return draw(); }
  if (d.bid) { job.picked = job.picked === d.bid ? null : d.bid; save(false); return draw(); } if (d.delbid) { job.bids = job.bids.filter(b => b.id !== d.delbid); save(false); return draw(); }
  if (d.off) { r.off = r.off.includes(d.off) ? r.off.filter(k => k !== d.off) : [...r.off, d.off]; if (d.off[0] === 'p' && r.off.includes(d.off) && r.col) r.col[+d.off[1]] = ''; save(); return draw(); }
  if (d.rule) { job.rule.deduct = d.rule; save(); return draw(); }
  if (d.delop) { r.openings.splice(+d.delop, 1); save(); return draw(); }
  if (d.delln) { job.bill.lines.splice(+d.delln, 1); save(); return draw(); }
  if (d.delit) { const [x] = r.items.splice(+d.delit, 1); if (r.things) r.things = r.things.filter(t => t.id !== x.id); save(); return draw(); }
  if (d.delq) { job.quotes.splice(+d.delq, 1); save(); return draw(); }
  if (d.has) { const x = job.quotes[b.closest('[data-q]').dataset.q]; x.has[d.has] = !x.has[d.has]; save(); return draw(); }
  if (d.snag) return act({ type: 'snag_' + d.snag, id: d.id });
  if (d.paid) return act({ type: 'pay', amount: +d.paid, label: d.label });
  if (d.pic) return showPic(d.pic);
  if (d.okline) { job.bill.lines.find(l => l.id === d.okline).ok = b.checked; save(); return draw(); }
  if (d.settle) return act({ type: 'settle', surface: d.settle, take: !!d.take });
  if (d.x) return act({ type: 'extra_answer', id: d.x, yes: !!d.yes });
  switch (d.do) {
    case 'addroom': job.rooms.push(newRoom(`${t('k5').split('|')[0]} ${job.rooms.length + 1}`)); adopt(job); ri = job.rooms.length - 1; save(); return draw();
    case 'delroom': job.rooms.splice(ri, 1); ri = 0; save(); return draw();
    case 'door': case 'window': r.openings.push({ id: uid(), wall: d.do === 'door' ? 3 : 0, type: d.do, w: d.do === 'door' ? 3 : 4, h: d.do === 'door' ? 7 : 4 }); save(); return draw();
    case 'ward': r.items.push({ id: uid(), w: 6, h: 7 }); adopt(job); save(); return draw();
    case 'addquo': job.quotes.push({ id: uid(), name: '', basis: 'measured', rate: 0, has: { putty: true, primer: true, coat2: true, material: true } }); save(); return draw();
    case 'photo': return photoRoom($('#dlg'), o => { const r = room(); for (const k of ['l', 'w', 'h']) if (o[k]) r[k] = o[k]; save(); draw(); V?.measure(null); requestAnimationFrame(() => V?.measure(0)); toast(t('filled')); });
    case 'advise': return advice();
    case 'say': return say($('#say').value);
    case 'mic': return mic(b);
    case 'addline': job.bill.lines.push({ id: uid(), kind: 'wall_paint', label: '', qty: 0, rate: 0, amount: 0 }); save(); return draw();
    case 'read': return read({ text: $('#paste').value });
    case 'copymsg': await copy(message()); return toast(t('copied'));
    case 'askcopy': await copy(askLink()); return toast(t('copied'));
    case 'askwa': return void open('https://wa.me/?text=' + encodeURIComponent(t('bdMsg') + '\n' + askLink()), '_blank', 'noopener');
    case 'copylink': await copy(job.link); return toast(t('copied'));
    case 'print': return print();
    case 'link': return makeLink(b);
  }
});
P.addEventListener('submit', e => { if (e.target.id === 'pf') { e.preventDefault(); const a = parseFloat(e.target.amount.value.replace(/[₹,\s]/g, '')); if (a > 0) act({ type: 'pay', amount: a, label: '' }); return; } if (e.target.id === 'sf') { e.preventDefault(); return act({ type: 'snag', label: e.target.label.value }); } if (e.target.id !== 'xf') return; e.preventDefault(); const f = e.target, a = parseFloat(f.amount.value.replace(/[₹,\s]/g, '')); if (!(a > 0)) return f.amount.focus(); act({ type: 'extra', label: f.label.value, amount: a }); });
P.addEventListener('change', e => { if (e.target.id === 'photo' && e.target.files[0]) photo(e.target.files[0]); });

async function say(text) {
  if (!text.trim()) return $('#say').focus(); let o; try { o = await api('/room', { text }); } catch (e) { return toast(e.offline ? t('offline') : e.message); } if (!o.l && !o.h && o.doors == null && o.windows == null) return toast(t('noroom'));
  const r = room(); if (o.name) r.name = { Hall: t('hall'), Bedroom: t('bedroom') }[o.name] || o.name; for (const k of ['l', 'w', 'h']) if (o[k]) r[k] = o[k]; if (o.doors != null || o.windows != null) { const D = o.doors ?? r.openings.filter(x => x.type === 'door').length, W = o.windows ?? r.openings.filter(x => x.type !== 'door').length; r.openings = [...Array(D)].map((_, i) => ({ id: uid(), wall: [3, 2, 1, 0][i % 4], type: 'door', w: 3, h: 7 })).concat([...Array(W)].map((_, i) => ({ id: uid(), wall: [0, 1, 2, 3][i % 4], type: 'window', w: 4, h: 4 }))); }
  save(); draw(); V?.measure(null); requestAnimationFrame(() => V?.measure(0)); toast(t('filled'));
}
function mic(b) {
  const S = window.SpeechRecognition || window.webkitSpeechRecognition; if (!S) return toast(t('nomic')); const m = new S(); m.lang = speech(); m.interimResults = true; b.disabled = true; toast(t('listening'));
  m.onresult = e => { const x = [...e.results].map(r => r[0].transcript).join(' '); if ($('#say')) $('#say').value = x; if (e.results[e.results.length - 1].isFinal) say(x); }; m.onerror = () => toast(t('nomic')); m.onend = () => b.disabled = false; try { m.start(); } catch { toast(t('nomic')); }
}
async function showPic(id) { try { const r = await api(`/jobs/${job.token}/photo/${id}`), D = $('#dlg'); if (!/^data:image\/jpeg;base64,/.test(r.photo)) return; let F = null, busy = false; const paint = () => { D.innerHTML = `<div class="view-ph"><img alt=""></div>${F ? `<div class="fchk">${F.faults.length ? `<h3>${t('fcH')}</h3>${F.faults.map((x, i) => `<div class="surf"><span>${esc(x)}</span><button class="btn small line" data-add="${i}">${t('fcAdd')}</button></div>`).join('')}` : `<p class="note">${t(F.clear ? 'fcNone' : 'fcDark')}</p>`}${badge('ai')}</div>` : ''}<div class="acts" style="margin-top:.8rem">${F ? '' : `<button class="btn small" data-fc ${busy ? 'disabled' : ''}>${t(busy ? 'fcBusy' : 'fcB')}</button>`}<button class="btn small line" data-close>${t('close')}</button></div>`; $('img', D).src = r.photo; }; paint();
  D.onclick = async e => { const b = e.target.closest('button'); if (e.target === D || b && 'close' in b.dataset) return D.close(); if (!b) return; if ('fc' in b.dataset) { busy = true; paint(); try { F = await ai('finish', { image: r.photo }, job.token); } catch (x) { aiSay(x); } busy = false; paint(); } if (b.dataset.add) { const x = F.faults.splice(+b.dataset.add, 1)[0]; await act({ type: 'snag', label: x }); toast(t('fcDone')); paint(); } }; if (!D.open) D.showModal(); } catch (e) { toast(e.offline ? t('offline') : e.message); } }
function fill(o) { if (!o.lines.length) return toast(t('noread')); job.bill.lines = o.lines.map(l => ({ id: uid(), kind: l.kind, label: l.label, qty: l.qty || 0, rate: l.rate || 0, amount: l.amount || 0, ok: false })); job.bill.total = o.total || 0; if (o.paid) job.bill.paid = o.paid; save(); draw(); toast(`${o.lines.length} ${t('readok')}`); }
async function read(d) { if (d.text !== undefined && !d.text.trim()) return $('#paste').focus(); toast(t('reading')); try { fill(await api('/read', d)); } catch (e) { toast(e.offline ? t('offline') : e.message); } }
async function photo(file) {
  toast(t('reading')); let url; try { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1700 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); url = c.toDataURL('image/jpeg', .85); } catch { return toast(t('nophoto')); }
  try { return fill(await api('/read', { image: url })); } catch (e) { if (!e.nophoto) return toast(e.offline ? t('offline') : e.message); }
  try { const T = (await import('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js')).default, w = await T.createWorker('eng'); const { data } = await w.recognize(url); await w.terminate(); $('#paste').value = data.text.trim(); await read({ text: data.text }); } catch { toast(t('nophoto')); }
}
async function makeLink(b) {
  if (b) b.disabled = true; const o = location.origin;
  try { const r = await api('/jobs', body()); job.token = r.owner; job.link = `${o}/c#${r.contractor}`; job.dirty = false; take(r); }
  catch (e) { if (!e.nostore && !e.offline) { toast(e.message); return draw(); } carry(); }
  save(false); draw();
}
function carry() { job.token = null; job.link = `${location.origin}/c#d=${pack({ k: job.key, title: job.title, rooms: job.rooms.map(({ things, px, py, type, floor, ...r }) => r), rule: job.rule, bill: job.bill, answers: job.answers, extras: job.extras, done: job.done, payments: job.payments, upi: job.upi, snags: job.snags, offer: job.offer, msgs: (job.msgs || []).slice(-20) })}`; }
const note = (what, data = {}, by = 'owner') => job.log.push({ at: new Date().toISOString(), by, what, data });
async function act(d) {
  if (job.token) { try { if (job.dirty) await sync(); document.activeElement?.blur(); take(await api('/jobs/' + job.token + '/act', d)); save(false); draw(); } catch (e) { toast(e.offline ? t('offline') : e.message); } return; }
  local(job, d, 'owner', 0); if (d.type === 'settle') { const a = job.answers[d.surface]; if (d.take) { a.state = 'settled'; note('accepted', { surface: d.surface, area: a.area }); } else { delete job.answers[d.surface]; note('asked_again', { surface: d.surface }); } }
  if (d.type === 'extra') { job.extras.push({ id: uid(), label: d.label.slice(0, 80), amount: d.amount, by: 'owner', state: 'asked' }); note('extra_asked', { label: d.label, amount: d.amount }); }
  if (d.type === 'pay') { job.payments.push({ id: uid(), label: d.label, amount: d.amount, state: 'sent', at: new Date().toISOString() }); note('paid', { amount: d.amount }); }
  if (d.type === 'snag') { job.snags.push({ id: uid(), label: d.label.slice(0, 80), state: 'open' }); note('snag', { label: d.label.slice(0, 80) }); }
  if (d.type === 'snag_ok' || d.type === 'snag_again') { const g = job.snags.find(x => x.id === d.id); g.state = d.type === 'snag_ok' ? 'ok' : 'open'; note(d.type, { label: g.label }); }
  if (d.type === 'extra_answer') { const x = job.extras.find(x => x.id === d.id); x.state = d.yes ? 'yes' : 'no'; note('extra_' + x.state, { label: x.label }); }
  if (job.link) carry(); document.activeElement?.blur(); save(false); draw();
}
async function quoteIn() { // a contractor sent his quote as a link
  const m = location.hash.match(/^#q=(.+)$/); if (!m) return; history.replaceState(null, '', '/app');
  try { const q = unpack(m[1]); if (q.bid) { const j = all.find(j => j.key === q.k); if (!j) return toast(t('bdLost')); const rates = {}; for (const k of KINDS) if (+q.rates?.[k] > 0 && +q.rates[k] < 1e5) rates[k] = +q.rates[k]; const name = String(q.from || t('he')).slice(0, 40), b = { id: uid(), name, rates, has: Object.fromEntries(['putty', 'primer', 'coat2', 'material'].map(k => [k, !!q.has?.[k]])) }; j.bids = [...(j.bids || []).filter(x => x.name !== name), b].slice(-6); job = j; ri = 0; job.step = 2; save(false); draw(true); return toast(t('gotQuote', { n: name })); }
    const rooms = q.rooms.slice(0, 20).map(r => ({ ...newRoom(String(r.name).slice(0, 40)), ...r, id: uid() })); const r = await api('/check', { rooms, rule: { deduct: 'yes' }, bill: { lines: [] } }); if (!r) return; const j = newJob(); j.rooms = rooms; j.rule.deduct = 'yes'; j.title = String(q.cust || '').slice(0, 40); const tot = Math.max(0, +q.total || 0); j.quotes = [{ id: uid(), name: String(q.from || t('he')).slice(0, 40), basis: q.rates?.wall_paint ? 'measured' : 'lump', rate: q.rates?.wall_paint ? +q.rates.wall_paint : tot, has: { putty: true, primer: true, coat2: true, material: true } }];
    job = fix(j); ri = 0; job.step = 2; save(false); draw(true); toast(t('gotQuote', { n: j.quotes[0].name })); } catch { toast(t('badlink')); }
}
function reply() {   // his answers came back inside a link
  const m = location.hash.match(/^#r=(.+)$/); if (!m) return; history.replaceState(null, '', '/app');
  try { const r = unpack(m[1]), j = all.find(j => j.key === r.k); if (!j) return toast(t('badlink')); job = j; ri = 0; const ids = new Set(check(job).surfaces.map(s => s.id));
    for (const [k, a] of Object.entries(r.answers || {})) if (ids.has(k) && job.answers[k]?.state !== 'settled') job.answers[k] = a.state === 'fix' && a.area > 0 && a.area < 5000 ? { state: 'fix', area: +a.area, note: String(a.note || '').slice(0, 160) } : { state: 'ok' };
    for (const x of (r.extras || []).slice(0, 30)) { const o = job.extras.find(y => y.id === x.id); if (o) { if (o.by === 'owner' && ['yes', 'no'].includes(x.state)) o.state = x.state; } else if (x.by === 'contractor' && x.amount > 0 && x.amount < 1e7) job.extras.push({ id: String(x.id).slice(0, 12), label: String(x.label).slice(0, 80), amount: +x.amount, by: 'contractor', state: 'asked' }); }
    const O = r.offer; if (O && O.rates && job.offer?.state !== 'yes') { const rates = {}; for (const k of KINDS) if (+O.rates[k] > 0 && +O.rates[k] < 1e5) rates[k] = +O.rates[k]; if (Object.keys(rates).length) job.offer = { rates, no: (O.no || []).filter(k => KINDS.includes(k)), days: +O.days || null, start: /^\d{4}-\d\d-\d\d$/.test(O.start) ? O.start : '', note: String(O.note || '').slice(0, 300), name: String(O.name || '').slice(0, 40), state: 'sent', ask: '' }; } for (const m of (r.msgs || []).slice(-20)) if (m.by === 'contractor' && !(job.msgs ||= []).some(x => x.id === m.id)) job.msgs.push({ id: String(m.id).slice(0, 12), by: 'contractor', text: String(m.text || '').slice(0, 600), at: String(m.at || '').slice(0, 30) });
    if (/^[\w.-]{2,64}@[A-Za-z]\w{1,31}$/.test(r.upi || '')) job.upi = r.upi; for (const [k, v] of Object.entries(r.done || {})) if (ids.has(k)) job.done[k] = Object.fromEntries(Object.keys(v).slice(0, 5).map(x => [String(x).slice(0, 10), { at: '' }])); for (const p of r.payments || []) { const o = job.payments.find(y => y.id === p.id); if (o && ['got', 'no'].includes(p.state)) o.state = p.state; } for (const g of r.snags || []) { const o = job.snags.find(y => y.id === g.id); if (o && o.state === 'open' && g.state === 'fixed') o.state = 'fixed'; }
    note('agreed', { surfaces: Object.keys(r.answers || {}).filter(k => ids.has(k) && r.answers[k].state === 'ok') }, 'contractor'); job.step = 5; save(false); toast(t('gotreply')); } catch { toast(t('badlink')); }
}
$('#jobs').onclick = () => {
  const D = $('#dlg'); D.innerHTML = `<h2>${t('jobs')}</h2><p class="lead" style="color:var(--soft)">${t('saved')}</p>${all.map((j, i) => { const c = check(j); return `<div class="surf"><button class="link" data-open="${i}" style="text-align:left"><b>${esc(j.rooms.map(r => r.name).join(', '))}</b><small>${new Date(j.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${money(c.billed)}${c.verdict !== 'none' ? ', ' + t(c.verdict) : ''}</small></button><button class="x" data-rm="${i}" aria-label="${t('del')}">×</button></div>`; }).join('')}<div class="acts" style="margin-top:1rem"><a class="btn small tape" href="/start">${t('newjob')}</a><button class="btn small line" data-close>${t('close')}</button></div>`;
  D.onclick = e => { const b = e.target.closest('button'); if (e.target === D) D.close(); if (!b) return; const go = j => { job = fix(j); ri = 0; sel = null; save(false); D.close(); draw(true); N?.tick(); pull(); };
    if (b.dataset.open) go(all[b.dataset.open]); else if ('close' in b.dataset) D.close(); else if (b.dataset.rm) { if (b.dataset.sure) { const [x] = all.splice(+b.dataset.rm, 1); mem.set('jobs', all); if (x === job) { job = all[0] || newJob(); ri = 0; draw(true); } $('#jobs').click(); } else { b.dataset.sure = 1; b.textContent = t('del'); b.style.width = 'auto'; b.style.fontSize = '1rem'; b.classList.add('bad'); } } };
  if (!D.open) D.showModal();
};
// one row of shades, for whichever surface is chosen
let on = 'w'; const SHADES = { ...TINTS, w: ['#f3efe4', ...PAINTS] };
const shadeNow = r => on === 'w' ? (r.col || []).find(Boolean) || '' : r.tint?.[on], shadeOn = () => ['w', 'c', 'f', ...(room().work.wall_tile ? ['t'] : [])];
function shades() { const r = room(), L = shadeOn(); if (!L.includes(on)) on = 'w'; $('#shades').innerHTML = `<label class="shw"><span>${t('shade')}</span><select aria-label="${esc(t('shade'))}">${L.map(k => `<option value="${k}" ${k === on ? 'selected' : ''}>${t({ w: 'shW', c: 'shC', f: 'shF', t: 'shT' }[k])}</option>`).join('')}</select></label><i>${SHADES[on].slice(0, 7).map(c => `<button data-c="${c}" style="background:${c}" aria-pressed="${shadeNow(r) === c}" aria-label="${t('shade')} ${c}"></button>`).join('')}</i>`; }
function shadeTo(k) { on = k; V.look(k); if (V.mode === 'sheet' && innerWidth < 900) $('.sheet').scrollLeft = k === 'c' || k === 'f' ? 1e5 : 0; shades(); }
function modes() { $('#modes').innerHTML = ['sheet', 'inside'].map(m => `<button data-m="${m}" aria-pressed="${V.mode === m}">${t(m)}</button>`).join(''); shades(); $('#ask').innerHTML = INCHI + `<span>${t('inchi')}</span>`; $('#ask').setAttribute('aria-label', t('inchi')); }
$('#modes').onclick = e => { const m = e.target.dataset?.m; if (!m) return; V.show(m); modes(); };
$('#shades').onchange = e => shadeTo(e.target.value);
$('#shades').onclick = e => { const c = e.target.dataset?.c; if (!c) return; const r = room(), v = shadeNow(r) === c ? '' : c; if (on === 'w') r.col = [0, 1, 2, 3].map(i => r.off?.includes('p' + i) ? '' : v); else { r.tint = { ...r.tint, [on]: v }; if (on === 'f' && v && floorOf(r) === 'bare') r.floor = 'tile'; } save(); view(); shades(); };
V = new RoomView($('#box'), { pick: k => { shadeTo(k[0]); const r = room(), ids = chk.surfaces.filter(s => s.room === r.id), s = k[0] === 'w' ? ids.find(s => s.wall === +k[1]) : ids.find(s => (k === 'c' ? ':c' : ':f') === s.id.slice(-2)); if (!s) return; sel = s.id; V.measure(null); if (s.wall !== null) requestAnimationFrame(() => V.measure(s.wall)); view(); $('#s-' + CSS.escape(s.id.replace(':', '-')))?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }); window.naapV = V;
$('#ask').onclick = () => chat($('#chat'), () => ({ job, chk: check(job), quotes: quotes(job), p: progress(job), litres: litresText, boxes: boxText }));
// a short guide for each step, one for a first visit, and one that walks a whole job
const G = { 1: [['#box', 'tr1'], ['.say', 'tq1'], ['.chips:has([data-work])', 'tq2']], 2: [['.quo', 'tq3'], ['.quo .chips', 'tq4']], 3: [['[data-do=link], .share', 'tq5'], ['.stepsr', 'tq6'], ['#snags', 'snagL']], 4: [['#paste', 'tq7'], ['.plate', 'tq8']], 5: [['.surf', 'tq9'], ['#paybox', 'tq10']] };
const guide = (first) => tour('s' + job.step, [...(first ? [['.tapebar', 'tr2']] : []), ...G[job.step], ...(first ? [['#ask', 'tr4']] : [])].map(([at, k]) => ({ at, k })));
const demo = () => { const s = n => () => { if (job.step !== n) { job.step = n; sel = null; draw(true); } }; tour('demo', [[1, '#box', 'dm1'], [1, '[data-do=photo], .say', 'xa1'], [1, '[data-do=advise]', 'xa2'], [1, '#tot', 'xa3'], [2, '#gbids', 'xa4'], [2, '.quo', 'dm2'], [3, '#offer', 'xa5'], [3, '#talk1', 'xa6'], [3, '.stepsr', 'dm3'], [3, '#gextra', 'xa7'], [3, '#snags', 'xa8'], [4, '#paste', 'xa9'], [4, '.plate', 'dm4'], [5, '.surf', 'dm5'], [5, '#paybox', 'xa10'], [5, '[data-slip]', 'xa11'], [5, '#ask', 'tr4']].map(([n, at, k]) => ({ at, k, go: s(n) })), { k: 'dmCon', go: () => { location.href = '/work?sample=1&demo=1'; } }); };
$('#help').textContent = '?'; $('#help').onclick = () => { const D = $('#dlg'); D.innerHTML = `<h2>${t('helpH')}</h2><div class="pickh"><button data-h="page"><b>${t('helpP')}</b><small>${t('helpPs')}</small></button><button data-h="left"><b>${t('helpL')}</b><small>${t('helpLs', { p: t('pa_' + pathOf(job)) })}</small></button><button data-h="demo"><b>${t('dm')}</b><small>${t('helpDs')}</small></button></div><button class="btn small line" data-close>${t('close')}</button>`; D.onclick = e => { const b = e.target.closest('button'); if (e.target !== D && !b) return; D.close(); const h = b?.dataset.h; if (h === 'page') guide(false); if (h === 'left') openLeft(); if (h === 'demo') location.href = '/design?home=bhk1&demo=1'; }; D.showModal(); };
const greet = () => { if (qs.get('from') === 'start' && fresh('left')) { setTimeout(() => walk(left(), toStep, [{ at: '#left', k: 'dg_first' }]), 800); return; } if (fresh('s' + job.step)) setTimeout(() => { if (!$('.tour') && !$('#dlg').open) guide(!Object.keys(mem.get('tours', {}) || {}).some(k => /^s\d/.test(k))); }, 700); };
langBar($('#lang'), () => { draw(); modes(); });
reply(); draw(true); quoteIn(); modes(); addEventListener('hashchange', () => { reply(); quoteIn(); draw(); });
N = bell('owner', live, pull); draw(); poll = setInterval(pull, 4000); document.addEventListener('visibilitychange', pull); addEventListener('online', pull); pull(); if (job.step === 1) V.measure(0);
if (qs.get('demo')) setTimeout(demo, 700); else if (qs.has('advice')) advice(); else greet();
nav('/');
