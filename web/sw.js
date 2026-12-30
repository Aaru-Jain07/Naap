// Shows a notification when the other side does something, even with Naap closed. The push itself is empty: this asks Naap what is new.
importScripts('/js/say.js');
const box = () => caches.open('naap-bell'), get = async () => { const r = await (await box()).match('/bell.json'); return r ? r.json() : { jobs: [] }; }, put = async o => (await box()).put('/bell.json', new Response(JSON.stringify(o)));
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
const ask = (c, token) => new Promise(ok => { const m = new MessageChannel(), t = setTimeout(() => ok(false), 400); m.port1.onmessage = e => { clearTimeout(t); ok(!!e.data); }; c.postMessage({ naap: 'showing', token }, [m.port2]); }); // is this job open there?
async function look() {
  const S = await get(), W = await windows(); let shown = 0;
  await Promise.all(S.jobs.slice(0, 20).map(async j => {
    try {
      const r = await fetch('/api/jobs/' + j.token, { cache: 'no-store' }); if (!r.ok) return; const log = (await r.json()).job.log, L = self.naapNews(log, j.role, j.told); if (!L.length) return; j.told = log.length;
      const seen = (await Promise.all(W.filter(c => c.visibilityState === 'visible').map(c => ask(c, j.token)))).some(Boolean); shown++; if (seen) return;                 // that page shows it by itself
      const say = L.slice(-3).reverse().map(e => self.naapSay(e, S.T)); if (L.length > 3) say.push(S.T.more.replace('{n}', L.length - 3));
      await self.registration.showNotification(j.name || 'Naap', { body: say.join('\n'), icon: '/img/bell.png', badge: '/img/badge.png', tag: j.token, renotify: true, data: { url: j.url, token: j.token } });
    } catch { /* offline: the plain notice below is shown */ }
  }));
  if (shown) { const now = await get(); for (const j of now.jobs) { const o = S.jobs.find(x => x.token === j.token); if (o) j.told = Math.max(j.told || 0, o.told || 0); } await put(now); }
  else if (!W.some(c => c.visibilityState === 'visible') && !(await self.registration.getNotifications()).length) await self.registration.showNotification('Naap', { body: S.T?.fresh || 'Naap', icon: '/img/bell.png', badge: '/img/badge.png', tag: 'naap', data: { url: S.jobs[0]?.url || '/' } });
}
self.addEventListener('push', e => e.waitUntil(look()));
self.addEventListener('notificationclick', e => { e.notification.close(); const d = e.notification.data || {}; e.waitUntil((async () => { for (const c of await windows()) if (d.token && await ask(c, d.token)) return c.focus(); return self.clients.openWindow(d.url || '/'); })()); });
