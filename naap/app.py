"""The API. Two private links for each job: one for the owner, one for the contractor."""
import hashlib
import json
import re
import secrets
import time
from datetime import datetime, timezone

from . import ai
from . import bill as billmod
from . import measure
from . import push
from . import talk
from .store import open_store

STORE = None


class Bad(Exception):
    def __init__(self, code, msg, **extra):
        self.code, self.body = code, {'error': msg, **extra}


def store():
    global STORE
    if STORE is None:
        STORE = open_store()
    if STORE is None:
        raise Bad(503, 'Live links need storage. Naap will use a link that carries the job instead.', nostore=True)
    return STORE


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def n(v, lo, hi, what):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or not lo <= v <= hi:
        raise Bad(400, '%s must be between %g and %g' % (what, lo, hi))
    return v


def s(v, size=80):
    return re.sub(r'[\x00-\x1f<>]', ' ', str(v or ''))[:size].strip()


def ident(v):
    if not re.fullmatch(r'[a-z0-9]{1,12}', str(v or '')):
        raise Bad(400, 'Bad id')
    return v


def clean(d):
    """Only known fields, only sane numbers."""
    if not isinstance(d, dict):
        raise Bad(400, 'Send a job')
    rooms = []
    for r in (d.get('rooms') or [])[:20]:
        room = {'id': ident(r.get('id')), 'name': s(r.get('name'), 40) or 'Room',
                'l': n(r.get('l'), 2, 100, 'Length'), 'w': n(r.get('w'), 2, 100, 'Width'), 'h': n(r.get('h'), 5, 30, 'Height'),
                'tileH': n(r.get('tileH') or 0, 0, 30, 'Tile height'),
                'proofH': n(r.get('proofH') or 1, 0.5, 30, 'Waterproofing height'),
                'work': {k: bool((r.get('work') or {}).get(k)) for k in measure.AREAS}, 'openings': [], 'items': []}
        room['off'] = [k for k in ('p0', 'p1', 'p2', 'p3', 't0', 't1', 't2', 't3') if k in (r.get('off') or [])]
        room['type'] = r.get('type') if re.fullmatch(r'[a-z]{3,10}', str(r.get('type') or '')) else 'hall'
        room['floor'] = r.get('floor') if re.fullmatch(r'[a-z]{3,8}', str(r.get('floor') or '')) else ''
        room['col'] = [c if re.fullmatch(r'#[0-9a-f]{6}', str(c or '')) else '' for c in ((r.get('col') or []) + [''] * 4)[:4]]
        tint = r.get('tint') or {}
        room['tint'] = {k: tint[k] for k in ('c', 'f', 't') if re.fullmatch(r'#[0-9a-f]{6}', str(tint.get(k) or ''))}  # ceiling, floor, wall tiles
        room['px'], room['py'] = n(r.get('px') or 0, -500, 500, 'Position'), n(r.get('py') or 0, -500, 500, 'Position')
        if re.fullmatch(r'[a-z0-9]{4,16}', str(r.get('fs') or '')):
            room['fs'] = r['fs']                      # the picture of the real floor, kept on the owner's device
        room['things'] = []
        for t in (r.get('things') or [])[:80]:
            if not re.fullmatch(r'[a-z0-9]{2,12}', str(t.get('k') or '')):
                raise Bad(400, 'Bad item')
            room['things'].append({'id': ident(t.get('id')), 'k': t['k'], 'x': n(t.get('x'), -5, 105, 'Position'), 'y': n(t.get('y'), -5, 105, 'Position'),
                                   'a': n(t.get('a') or 0, -360, 360, 'Turn'), 'z': n(t.get('z') or 0, 0, 30, 'Height from floor'),
                                   'w': n(t.get('w'), 0.1, 40, 'Item width'), 'd': n(t.get('d'), 0.02, 40, 'Item depth'), 'h': n(t.get('h'), 0.02, 30, 'Item height'),
                                   'c': t['c'] if re.fullmatch(r'#[0-9a-f]{6}', str(t.get('c') or '')) else '', 'm': bool(t.get('m')),
                                   **({'c2': [c for c in t['c2'][:3] if re.fullmatch(r'#[0-9a-f]{6}', str(c))]} if isinstance(t.get('c2'), list) else {}),
                                   **({'c3': [c for c in t['c3'][:16] if re.fullmatch(r'#[0-9a-f]{6}', str(c))]} if isinstance(t.get('c3'), list) else {}),
                                   **({'sk': t['sk']} if re.fullmatch(r'[a-z0-9]{4,16}', str(t.get('sk') or '')) else {})})
        room['renew'] = [{'k': x['k'], 'do': x['do'], 'c': x['c'] if re.fullmatch(r'#[0-9a-f]{6}', str(x.get('c') or '')) else '', 'why': s(x.get('why'), 200)} for x in (r.get('renew') or [])[:40]
                         if isinstance(x, dict) and re.fullmatch(r'[a-z0-9]{2,12}', str(x.get('k') or '')) and x.get('do') in ('fix', 'new', 'out')]
        for i in (r.get('items') or [])[:24]:
            room['items'].append({'id': ident(i.get('id')), 'w': n(i.get('w'), 0.5, 40, 'Wardrobe width'), 'h': n(i.get('h'), 0.5, 30, 'Wardrobe height')})
        for o in (r.get('openings') or [])[:24]:
            wi = o.get('wall')
            if wi not in (0, 1, 2, 3):
                raise Bad(400, 'Bad wall')
            room['openings'].append({'id': ident(o.get('id')), 'wall': wi, **({'x': n(o['x'], 0, 100, 'Door position')} if o.get('x') is not None else {}), 'type': 'door' if o.get('type') == 'door' else 'window',
                                     'w': n(o.get('w'), 0.5, 40, 'Opening width'), 'h': n(o.get('h'), 0.5, 30, 'Opening height'), **({'y': n(o['y'], 0, 20, 'Sill')} if o.get('y') is not None else {}), **({'c': o['c']} if re.fullmatch(r'#[0-9a-f]{6}', str(o.get('c') or '')) else {}), **({'sk': o['sk']} if re.fullmatch(r'[a-z0-9]{4,16}', str(o.get('sk') or '')) else {})})
        rooms.append(room)
    if len({r['id'] for r in rooms}) != len(rooms):
        raise Bad(400, 'Two rooms have the same id')
    b = d.get('bill') or {}
    lines = []
    for l in (b.get('lines') or [])[:30]:
        k = l.get('kind')
        if k not in measure.KINDS:
            raise Bad(400, 'Bad line')
        lines.append({'id': ident(l.get('id')), 'kind': k, 'label': s(l.get('label'), 60),
                      'qty': n(l.get('qty') or 0, 0, 1e6, 'Area'), 'rate': n(l.get('rate') or 0, 0, 1e5, 'Rate'),
                      'amount': n(l.get('amount') or 0, 0, 1e8, 'Amount'), 'ok': bool(l.get('ok'))})
    rule = (d.get('rule') or {}).get('deduct')
    quo = []
    for q in (d.get('quotes') or [])[:8]:
        if q.get('basis') not in ('measured', 'carpet', 'lump'):
            raise Bad(400, 'Bad quote')
        quo.append({'id': ident(q.get('id')), 'name': s(q.get('name'), 40), 'basis': q['basis'], 'rate': n(q.get('rate') or 0, 0, 1e8, 'Quote'),
                    'has': {k: bool((q.get('has') or {}).get(k)) for k in ('putty', 'primer', 'coat2', 'material')}})
    return {'title': s(d.get('title'), 60) or 'Home work', 'rooms': rooms, 'quotes': quo,
            'rule': {'deduct': rule if rule in ('yes', 'no', 'unsaid') else 'unsaid'},
            'bill': {'lines': lines, 'total': n(b.get('total') or 0, 0, 1e8, 'Total'), 'paid': n(b.get('paid') or 0, 0, 1e8, 'Paid')}}


