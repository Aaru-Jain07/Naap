import { $, LOGO, area, money } from './ui.js';
import { LANGS, apply, lang, langBar, setLang, t } from './i18n.js';
import { boxes, check, lineArea, material, progress, quotes, r1, wall } from './measure.js';
import { INCHI, answer } from './inchi.js';
import { home, jobs } from './sample.js';
$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply();
const room = { id: 'h', l: 14, w: 12, h: 10, tileH: 0, work: { wall_paint: true }, openings: [{ id: 'a', wall: 0, type: 'window', w: 5, h: 4 }, { id: 'b', wall: 3, type: 'door', w: 3, h: 7 }, { id: 'c', wall: 1, type: 'window', w: 4, h: 4 }] };
// the bill slider
function slide() { const q = +$('#rng').value, c = check({ rooms: [room], rule: { deduct: 'yes' }, bill: { lines: [{ id: 'a', kind: 'wall_paint', qty: q, rate: 24, amount: q * 24 }] } }), l = c.lines[0]; $('#rv').textContent = q; $('#vv').textContent = t(c.verdict); $('#vv').style.color = c.verdict === 'pay' ? 'var(--ok)' : 'var(--ask)'; $('#vm').textContent = l.state === 'ask' ? t('extraft', { n: area(l.over), m: money(l.amount - l.fair) }) : ''; $('#vw').textContent = l.state === 'pay' ? t(l.under ? 'under' : 'match') : l.why ? t(l.why.why === 'foot' ? 'w_foot' : l.why.why, { a: area(l.why.area) }) : t('nowhy'); }
$('#rng').oninput = slide; slide();
let H, act = -1, G; const names = 'ABCD', box = $('#box');
const V = [{ x: .55, y: .5, z: 1 }, { x: .5, y: .5, z: 1, tape: 1 }, { x: .475, y: .5, z: 1, hot: 1 }, { x: .5, y: .45, z: 1.04, pa: 1, pd: 1, pb: 1 }, { x: .55, y: .5, z: 1, pa: 1, pd: 1, pb: 1 }];
function tag(html, p, cls) { const e = document.createElement('span'); e.className = 'tag ' + (cls || ''); e.innerHTML = html; box.append(e); H.tags.push({ e, p }); }
// what the picture is saying, in numbers. Everything here is worked out by the same rules the app uses.
const W4 = [0, 1, 2, 3].map(i => wall(room, i)), GR = W4.reduce((a, w) => a + w.gross, 0), NET = r1(W4.reduce((a, w) => a + w.paint, 0)), RATE = 24, row = (a, b, c = '') => `<div class="${c}"><span>${a}</span><b>${b}</b></div>`, wn = i => t('wallN', { x: names[i] });
function facts() {
  $('#b0').innerHTML = [['f0a', 'f0as'], ['f0b', 'f0bs'], ['f0c', 'f0cs']].map(([a, b]) => `<div><b>${t(a)}</b><span>${t(b)}</span></div>`).join('');
  $('#b1').innerHTML = `<h3>${t('f1H')}</h3>` + W4.map((w, i) => row(`${wn(i)}: ${i % 2 ? 12 : 14} × 10`, `${r1(w.gross)}`)).join('') + row(t('f1T'), `${GR} ${t('sqft')}`, 'tt') + `<p>${t('f1P')}</p>`;
  const O = room.openings.map(o => [t(o.type === 'door' ? 'door' : 'window'), o]); $('#b2').innerHTML = `<h3>${t('f2H')}</h3>` + O.map(([n, o]) => row(`${n}, ${wn(o.wall)}: ${o.w} × ${o.h}`, `− ${o.w * o.h}`)).join('') + row(`${GR} − ${r1(GR - NET)}`, `${NET} ${t('sqft')}`, 'tt') + `<p>${t('b2s')}</p>`;
  $('#b3').innerHTML = `<h3>${t('f3H')}</h3>` + W4.map((w, i) => row(wn(i), i === 1 ? `<s>${r1(w.gross)}</s> ${r1(w.paint)} ✓` : `${r1(w.paint)} ✓`)).join('') + `<div class="bub">${t('f3Q')}</div><div class="bub me">${t('f3A')}</div>`;
  $('#b4').innerHTML = `<h3>${t('f4H')}</h3>` + row(t('f4a'), `<s>${money(GR * RATE)}</s>`) + row(t('f4b'), money(NET * RATE), 'tt') + `<div class="split">${[['st1', 30], ['st2', 40], ['st3', 30]].map(([k, p]) => `<i style="flex:${p}"><b>${money(k === 'st3' ? NET * RATE - Math.round(NET * RATE * .3) - Math.round(NET * RATE * .4) : NET * RATE * p / 100)}</b>${t(k)}</i>`).join('')}</div><p>${t('f4P', { m: money((GR - NET) * RATE) })}</p>`; }
