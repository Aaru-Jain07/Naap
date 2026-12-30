// "Show Naap what it missed": the person draws a box round a thing in the photo and says what it is. Its wall, place and size then come from the photo (spotting.js), not from a guess.
import { esc } from './ui.js';
import { t } from './i18n.js';
import { KIND } from './spotting.js';
export const called = k => k === 'door' || k === 'window' ? t(k) : t('n_' + k);
const ALL = Object.keys(KIND);
/** p: the photos of one room, each with marks [{k, box}]. at: which photo first. likely: what such a room usually has. done(): after closing. */
export function marker(ps, at, likely, done, read) {
  const D = document.createElement('dialog'); D.className = 'mk wide'; document.body.append(D); let k = '', cur = -1, drag = null; const P = () => ps[at], have = () => new Set(ps.flatMap(p => (p?.marks || []).map(m => m.k)));
  const draw = () => { const H = have(), left = likely.filter(x => !H.has(x)), M = P().marks ||= []; D.innerHTML = `<h2>${t('mkH')}</h2><p class="lead">${k ? t('mkDraw', { n: esc(called(k)) }) : cur >= 0 ? t('mkMove', { n: esc(called(M[cur].k)) }) : t('mkL')}</p>
    ${ps.filter(Boolean).length > 1 ? `<div class="mkt">${ps.map((p, i) => p ? `<button type="button" data-p="${i}" aria-pressed="${i === at}" aria-label="${t('mkPic', { n: i + 1 })}"><img src="${p.thumb}" alt=""></button>` : '').join('')}</div>` : ''}
    <div class="mkb"><div class="mkw ${k || cur >= 0 ? 'on' : ''}"><img src="${P().big ||= P().at(1200, .8)}" alt="" draggable="false">${M.map((m, i) => { const [a, b, c, d] = m.box; return `<div class="mkx ${i === cur ? 'cur' : ''}" style="left:${a * 100}%;top:${b * 100}%;width:${(c - a) * 100}%;height:${(d - b) * 100}%"><span><button type="button" data-cur="${i}">${esc(called(m.k))}</button><button type="button" data-cut="${i}" aria-label="${esc(t('del'))} ${esc(called(m.k))}">×</button></span></div>`; }).join('')}<i class="mkn" hidden></i></div>
    <div class="mks"><b>${t('mkLeft')}</b><div class="chips">${left.map(x => `<button type="button" class="chip" data-k="${x}" aria-pressed="${k === x}">+ ${esc(called(x))}</button>`).join('')}<select data-any aria-label="${esc(t('mkAny'))}"><option value="">+ ${t('mkAny')}</option>${ALL.map(x => `<option value="${x}">${esc(called(x))}</option>`).join('')}</select></div><p>${t('mkTip')}</p></div></div>
    <div class="acts"><button type="button" class="btn tape" data-ok>${t('mkOk', { n: H.size })}</button></div>`; };
  const pos = e => { const r = D.querySelector('.mkw').getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }, box = ([a, b], [c, d]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
  D.onpointerdown = e => { if (!e.target.closest('.mkw') || e.target.closest('button') || !k && cur < 0) return; e.preventDefault(); drag = pos(e); D.querySelector('.mkw').setPointerCapture(e.pointerId); };
  D.onpointermove = e => { if (!drag) return; const n = D.querySelector('.mkn'), b = box(drag, pos(e)); n.hidden = false; n.style.cssText = `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${(b[2] - b[0]) * 100}%;height:${(b[3] - b[1]) * 100}%`; };
  D.onpointercancel = () => { drag = null; draw(); };
  D.onpointerup = e => { if (!drag) return; let b = box(drag, pos(e)); const [x, y] = drag, K = k || P().marks[cur].k; drag = null; if (b[2] - b[0] < .025 && b[3] - b[1] < .025) { const w = K === 'light' || K === 'clock' ? .05 : KIND[K].how === 'ceil' ? .16 : .11, h = w * (KIND[K].h || KIND[K].w) / KIND[K].w; b = [Math.max(0, x - w), Math.max(0, y - Math.min(.3, h)), Math.min(1, x + w), Math.min(1, y + Math.min(.3, h))]; } // one tap: a usual size round the finger
    if (k) P().marks.push({ k, box: b, hand: 1 }); else P().marks[cur] = { ...P().marks[cur], box: b, hand: 1 }; k = ''; cur = -1; read?.(P()); draw(); };
  D.onchange = e => { if ('any' in e.target.dataset && e.target.value) { k = e.target.value; cur = -1; draw(); } };
  D.onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.p) { at = +d.p; cur = -1; } else if (d.k) { k = k === d.k ? '' : d.k; cur = -1; } else if (d.cur) { cur = cur === +d.cur ? -1 : +d.cur; k = ''; } else if (d.cut) { P().marks.splice(+d.cut, 1); cur = -1; } else if ('ok' in d) return D.close(); draw(); };
  D.onclose = () => { D.remove(); done(); }; draw(); D.showModal();
}
