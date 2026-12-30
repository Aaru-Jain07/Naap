// Turns one line of a job's record into a short sentence. A plain script, because the notification worker loads it too.
// T: {l: sentences by kind, s: names of walls and floors, st: names of steps, who: {owner, contractor}, walls: "{n} walls", more: "and {n} more"}
self.naapSay = (e, T) => {
  const d = e.data || {}, ids = d.surfaces || (d.surface ? [d.surface] : []), names = ids.map(i => T.s[i.split(':')[1]] || ''), v = { n: names.length > 2 ? T.walls.replace('{n}', names.length) : names.join(', '), a: d.area ?? '', l: d.label ?? '', s: T.st[d.stage] || '', m: d.amount ? '₹' + Math.round(d.amount).toLocaleString('en-IN') : '' };
  return (T.who[e.by] + ' ' + (T.l[e.what] || '')).replace(/\{(\w)\}/g, (_, k) => v[k] ?? '').trim();
};
/** New things the other side did, after line `from` of the record. */
self.naapNews = (log, role, from) => (log || []).slice(from || 0).filter(e => e.by !== role && e.what !== 'made' && e.what !== 'undone');