function runs(n) { $('#run').innerHTML = [['rA', `${GR}`], ['rB', `− ${r1(GR - NET)}`], ['rC', `${NET}`], ['rD', money(NET * RATE)]].map(([k, v], i) => `<li class="${n > i ? 'on' : ''}"><b>${n > i ? v : '…'}</b><span>${t(k)}</span></li>`).join(''); }
function beat(n) {
  if (!H) return; act = n; document.body.dataset.beat = n; H.scene(n); Object.assign(H.goal, { hot: 0, tape: 0, pa: 0, pd: 0, pb: 0 }, V[n]); H.tags.forEach(x => x.e.remove()); H.tags = []; const mid = (P, u, v) => { const l = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k); return l(l(P[0], P[1], u), l(P[3], P[2], u), v); }, w = i => wall(room, i);
  if (n === 1) tag(`${t('wallN', { x: 'A' })}<small>14 × 10 = ${r1(w(0).gross)} ${t('sqft')}</small>`, mid(G.A, .5, .9), 'sel');
  if (n === 2) { tag(`21 ${t('sqft')}`, [G.door[2][0] - .05, G.door[2][1] - .035], 'fix'); tag(`20 ${t('sqft')}`, [(G.win[2][0] + G.win[3][0]) / 2, G.win[2][1] - .035], 'fix'); }
  if (n >= 3) { tag(`${t('wallN', { x: 'A' })}<small>${r1(w(0).paint)} ${t('sqft')} ✓</small>`, mid(G.A, .47, .9), 'ok'); tag(`${t('wallN', { x: 'D' })}<small>${r1(w(3).paint)} ${t('sqft')} ✓</small>`, [G.door[2][0] - .05, G.door[2][1] - .075], 'ok'); } H.wake(); runs(n);
}
function scroll() { const b = [...document.querySelectorAll('.beat')], y = innerHeight * (innerWidth < 901 ? .72 : .5); let n = 0; b.forEach((e, i) => { if (e.getBoundingClientRect().top < y) n = i; }); if (n !== act) beat(n); }
(async () => { G = await (await fetch('/img/hall.json')).json(); const { hall } = await import('./hall.js'); H = await hall(box, G); window.naapH = H; addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll(); })().catch(e => { box.style.backgroundImage = 'url(/img/paint.webp)'; console.warn('picture mode', e.message); });
// kinds of work: each opens the questions with that work chosen
const KC = [['wall_paint', '#2f7d68'], ['ceiling_paint', '#e0a11b'], ['floor_tile', '#c4532f'], ['wall_tile', '#7a3350'], ['false_ceiling', '#5b7d2f'], ['waterproof', '#a3461f'], ['skirting', '#8a6a1f'], ['wardrobe', '#5a4636']];
const ICON = { wall_paint: '<path d="M8 10h34v14H8zM42 14h8v14H30v8M27 36h6v18h-6z"/>', ceiling_paint: '<path d="M6 10h52v7H6zM14 17v5M50 17v5M32 17v10M22 27h20v9H22zM30 36h4v18h-4z"/>', floor_tile: '<path d="M32 12 58 32 32 52 6 32zM19 22l26 20M45 22 19 42"/>', wall_tile: '<path d="M8 12h48v40H8zM8 25h48M8 39h48M24 12v13M40 25v14M24 39v13M40 12v13M24 25v14M40 39v13"/>', false_ceiling: '<path d="M6 12h52M12 12v10M52 12v10M12 22h40v8H12zM20 30v0M22 38l-3 8M32 38v9M42 38l3 8"/>', waterproof: '<path d="M32 8c10 13 16 20 16 29a16 16 0 0 1-32 0c0-9 6-16 16-29zM24 38a8 8 0 0 0 8 8"/>', skirting: '<path d="M8 8v40h48M8 40h48M8 56h48M20 48v8M32 48v8M44 48v8"/>', wardrobe: '<path d="M12 8h40v46H12zM32 8v46M27 28v7M37 28v7M16 54v4M48 54v4"/>' };
const base = { rooms: [room], rule: { deduct: 'yes' }, bill: { lines: [] } };
function grown() { const f = 168, up = { ...base, rooms: [{ ...room, h: 11 }] }, net = lineArea(base, 'wall_paint', true, false), gr = lineArea(base, 'wall_paint', false, false); return [['net', net], ['foot', lineArea(up, 'wall_paint', true, false)], ['openings', gr], ['thumb35', f * 3.5], ['ceiling', net + f], ['thumb4', f * 4], ['openings_ceiling', gr + f]]; }
let pick = 'openings'; function drawGrow() { const L = grown(), mx = L.at(-1)[1], n = L[0][1]; $('#grow').innerHTML = L.map(([k, a]) => `<button data-g="${k}" aria-pressed="${k === pick}"><span>${t('gr_' + k)}</span><i style="width:${a / mx * 100}%"><b style="width:${n / a * 100}%"></b></i><em>${area(a)}</em></button>`).join(''); const a = L.find(x => x[0] === pick)[1]; $('#gsum').textContent = pick === 'net' ? t('match') : t('growS', { n: area(a - n), m: money((a - n) * 24) }); }
$('#grow').onclick = e => { const b = e.target.closest('button'); if (b) { pick = b.dataset.g; drawGrow(); } };
const J = () => home(t('hall'), t('bedroom')), CTX = () => { const job = J(); return { job, chk: check(job), quotes: quotes(job), p: progress(job), litres: a => t('litres', { n: material(a, 2, 130) }), boxes: a => { const b = boxes(a, 24, 24, 4); return t('boxesN', { b: b.boxes, n: b.tiles }); } }; };
const QS = [['i1', 'how much pay'], ['i2', 'why more'], ['i3', 'biggest'], ['matH', 'paint litre'], ['i4', 'left']]; let qi = 0;
function drawAsk() { $('#qs').innerHTML = QS.map(([k], i) => `<button class="chip" data-i="${i}" aria-pressed="${i === qi}">${t(k)}</button>`).join(''); $('#ans').textContent = answer(QS[qi][1], CTX()); }
$('#qs').onclick = e => { const b = e.target.closest('button'); if (b) { qi = +b.dataset.i; drawAsk(); } };
function rest() {
  facts(); runs(Math.max(0, act)); $('#views3').innerHTML = [['plan', 'lVa'], ['model', 'lVb'], ['walk', 'lVc']].map(([k, d]) => `<figure><img src="/img/v_${k}.webp" loading="lazy" alt=""><figcaption><b>${t('v_' + k)}</b>${t(d)}</figcaption></figure>`).join(''); $('#homes4').innerHTML = ['rk1', 'bhk1', 'bhk2', 'bhk3'].map(k => `<a href="/design?home=${k}"><img src="/img/h_${k}.webp" loading="lazy" alt=""><b>${t('hm_' + k)}</b><span>${t('hs_' + k)}</span></a>`).join('');
  $('#kinds').innerHTML = KC.map(([k, c]) => `<a href="/start?work=${k}" style="--c:${c}"><svg viewBox="0 0 64 64" aria-hidden="true">${ICON[k]}</svg><b>${t(k)}</b><span>${t('kn_' + k)}</span></a>`).join('');
  const P = ['f1', 'f2', 'x5', 'f3', 'f4']; $('#five').innerHTML = t('k5').split('|').map((n, i) => `<a href="/app?sample=1&step=${i + 1}" style="--c:var(--s${i + 1});--t:var(--t${i + 1})"><img src="/img/${P[i]}.webp" loading="lazy" alt=""><div><h3>${n}</h3><p>${t(`f${i + 1}p`)}</p></div></a>`).join('');
  const D = jobs(t).map(j => ({ c: check(j), p: progress(j) })), sum = f => D.reduce((a, d) => a + f(d), 0); $('#mini').innerHTML = [['dDue', money(sum(d => d.c.now)), 'var(--s5)'], ['dWalls', sum(d => d.c.surfaces.filter(s => s.state === 'open').length), 'var(--s2)'], ['dSteps', sum(d => d.p.want - d.p.done), 'var(--s3)']].map(([k, v, c]) => `<div style="--c:${c}"><b>${v}</b><span>${t(k)}</span></div>`).join('');
  drawGrow(); drawAsk(); $('#langs').innerHTML = LANGS.map(([k, n]) => `<button data-l="${k}" aria-pressed="${k === lang()}"><b>${n}</b></button>`).join('');
}
$('#bot').innerHTML = INCHI; $('#langs').onclick = e => { const b = e.target.closest('button'); if (b) setLang(b.dataset.l); }; rest();
langBar($('#lang'), () => { act = -1; scroll(); slide(); rest(); });