def h(token):
    return hashlib.sha256(token.encode()).hexdigest()[:40]


def seal(job):
    """Each step carries the code of the step before it, so a changed old step shows."""
    prev = ''
    for e in job['log']:
        if e['prev'] != prev or e['code'] != code(prev, e):
            return False
        prev = e['code']
    return True


def code(prev, e):
    raw = json.dumps([prev, e['at'], e['by'], e['what'], e['data']], separators=(',', ':'), sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()[:24]


def log(job, by, what, **data):
    prev = job['log'][-1]['code'] if job['log'] else ''
    e = {'at': now(), 'by': by, 'what': what, 'data': data, 'prev': prev}
    e['code'] = code(prev, e)
    job['log'].append(e)


def view(job, role):
    out = {k: job.get(k) for k in ('title', 'rooms', 'rule', 'bill', 'answers', 'extras', 'log', 'v', 'done', 'payments', 'upi', 'snags', 'msgs', 'offer')}
    if role == 'owner':          # the other quotes are the owner's own business
        out['quotes'] = job.get('quotes', [])
    return {'role': role, 'job': out, 'check': measure.check(job), 'sealed': seal(job)}


def load(token):
    if not re.fullmatch(r'[A-Za-z0-9_-]{20,40}', token or ''):
        raise Bad(404, 'This link does not work')
    ref = store().get('t:' + h(token))
    if not ref:
        raise Bad(404, 'This link does not work, or it has expired')
    ref = json.loads(ref)
    raw = store().get('j:' + ref['job'])
    if not raw:
        raise Bad(404, 'This job has expired')
    return ref, raw


def ring(ref, job, old):
    """Tell the other side. A push that fails never stops the work itself."""
    new = job['log'][len(old['log']):]
    if not new or new[-1]['what'] == 'undone':
        return
    if new[-1]['what'] == 'changed':        # the owner types many changes in a row: one knock in ten minutes
        ago = [e['at'] for e in old['log'] if e['what'] == 'changed'][-1:]
        if ago and (datetime.fromisoformat(new[-1]['at']) - datetime.fromisoformat(ago[0])).total_seconds() < 600:
            return
    try:
        push.tell(store(), ref['job'], 'contractor' if ref['role'] == 'owner' else 'owner')
    except Exception as e:
        print('naap push', type(e).__name__)


def change(token, fn):
    for i in range(8):
        ref, raw = load(token)
        job = json.loads(raw)
        for k, v in (('done', {}), ('payments', []), ('upi', ''), ('quotes', []), ('snags', []), ('msgs', []), ('offer', None)):
            job.setdefault(k, v)
        fn(job, ref['role'])
        if len(job['log']) > 400:
            raise Bad(400, 'This job is full')
        job['v'] += 1
        if store().swap('j:' + ref['job'], raw, json.dumps(job, ensure_ascii=False)):
            ring(ref, job, json.loads(raw))
            return view(job, ref['role'])
        time.sleep(0.02 * (i + 1))
    raise Bad(409, 'Someone else just changed this. Try again.')


def create(d):
    job = clean(d)
    if not job['rooms']:
        raise Bad(400, 'Add a room first')
    job.update(answers={}, extras=[], log=[], v=1, done={}, payments=[], upi='', snags=[], msgs=[], offer=None)
    log(job, 'owner', 'made', rooms=len(job['rooms']), billed=measure.check(job)['billed'])
    jid, own, con = secrets.token_hex(12), secrets.token_urlsafe(18), secrets.token_urlsafe(18)
    st = store()
    st.swap('j:' + jid, None, json.dumps(job, ensure_ascii=False))
    st.swap('t:' + h(own), None, json.dumps({'job': jid, 'role': 'owner'}))
    st.swap('t:' + h(con), None, json.dumps({'job': jid, 'role': 'contractor'}))
    return {'owner': own, 'contractor': con, **view(job, 'owner')}


def update(token, d):
    new, base = clean(d), d.get('v')

    def fn(job, role):
        if role != 'owner':
            raise Bad(403, 'Only the owner can change the rooms or the bill')
        if base != job['v']:
            raise Bad(409, 'The other side just answered. Showing the latest.', stale=True)
        before = {x['id']: x['area'] for x in measure.surfaces(job)}
        job.update(new)
        after = {x['id']: x['area'] for x in measure.surfaces(job)}
        gone = [k for k in job['answers'] if after.get(k) != before.get(k)]
        for k in [k for k in job['done'] if k not in after]:
            del job['done'][k]
        for k in gone:
            del job['answers'][k]
        log(job, 'owner', 'changed', asked_again=len(gone))
    return change(token, fn)


def act(token, d):
    t, photo = d.get('type'), None
    if t in ('done', 'msg') and d.get('photo'):
        if not re.fullmatch(r'data:image/jpeg;base64,[A-Za-z0-9+/=]{100,160000}', str(d['photo'])):
            raise Bad(400, 'That photo is too big')
        ref, _ = load(token)
        photo = secrets.token_hex(6)
        store().swap('p:%s:%s' % (ref['job'], photo), None, d['photo'])

    def fn(job, role):
        surf = {x['id']: x for x in measure.surfaces(job)}
        if t == 'answer':
            if role != 'contractor':
                raise Bad(403, 'Only the contractor can answer')
            ids = d.get('surfaces') or []
            if not ids or any(i not in surf for i in ids):
                raise Bad(400, 'That wall is not in this job')
            if d.get('state') == 'ok':
                for i in ids:
                    if surf[i]['state'] != 'settled':
                        job['answers'][i] = {'state': 'ok'}
                log(job, role, 'agreed', surfaces=ids)
            else:
                area = n(d.get('area'), 0.5, 5000, 'Area')
                job['answers'][ids[0]] = {'state': 'fix', 'area': measure.r1(area), 'note': s(d.get('note'), 160)}
                log(job, role, 'corrected', surfaces=ids[:1], area=measure.r1(area))
        elif t == 'settle':
            i = d.get('surface')
            a = job['answers'].get(i)
            if role != 'owner' or not a or a['state'] != 'fix':
                raise Bad(400, 'Nothing to settle here')
            if d.get('take'):
                a['state'] = 'settled'
                log(job, role, 'accepted', surface=i, area=a['area'])
            else:
                del job['answers'][i]
                log(job, role, 'asked_again', surface=i)
        elif t == 'offer':          # the contractor answers the owner's list with his price, his days and what he will not do
            if role != 'contractor' or (job['offer'] or {}).get('state') == 'yes':
                raise Bad(400, 'Only the contractor can send a price, before it is accepted')
            kinds = {x['kind'] for x in surf.values()}
            no = [k for k in (d.get('no') or []) if k in kinds]
            rates = {k: n(v, 0.01, 1e5, 'Rate') for k, v in (d.get('rates') or {}).items() if k in kinds and k not in no and v}
            if not rates:
                raise Bad(400, 'Write at least one rate')
            total = round(sum(x['use'] * rates.get(x['kind'], 0) for x in surf.values()))
            job['offer'] = {'rates': rates, 'no': no, 'days': int(n(d['days'], 1, 365, 'Days')) if d.get('days') else None, 'start': d.get('start') if re.fullmatch(r'\d{4}-\d\d-\d\d', str(d.get('start') or '')) else '',
                            'note': s(d.get('note'), 300), 'name': s(d.get('name'), 40), 'state': 'sent', 'ask': '', 'total': total, 'at': now()}
            log(job, role, 'offered', amount=total)
        elif t == 'offer_answer':
            o = job['offer']
            if role != 'owner' or not o or o['state'] not in ('sent', 'change'):
                raise Bad(400, 'There is no price to answer')
            to = d.get('to')
            if to not in ('yes', 'no', 'change') or (to == 'change' and not s(d.get('ask'), 300)):
                raise Bad(400, 'Say what should change')
            o['state'], o['ask'] = to, s(d.get('ask'), 300) if to == 'change' else ''
            log(job, role, 'offer_' + to, amount=o['total'], label=o['ask'][:80])
        elif t == 'msg':
            text = s(d.get('text'), 600)
            if not text and not photo:
                raise Bad(400, 'Write a message')
            job['msgs'] = (job['msgs'] + [{'id': secrets.token_hex(4), 'by': role, 'text': text, 'photo': photo, 'at': now()}])[-150:]
            log(job, role, 'said', words=hashlib.sha256((text + (d.get('photo') or '')).encode()).hexdigest()[:16])
        elif t == 'extra':
            if len(job['extras']) >= 30:
                raise Bad(400, 'Too many extras')
            e = {'id': secrets.token_hex(3), 'label': s(d.get('label'), 80), 'amount': n(d.get('amount'), 1, 1e7, 'Amount'), 'by': role, 'state': 'asked'}
            if not e['label']:
                raise Bad(400, 'Say what the extra work is')
            job['extras'].append(e)
            log(job, role, 'extra_asked', label=e['label'], amount=e['amount'])
        elif t == 'extra_answer':
            e = next((x for x in job['extras'] if x['id'] == d.get('id')), None)
            if not e or e['by'] == role or e['state'] != 'asked':
                raise Bad(400, 'The other side has to answer this')
            e['state'] = 'yes' if d.get('yes') else 'no'
            log(job, role, 'extra_' + e['state'], label=e['label'], amount=e['amount'])
        elif t == 'done':
            i, stage = d.get('surface'), d.get('stage')
            if role != 'contractor' or i not in surf or stage not in measure.STAGES[surf[i]['kind']]:
                raise Bad(400, 'That step is not in this job')
            if d.get('undo'):
                job['done'].get(i, {}).pop(stage, None)
                log(job, role, 'undone', surface=i, stage=stage)
            else:
                job['done'].setdefault(i, {})[stage] = {'at': now(), 'photo': photo}
                log(job, role, 'did', surface=i, stage=stage, photo=hashlib.sha256(d['photo'].encode()).hexdigest()[:16] if photo else '')
        elif t == 'snag':
            label = s(d.get('label'), 80)
            if role != 'owner' or not label or len(job['snags']) >= 40:
                raise Bad(400, 'Say what needs fixing')
            job['snags'].append({'id': secrets.token_hex(3), 'label': label, 'state': 'open'})
            log(job, role, 'snag', label=label)
        elif t in ('snag_fixed', 'snag_ok', 'snag_again'):
            g = next((x for x in job['snags'] if x['id'] == d.get('id')), None)
            who, was, to = {'snag_fixed': ('contractor', 'open', 'fixed'), 'snag_ok': ('owner', 'fixed', 'ok'), 'snag_again': ('owner', 'fixed', 'open')}[t]
            if not g or role != who or g['state'] != was:
                raise Bad(400, 'The other side has to do this')
            g['state'] = to
            log(job, role, t, label=g['label'])
        elif t == 'upi':
            u = str(d.get('upi') or '').strip()
            if role != 'contractor' or (u and not re.fullmatch(r'[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}', u)):
                raise Bad(400, 'That does not look like a UPI ID')
            job['upi'] = u
            log(job, role, 'upi', upi=u)
        elif t == 'pay':
            if role != 'owner' or len(job['payments']) >= 40:
                raise Bad(400, 'Only the owner can add a payment')
            p = {'id': secrets.token_hex(3), 'label': s(d.get('label'), 60), 'amount': n(d.get('amount'), 1, 1e8, 'Amount'), 'state': 'sent', 'at': now()}
            job['payments'].append(p)
            log(job, role, 'paid', amount=p['amount'], label=p['label'])
        elif t == 'got':
            p = next((x for x in job['payments'] if x['id'] == d.get('id')), None)
            if role != 'contractor' or not p or p['state'] != 'sent':
                raise Bad(400, 'Only the contractor can confirm this')
            p['state'] = 'got' if d.get('yes') else 'no'
            log(job, role, 'got' if d.get('yes') else 'notgot', amount=p['amount'])
        else:
            raise Bad(400, 'Unknown action')
    return change(token, fn)


_hits = {}


def limit(ip, what, most, secs):
    key = '%s:%s:%d' % (what, hashlib.sha256(ip.encode()).hexdigest()[:12], time.time() // secs)
    if len(_hits) > 5000:
        _hits.clear()
    _hits[key] = c = _hits.get(key, 0) + 1
    try:
        c = max(c, store().hit(key, secs))
    except Exception:
        pass
    if c > most:
        raise Bad(429, 'Too many tries. Wait a minute.')


def handle(method, path, body, ip='local'):
    """Returns (status, dict)."""
    try:
        path = path.split('?')[0].rstrip('/')
        if path == '/api/health':
            import os
            try:
                st = store().name
            except Bad:
                st = 'none'
            return 200, {'ok': True, 'store': st, 'photo': talk.ai_on()}
        if path == '/api/health/ai':      # open this in a browser to see which AI key works
            limit(ip, 'aicheck', 5, 60)
            return 200, talk.works()
        d = {}
        if method in ('POST', 'PUT'):
            if len(body) > 4_300_000:
                raise Bad(413, 'That photo is too big')
            try:
                d = json.loads(body or b'{}')
            except ValueError:
                raise Bad(400, 'Could not read that')
            if not isinstance(d, dict):
                raise Bad(400, 'Could not read that')
        if path == '/api/check' and method == 'POST':
            job = clean(d)
            return 200, measure.check({**job, 'answers': {}, 'extras': []})
        if path == '/api/read' and method == 'POST':
            limit(ip, 'read', 20, 60)
            if d.get('image'):
                m = re.fullmatch(r'data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)', d['image'])
                if not m:
                    raise Bad(400, 'Send a JPG, PNG or WebP photo')
                try:
                    out = billmod.read_photo(m.group(2), m.group(1))
                except Exception:
                    raise Bad(502, 'Could not read the photo just now. Type the numbers instead.', nophoto=True)
                if out is None:
                    raise Bad(501, 'Photo reading is off on this server', nophoto=True)
                return 200, out
            return 200, billmod.read_text(str(d.get('text') or ''))
        if path == '/api/jobs' and method == 'POST':
            limit(ip, 'make', 30, 3600)
            return 201, create(d)
        if path == '/api/room' and method == 'POST':
            limit(ip, 'read', 40, 60)
            return 200, billmod.read_room(str(d.get('text') or ''))
        m = re.fullmatch(r'/api/jobs/([A-Za-z0-9_-]+)/photo/([a-f0-9]{12})', path)
        if m and method == 'GET':
            ref, _ = load(m.group(1))
            raw = store().get('p:%s:%s' % (ref['job'], m.group(2)))
            if not raw:
                raise Bad(404, 'Photo not found')
            return 200, {'photo': raw}
        m = re.fullmatch(r'/api/(?:jobs/([A-Za-z0-9_-]+)/)?ai', path)
        if m and method == 'POST':
            limit(ip, 'ai', 40, 60)
            limit(ip, 'aiday', 300, 86400)
            job, role = None, 'owner'
            if m.group(1):
                ref, raw = load(m.group(1))
                job, role = json.loads(raw), ref['role']
            try:
                out = ai.run(d, job, role)
            except Exception as e:
                print('naap ai', type(e).__name__)
                raise Bad(502, 'AI could not answer just now. Try again.')
            if out is None:
                raise Bad(501, 'AI is off on this server')
            return 200, out
        if path == '/api/house' and method == 'POST':
            limit(ip, 'ai', 15, 60)
            limit(ip, 'aiday', 200, 86400)
            try:
                out = talk.understand(d)
            except Exception:
                raise Bad(502, 'Could not read the plan just now. Say or type the rooms instead.', nophoto=True)
            if out is None:
                raise Bad(501, 'Reading a floor plan photo is off on this server', nophoto=True)
            return 200, out
        if path == '/api/push' and method == 'GET':
            limit(ip, 'key', 60, 60)
            return 200, {'key': push.public(push.key(store()))}
        m = re.fullmatch(r'/api/jobs/([A-Za-z0-9_-]+)/push', path)
        if m and method == 'POST':
            limit(ip, 'edit', 240, 60)
            ref, _ = load(m.group(1))
            if not push.good(d.get('url')):
                raise Bad(400, 'This browser cannot get notifications from Naap')
            return 200, {'ok': push.save(store(), ref['job'], ref['role'], d['url'], bool(d.get('on')))}
        m = re.fullmatch(r'/api/jobs/([A-Za-z0-9_-]+)(/act)?', path)
        if m:
            if method == 'GET' and not m.group(2):
                ref, raw = load(m.group(1))
                job = json.loads(raw)
                for k, v in (('done', {}), ('payments', []), ('upi', ''), ('quotes', []), ('snags', []), ('msgs', []), ('offer', None)):
                    job.setdefault(k, v)
                return 200, view(job, ref['role'])
            limit(ip, 'edit', 240, 60)
            if method == 'PUT' and not m.group(2):
                return 200, update(m.group(1), d)
            if method == 'POST' and m.group(2):
                return 200, act(m.group(1), d)
        raise Bad(404, 'Not found')
    except Bad as e:
        return e.code, e.body
    except (KeyError, TypeError, AttributeError, ValueError):
        return 400, {'error': 'Something in that request was wrong'}
