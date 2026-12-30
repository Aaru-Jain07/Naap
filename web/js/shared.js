// Words and pieces used by both the owner's app and the contractor's page
import { area, esc, ftText, money } from './ui.js';
import { t } from './i18n.js';
import { STAGES, check, progress, r1, total, wall, wallLen } from './measure.js';
export { check, progress, STAGES };
export const NAMES = 'ABCD', unit = k => t(k === 'skirting' ? 'rft' : 'sqft');
const FLAT = { c: 'ceilingN', f: 'floorN', x: 'false_ceiling', d: 'waterproof', s: 'skirting', r: 'wardrobe' };
export const surfName = id => { const k = id.split(':')[1]; return FLAT[k] ? t(FLAT[k]) : t('wallN', { x: NAMES[+k[1]] }) + (k[0] === 't' ? ' (' + t('wall_tile') + ')' : ''); };
export const stageName = s => t({ coat2: 'coat2s' }[s] || s);
export function formula(room, s) {
  const u = `<b>${area(s.area)} ${unit(s.kind)}</b>`; if (['waterproof', 'skirting', 'wardrobe'].includes(s.kind)) return u; if (s.wall === null) return `${ftText(room.l)} × ${ftText(room.w)} = ${u}`;
  const ln = wallLen(room, s.wall), th = room.off?.includes('t' + s.wall) ? 0 : Math.min(room.tileH || 0, room.h), h = s.kind === 'wall_tile' ? th : room.h - th, cut = r1(ln * h - s.area); return `${ftText(ln)} × ${ftText(h)}${cut > .1 ? ' ' + t('less', { n: area(cut) }) : ''} = ${u}`;
}
export const states = (chk, rid) => Object.fromEntries(chk.surfaces.filter(s => s.room === rid).map(s => [s.id.split(':')[1], s.state]));
export function roomLabel(chk, rid, sel) {
  const by = Object.fromEntries(chk.surfaces.filter(s => s.room === rid).map(s => [s.id.split(':')[1], s]));
  return (k, i) => { const ss = (k === 'w' ? [by['p' + i], by['t' + i]] : k === 'c' ? [by.c, by.x] : [by.f, by.d]).filter(Boolean); if (!ss.length) return k === 'w' ? { cls: '', html: `<b>${t('wallN', { x: NAMES[i] })}</b>` } : null; const st = ss.every(s => s.state === 'ok' || s.state === 'settled') ? 'ok' : ss.some(s => s.state === 'fix') ? 'fix' : '';
    return { cls: st + (ss.some(s => s.id === sel) ? ' sel' : ''), html: `<b>${esc(k === 'w' ? t('wallN', { x: NAMES[i] }) : t(k === 'c' ? 'ceilingN' : 'floorN'))}</b> <span>${ss.map(s => area(s.use)).join(' + ')} ${t('sqft')}</span>` }; };
}
export function logHTML(log, me) {
  return '<ol class="log">' + log.filter(e => e.what !== 'said').reverse().slice(0, 40).map(e => { const d = e.data || {}, who = e.by === me ? t('you') : t(e.by === 'owner' ? 'owner' : 'he'), names = (d.surfaces || (d.surface ? [d.surface] : [])).map(surfName);
    return `<li><time>${new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time><span>${who} ${esc(t('l_' + e.what, { n: names.length > 3 ? names.length : names.join(', '), a: d.area ?? '', l: d.label ?? '', s: d.stage ? stageName(d.stage) : '', m: d.amount ? money(d.amount) : '' }))}</span></li>`; }).join('') + '</ol>';
}
export function extrasHTML(list, me) {
  return list.map(e => `<div class="surf"><div><b>${esc(e.label)}</b><small>${money(e.amount)}</small></div>${e.state !== 'asked' ? `<span class="${e.state === 'yes' ? 'good' : 'bad'}">${t('x' + e.state)}</span>` : e.by === me ? `<small>${t('xasked')}</small>` : `<span class="acts"><button class="btn small" data-x="${e.id}" data-yes="1">${t('yes')}</button><button class="btn small line" data-x="${e.id}">${t('decline')}</button></span>`}</div>`).join('')
    + `<form class="three" id="xf"><label class="f">${t('label')}<input name="label" maxlength="80" required></label><label class="f" style="width:7rem">₹<input name="amount" inputmode="decimal" required></label><button class="btn small">${t('addx')}</button></form>`;
}
// Steps of work on every surface. tap: the contractor can change them
export function stepsHTML(job, chk, rid, tap) {
  return chk.surfaces.filter(s => s.room === rid).map(s => { const d = job.done?.[s.id] || {}, st = STAGES[s.kind], next = st.find(k => !d[k]); return `<div class="surf stepsr"><div><b>${surfName(s.id)}</b><div class="dots">${st.map(k => { const on = d[k], n = stageName(k), pic = on?.photo ? ` data-pic="${on.photo}"` : ''; return tap ? `<button class="dot ${on ? 'on' : ''}" data-did="${s.id}" data-stage="${k}" ${on ? 'data-undo="1"' : ''} aria-pressed="${!!on}">${n}</button>${pic ? `<button class="pic"${pic}>${t('photoB')}</button>` : ''}` : `<span class="dot ${on ? 'on' : ''}">${n}</span>${pic ? `<button class="pic"${pic}>${t('photoB')}</button>` : ''}`; }).join('')}${tap && next ? `<label class="btn small line cam">${t('photoB')}: ${stageName(next)}<input type="file" accept="image/*" capture="environment" data-shoot="${s.id}" data-stage="${next}" hidden></label>` : ''}</div></div></div>`; }).join('');
}
export async function shrink(file, max, q) { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }

