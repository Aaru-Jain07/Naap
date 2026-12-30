"""The API. Two private links for each job: one for the owner, one for the contractor."""
import hashlib
import json
import re
import secrets
import time
from datetime import datetime, timezone

from . import bill as billmod
from . import measure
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
                'work': {k: bool((r.get('work') or {}).get(k)) for k in ('wall_paint', 'ceiling_paint', 'floor_tile', 'wall_tile')},
                'openings': []}
        for o in (r.get('openings') or [])[:24]:
            wi = o.get('wall')
            if wi not in (0, 1, 2, 3):
                raise Bad(400, 'Bad wall')
            room['openings'].append({'id': ident(o.get('id')), 'wall': wi, 'type': 'door' if o.get('type') == 'door' else 'window',
                                     'w': n(o.get('w'), 0.5, 40, 'Opening width'), 'h': n(o.get('h'), 0.5, 30, 'Opening height')})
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
    return {'title': s(d.get('title'), 60) or 'Home work', 'rooms': rooms,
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
    out = {k: job[k] for k in ('title', 'rooms', 'rule', 'bill', 'answers', 'extras', 'log', 'v')}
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


def change(token, fn):
    for i in range(8):
        ref, raw = load(token)
        job = json.loads(raw)
        fn(job, ref['role'])
        if len(job['log']) > 400:
            raise Bad(400, 'This job is full')
        job['v'] += 1
        if store().swap('j:' + ref['job'], raw, json.dumps(job, ensure_ascii=False)):
            return view(job, ref['role'])
        time.sleep(0.02 * (i + 1))
    raise Bad(409, 'Someone else just changed this. Try again.')


def create(d):
    job = clean(d)
    if not job['rooms']:
        raise Bad(400, 'Add a room first')
    job.update(answers={}, extras=[], log=[], v=1)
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
        for k in gone:
            del job['answers'][k]
        log(job, 'owner', 'changed', asked_again=len(gone))
    return change(token, fn)


def act(token, d):
    t = d.get('type')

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
            return 200, {'ok': True, 'store': st, 'photo': bool(os.environ.get('GEMINI_API_KEY'))}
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
        m = re.fullmatch(r'/api/jobs/([A-Za-z0-9_-]+)(/act)?', path)
        if m:
            if method == 'GET' and not m.group(2):
                ref, raw = load(m.group(1))
                return 200, view(json.loads(raw), ref['role'])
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
