// "What should I get done?": a few taps about the house become a list of work in the order it must happen. Fixed rules, no prices, and the person chooses.
import { area, copy, esc, pack, toast, uid } from './ui.js';
import { t } from './i18n.js';
import './words-advise.js';
import { surfaces } from './measure.js';
import { shrink, unit } from './shared.js';
import { ai, askAi, badge, say } from './deal.js';
import { adopt, guess } from './plan.js';
const WET = ['bath', 'toilet'], OUT = ['balcony', 'utility'], BED = ['bedroom', 'kids'], POINTS = ['ac', 'geyser', 'hobunit', 'chimney', 'washer', 'fridge', 'microwave', 'dryer', 'purifier'];
export const ORDER = ['damp', 'crack', 'wire', 'points', 'pipe', 'waterproof', 'floor_tile', 'wall_tile', 'skirting', 'grab', 'exhaust', 'false_ceiling', 'wardrobe', 'ceiling_paint', 'wall_paint'];
export const MEASURED = ['waterproof', 'floor_tile', 'wall_tile', 'skirting', 'false_ceiling', 'wardrobe', 'ceiling_paint', 'wall_paint'];
export const BAD = ['damp', 'crack', 'leak', 'tiles', 'wire'], typeOf = r => r.type || guess(r.name);
const HEAR = { damp: /damp|seel|seep|wet|geel|gil[ai]|peel|papd|utar|mould|mold|fungus|सील|गील|पपड़|ओल|ભેજ|ভেজা|স্যাঁত|ஈர|உரி|తడి|తేమ/i, crack: /crack|daraar|darar|toot.*deewar|दरार|भेग|તિરાડ|ফাটল|விரிசல்|పగుళ్/i, leak: /leak|tapak|risa|lick|रिस|टपक|गळ|લીક|লিক|கசிவு|లీక్/i, tiles: /tile.*(broken|toot|crack|slip|phisal)|(broken|tooti|slippery|phisal\w*|loose).*tile|टाइल|टूटी|फिसल|લપસ|পিছল|வழுக்கு|జారే/i, wire: /spark|trip|shock|wiring|short\s*circuit|jal(ne|a)|चिंगारी|ट्रिप|करंट|ठिणगी|তার|ட்ரிப்|స్పార్క్|ట్రిప్/i };
/** The same without AI: common words for each trouble, and the room if it is named. */
export const hear = (text, rooms) => { const T = text.toLowerCase(), at = rooms.filter(r => T.includes(String(r.name).toLowerCase()) || (WET.includes(typeOf(r)) && /bath|toilet|बाथ|বাথ|குளிய|బాత్/i.test(text)) || (typeOf(r) === 'kitchen' && /kitchen|rasoi|रसोई/i.test(text))).map(r => r.id); return BAD.filter(k => HEAR[k].test(text)).flatMap(k => (at.length ? at : [null]).map(room => ({ k, room, what: '', sure: 'medium' }))); };
/** Rooms where a trouble usually shows; the person can change them. */
export const usual = (rooms, k) => rooms.filter(r => { const T = typeOf(r), w = WET.includes(T); return k === 'leak' ? w : k === 'tiles' ? w || T === 'kitchen' : !w && !OUT.includes(T); }).map(r => r.id);
/** a: {st: new|old|paint, bad: {damp: [room ids]}, who: {elder, kids}} -> [{k, rooms, must: 1 must, 2 good, 3 can wait}] in working order */
export function advise(rooms, a) {
  const out = new Map(), bad = k => rooms.filter(r => a.bad[k]?.includes(r.id)), is = f => rooms.filter(r => f(typeOf(r), r)), has = (r, L) => (r.things || []).some(x => L.includes(x.k)), put = (k, L, must) => { if (!L.length) return; const o = out.get(k) || { k, rooms: [], must }; o.must = Math.min(o.must, must); for (const r of L) if (!o.rooms.includes(r.id)) o.rooms.push(r.id); out.set(k, o); };
  const nw = a.st === 'new', old = a.st === 'old', wet = is(T => WET.includes(T)), dry = is(T => !WET.includes(T) && !OUT.includes(T)), water = is(T => WET.includes(T) || T === 'kitchen');
  put('damp', bad('damp'), 1); put('crack', bad('crack'), 1);
  if (a.bad.wire) put('wire', rooms, 1); else if (old) put('wire', rooms, 1);
  if (nw || old) put('points', is((T, r) => has(r, POINTS)), 2);
  if (a.bad.leak?.length) put('pipe', bad('leak'), 1); if (old) put('pipe', water, 2);
  const proof = nw || old ? [...wet, ...is(T => T === 'balcony')] : []; put('waterproof', proof, 1); put('waterproof', bad('leak'), 1);
  const open = new Set([...(old ? proof : []), ...bad('leak'), ...bad('tiles')]), broken = rooms.filter(r => open.has(r)); // waterproofing goes under tiles, so the tiles come up with it
  put('floor_tile', nw ? is((T, r) => !['wood', 'dark'].includes(r.floor)) : broken, 1); put('wall_tile', nw ? water : broken.filter(r => water.includes(r)), nw || bad('tiles').length ? 1 : 2);
  put('skirting', dry.filter(r => out.get('floor_tile')?.rooms.includes(r.id)), 2);
  if (a.who.elder) put('grab', wet, 1);
  put('exhaust', water.filter(r => !has(r, ['exhaust', 'chimney'])), nw || old ? 2 : 3);
  if (nw || old) { put('false_ceiling', is(T => T === 'hall'), 3); put('wardrobe', is((T, r) => BED.includes(T) || T === 'kitchen' || r.items?.length), nw ? 2 : 3); }
  put('ceiling_paint', [...dry, ...(nw || old ? wet : [])], nw ? 1 : 2); put('wall_paint', dry, 1);
  return ORDER.filter(k => out.has(k)).map(k => out.get(k));
}
/** How much of one measured work there is once the chosen work is ticked, by the same rules as the bill. */
export function amount(job, x, L) { const J = apply(structuredClone(job), L.includes(x) ? L : [...L, x]); return surfaces(J).filter(s => s.kind === x.k && x.rooms.includes(s.room)).reduce((n, s) => n + s.area, 0); }
const high = r => Math.min(typeOf(r) === 'kitchen' ? 5 : 7, r.h);
/** The list becomes the job's work: each chosen work in its rooms, and nothing else. */
export function apply(job, L) {
  const was0 = new Map(job.rooms.map(r => [r, { ...r.work }])); for (const r of job.rooms) for (const k of MEASURED) r.work[k] = false;
  for (const x of L) if (MEASURED.includes(x.k)) for (const r of job.rooms) if (x.rooms.includes(r.id)) { const was = was0.get(r)[x.k]; r.work[x.k] = true; r.off ||= []; if (was && x.k !== 'wardrobe') continue; if (x.k === 'wall_tile') { r.tileH ||= high(r); if (typeOf(r) === 'kitchen' && !r.off.length) r.off = ['t1', 't2', 't3']; } if (x.k === 'floor_tile' && (!r.floor || r.floor === 'bare')) r.floor = 'tile'; if (x.k === 'wardrobe' && !r.items?.length) { const th = (r.things || []).find(q => ['wardrobe', 'sliding', 'wallcab'].includes(q.k)); if (th) th.m = true; r.items = [th ? { id: th.id, w: th.w, h: th.h } : { id: uid(), w: 6, h: Math.min(7, r.h) }]; } }
  adopt(job); job.seenwork = 1; job.scope = L.map(x => ({ k: x.k, rooms: x.rooms })); return job;
}
const name = k => t(MEASURED.includes(k) ? k : 'ad_' + k), ask = (k, a) => t('ak_' + k) + (k === 'wall_paint' && a.who.kids ? ' ' + t('ak_kids') : '');
/** The page where a contractor reads the measured work and writes his price. */
export const quoteLink = job => `${location.origin}/work#t=${pack({ k: job.key, rule: job.rule, rooms: job.rooms.map(({ things, px, py, type, floor, col, tint, ...r }) => r) })}`;
/** D: dialog, job: the job, o.done(): after the work is ticked. */
export function advisor(D, job, o) {
  let seen = null, busy = false, words = ''; const C = new Map(), a = job.adv ||= { st: '', bad: {}, who: {}, no: [], yes: [] }; let L = []; const R = job.rooms, nm = id => R.find(r => r.id === id)?.name || '', on = x => x.must < 3 ? !a.no.includes(x.k) : a.yes.includes(x.k), qty = x => { if (!MEASURED.includes(x.k)) return ''; if (!C.has(x.k)) C.set(x.k, amount(job, x, L.filter(on))); return C.get(x.k) > 0 ? `${area(C.get(x.k))} ${unit(x.k)}` : ''; };
  for (const k in a.bad) { a.bad[k] = a.bad[k].filter(nm); if (!a.bad[k].length && k !== 'wire') delete a.bad[k]; }
  const chip = (d, v, s) => `<button type="button" class="chip" ${d} aria-pressed="${!!v}">${s}</button>`, where = x => x.rooms.length === R.length && R.length > 2 ? t('adAll') : x.rooms.map(nm).join(', ');
  const text = () => t('adMsg') + '\n\n' + L.filter(on).map((x, i) => `${i + 1}. ${name(x.k)}: ${where(x)}${qty(x) ? ', ' + qty(x) : ''}\n   ${ask(x.k, a)}`).join('\n') + (L.some(x => on(x) && MEASURED.includes(x.k)) ? '\n\n' + t('bdMsg') + '\n' + quoteLink(apply(structuredClone(job), L.filter(on))) : '');
  const draw = () => { const y = D.scrollTop; L = a.st ? advise(R, a) : []; C.clear(); const n = L.filter(on).length;
    D.innerHTML = `<div class="adv"><h2>${t('adH')}</h2><p class="lead">${t('adL')}</p><h3>${t('adQ1')}</h3><div class="chips">${['new', 'old', 'paint'].map(k => chip(`data-st="${k}"`, a.st === k, t('as_' + k))).join('')}</div>
    <h3>${t('adQ2')}</h3><div class="chips">${BAD.map(k => chip(`data-b="${k}"`, a.bad[k], t('ab_' + k))).join('')}</div>${BAD.filter(k => a.bad[k] && k !== 'wire' && R.length > 1).map(k => `<div class="adr"><b>${t('ab_' + k)}</b><div class="chips">${R.map(r => chip(`data-br="${k}:${r.id}"`, a.bad[k].includes(r.id), esc(r.name))).join('')}</div></div>`).join('')}
    <div class="look1"><label class="f">${t('adWords')}<textarea name="trouble" rows="2" maxlength="600" placeholder="${esc(t('adWordsP'))}">${esc(words)}</textarea></label><div class="acts"><button type="button" class="btn small" data-look ${busy ? 'disabled' : ''}>${t(busy ? 'fcBusy' : 'adLook')}</button><label class="btn small line">${t('adPic')}<input type="file" accept="image/*" data-trouble hidden></label></div>${seen ? `<div class="seen">${seen.found.map(f => `<p><b>${t('ab_' + f.k)}</b>${f.room ? ', ' + esc(nm(f.room)) : ''}${f.what ? `: ${esc(f.what)}` : ''} <em>${t('su_' + f.sure)}</em></p>`).join('') || `<p>${t('adNil')}</p>`}${seen.by === 'ai' ? badge('ai') : ''}</div>` : ''}</div>
    <h3>${t('adQ3')}</h3><div class="chips">${['elder', 'kids'].map(k => chip(`data-w="${k}"`, a.who[k], t('aw_' + k))).join('')}</div>
    ${a.st ? `<h3 class="adt">${t('adR', { n })}</h3><p class="lead">${t('adRl')}</p><ol class="advl">${L.map((x, i) => `<li class="m${x.must} ${on(x) ? '' : 'offx'}"><button type="button" data-x="${x.k}" aria-pressed="${on(x)}"><i>${on(x) ? '✓' : ''}</i><span><b>${name(x.k)}</b><em>${t('am_' + x.must)}</em><small>${esc(where(x))}${qty(x) ? `, <strong>${qty(x)}</strong>` : ''}</small></span></button><p>${t('ay_' + x.k)}</p><p class="askh"><b>${t('adAsk')}</b> ${ask(x.k, a)}</p></li>`).join('')}</ol><p class="lead">${t('adNote')}</p><div class="acts phgo"><button type="button" class="btn small tape" data-use ${n ? '' : 'disabled'}>${t('adUse')}</button><button type="button" class="btn small" data-wa ${n ? '' : 'disabled'}>WhatsApp</button><button type="button" class="btn small line" data-cp ${n ? '' : 'disabled'}>${t('adCopy')}</button><button type="button" class="btn small line" data-close>${t('close')}</button></div>` : `<div class="acts" style="margin-top:1.2rem"><button type="button" class="btn small line" data-close>${t('close')}</button></div>`}</div>`; D.scrollTop = y; };
  const found = o => { seen = o; for (const f of o.found) { const u = f.room ? [f.room] : a.bad[f.k]?.length ? [] : usual(R, f.k), S = a.bad[f.k] || []; a.bad[f.k] = [...new Set([...S, ...(u.length || S.length ? u : R.map(r => r.id))])]; } if (o.state && !a.st) a.st = o.state; if (o.found.length && !a.st) a.st = 'paint'; };
  const look = async image => { if (busy || (!words.trim() && !image)) return; busy = true; draw(); try { if (await askAi()) found(await ai('inspect', { text: words, image, rooms: R.map(r => ({ id: r.id, name: r.name })) })); else if (image) say({ status: 501 }); if (!seen || !image && !seen.found.length) found({ found: hear(words, R), by: 'rules' }); } catch (e) { if (words.trim()) found({ found: hear(words, R), by: 'rules' }); else say(e); } busy = false; draw(); o.keep?.(); };
  D.oninput = e => { if (e.target.name === 'trouble') words = e.target.value; }; D.onchange = async e => { if (!('trouble' in e.target.dataset) || !e.target.files[0]) return; try { look(await shrink(e.target.files[0], 1280, .8)); } catch { toast(t('nophoto')); } };
  draw(); D.onsubmit = null; D.onclick = async e => { if (e.target === D) return D.close(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('close' in d) return D.close(); if ('look' in d) return look(); if (d.st) a.st = d.st; if (d.b) { if (a.bad[d.b]) delete a.bad[d.b]; else { const u = usual(R, d.b); a.bad[d.b] = u.length ? u : R.map(r => r.id); } } if (d.br) { const [k, id] = d.br.split(':'), S = a.bad[k]; a.bad[k] = S.includes(id) ? S.filter(v => v !== id) : [...S, id]; if (!a.bad[k].length) delete a.bad[k]; } if (d.w) a.who[d.w] = !a.who[d.w];
    if (d.x) { const x = L.find(x => x.k === d.x), v = on(x); a.no = a.no.filter(k => k !== d.x); a.yes = a.yes.filter(k => k !== d.x); (v ? a.no : a.yes).push(d.x); }
    if ('use' in d) { apply(job, L.filter(on)); D.close(); return o.done(L.filter(on).length); } if ('wa' in d) return void open('https://wa.me/?text=' + encodeURIComponent(text()), '_blank', 'noopener'); if ('cp' in d) { await copy(text()); return toast(t('copied')); } draw(); o.keep?.(); };
  D.addEventListener('close', () => { D.onclick = D.oninput = D.onchange = null; }, { once: true }); if (!D.open) D.showModal();
}
