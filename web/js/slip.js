import { nav } from './nav.js';
import { $, LOGO, area, esc, mem, money } from './ui.js';
import { apply, langBar, t } from './i18n.js';
import { check, formula, surfName, unit } from './shared.js';
$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply(); const key = new URLSearchParams(location.search).get('j'), job = (mem.get('jobs', []) || []).find(j => j.key === key);
function draw() {
  $('#pr').textContent = t('print'); $('#pr').onclick = () => print(); if (!job) { $('#slip').innerHTML = `<p>${t('noneP')}</p>`; return; } const c = check(job), last = job.log?.at(-1)?.code;
  $('#slip').innerHTML = `<h1 style="font-size:2.2rem">${t('slip')}</h1><p style="color:var(--soft);margin-top:.4rem">${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}${last ? `. ${t('codeL')}: <b>${esc(last)}</b>` : ''}</p>${job.sample ? `<p class="bad">${t('samplenote')}</p>` : ''}
  ${job.rooms.map(r => `<h3 style="margin-top:1.6rem">${esc(r.name)}</h3><table>${c.surfaces.filter(s => s.room === r.id).map(s => `<tr><td>${surfName(s.id)}</td><td>${formula(r, s)}${s.state === 'settled' ? ` → <b>${area(s.use)}</b>` : ''}</td><td class="${s.state === 'ok' || s.state === 'settled' ? 'good' : ''}">${t(s.state === 'ok' || s.state === 'settled' ? 'signed' : 'notyet')}</td></tr>`).join('')}</table>`).join('')}
  <table>${c.lines.map(l => { const b = job.bill.lines.find(x => x.id === l.id); return `<tr><td>${esc(l.kind === 'other' ? b.label || t('other') : t(l.kind))}</td><td>${l.area ? `${area(l.area)} ${unit(l.kind)} × ₹${l.rate}` : ''}</td><td>${money(l.fair)}</td></tr>`; }).join('')}${(job.extras || []).filter(e => e.state === 'yes').map(e => `<tr><td>${esc(e.label)}</td><td>${t('extraH')}</td><td>${money(e.amount)}</td></tr>`).join('')}
  <tr><td><b>${t('sure')}</b></td><td></td><td><b>${money(c.sure)}</b></td></tr>${c.doubt ? `<tr><td>${t('doubt')}</td><td></td><td>${money(c.doubt)}</td></tr>` : ''}<tr><td>${t('minus')}</td><td></td><td>${money(c.paid)}</td></tr><tr><td><b>${t('nowpay')}</b></td><td></td><td><b>${money(c.now)}</b></td></tr></table>
  <div class="sig"><span>${t('owner')}</span><span>${t('he')}</span></div>`;
}
langBar($('#lang'), draw); draw();
nav('/app');
