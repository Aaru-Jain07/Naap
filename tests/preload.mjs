// Lists every script a page needs in its head, so the browser fetches them all at once. `node tests/preload.mjs write` updates the pages; without `write` it checks them.
import fs from 'node:fs'; import path from 'node:path';
const W = new URL('../web', import.meta.url).pathname, write = process.argv[2] === 'write'; let bad = 0;
const needs = h => { const seen = new Set(), go = f => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(W + f, 'utf8').matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w$\s{},*]+?\s*from\s*)?["']([^"']+)["']/g)) { let q = m[1]; if (q === 'three') q = '/vendor/three.module.js'; else if (q[0] === '.') q = path.posix.join(path.posix.dirname(f), q); if (fs.existsSync(W + q)) go(q); } }; for (const m of h.matchAll(/type="module" src="([^"]+)"/g)) go(m[1]); return [...seen]; };
for (const p of fs.readdirSync(W).filter(f => f.endsWith('.html'))) {
  const h = fs.readFileSync(`${W}/${p}`, 'utf8'), clean = h.replace(/<link rel="modulepreload"[^>]*>/g, ''), L = needs(clean); if (!L.length) continue;
  const now = clean.replace('</head>', L.map(f => `<link rel="modulepreload" href="${f}">`).join('') + '</head>');
  if (now !== h) { if (write) fs.writeFileSync(`${W}/${p}`, now); else { bad++; console.log('run node tests/preload.mjs write:', p); } }
}
if (bad) process.exit(1); console.log('preload ok');
