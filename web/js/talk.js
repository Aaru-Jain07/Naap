// Carries out the steps that came back from "say it" or a floor plan photo. Every step is checked again here, and all of them undo in one tap.
import { ftText, uid } from './ui.js';
import { wallLen } from './measure.js';
import { place } from './wallart.js';
import { THINGS } from './things.js';
import { NAMES } from './shared.js';
import { arrange, attach, furnish, mirror, spot } from './plan.js';
const KIN = [['sofa3', 'sofa2', 'sofal'], ['bed', 'bedq', 'bed1', 'bunk'], ['wardrobe', 'sliding', 'almirah'], ['dine4', 'dine6'], ['plant', 'bigplant'], ['basin', 'basinp'], ['wc', 'indianwc'], ['tube', 'light', 'pendant'], ['counter', 'drawerunit']], kin = k => KIN.find(g => g.includes(k)) || [k];
/** rooms: the present house (changed in place). H: helpers {finish, resized, link, name, t}. Returns {rooms, notes, guess, room}. */
const CLOTH = /^(sofa|armchair|bed|bunk|diwan|curtain|rug)/;
/** Paint, floor, one feature wall and the cloth colour of a room. */
function dress(r, o, H) { if (o.photo && !r.tint?.c) (r.tint ||= {}).c = '#fffdf8'; if (o.color) for (let i = 0; i < 4; i++) { r.col[i] = o.color; H.finish(r, i, 'p', true); } if (o.walls) o.walls.forEach((c, i) => { if (c) { r.col[i] = c; H.finish(r, i, 'p', true); } }); if (o.accent && !o.walls?.some(Boolean)) { const bed = r.things.find(x => /^(bed|bunk|sofa)/.test(x.k)), i = bed ? Math.max(0, [0, 270, 180, 90].indexOf(((bed.a % 360) + 360) % 360)) : 0; r.col[i] = o.accent; H.finish(r, i, 'p', true); } if (o.floor) { r.floor = o.floor; r.work.floor_tile = !['wood', 'dark', 'bare'].includes(o.floor); if (r.tint?.f) r.tint.f = ''; } if (o.cloth) for (const x of r.things) if (CLOTH.test(x.k) && x.k !== 'bedside') x.c = o.cloth; }
const dots = o => ['color', 'accent', 'cloth'].filter(k => o[k]).map(k => `<i class="dotc" style="background:${o[k]}"></i>`).join(' ');
export function carry(rooms, steps, H) {
  const { t, name } = H, notes = [], guess = []; let R = rooms, at = null; const n = k => t('n_' + k), find = id => R.find(r => r.id === id), W = i => t('wallN', { x: NAMES[i] }), say = (r, s, ok = true) => { notes.push({ s: `${r.name}: ${s}`, ok }); at = r.id; };
  for (const s of steps) {
    if (s.op === 'new') { R = arrange(s.rooms, name); s.rooms.forEach((o, i) => dress(R[i], o, H)); s.rooms.forEach((o, i) => { if (!o.l || !o.w) guess.push(R[i].id); }); notes.push({ s: t('tkNew', { n: R.length }), ok: true }); s.rooms.forEach((o, i) => { if (o.photo) { const L = [...new Set([...(o.seen || []).map(x => x.k), ...(o.things || [])])].map(n); notes.push({ s: `${R[i].name}: ${L.length ? t('phFrom') + ' ' + L.join(', ') : t('phBlank')}`, ok: !!L.length }); } if (dots(o) || o.floor) notes.push({ s: `${R[i].name}: ${dots(o)}${o.floor ? ' ' + t('fl_' + o.floor) : ''}`, ok: true }); }); at = (R.find(r => r.type === 'hall') || R[0]).id; continue; }
    if (s.op === 'room') { if (R.length >= 20) continue; const r = attach(R, s, name, s.near); R.push(r); dress(r, s, H); if (!s.l) guess.push(r.id); say(r, t('tkRoom')); continue; }
    const r = find(s.room); if (!r) continue; const all = s.wall == null ? [0, 1, 2, 3] : [s.wall];
    if (s.op === 'look') { dress(r, s, H); say(r, dots(s)); }
    if (s.op === 'drop') { R.splice(R.indexOf(r), 1); notes.push({ s: `${r.name}: ${t('tkGone')}`, ok: true }); at = R[0]?.id; }
    if (s.op === 'size') { for (const k of ['l', 'w', 'h']) if (s[k]) { const old = r[k]; r[k] = s[k]; H.resized(r, k, old); } say(r, `${ftText(r.l)} × ${ftText(r.w)} × ${ftText(r.h)}`); }
    if (s.op === 'add') for (let i = 0; i < s.n && r.things.length < 60; i++) { const o = spot(r, s.k, s.wall), bad = o.tight; delete o.tight; delete o.mid; if (bad) { say(r, t('dzTight', { n: n(s.k) }), false); break; } if (THINGS[s.k].fit) r.work.wardrobe = true; r.things.push(o); if (!i) say(r, `+ ${n(s.k)}${s.n > 1 ? ' × ' + s.n : ''}`); }
    if (s.op === 'remove' || s.op === 'move') { const g = kin(s.k), L = r.things.filter(x => x.k === s.k).concat(r.things.filter(x => x.k !== s.k && g.includes(x.k))); if (!L.length) { say(r, t('tkNo', { n: n(s.k) }), false); continue; }
      if (s.op === 'remove') { const cut = new Set(L.slice(0, s.n > 1 ? s.n : L.length)); r.things = r.things.filter(x => !cut.has(x)); say(r, `− ${n(L[0].k)}`); } else { const x = L[0], o = x.w <= wallLen(r, s.wall) ? spot({ ...r, things: r.things.filter(q => q !== x) }, x.k, s.wall, .5, { ...x }) : null; if (o && !o.tight && !o.mid) { Object.assign(x, { x: o.x, y: o.y, a: o.a }); say(r, `${n(x.k)}, ${W(s.wall)}`); } else say(r, t('dzTight', { n: n(x.k) }), false); } }
    if (s.op === 'door' || s.op === 'window') { const door = s.op === 'door', free = i => { const L = wallLen(r, i), w = Math.min(s.w || (door ? 3 : r.type === 'bath' || r.type === 'toilet' ? 1.5 : 4), L - .5), P = place(r, i); let best = null; for (let q = .3; q <= L - w - .2; q += .25) if (!P.some(o => q < o.x + o.w + .2 && o.x < q + w + .2) && (best === null || Math.abs(q + w / 2 - L / 2) < Math.abs(best + w / 2 - L / 2))) best = q; return best === null ? null : { x: best, w }; };
      for (let c = 0; c < s.n; c++) { const i = s.wall ?? [0, 1, 2, 3].filter(i => free(i)).sort((a, b) => place(r, a).length - place(r, b).length || (H.touches(r, a) - H.touches(r, b)))[0], f = i == null ? null : free(i); if (!f) { say(r, t('dzNoRoom'), false); break; } for (const o of place(r, i)) r.openings.find(q => q.id === o.id).x = o.x; r.openings.push({ id: uid(), wall: i, type: s.op, x: f.x, w: f.w, h: Math.min(s.h || (door ? 7 : f.w < 2 ? 1.5 : 4), r.h - .3) }); if (door) mirror(R); say(r, `+ ${t(s.op)}, ${W(i)}`); } }
    if (s.op === 'nodoor' || s.op === 'nowindow') { const y = s.op.slice(2), L = r.openings.filter(o => (y === 'door') === (o.type === 'door') && all.includes(o.wall)); for (const o of L.slice(0, s.wall == null ? 1 : 9)) { H.link(r, o); say(r, `− ${t(y)}, ${W(o.wall)}`); } if (!L.length) say(r, t('tkNo', { n: t(y) }), false); }
    if (s.op === 'paint') { for (const i of all) { r.col[i] = s.color; H.finish(r, i, 'p', true); } say(r, `${t('dzPaint')} <i class="dotc" style="background:${s.color}"></i>${s.wall == null ? '' : ' ' + W(s.wall)}`); }
    if (s.op === 'tiles' || s.op === 'notiles') { const on = s.op === 'tiles'; for (const i of all) H.finish(r, i, 't', on); if (on && s.h) r.tileH = Math.min(s.h, r.h); say(r, `${on ? '+' : '−'} ${t('dzTiles')}${s.wall == null ? '' : ', ' + W(s.wall)}${on ? ', ' + ftText(r.tileH) : ''}`); }
    if (s.op === 'floor') { r.floor = s.floor; delete r.fs; if (r.tint?.f) r.tint.f = ''; say(r, `${t('dzFloor')}: ${t('fl_' + s.floor)}`); }
    if (s.op === 'furnish') { furnish(r); say(r, t('dzInside', { n: r.things.length }).replace(/^.*\((\d+)\).*$/, '+ $1')); } if (s.op === 'empty') { r.things = []; say(r, t('dzEmpty')); }
  }
  return { rooms: R, notes, guess: guess.filter(find), room: at };
}
