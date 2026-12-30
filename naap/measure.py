"""The measuring rules. Plain arithmetic, no AI. web/js/measure.js is the same rules for the browser;
tests/test_parity.py checks that both give the same answers."""

SILL = 3.0            # ft. A window is taken to start this high when tiles cover the lower wall
TOL = 0.03            # up to 3% apart is treated as the same measurement
HOLD_SHARE = 0.20     # more than this share of the bill in doubt: hold

KINDS = {
    'wall_paint': 'Wall paint', 'ceiling_paint': 'Ceiling paint',
    'floor_tile': 'Floor tiles or marble', 'wall_tile': 'Wall tiles', 'false_ceiling': 'False ceiling',
    'waterproof': 'Waterproofing', 'skirting': 'Skirting', 'wardrobe': 'Wardrobe', 'other': 'Other work',
}
AREAS = [k for k in KINDS if k != 'other']
STAGES = {'wall_paint': ['putty', 'primer', 'coat1', 'coat2'], 'ceiling_paint': ['primer', 'coat1', 'coat2'],
          'floor_tile': ['laid', 'grout'], 'wall_tile': ['laid', 'grout'], 'false_ceiling': ['frame', 'board', 'finish'],
          'waterproof': ['coat1', 'coat2', 'tested'], 'skirting': ['laid'], 'wardrobe': ['frame', 'finish']}


def r1(x):
    return int(x * 10 + 0.5 + 1e-9) / 10


def r0(x):
    return int(x + 0.5 + 1e-9) if x >= 0 else -int(-x + 0.5 + 1e-9)


def wall_len(room, i):
    return room['l'] if i % 2 == 0 else room['w']


def wall(room, i, deduct=True):
    """Areas of one wall: gross, openings, tile, paint."""
    ln, h, th = wall_len(room, i), room['h'], min(room.get('tileH') or 0, room['h'])
    if 't%d' % i in (room.get('off') or []):    # this wall has no tiles
        th = 0
    op = op_tile = 0.0
    for o in room.get('openings', []):
        if o['wall'] != i:
            continue
        op += o['w'] * o['h']
        if o['type'] == 'door':
            op_tile += o['w'] * min(o['h'], th)
        else:
            op_tile += o['w'] * max(0.0, min(SILL + o['h'], th) - SILL)
    gross = ln * h
    if not deduct:
        op = op_tile = 0.0
    tile = max(0.0, ln * th - op_tile)
    paint = max(0.0, gross - ln * th - (op - op_tile))
    return {'gross': gross, 'open': op, 'tile': tile, 'paint': paint}


def surfaces(job, deduct=None):
    """Every surface in the job, with the owner's area and any agreed area."""
    if deduct is None:
        deduct = job.get('rule', {}).get('deduct') != 'no'
    out = []
    ans = job.get('answers', {})
    for room in job.get('rooms', []):
        work = room.get('work', {})
        rows, off = [], room.get('off') or []
        for i in range(4):
            w = wall(room, i, deduct)
            if work.get('wall_paint') and w['paint'] > 0 and 'p%d' % i not in off:
                rows.append(('p%d' % i, 'wall_paint', i, w['paint']))
            if work.get('wall_tile') and w['tile'] > 0:
                rows.append(('t%d' % i, 'wall_tile', i, w['tile']))
        flat = room['l'] * room['w']
        if work.get('ceiling_paint'):
            rows.append(('c', 'ceiling_paint', None, flat))
        if work.get('floor_tile'):
            rows.append(('f', 'floor_tile', None, flat))
        if work.get('false_ceiling'):
            rows.append(('x', 'false_ceiling', None, flat))
        around = 2 * (room['l'] + room['w']) - sum(o['w'] for o in room.get('openings', []) if o['type'] == 'door')
        if work.get('waterproof'):
            rows.append(('d', 'waterproof', None, flat + max(0.0, around) * (room.get('proofH') or 1)))
        if work.get('skirting'):
            rows.append(('s', 'skirting', None, max(0.0, around)))
        front = sum(i['w'] * i['h'] for i in room.get('items', []))
        if work.get('wardrobe') and front > 0:
            rows.append(('r', 'wardrobe', None, front))
        for key, kind, i, area in rows:
            sid = room['id'] + ':' + key
            a = ans.get(sid) or {}
            state = a.get('state', 'open')
            use = a['area'] if state == 'settled' and a.get('area') else area
            out.append({'id': sid, 'room': room['id'], 'kind': kind, 'wall': i, 'area': r1(area),
                        'use': r1(use), 'state': state, 'said': a.get('area'), 'note': a.get('note', '')})
    return out


