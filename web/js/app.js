import { $, $$, LOGO, api, area, copy, esc, feet, ftText, mem, money, pack, toast, uid, unpack } from './ui.js';
import { apply, lang, langBar, t } from './i18n.js';
import { check } from './measure.js';
import { NAMES, extrasHTML, formula, logHTML, roomLabel, states, surfName } from './shared.js';
import qrcode from '../vendor/qrcode.mjs';

$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply();
const P = $('#panel'), qs = new URLSearchParams(location.search), KINDS = ['wall_paint', 'ceiling_paint', 'floor_tile', 'wall_tile', 'other'];
const newRoom = (name, l = 12, w = 10, h = 10) => ({ id: uid(), name, l, w, h, tileH: 0, work: { wall_paint: true, ceiling_paint: false, floor_tile: false, wall_tile: false }, openings: [{ id: uid(), wall: 3, type: 'door', w: 3, h: 7 }] });
const newJob = () => ({ key: uid() + uid(), title: '', rooms: [newRoom(t('hall'))], rule: { deduct: 'unsaid' }, bill: { lines: [], total: 0, paid: 0 }, answers: {}, extras: [], log: [], step: 1, at: Date.now() });
function sampleJob() {
  const j = newJob(); j.sample = true; j.rule.deduct = 'yes'; j.step = 3;
  j.rooms = [{ ...newRoom(t('hall'), 14, 12, 10), work: { wall_paint: true, ceiling_paint: true }, openings: [{ id: 'a', wall: 0, type: 'window', w: 5, h: 4 }, { id: 'b', wall: 3, type: 'door', w: 3, h: 7 }, { id: 'c', wall: 1, type: 'window', w: 4, h: 4 }] }, { ...newRoom(t('bedroom'), 12, 11, 10), work: { wall_paint: true, ceiling_paint: true }, openings: [{ id: 'a', wall: 3, type: 'door', w: 3, h: 7 }, { id: 'b', wall: 0, type: 'window', w: 4, h: 4 }] }];
  j.bill = { lines: [{ id: 'l1', kind: 'wall_paint', label: 'Wall painting', qty: 980, rate: 24, amount: 23520 }, { id: 'l2', kind: 'ceiling_paint', label: 'Ceiling', qty: 300, rate: 18, amount: 5400 }, { id: 'l3', kind: 'other', label: 'Window grill polish', qty: 0, rate: 0, amount: 1800, ok: true }], total: 30720, paid: 10000 };
  return j;
}
let all = mem.get('jobs', []), job, ri = 0, chk, V, sel = null, busy = false, poll;
if (!Array.isArray(all)) all = [];
const h = qs.get('j'); job = qs.get('sample') ? (all.find(j => j.sample && !j.token) || sampleJob()) : all.find(j => j.key === (h || mem.get('last', ''))) || all[0] || newJob();
if (qs.get('sample')) job.step = 3;
history.replaceState(null, '', '/app' + location.hash);

const room = () => job.rooms[ri = Math.min(ri, job.rooms.length - 1)];
const body = () => ({ title: job.title, rooms: job.rooms, rule: job.rule, bill: job.bill, v: job.v });
let st; function save(push = true) {
  job.at = Date.now(); if (!all.includes(job)) all.unshift(job);
  if (!mem.set('jobs', all.slice(0, 40))) toast(t('offline')); mem.set('last', job.key);
  if (push && job.token) { clearTimeout(st); job.dirty = true; st = setTimeout(sync, 700); }
}
function take(r) { const { answers, extras, log, v, rooms, rule, bill } = r.job; Object.assign(job, { answers, extras, log, v }); if (!job.dirty) Object.assign(job, { rooms, rule, bill }); job.sealed = r.sealed; }
async function sync() { if (!job.token || !job.dirty || busy) return; const j = job; busy = true; try { j.dirty = false; const r = await api('/jobs/' + j.token, body(), 'PUT'); if (j === job) take(r); save(false); if (job.step > 2) draw(); else view(); } catch (e) { if (e.stale) { toast(t('stale')); const r = await api('/jobs/' + j.token).catch(() => null); if (r && j === job) { take(r); draw(); } } else { j.dirty = true; if (e.offline) toast(t('offline')); else toast(e.message); } } finally { busy = false; } }
async function pull() { if (!job.token || document.hidden || busy) return; if (job.dirty) return sync(); const j = job; try { const r = await api('/jobs/' + j.token); if (j === job && r.job.v !== j.v && !j.dirty) { take(r); save(false); if (job.step === 4 || job.step === 3) draw(); else view(); } } catch { /* tries again */ } }