/** Two people got two sizes for one wall: find what one of them counted differently. */
export function whySize(room, s, said) {
  if (s.wall === null || !(said > 0)) return ''; const i = s.wall, k = s.kind === 'wall_tile' ? 'tile' : 'paint', of = (r, d) => wall(r, i, d)[k], net = of(room, true), C = [], put = (key, a, v) => { if (a > 0 && Math.abs(a - s.area) > .6 && Math.abs(said - a) <= Math.max(.6, a * .012)) C.push([Math.abs(said - a), t(key, { a: area(a), ...v })]); }, up = { ...room, h: room.h + 1, tileH: k === 'tile' ? room.tileH + 1 : room.tileH };
  put('openings', of(room, false)); for (const o of room.openings.filter(o => o.wall === i)) put('r_one', net + (k === 'paint' ? o.w * o.h : of(room, false) - of({ ...room, openings: [o] }, true)), { o: t(o.type === 'door' ? 'door' : 'window').toLowerCase() });
  put('w_foot', of(up, true)); put('foot_openings', of(up, false)); if (k === 'paint' && room.tileH) put('r_tile', wall({ ...room, tileH: 0 }, i, true).paint); for (let j = 0; j < 4; j++) if (j !== i) put('r_wall', wall(room, j, true)[k], { x: NAMES[j] });
  if (C.length) return C.sort((x, y) => x[0] - y[0])[0][1]; return t('r_none', { n: area(Math.abs(said - s.area)) }); }
/** Prices from several contractors on one measured list. */
export const KINDS8 = ['wall_paint', 'ceiling_paint', 'floor_tile', 'wall_tile', 'false_ceiling', 'waterproof', 'skirting', 'wardrobe'];
export function bidTable(job) {
  const K = KINDS8.map(k => ({ k, a: total(job, k) })).filter(x => x.a > 0), B = (job.bids || []).map(b => ({ ...b, sum: Math.round(K.reduce((s, x) => s + x.a * (b.rates[x.k] || 0), 0)), gaps: K.filter(x => !b.rates[x.k]).map(x => x.k) })), full = B.filter(b => !b.gaps.length && b.sum), low = full.length > 1 ? Math.min(...full.map(b => b.sum)) : null; return { K, B, low }; }
