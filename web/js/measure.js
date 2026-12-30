// The measuring rules in the browser, so the room answers while you drag. Same rules as naap/measure.py.
export const SILL = 3, TOL = 0.03, HOLD_SHARE = 0.2;
export const r1 = x => Math.trunc(x * 10 + 0.5 + 1e-9) / 10;
export const r0 = x => x >= 0 ? Math.trunc(x + 0.5 + 1e-9) : -Math.trunc(-x + 0.5 + 1e-9);
export const wallLen = (room, i) => i % 2 === 0 ? room.l : room.w;
const sum = a => a.reduce((x, y) => x + y, 0);

export function wall(room, i, deduct = true) {
  const ln = wallLen(room, i), h = room.h, th = Math.min(room.tileH || 0, h);
  let op = 0, opTile = 0;
  for (const o of room.openings || []) {
    if (o.wall !== i) continue;
    op += o.w * o.h;
    opTile += o.type === 'door' ? o.w * Math.min(o.h, th) : o.w * Math.max(0, Math.min(SILL + o.h, th) - SILL);
  }
  if (!deduct) op = opTile = 0;
  return { gross: ln * h, open: op, tile: Math.max(0, ln * th - opTile), paint: Math.max(0, ln * h - ln * th - (op - opTile)) };
}

export function surfaces(job, deduct = null) {
  if (deduct === null) deduct = job.rule?.deduct !== 'no';
  const out = [], ans = job.answers || {};
  for (const room of job.rooms || []) {
    const work = room.work || {}, rows = [];
    for (let i = 0; i < 4; i++) {
      const w = wall(room, i, deduct);
      if (work.wall_paint && w.paint > 0) rows.push(['p' + i, 'wall_paint', i, w.paint]);
      if (work.wall_tile && w.tile > 0) rows.push(['t' + i, 'wall_tile', i, w.tile]);
    }
    if (work.ceiling_paint) rows.push(['c', 'ceiling_paint', null, room.l * room.w]);
    if (work.floor_tile) rows.push(['f', 'floor_tile', null, room.l * room.w]);
    for (const [key, kind, i, area] of rows) {
      const id = room.id + ':' + key, a = ans[id] || {}, state = a.state || 'open';
      out.push({ id, room: room.id, kind, wall: i, area: r1(area), use: r1(state === 'settled' && a.area ? a.area : area), state, said: a.area ?? null, note: a.note || '' });
    }
  }
  return out;
}

export const total = (job, kind, deduct = null, use = true) => sum(surfaces(job, deduct).filter(s => s.kind === kind).map(s => use ? s.use : s.area));
const withCeiling = (job, kind) => kind === 'wall_paint' && !(job.bill?.lines || []).some(l => l.kind === 'ceiling_paint');
export const lineArea = (job, kind, deduct = null, use = true) => total(job, kind, deduct, use) + (withCeiling(job, kind) ? total(job, 'ceiling_paint', deduct, use) : 0);

export function explain(job, kind, qty) {
  const net = lineArea(job, kind, true, false), gross = lineArea(job, kind, false, false);
  const ceil = sum((job.rooms || []).map(r => r.l * r.w)), cand = [];
  if ((kind === 'wall_paint' || kind === 'wall_tile') && gross > net) cand.push(['openings', gross]);
  if (kind === 'wall_paint') {
    if (!(withCeiling(job, kind) && total(job, 'ceiling_paint', true, false))) cand.push(['ceiling', net + ceil], ['openings_ceiling', gross + ceil]);
    const taller = { ...job, rooms: (job.rooms || []).map(r => ({ ...r, h: r.h + 1 })) };
    cand.push(['foot', lineArea(taller, kind, true, false)], ['foot_openings', lineArea(taller, kind, false, false)], ['thumb35', ceil * 3.5], ['thumb4', ceil * 4]);
  }
  if (kind === 'floor_tile' || kind === 'wall_tile') cand.push(['waste10', net * 1.10], ['waste15', net * 1.15]);
  if (kind === 'wall_paint' || kind === 'ceiling_paint') cand.push(['coats', net * 2]);
  let best = null;
  for (const [name, area] of cand) {
    if (area <= 0) continue;
    const off = Math.abs(area - qty) / qty;
    if (off <= 0.025 && (!best || off < best[2] - 1e-9)) best = [name, area, off];
  }
  return best ? { why: best[0], area: r1(best[1]) } : null;
}

export function check(job) {
  const surf = surfaces(job), bill = job.bill || {}, lines = [];
  let sure = 0, billed = 0;
  for (const l of bill.lines || []) {
    const amount = l.amount || 0;
    billed += amount;
    const row = { id: l.id, kind: l.kind, amount: r0(amount), state: 'pay', why: null };
    if (l.kind === 'other') { row.state = l.ok ? 'pay' : 'ask'; row.fair = l.ok ? r0(amount) : 0; }
    else {
      const area = r1(lineArea(job, l.kind)), q = l.qty || 0, rate = l.rate || 0;
      Object.assign(row, { area, qty: q, rate, badsum: !!(q && rate && Math.abs(q * rate - amount) > Math.max(2, amount * 0.005)) });
      if (!q || !rate || !area) { row.state = 'ask'; row.fair = 0; row.missing = q && rate ? 'area' : 'numbers'; }
      else {
        const over = q - area;
        row.over = r1(over);
        if (over > area * TOL) { row.state = 'ask'; row.fair = r0(area * rate); row.why = explain(job, l.kind, q); }
        else { row.fair = r0(q * rate); if (over < -area * TOL) row.under = true; }
        if (row.fair > amount) row.fair = r0(amount);
        else if (row.badsum && row.fair < amount - 2) row.state = 'ask';
      }
    }
    sure += row.fair;
    lines.push(row);
  }
  for (const e of job.extras || []) if (e.state === 'yes' && !e.billed) { billed += e.amount; sure += e.amount; }
  billed = r0(billed); sure = r0(sure);
  const paid = r0(bill.paid || 0), own = sum((bill.lines || []).map(l => l.amount || 0));
  let doubt = Math.max(0, billed - sure);
  const addup = !!bill.total && Math.abs(bill.total - own) > 2;
  if (addup && bill.total > own) { doubt += r0(bill.total - own); billed += r0(bill.total - own); }
  const verdict = !lines.length ? 'none' : doubt > billed * HOLD_SHARE ? 'hold' : doubt > 0 || addup || lines.some(l => l.state === 'ask') ? 'ask' : 'pay';
  const agreed = surf.filter(s => s.state === 'ok' || s.state === 'settled').length;
  return { surfaces: surf, lines, billed, sure, doubt, paid, now: Math.max(0, sure - paid), overpaid: Math.max(0, paid - billed), addup, verdict, agreed, count: surf.length, all: !!surf.length && agreed === surf.length };
}
