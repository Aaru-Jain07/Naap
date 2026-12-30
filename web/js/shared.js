// Words and pictures used by both the owner's app and the contractor's page
import { area, esc, ftText, money } from './ui.js';
import { t } from './i18n.js';
import { check, r1, wallLen } from './measure.js';
export const NAMES = 'ABCD';
export const surfName = id => { const k = id.split(':')[1]; return k === 'c' ? t('ceilingN') : k === 'f' ? t('floorN') : t('wallN', { x: NAMES[+k[1]] }); };
export function formula(room, s) {
  if (s.wall === null) return `${ftText(room.l)} × ${ftText(room.w)} = <b>${area(s.area)} ${t('sqft')}</b>`;
  const ln = wallLen(room, s.wall), th = Math.min(room.tileH || 0, room.h), h = s.kind === 'wall_tile' ? th : room.h - th, cut = r1(ln * h - s.area);
  return `${ftText(ln)} × ${ftText(h)}${cut > .1 ? ' ' + t('less', { n: area(cut) }) : ''} = <b>${area(s.area)} ${t('sqft')}</b>`;
}
export const states = (chk, rid) => Object.fromEntries(chk.surfaces.filter(s => s.room === rid).map(s => [s.id.split(':')[1], s.state]));
export function roomLabel(chk, rid, sel) {
  const by = Object.fromEntries(chk.surfaces.filter(s => s.room === rid).map(s => [s.id.split(':')[1], s]));
  return (k, i) => {
    const ss = k === 'w' ? [by['p' + i], by['t' + i]].filter(Boolean) : [by[k]].filter(Boolean); if (!ss.length) return null;
    const st = ss.every(s => s.state === 'ok' || s.state === 'settled') ? 'ok' : ss.some(s => s.state === 'fix') ? 'fix' : '';
    return { key: ss[0].id, cls: st + (sel === ss[0].id ? ' sel' : ''), html: `${esc(surfName(ss[0].id))}<small>${ss.map(s => area(s.use)).join(' + ')} ${t('sqft')}</small>` };
  };
}
export function logHTML(log, me) {
  return '<ol class="log">' + log.slice().reverse().map(e => {
    const d = e.data || {}, who = e.by === me ? t('you') : t(e.by === 'owner' ? 'owner' : 'he');
    const names = (d.surfaces || (d.surface ? [d.surface] : [])).map(surfName);
    return `<li><time>${new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time><span>${who} ${esc(t('l_' + e.what, { n: names.length > 3 ? names.length : names.join(', '), a: d.area ?? '', l: d.label ?? '', m: d.amount ? money(d.amount) : '' }))}</span></li>`;
  }).join('') + '</ol>';
}
export function extrasHTML(list, me) {
  return list.map(e => `<div class="surf"><div><b>${esc(e.label)}</b><small>${money(e.amount)}</small></div>${e.state !== 'asked' ? `<span class="${e.state === 'yes' ? 'good' : 'bad'}">${t('x' + e.state)}</span>` : e.by === me ? `<small>${t('xasked')}</small>` : `<span class="acts"><button class="btn small" data-x="${e.id}" data-yes="1">${t('yes')}</button><button class="btn small line" data-x="${e.id}">${t('decline')}</button></span>`}</div>`).join('')
    + `<form class="three" id="xf"><label class="f">${t('label')}<input name="label" maxlength="80" required></label><label class="f" style="width:7rem">₹<input name="amount" inputmode="decimal" required></label><button class="btn small" style="min-height:50px">${t('addx')}</button></form>`;
}
export { check };
