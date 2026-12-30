"""Phone and laptop notifications. The push carries no words at all, only a knock: the browser then asks Naap what is new.
Signing (ES256 on P-256) is written out here so the server still needs no packages."""
import base64
import hashlib
import json
import os
import re
import secrets
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff
N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
G = (0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5)
MOST = 5        # devices for each side of a job
# Only the browsers' own push services, so nobody can make this server call another address
HOSTS = re.compile(r'(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)')


def add(a, b):
    if a is None:
        return b
    if b is None:
        return a
    if a[0] == b[0]:
        if (a[1] + b[1]) % P == 0:
            return None
        m = (3 * a[0] * a[0] - 3) * pow(2 * a[1], -1, P)
    else:
        m = (b[1] - a[1]) * pow(b[0] - a[0], -1, P)
    x = (m * m - a[0] - b[0]) % P
    return x, (m * (a[0] - x) - a[1]) % P


def mul(k, pt=G):
    out = None
    while k:
        if k & 1:
            out = add(out, pt)
        pt = add(pt, pt)
        k >>= 1
    return out


def b64(b):
    return base64.urlsafe_b64encode(b).decode().rstrip('=')


def public(d):
    x, y = mul(d)
    return b64(b'\x04' + x.to_bytes(32, 'big') + y.to_bytes(32, 'big'))


def sign(d, msg):
    e = int.from_bytes(hashlib.sha256(msg).digest(), 'big')
    while True:
        k = secrets.randbelow(N - 1) + 1
        r = mul(k)[0] % N
        s = pow(k, -1, N) * (e + r * d) % N
        if r and s:
            return r.to_bytes(32, 'big') + s.to_bytes(32, 'big')


def key(st):
    """The signing key: from the environment, or made once and kept in the store. It never leaves the server."""
    env = os.environ.get('VAPID_PRIVATE_KEY', '')
    if re.fullmatch(r'[0-9a-f]{64}', env):
        return int(env, 16)
    for _ in range(3):
        raw = st.get('vapid')
        if raw:
            st.swap('vapid', raw, raw)      # start its 180 days again
            return int(raw, 16)
        st.swap('vapid', None, '%064x' % (secrets.randbelow(N - 1) + 1))
    raise RuntimeError('no key')


def good(url):
    u = urlsplit(str(url))
    return len(str(url)) < 700 and u.scheme == 'https' and u.port in (None, 443) and not u.username and bool(HOSTS.fullmatch(u.hostname or ''))


_jwt = {}


def token(d, url, at=None):
    aud, at = 'https://' + urlsplit(url).hostname, at or int(time.time())
    old = _jwt.get((d, aud))
    if old and old[0] > at + 3600:
        return old[1]
    end = at + 12 * 3600
    body = b64(b'{"typ":"JWT","alg":"ES256"}') + '.' + b64(json.dumps({'aud': aud, 'exp': end, 'sub': 'https://naap-phi.vercel.app'}, separators=(',', ':')).encode())
    j = body + '.' + b64(sign(d, body.encode()))
    _jwt[(d, aud)] = (end, j)
    return j


def knock(d, url, topic):
    """Returns False when the browser has dropped this address for good."""
    req = urllib.request.Request(url, b'', {'TTL': '172800', 'Urgency': 'high', 'Topic': topic, 'Authorization': 'vapid t=%s, k=%s' % (token(d, url), public(d))}, method='POST')
    try:
        urllib.request.urlopen(req, timeout=3).close()
    except urllib.error.HTTPError as e:
        return e.code not in (404, 410)
    except Exception:
        pass
    return True


def save(st, jid, role, url, on):
    for _ in range(6):
        raw = st.get('s:' + jid)
        d = json.loads(raw) if raw else {}
        mine = [u for u in d.get(role, []) if u != url]
        d[role] = (mine + [url])[-MOST:] if on else mine
        if st.swap('s:' + jid, raw, json.dumps(d)):
            return True
    return False


def tell(st, jid, role):
    """Knock on every device of the other side."""
    raw = st.get('s:' + jid)
    urls = json.loads(raw).get(role, []) if raw else []
    if not urls:
        return 0
    d, topic = key(st), hashlib.sha256(jid.encode()).hexdigest()[:24]
    with ThreadPoolExecutor(len(urls)) as ex:
        alive = list(ex.map(lambda u: knock(d, u, topic), urls))
    for u, ok in zip(urls, alive):
        if not ok:
            save(st, jid, role, u, False)
    return sum(alive)
