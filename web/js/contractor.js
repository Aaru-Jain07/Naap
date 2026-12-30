import { $, LOGO, api, area, copy, esc, money, pack, toast, uid, unpack } from './ui.js';
import { apply, langBar, t } from './i18n.js';
import { check } from './measure.js';
import { extrasHTML, formula, logHTML, progress, roomLabel, shrink, states, stepsHTML, surfName } from './shared.js';
import { RoomView } from './views.js';
$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply();
const P = $('#panel'), raw = location.hash.slice(1); let job, chk, ri = 0, V, open = null, token = null, off = null, dead = false;
const room = () => job.rooms[ri];
function view() { if (!V || !job) return; V.set(room(), states(chk, room().id), { label: roomLabel(chk, room().id, open) }); }
function draw() {
  if (dead) { P.innerHTML = `<h2>${t('badlink')}</h2>`; return; } if (!job) return; if (P.contains(document.activeElement) && document.activeElement.matches('input:not([type=file])')) { chk = check(job); return view(); }
  const sc = P.scrollTop; chk = check(job); view(); const mine = chk.surfaces.filter(s => s.room === room().id), left = mine.filter(s => s.state === 'open'), rule = { yes: 'cruleY', no: 'cruleN', unsaid: 'cruleU' }[job.rule.deduct];
  P.innerHTML = `<h2>${t('conH')}</h2><p class="lead">${t('conL')} ${t(rule)}</p>${job.rooms.length > 1 ? `<div class="chips">${job.rooms.map((r, i) => { const n = chk.surfaces.filter(s => s.room === r.id && s.state === 'open').length; return `<button class="chip" data-room="${i}" aria-pressed="${i === ri}">${esc(r.name)}${n ? ` (${n})` : ' ✓'}</button>`; }).join('')}</div>` : ''}
  ${left.length > 1 ? `<button class="btn tape wide" data-all>${t('allright')}</button>` : ''}
  ${mine.map(s => `<div class="surf"><div style="flex:1"><b>${surfName(s.id)}</b><small>${formula(room(), s)}</small>${s.state === 'fix' || s.state === 'settled' ? `<div class="note">${t('mysize')}: <b style="display:inline">${area(s.said)}</b>${s.note ? '<br>' + esc(s.note) : ''}<br><small>${t(s.state === 'settled' ? 'sOk' : 'waiting').replace(t('waiting'), t('xasked'))}</small></div>` : ''}
    ${open === s.id ? `<form data-fix="${s.id}" style="margin-top:.7rem"><label class="f">${t('mysize')}<input name="area" inputmode="decimal" required></label><label class="f" style="margin-top:.5rem">${t('reason')}<input name="note" maxlength="160"></label><div class="acts"><button class="btn small">${t('send')}</button><button type="button" class="btn small line" data-cancel>${t('back')}</button></div></form>` : s.state !== 'settled' ? `<div class="acts">${s.state !== 'ok' ? `<button class="btn small" data-ok="${s.id}">${t('right')}</button>` : `<span class="good" style="padding:.6em .4em 0 0">✓ ${t('sOk')}</span>`}<button class="btn small line" data-mine="${s.id}">${t('mine')}</button></div>` : ''}</div></div>`).join('')}
  ${off ? `<div class="grp"><button class="btn tape wide" data-reply>${t('sendreply')}</button></div>` : chk.all || !chk.surfaces.some(s => s.state === 'open') ? `<p class="note good">${t('thanks')}</p>` : ''}
  <div class="grp"><h3>${t('conmoney')}</h3><div class="surf"><b>${t('billed')}</b><b>${money(chk.billed)}</b></div><div class="surf"><b>${t('sure')}</b><b class="good">${money(chk.sure)}</b></div>${chk.doubt ? `<div class="surf"><b>${t('doubt')}</b><b class="bad">${money(chk.doubt)}</b></div>` : ''}${chk.paid ? `<div class="surf"><b>${t('minus')}</b><b>${money(chk.paid)}</b></div>` : ''}</div>
  <div class="grp"><h3>${t('markT')}</h3><p class="lead">${t('markL')}</p>${(p => `<div class="meter" role="img" aria-label="${t('stepsN', { n: p.done, m: p.want })}"><i style="width:${p.want ? p.done / p.want * 100 : 0}%"></i></div>`)(progress(job))}${stepsHTML(job, chk, room().id, true)}</div>
  <div class="grp"><h3>${t('payH')}</h3><form class="three" id="uf" style="grid-template-columns:1fr auto"><label class="f">${t('upiL')}<input name="upi" value="${esc(job.upi || '')}" autocapitalize="none" autocomplete="off" placeholder="name@bank"></label><button class="btn small">${t('savew')}</button></form>${(job.payments || []).map(p => `<div class="surf"><div><b>${money(p.amount)}</b><small>${esc(p.label)}</small></div>${p.state === 'sent' ? `<span class="acts"><button class="btn small" data-got="${p.id}" data-yes="1">${t('gotyes')}</button><button class="btn small line" data-got="${p.id}">${t('gotno')}</button></span>` : `<span class="${p.state === 'got' ? 'good' : 'bad'}">${t(p.state === 'got' ? 'xyes' : 'gotno')}</span>`}</div>`).join('')}</div>
  <div class="grp"><h3>${t('extraH')}</h3><p class="lead">${t('extraL')}</p>${extrasHTML(job.extras, 'contractor')}</div>${job.log?.length ? `<div class="grp"><h3>${t('record')}</h3>${logHTML(job.log, 'contractor')}</div>` : ''}`; P.scrollTop = sc;
}
async function act(d) {
  document.activeElement?.blur(); if (token) { try { job = (await api('/jobs/' + token + '/act', d)).job; open = null; draw(); } catch (e) { toast(e.offline ? t('offline') : e.message); } return; }
  if (d.type === 'answer') for (const i of d.surfaces) job.answers[i] = d.state === 'ok' ? { state: 'ok' } : { state: 'fix', area: d.area, note: d.note };
  if (d.type === 'done') { const o = job.done[d.surface] ||= {}; if (d.undo) delete o[d.stage]; else o[d.stage] = { at: new Date().toISOString() }; }
  if (d.type === 'upi') job.upi = d.upi; if (d.type === 'got') job.payments.find(p => p.id === d.id).state = d.yes ? 'got' : 'no';
  if (d.type === 'extra') job.extras.push({ id: uid(), label: d.label, amount: d.amount, by: 'contractor', state: 'asked' });
  if (d.type === 'extra_answer') job.extras.find(x => x.id === d.id).state = d.yes ? 'yes' : 'no'; open = null; draw();
}
P.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.room) { ri = +d.room; open = null; draw(); } else if ('all' in d) { await act({ type: 'answer', state: 'ok', surfaces: chk.surfaces.filter(s => s.room === room().id && s.state === 'open').map(s => s.id) }); const n = job.rooms.findIndex(r => chk.surfaces.some(s => s.room === r.id && s.state === 'open')); if (n >= 0 && n !== ri) setTimeout(() => { ri = n; draw(); }, 2300); }
  else if (d.ok) act({ type: 'answer', state: 'ok', surfaces: [d.ok] }); else if (d.mine) { open = d.mine; draw(); $('[data-fix] input').focus(); const k = d.mine.split(':')[1]; V?.measure(k.length > 1 ? +k[1] : null); }
  else if ('cancel' in d) { open = null; b.blur(); draw(); } else if (d.did) act({ type: 'done', surface: d.did, stage: d.stage, undo: !!d.undo }); else if (d.got) act({ type: 'got', id: d.got, yes: !!d.yes }); else if (d.pic) pic(d.pic);
  else if (d.x) act({ type: 'extra_answer', id: d.x, yes: !!d.yes });
  else if ('reply' in d) { const u = `${location.origin}/app#r=${pack({ k: off, answers: job.answers, extras: job.extras, done: job.done, payments: job.payments, upi: job.upi })}`; if (navigator.share && innerWidth < 901) { try { await navigator.share({ text: 'Naap', url: u }); return; } catch (x) { if (x.name === 'AbortError') return; } } await copy(u); toast(t('copied')); }
});
P.addEventListener('change', async e => { const i = e.target; if (!i.dataset.shoot || !i.files[0]) return; toast(t('reading').replace(/^.*$/, '…')); try { await act({ type: 'done', surface: i.dataset.shoot, stage: i.dataset.stage, photo: off ? undefined : await shrink(i.files[0], 900, .6) }); toast(t('sOk')); } catch { toast(t('nophoto')); } });
async function pic(id) { try { const r = await api(`/jobs/${token}/photo/${id}`), D = $('#dlg'); if (!/^data:image\/jpeg;base64,/.test(r.photo)) return; D.innerHTML = `<div class="view-ph"><img alt=""></div><button class="btn small line" style="margin-top:.8rem">${t('close')}</button>`; $('img', D).src = r.photo; D.onclick = e => { if (e.target === D || e.target.closest('button')) D.close(); }; D.showModal(); } catch { toast(t('offline')); } }
P.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'uf') return act({ type: 'upi', upi: e.target.upi.value.trim() }); const f = e.target, n = i => parseFloat(i.value.replace(/[₹,\s]/g, '')); if (f.id === 'xf') { if (n(f.amount) > 0) act({ type: 'extra', label: f.label.value, amount: n(f.amount) }); else f.amount.focus(); } else { const a = n(f.area); if (a >= .5 && a <= 5000) act({ type: 'answer', state: 'fix', surfaces: [f.dataset.fix], area: a, note: f.note.value }); else f.area.focus(); } });
langBar($('#lang'), draw);
(async () => {
  try { if (raw.startsWith('d=')) { const o = unpack(raw.slice(2)); off = o.k; job = { answers: {}, extras: [], log: [], done: {}, payments: [], upi: '', ...o }; check(job); } else { token = raw; job = (await api('/jobs/' + token)).job; } } catch (e) { if (e.offline) { toast(t('offline')); setTimeout(() => location.reload(), 5000); } dead = true; job = null; }
  draw(); if (dead) return;
  if (token) setInterval(async () => { if (document.hidden) return; try { const r = await api('/jobs/' + token); if (r.job.v !== job.v) { job = r.job; ri = Math.min(ri, job.rooms.length - 1); draw(); } } catch { /* tries again */ } }, 4000);
  V = new RoomView($('#box'), { pick: k => { V.measure(null); if (k[0] === 'w') requestAnimationFrame(() => V.measure(+k[1])); } }); window.naapV = V; const md = () => $('#modes').innerHTML = ['sheet', 'inside'].map(m => `<button data-m="${m}" aria-pressed="${V.mode === m}">${t(m)}</button>`).join(''); md(); $('#modes').onclick = e => { const m = e.target.dataset?.m; if (m) { V.show(m); md(); } }; view();
})().catch(e => console.warn(e));