function view() {
  chk = check(job); if (!V) return; const r = room();
  V.holesOn(job.step === 3 && chk.lines.some(l => l.why && /openings/.test(l.why.why)) ? 1 : 0);
  V.set(r, states(chk, r.id), { label: roomLabel(chk, r.id, sel) });
}
const chips = () => job.rooms.length > 1 || job.step === 1 ? `<div class="chips">${job.rooms.map((r, i) => `<button class="chip" data-room="${i}" aria-pressed="${i === ri}">${esc(r.name)}</button>`).join('')}${job.step === 1 ? `<button class="chip" data-do="addroom">+ ${t('addroom')}</button>` : ''}</div>` : '';
const foot = (n, label) => `<div class="foot">${n > 1 ? `<button class="btn line" data-step="${n - 1}">${t('back')}</button>` : ''}${n < 4 ? `<button class="btn tape" data-step="${n + 1}">${label || t('next')}</button>` : `<button class="btn line" data-do="print">${t('print')}</button>`}</div>`;
const F = (label, name, val, x = '') => `<label class="f">${label}<input name="${name}" value="${esc(val)}" inputmode="text" autocomplete="off" ${x}></label>`;

function stepRooms() {
  const r = room(), W = [0, 1, 2, 3].map(i => t('wallN', { x: NAMES[i] }));
  return `<h2>${t('roomsH')}</h2><p class="lead">${t('roomsL')}</p>${chips()}
  ${F(t('rname'), 'name', r.name, 'maxlength="40"')}<div class="dims" style="margin-top:.8rem">${F(t('L'), 'l', ftText(r.l))}${F(t('W'), 'w', ftText(r.w))}${F(t('H'), 'h', ftText(r.h))}</div>
  <div class="grp"><h3>${t('opens')}</h3>${r.openings.map((o, i) => `<div class="op" data-op="${i}"><label class="f">${t('type')}<select name="otype"><option value="door" ${o.type === 'door' ? 'selected' : ''}>${t('door')}</option><option value="window" ${o.type !== 'door' ? 'selected' : ''}>${t('window')}</option></select></label><label class="f">${t('onwall')}<select name="owall">${W.map((n, k) => `<option value="${k}" ${o.wall === k ? 'selected' : ''}>${NAMES[k]}</option>`).join('')}</select></label>${F(t('W'), 'ow', ftText(o.w))}${F(t('H'), 'oh', ftText(o.h))}<button class="x" data-delop="${i}" aria-label="${t('del')}">×</button></div>`).join('')}
  <div class="acts"><button class="btn small line" data-do="door">${t('adddoor')}</button><button class="btn small line" data-do="window">${t('addwin')}</button></div></div>
  <div class="grp"><h3>${t('workH')}</h3><div class="chips">${KINDS.slice(0, 4).map(k => `<button class="chip" data-work="${k}" aria-pressed="${!!r.work[k]}">${t(k)}</button>`).join('')}</div>${r.work.wall_tile ? F(t('tileH'), 'tileH', ftText(r.tileH || 7), 'style="max-width:9rem"') : ''}</div>
  <div class="grp"><h3>${t('ruleH')}</h3><div class="chips">${['yes', 'no', 'unsaid'].map(k => `<button class="chip" data-rule="${k}" aria-pressed="${job.rule.deduct === k}">${t(k)}</button>`).join('')}</div></div>
  ${job.rooms.length > 1 ? `<button class="link" data-do="delroom">${t('del')}: ${esc(r.name)}</button>` : ''}${foot(1)}`;
}
function stepBill() {
  const b = job.bill;
  return `<h2>${t('billH')}</h2><p class="lead">${t('billL')}</p><label class="f">${t('pasteL')}<textarea id="paste" placeholder="${esc(t('pasteP'))}" maxlength="6000"></textarea></label>
  <div class="acts"><button class="btn small" data-do="read">${t('readit')}</button><label class="btn small line" tabindex="0">${t('photo')}<input type="file" id="photo" accept="image/*" hidden></label></div>
  <div class="grp">${b.lines.map((l, i) => `<div class="ln" data-ln="${i}"><div class="k"><label class="f">${t('label')}<select name="kind">${KINDS.map(k => `<option value="${k}" ${l.kind === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select></label></div><button class="x" data-delln="${i}" aria-label="${t('del')}">×</button>${l.kind === 'other' ? `<label class="f" style="grid-column:1/3">${t('rname')}<input name="label" value="${esc(l.label)}" maxlength="60"></label>` : F(t('qty'), 'qty', l.qty || '', 'inputmode="decimal"') + F(t('rate'), 'rate', l.rate || '', 'inputmode="decimal"')}${F(t('amount'), 'amount', l.amount || '', 'inputmode="decimal"')}</div>`).join('')}
  <button class="btn small line" data-do="addline" style="margin-top:.8rem">${t('addline')}</button></div>
  <div class="dims" style="grid-template-columns:1fr 1fr;margin-top:1.2rem">${F(t('total'), 'total', b.total || '', 'inputmode="decimal"')}${F(t('paid'), 'paid', b.paid || '', 'inputmode="decimal"')}</div>${foot(2)}`;
}
const WHY = { foot: 'w_foot' };
function stepAnswer() {
  const v = chk.verdict, L = Object.fromEntries(job.bill.lines.map(l => [l.id, l]));
  if (v === 'none') return `<h2>${t('t3')}</h2><p class="lead">${t('noneP')}</p>${foot(3)}`;
  const own = job.bill.lines.reduce((a, l) => a + (l.amount || 0), 0);
  return `${job.sample ? `<p class="lead">${t('samplenote')}</p>` : ''}<div class="plate ${v}"><strong>${t(v)}</strong><p>${t(v + 'P')}</p><dl><dt>${t('billed')}</dt><dd>${money(chk.billed)}</dd><dt>${t('sure')}</dt><dd>${money(chk.sure)}</dd>${chk.doubt ? `<dt>${t('doubt')}</dt><dd>${money(chk.doubt)}</dd>` : ''}${chk.paid ? `<dt>${t('minus')}</dt><dd>− ${money(chk.paid)}</dd>` : ''}<dt>${chk.overpaid ? t('over') : t('nowpay')}</dt><dd>${money(chk.overpaid || chk.now)}</dd></dl></div>
  ${chk.addup ? `<p class="note bad">${t('addup', { x: money(own), t: money(job.bill.total) })}</p>` : ''}
  ${chk.lines.map(r => { const l = L[r.id], mx = Math.max(r.qty || 0, r.area || 0) || 1; return `<div class="res"><div class="top"><span>${esc(r.kind === 'other' ? l.label || t('other') : t(r.kind))}</span><span>${money(r.amount)}</span></div>
    ${r.kind === 'other' ? (r.state === 'ask' ? `<p class="why">${t('otherq')}</p>` : '') + `<label style="display:flex;gap:.6rem;align-items:center;min-height:44px"><input type="checkbox" data-okline="${r.id}" ${l.ok ? 'checked' : ''} style="width:22px;height:22px">${t('okother')}</label>` : r.missing ? `<p class="why bad">${t(r.missing === 'area' ? 'missarea' : 'miss')}</p>` : `<div class="cmp"><div class="row b"><span>${t('barB')}</span><i style="width:${r.qty / mx * 100}%"></i><span>${area(r.qty)} ${t('sqft')}</span></div><div class="row"><span>${t('barM')}</span><i style="width:${r.area / mx * 100}%"></i><span>${area(r.area)} ${t('sqft')}</span></div></div>
    ${r.badsum ? `<p class="bad">${t('badsum', { q: area(r.qty), r: r.rate, x: money(r.qty * r.rate), a: money(r.amount) })}</p>` : ''}${r.state === 'pay' ? `<p class="good">${r.under ? t('under') : t('match')}</p>` : r.over > r.area * .03 ? `<p class="bad">${t('extraft', { n: area(r.over), m: money(r.amount - r.fair) })}</p><p class="why">${r.why ? t(WHY[r.why.why] || r.why.why, { a: area(r.why.area) }) : t('nowhy')}</p>` : ''}`}</div>`; }).join('')}
  <div class="grp"><h3>${t('msgH')}</h3><div class="msg" id="msg">${esc(message())}</div><button class="btn small line" data-do="copymsg">${t('copy')}</button></div>${foot(3)}`;
}
function message() {
  const bad = chk.lines.filter(r => r.state === 'ask' && r.over > 0);
  return [t('m1', { b: money(chk.billed) }), ...bad.map(r => t('m2', { k: t(r.kind), q: area(r.qty), a: area(r.area) })), t(chk.doubt ? 'm3' : 'm4', { n: money(chk.now) }), job.link || ''].filter(Boolean).join('\n');
}
function stepAgree() {
  const left = chk.count - chk.agreed;
  return `<h2>${t('agreeH')}</h2><p class="lead">${t('agreeL')}</p>${!job.link ? `<button class="btn tape wide" data-do="link" ${chk.count ? '' : 'disabled'}>${t('makelink')}</button>` : `<div class="share"><div class="qr" ${job.token ? '' : 'hidden'}>${job.token ? qr(job.link) : ''}</div><div style="${job.token ? '' : 'grid-column:1/3'}"><a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(message())}">${t('wa')}</a><button class="btn small line" data-do="copylink">${t('copylink')}</button><a class="link" target="_blank" rel="noopener" href="${esc(job.link)}">${t('tryhis')}</a></div></div>${job.token ? '' : `<p class="note">${t('carry')}</p>`}`}
  <div class="grp"><h3>${left || !chk.count ? t('agreed', { n: chk.agreed, m: chk.count }) : t('alldone')}</h3>${chips()}${chk.surfaces.filter(s => s.room === room().id).map(s => `<div class="surf" id="s-${s.id.replace(':', '-')}"><div><b>${surfName(s.id)}${s.wall !== null && room().work.wall_tile ? ': ' + t(s.kind) : ''}</b><small>${formula(room(), s)}</small>${s.state === 'fix' ? `<div class="note"><span class="bad">${t('hesays', { a: area(s.said) })}</span>${s.note ? '<br>' + esc(s.note) : ''}<div class="acts"><button class="btn small" data-settle="${s.id}" data-take="1">${t('take')}</button><button class="btn small line" data-settle="${s.id}">${t('again')}</button></div></div>` : ''}${s.state === 'settled' ? `<small>${t('hesays', { a: area(s.use) })}</small>` : ''}</div>${s.state === 'ok' || s.state === 'settled' ? `<span class="good">${t('sOk')}</span>` : s.state === 'open' && job.link ? `<small>${t('waiting')}</small>` : ''}</div>`).join('')}</div>
  ${job.link ? `<div class="grp"><h3>${t('extraH')}</h3><p class="lead">${t('extraL')}</p>${extrasHTML(job.extras, 'owner')}</div>` : ''}
  ${job.log.length ? `<div class="grp"><h3>${t('record')}</h3><p class="lead">${t(job.sealed === false ? 'broken' : 'sealed')}</p>${logHTML(job.log, 'owner')}</div>` : ''}${foot(4)}`;
}
function qr(s) { const q = qrcode(0, 'M'); q.addData(s); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }

function draw(top) {
  const keep = document.activeElement, id = keep?.name && P.contains(keep) ? [keep.name, keep.closest('[data-op],[data-ln]')?.outerHTML.slice(0, 40)] : null, sc = P.scrollTop;
  if (id && !top && job.step > 3) { chk = check(job); view(); return; }
  view(); const s = job.step;
  P.innerHTML = `<div class="tapebar" style="--n:${s}">${[1, 2, 3, 4].map(i => `<button class="${i <= s ? 'on' : ''}" data-step="${i}" ${i === s ? 'aria-current="step"' : ''}>${t('t' + i)}</button>`).join('')}</div>` + [stepRooms, stepBill, stepAnswer, stepAgree][s - 1]();
  P.scrollTop = top ? 0 : sc;
}
const setStep = n => { job.step = n; sel = null; V?.measure(null); save(false); draw(true); if (innerWidth < 901) scrollTo({ top: 0, behavior: 'smooth' }); };

P.addEventListener('input', e => {
  const el = e.target, n = el.name, v = el.value, r = room(); if (!n || el.closest('#xf')) return;
  const dim = (o, k, lo, hi, txt = v) => { const x = feet(txt), ok = x >= lo && x <= hi; el.classList.toggle('bad', !ok); el.setAttribute('aria-invalid', !ok); if (ok) o[k] = x; return ok; };
  const num = () => { const x = parseFloat(v.replace(/[₹,\s]/g, '')); return x >= 0 && x < 1e8 ? x : 0; };
  const op = el.closest('[data-op]'), ln = el.closest('[data-ln]');
  if (n === 'name') r.name = v.slice(0, 40) || t('hall');
  else if (n === 'l' || n === 'w') { if (dim(r, n, 2, 100)) { V?.measure(null); V && (V.tapeOn = null); view(); V?.measure(n === 'l' ? 0 : 3); } }
  else if (n === 'h') dim(r, 'h', 5, 30); else if (n === 'tileH') dim(r, 'tileH', 1, 30);
  else if (op) { const o = r.openings[op.dataset.op]; if (n === 'otype') { o.type = v; if (v === 'door' && o.h < 6) { o.w = 3; o.h = 7; } save(); return draw(); } if (n === 'owall') o.wall = +v; if (n === 'ow') dim(o, 'w', .5, 40); if (n === 'oh') dim(o, 'h', .5, 30); }
  else if (ln) { const l = job.bill.lines[ln.dataset.ln]; if (n === 'kind') { l.kind = v; save(); return draw(); } if (n === 'label') l.label = v; else { l[n] = num(); if (n !== 'amount' && l.qty && l.rate) { l.amount = Math.round(l.qty * l.rate * 100) / 100; ln.querySelector('[name=amount]').value = l.amount; } } }
  else if (n === 'total' || n === 'paid') job.bill[n] = num();
  save(); view();
});
P.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-okline]'); if (!b) return; const d = b.dataset, r = room();
  if (d.step) return setStep(+d.step);
  if (d.room) { ri = +d.room; sel = null; return draw(); }
  if (d.work) { r.work[d.work] = !r.work[d.work]; if (d.work === 'wall_tile') r.tileH = r.work.wall_tile ? Math.min(7, r.h) : 0; save(); return draw(); }
  if (d.rule) { job.rule.deduct = d.rule; save(); return draw(); }
  if (d.delop) { r.openings.splice(+d.delop, 1); save(); return draw(); }
  if (d.delln) { job.bill.lines.splice(+d.delln, 1); save(); return draw(); }
  if (d.okline) { job.bill.lines.find(l => l.id === d.okline).ok = b.checked; save(); return draw(); }
  if (d.settle) return act({ type: 'settle', surface: d.settle, take: !!d.take });
  if (d.x) return act({ type: 'extra_answer', id: d.x, yes: !!d.yes });
  switch (d.do) {
    case 'addroom': job.rooms.push(newRoom(`${t('rname') === 'Name' ? 'Room' : t('t1')} ${job.rooms.length + 1}`)); ri = job.rooms.length - 1; save(); return draw();
    case 'delroom': job.rooms.splice(ri, 1); ri = 0; save(); return draw();
    case 'door': case 'window': r.openings.push({ id: uid(), wall: d.do === 'door' ? 3 : 0, type: d.do, w: d.do === 'door' ? 3 : 4, h: d.do === 'door' ? 7 : 4 }); save(); return draw();
    case 'addline': job.bill.lines.push({ id: uid(), kind: 'wall_paint', label: '', qty: 0, rate: 0, amount: 0 }); save(); return draw();
    case 'read': return read({ text: $('#paste').value });
    case 'copymsg': await copy(message()); return toast(t('copied'));
    case 'copylink': await copy(job.link); return toast(t('copied'));
    case 'print': return print();
    case 'link': return makeLink(b);
  }
});
P.addEventListener('submit', e => { if (e.target.id !== 'xf') return; e.preventDefault(); const f = e.target, a = parseFloat(f.amount.value.replace(/[₹,\s]/g, '')); if (!(a > 0)) return f.amount.focus(); act({ type: 'extra', label: f.label.value, amount: a }); });
P.addEventListener('change', e => { if (e.target.id === 'photo' && e.target.files[0]) photo(e.target.files[0]); });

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
function carry() { job.token = null; job.link = `${location.origin}/c#d=${pack({ k: job.key, title: job.title, rooms: job.rooms, rule: job.rule, bill: job.bill, answers: job.answers, extras: job.extras })}`; }
const note = (what, data = {}, by = 'owner') => job.log.push({ at: new Date().toISOString(), by, what, data });
async function act(d) {
  if (job.token) { try { if (job.dirty) await sync(); document.activeElement?.blur(); take(await api('/jobs/' + job.token + '/act', d)); save(false); draw(); } catch (e) { toast(e.offline ? t('offline') : e.message); } return; }
  if (d.type === 'settle') { const a = job.answers[d.surface]; if (d.take) { a.state = 'settled'; note('accepted', { surface: d.surface, area: a.area }); } else { delete job.answers[d.surface]; note('asked_again', { surface: d.surface }); } }
  if (d.type === 'extra') { job.extras.push({ id: uid(), label: d.label.slice(0, 80), amount: d.amount, by: 'owner', state: 'asked' }); note('extra_asked', { label: d.label, amount: d.amount }); }
  if (d.type === 'extra_answer') { const x = job.extras.find(x => x.id === d.id); x.state = d.yes ? 'yes' : 'no'; note('extra_' + x.state, { label: x.label }); }
  carry(); document.activeElement?.blur(); save(false); draw();
}
function reply() {   // his answers came back inside a link
  const m = location.hash.match(/^#r=(.+)$/); if (!m) return; history.replaceState(null, '', '/app');
  try { const r = unpack(m[1]), j = all.find(j => j.key === r.k); if (!j) return toast(t('badlink')); job = j; ri = 0; const ids = new Set(check(job).surfaces.map(s => s.id));
    for (const [k, a] of Object.entries(r.answers || {})) if (ids.has(k) && job.answers[k]?.state !== 'settled') job.answers[k] = a.state === 'fix' && a.area > 0 && a.area < 5000 ? { state: 'fix', area: +a.area, note: String(a.note || '').slice(0, 160) } : { state: 'ok' };
    for (const x of (r.extras || []).slice(0, 30)) { const o = job.extras.find(y => y.id === x.id); if (o) { if (o.by === 'owner' && ['yes', 'no'].includes(x.state)) o.state = x.state; } else if (x.by === 'contractor' && x.amount > 0 && x.amount < 1e7) job.extras.push({ id: String(x.id).slice(0, 12), label: String(x.label).slice(0, 80), amount: +x.amount, by: 'contractor', state: 'asked' }); }
    note('agreed', { surfaces: Object.keys(r.answers || {}).filter(k => ids.has(k) && r.answers[k].state === 'ok') }, 'contractor'); job.step = 4; save(false); toast(t('gotreply')); } catch { toast(t('badlink')); }
}
$('#jobs').onclick = () => {
  const D = $('#dlg'); D.innerHTML = `<h2>${t('jobs')}</h2><p class="lead" style="color:var(--soft)">${t('saved')}</p>${all.map((j, i) => { const c = check(j); return `<div class="surf"><button class="link" data-open="${i}" style="text-align:left"><b>${esc(j.rooms.map(r => r.name).join(', '))}</b><small>${new Date(j.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${money(c.billed)}${c.verdict !== 'none' ? ', ' + t(c.verdict) : ''}</small></button><button class="x" data-rm="${i}" aria-label="${t('del')}">×</button></div>`; }).join('')}<div class="acts" style="margin-top:1rem"><button class="btn small tape" data-new>${t('newjob')}</button><button class="btn small line" data-close>${t('close')}</button></div>`;
  D.onclick = e => { const b = e.target.closest('button'); if (e.target === D) D.close(); if (!b) return; const go = j => { job = j; ri = 0; sel = null; save(false); D.close(); draw(true); };
    if (b.dataset.open) go(all[b.dataset.open]); else if ('new' in b.dataset) go(newJob()); else if ('close' in b.dataset) D.close(); else if (b.dataset.rm) { if (b.dataset.sure) { const [x] = all.splice(+b.dataset.rm, 1); mem.set('jobs', all); if (x === job) { job = all[0] || newJob(); ri = 0; draw(true); } $('#jobs').click(); } else { b.dataset.sure = 1; b.textContent = t('del'); b.style.width = 'auto'; b.style.fontSize = '1rem'; b.classList.add('bad'); } } };
  if (!D.open) D.showModal();
};
langBar($('#lang'), () => draw());
reply(); draw(true); addEventListener('hashchange', () => { reply(); draw(); });
poll = setInterval(pull, 4000); document.addEventListener('visibilitychange', pull); addEventListener('online', pull); pull();
(async () => { const { RoomView, canGL } = await import('./room3d.js'); if (!canGL()) return;
  V = new RoomView($('#box'), { yaw: .62, pitch: .6, fit: innerWidth < 901 ? .98 : 1.12, pick: k => { const id = k.includes(':') ? k : room().id + ':' + k; sel = id; const w = +id.split(':')[1][1]; V.measure(id.split(':')[1].length > 1 ? w : null); view(); const el = $('#s-' + CSS.escape(id.replace(':', '-'))); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
  window.naapV = V; view(); if (job.step === 1) V.measure(0); })().catch(e => console.warn('3D is off', e));