def total(job, kind, deduct=None, use=True):
    return sum(s['use' if use else 'area'] for s in surfaces(job, deduct) if s['kind'] == kind)


def with_ceiling(job, kind):
    """One "painting" line often covers walls and ceiling. If there is no ceiling line, count both."""
    return kind == 'wall_paint' and not any(l['kind'] == 'ceiling_paint' for l in job.get('bill', {}).get('lines', []))


def line_area(job, kind, deduct=None, use=True):
    a = total(job, kind, deduct, use)
    if with_ceiling(job, kind):
        a += total(job, 'ceiling_paint', deduct, use)
    return a


def explain(job, kind, qty):
    """Which common way of measuring gives the number on the bill?"""
    net, gross = line_area(job, kind, True, False), line_area(job, kind, False, False)
    ceil = sum(r['l'] * r['w'] for r in job.get('rooms', []))
    cand = []
    if kind in ('wall_paint', 'wall_tile') and gross > net:
        cand.append(('openings', gross))
    if kind == 'wall_paint':
        if not (with_ceiling(job, kind) and total(job, 'ceiling_paint', True, False)):
            cand += [('ceiling', net + ceil), ('openings_ceiling', gross + ceil)]
        taller = {**job, 'rooms': [{**r, 'h': r['h'] + 1} for r in job.get('rooms', [])]}
        cand += [('foot', line_area(taller, kind, True, False)), ('foot_openings', line_area(taller, kind, False, False))]
        cand += [('thumb35', ceil * 3.5), ('thumb4', ceil * 4)]
    if kind in ('floor_tile', 'wall_tile', 'skirting', 'false_ceiling'):
        cand += [('waste10', net * 1.10), ('waste15', net * 1.15)]
    if kind in ('wall_paint', 'ceiling_paint', 'waterproof'):
        cand.append(('coats', net * 2))
    if kind == 'wardrobe':
        cand.append(('bothsides', net * 2))
    best = None
    for name, area in cand:
        if area <= 0:
            continue
        off = abs(area - qty) / qty
        if off <= 0.025 and (best is None or off < best[2] - 1e-9):
            best = (name, area, off)
    return {'why': best[0], 'area': r1(best[1])} if best else None


