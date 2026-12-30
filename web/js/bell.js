// The bell: what the other side did, a banner when it happens, and notifications that arrive with Naap closed.
import './say.js';
import { $, api, esc, mem, toast } from './ui.js';
import { t } from './i18n.js';
import { STAGES } from './measure.js';
import { stageName, surfName } from './shared.js';
const KINDS = ['did', 'upi', 'paid', 'got', 'notgot', 'changed', 'agreed', 'corrected', 'accepted', 'asked_again', 'extra_asked', 'extra_yes', 'extra_no', 'snag', 'snag_fixed', 'snag_ok', 'snag_again', 'offered', 'offer_yes', 'offer_no', 'offer_change', 'said'], can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const words = me => ({ l: Object.fromEntries(KINDS.map(k => [k, t('l_' + k)])), s: Object.fromEntries(['p0', 'p1', 'p2', 'p3', 't0', 't1', 't2', 't3', 'c', 'f', 'x', 'd', 's', 'r'].map(k => [k, surfName('a:' + k)])), st: Object.fromEntries([...new Set(Object.values(STAGES).flat())].map(k => [k, stageName(k)])), who: { owner: t(me === 'owner' ? 'you' : 'owner'), contractor: t(me === 'contractor' ? 'you' : 'he') }, walls: t('nfWalls'), more: t('nfMore'), fresh: t('nfNew') });
const say = (e, me) => self.naapSay(e, words(me)), ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21.500h4"/></svg>', bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const store = { async get() { try { const r = await (await caches.open('naap-bell')).match('/bell.json'); return r ? await r.json() : { jobs: [] }; } catch { return { jobs: [] }; } }, async put(o) { try { await (await caches.open('naap-bell')).put('/bell.json', new Response(JSON.stringify(o))); } catch { /* private window */ } } };
/** role: 'owner' or 'contractor'. jobs(): [{token, name, url, log}] with live links only. pull(): fetch the open job now. */
export function bell(role, jobs, pull) {
  const B = $('#bell'), seen = () => mem.get('seen', {}) || {}, id = j => j.token.slice(0, 10) + role[0]; let was = {}, busy = false;
  const isOn = () => can && Notification.permission === 'granted' && !!mem.get('bell', false), unseen = j => self.naapNews(j.log, role, seen()[id(j)] ?? 0);
  if (can) navigator.serviceWorker.addEventListener('message', e => { if (e.data?.naap !== 'showing') return; const me = jobs().some(j => j.token === e.data.token); e.ports[0]?.postMessage(me); if (me && !document.hidden) pull?.(); });
  async function remember() { if (!isOn()) return; const S = await store.get(), mine = jobs(); for (const j of mine) { const o = S.jobs.find(x => x.token === j.token); if (o) Object.assign(o, { name: j.name, url: j.url, told: document.hidden ? o.told : Math.max(o.told || 0, j.log.length) }); else S.jobs.unshift({ token: j.token, role, name: j.name, url: j.url, told: j.log.length }); } S.jobs = S.jobs.slice(0, 20); S.T = words(role); await store.put(S); }
  async function join(fresh) { // give this browser's push address to every job that does not have it yet
    const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; const { key } = await api('/push'); let s = await reg.pushManager.getSubscription(); const k = s?.options?.applicationServerKey; if (s && k && btoa(String.fromCharCode(...new Uint8Array(k))) !== btoa(String.fromCharCode(...bytes(key)))) { await s.unsubscribe(); s = null; }
    s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); const done = mem.get('pushed', {}) || {}; for (const j of jobs()) if (fresh || done[id(j)] !== s.endpoint) { const r = await api(`/jobs/${j.token}/push`, { url: s.endpoint, on: true }); if (!r.ok) throw new Error(); done[id(j)] = s.endpoint; } mem.set('pushed', done); }
  async function turn(on) {
    if (busy) return; busy = true;
    try {
      if (on) { if (await Notification.requestPermission() !== 'granted') return toast(t('nfNo')); await join(true); mem.set('bell', true); await remember(); toast(t('nfDone')); }
      else { mem.set('bell', false); const reg = await navigator.serviceWorker.getRegistration('/'), s = await reg?.pushManager.getSubscription(); if (s) { for (const j of (await store.get()).jobs) await api(`/jobs/${j.token}/push`, { url: s.endpoint, on: false }).catch(() => 0); await s.unsubscribe(); } mem.set('pushed', {}); await store.put({ jobs: [] }); }
    } catch (e) { console.warn('bell', e?.message); toast(t('nfFail')); } finally { busy = false; paint(); document.querySelectorAll('.nf').forEach(e => { e.outerHTML = ask(); }); if ($('#bellbox')) open(); }
  }
  const ask = () => { const up = role === 'owner' ? 'O' : 'C'; return isOn() ? `<div class="nf on"><span>${ICON}</span><div><b>${t('nfIsOn')}</b></div><button class="btn small line" data-nf="off">${t('nfOff')}</button></div>` : `<div class="nf"><span>${ICON}</span><div><b>${t(up === 'O' ? 'nfAskO' : 'nfAskC')}</b><small>${t(!can ? 'nfCant' : Notification.permission === 'denied' ? 'nfNo' : 'nfWhy' + up)}</small></div>${can && Notification.permission !== 'denied' ? `<button class="btn small" data-nf="on">${t('nfOn')}</button>` : ''}</div>`; };
  function open() {
    const D = $('#dlg'), J = jobs(), L = J.flatMap(j => self.naapNews(j.log, role, 0).slice(-15).map(e => ({ e, j, n: j.log.indexOf(e) >= (seen()[id(j)] ?? 0) }))).sort((a, b) => a.e.at < b.e.at ? 1 : -1).slice(0, 20), mine = J.length === 1 && J[0].log.filter(e => e.by === role && e.what !== 'made').at(-1);
    D.innerHTML = `<div id="bellbox"><h2>${t('nfT')}</h2>${ask()}<ul class="nl">${L.map(x => `<li class="${x.n ? 'new' : ''}"><b>${esc(say(x.e, role))}</b><small>${J.length > 1 ? esc(x.j.name) + ', ' : ''}${new Date(x.e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></li>`).join('') || `<li>${t('nfNone')}</li>`}</ul><div class="acts">${mine ? `<a class="btn small line" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t('nfWaM', { j: J[0].name, x: say(mine, role === 'owner' ? 'contractor' : 'owner') }))}">${t('nfWa')}</a>` : ''}<button class="btn small line" data-close>${t('close')}</button></div></div>`;
    D.onclick = e => { if (e.target === D || e.target.closest('[data-close]')) D.close(); }; if (!D.open) D.showModal(); const s = seen(); for (const j of J) s[id(j)] = j.log.length; mem.set('seen', s); paint();
  }
  function paint() { const n = jobs().reduce((a, j) => a + unseen(j).length, 0); B.hidden = !jobs().length; B.innerHTML = ICON + (n ? `<b>${n > 9 ? '9+' : n}</b>` : ''); B.setAttribute('aria-label', t('nfT') + (n ? ` (${n})` : '')); document.title = document.title.replace(/^\(\d+\+?\) /, ''); if (n) document.title = `(${n}) ` + document.title; }
  function banner(e, j) { $('.ban')?.remove(); const b = document.createElement('button'); b.className = 'ban'; b.setAttribute('role', 'status'); b.innerHTML = `${ICON}<span><b>${esc(say(e, role))}</b><small>${esc(j.name)}</small></span>`; b.onclick = () => { b.remove(); open(); }; document.body.append(b); setTimeout(() => b.remove(), 9000); }
  B.onclick = open; document.addEventListener('click', e => { const b = e.target.closest('[data-nf]'); if (b) turn(b.dataset.nf === 'on'); });
  /** Call after every load or change. It works out what is new by itself. */
  function tick() {
    const s = seen(); let add = false; for (const j of jobs()) { const k = id(j), n = j.log.length; if (s[k] == null) { s[k] = n; add = true; } if (was[k] != null && n > was[k]) { const L = self.naapNews(j.log, role, was[k]); if (L.length) banner(L.at(-1), j); } if (was[k] !== n) { const first = was[k] == null; was[k] = n; if (first && isOn()) join().catch(() => 0); add = true; } } if (add) { mem.set('seen', s); remember(); } paint(); }
  addEventListener('naap-lang', () => { remember(); paint(); }); tick(); return { tick, ask };
}
