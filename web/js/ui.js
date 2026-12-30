export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
export const area = n => (Math.round(n * 10) / 10).toLocaleString('en-IN');
export const uid = () => Math.random().toString(36).slice(2, 8);
export const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('naap.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('naap.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
// 12.5, 12'6, 12' 6", 12 ft 6 in
export function feet(s) { s = String(s).trim().replace(',', '.'); let m = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|’|ft|feet)?$/i); if (m) return +m[1]; m = s.match(/^(\d+)\s*(?:'|’|ft|feet|\s)\s*(\d+(?:\.\d+)?)\s*(?:"|”|''|in|inch|inches)?$/i); return m && +m[2] < 12 ? Math.round((+m[1] + m[2] / 12) * 1000) / 1000 : NaN; }
export const ftText = n => { let f = Math.floor(n + 1e-6), i = Math.round((n - f) * 12); if (i === 12) { f++; i = 0; } return i ? `${f}'${i}"` : String(f); };
let tt; export function toast(m) { let e = $('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = m; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 3600); }
export async function api(path, data, method) { const c = new AbortController(), t = setTimeout(() => c.abort(), 28000); try { const r = await fetch('/api' + path, { method: method || (data ? 'POST' : 'GET'), headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined, signal: c.signal }); const j = await r.json().catch(() => ({ error: 'No answer from the server' })); if (!r.ok) throw Object.assign(new Error(j.error), j, { status: r.status }); return j; } catch (e) { if (!e.status) e.offline = true; throw e; } finally { clearTimeout(t); } }
export async function copy(t) { try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } }
export const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unpack = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
export const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 5h32v30H4z" fill="var(--paint)"/><path d="M4 5h32v30H4z" fill="none" stroke="var(--ink)" stroke-width="3"/><path d="M4 25h23v10H4z" fill="var(--tape)" stroke="var(--ink)" stroke-width="3"/><path d="M10 25v5M15.500 25v3.500M21 25v5" stroke="var(--ink)" stroke-width="2.200"/></svg>';