def check(job):
    """The whole answer: every bill line, the money, and Pay / Ask / Hold."""
    surf = surfaces(job)
    bill = job.get('bill', {})
    lines, sure, billed = [], 0, 0
    kinds_n = {}
    for l in bill.get('lines', []):
        kinds_n[l['kind']] = kinds_n.get(l['kind'], 0) + 1
    for l in bill.get('lines', []):
        amount = l.get('amount') or 0
        billed += amount
        row = {'id': l['id'], 'kind': l['kind'], 'amount': r0(amount), 'state': 'pay', 'why': None}
        if l['kind'] == 'other':
            ok = l.get('ok')
            row['state'] = 'pay' if ok else 'ask'
            row['fair'] = r0(amount) if ok else 0
        else:
            area = r1(line_area(job, l['kind']))
            q, rate = l.get('qty') or 0, l.get('rate') or 0
            row.update(area=area, qty=q, rate=rate)
            sums = abs(q * rate - amount) > max(2, amount * 0.005) if q and rate else True
            row['badsum'] = bool(q and rate and sums)
            if not q or not rate or not area:
                row['state'], row['fair'], row['missing'] = 'ask', 0, 'area' if q and rate else 'numbers'
            else:
                over = q - area
                row['over'] = r1(over)
                if over > area * TOL:
                    row['state'] = 'ask'
                    row['fair'] = r0(area * rate)
                    row['why'] = explain(job, l['kind'], q)
                else:
                    row['fair'] = r0(q * rate)
                    if over < -area * TOL:
                        row['under'] = True
                if row['fair'] > amount:
                    row['fair'] = r0(amount)
                elif row['badsum'] and row['fair'] < amount - 2:
                    row['state'] = 'ask'
        sure += row['fair']
        lines.append(row)
    for e in job.get('extras', []):
        if e['state'] == 'yes' and not e.get('billed'):
            billed += e['amount']
            sure += e['amount']
    billed, sure = r0(billed), r0(sure)
    paid = r0((bill.get('paid') or 0) + sum(p['amount'] for p in job.get('payments', []) if p['state'] != 'no'))
    doubt = max(0, billed - sure)
    stated = bill.get('total')
    own = sum(l.get('amount') or 0 for l in bill.get('lines', []))
    addup = bool(stated) and abs(stated - own) > 2
    if addup and stated > own:
        doubt += r0(stated - own)
        billed += r0(stated - own)
    if not lines:
        verdict = 'none'
    elif doubt > billed * HOLD_SHARE:
        verdict = 'hold'
    elif doubt > 0 or addup or any(l['state'] == 'ask' for l in lines):
        verdict = 'ask'
    else:
        verdict = 'pay'
    done = sum(1 for s in surf if s['state'] in ('ok', 'settled'))
    return {'surfaces': surf, 'lines': lines, 'billed': billed, 'sure': sure, 'doubt': doubt, 'paid': paid,
            'now': max(0, sure - paid), 'overpaid': max(0, paid - billed), 'addup': addup,
            'verdict': verdict, 'agreed': done, 'count': len(surf), 'all': bool(surf) and done == len(surf)}


def quotes(job):
    """Puts every quote on the same measured area, so they can be compared."""
    walls, ceil = total(job, 'wall_paint'), total(job, 'ceiling_paint')
    carpet = sum(r['l'] * r['w'] for r in job.get('rooms', []))
    area, out = walls + ceil, []
    for q in job.get('quotes', []):
        base = {'measured': area, 'carpet': carpet, 'lump': 1}[q['basis']]
        cost = r0(base * q['rate'])
        miss = [k for k in ('putty', 'primer', 'coat2', 'material') if not q['has'].get(k)]
        out.append({'id': q['id'], 'total': cost, 'per': r1(cost / area) if area else 0, 'missing': miss, 'area': r1(base) if q['basis'] != 'lump' else None})
    full = [o for o in out if o['total'] and not o['missing']]
    priced = [o for o in out if o['total']]
    best = min(full or priced, key=lambda o: o['total'], default=None)
    return {'area': r1(area), 'carpet': r1(carpet), 'rows': out, 'best': best['id'] if best and len(priced) > 1 else None, 'like': len(full) == len(priced)}


def material(area, coats, cover, waste=5):
    """Litres of paint: area x coats / what one litre covers in one coat, as printed on the tin."""
    if not area or not cover:
        return 0
    return r1(area * coats * (1 + waste / 100) / cover)


def boxes(area, tw, th, per, waste=10):
    """Tiles (in inches) and boxes for an area."""
    one = tw * th / 144
    if not area or not one or not per:
        return {'tiles': 0, 'boxes': 0}
    n = -int(-(area * (1 + waste / 100) / one - 1e-9) // 1)
    return {'tiles': n, 'boxes': -int(-n // per)}


def progress(job):
    done = want = 0
    for s in surfaces(job):
        st = STAGES[s['kind']]
        want += len(st)
        done += sum(1 for k in st if k in job.get('done', {}).get(s['id'], {}))
    return {'done': done, 'want': want}
