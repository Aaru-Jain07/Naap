import json, os, random, subprocess, sys, tempfile, threading, unittest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ['NAAP_DB'] = os.path.join(tempfile.mkdtemp(), 't.db')
for k in ('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'GEMINI_API_KEY', 'GROQ_API_KEY', 'VERCEL'): os.environ.pop(k, None)
from naap import app, bill, measure

def room(**k):
    r = {'id': 'r1', 'name': 'Hall', 'l': 12, 'w': 15, 'h': 10, 'tileH': 0, 'work': {'wall_paint': True},
         'openings': [{'id': 'd1', 'wall': 0, 'type': 'door', 'w': 3, 'h': 7}, {'id': 'w1', 'wall': 1, 'type': 'window', 'w': 4, 'h': 4}, {'id': 'w2', 'wall': 2, 'type': 'window', 'w': 4, 'h': 4}]}
    r.update(k); return r

def job(lines=(), rooms=None, **k):
    return {'title': 'T', 'rooms': rooms or [room()], 'rule': {'deduct': 'yes'}, 'bill': {'lines': [dict(id='l%d' % i, label='x', ok=False, **l) for i, l in enumerate(lines)], 'total': 0, 'paid': 0}, **k}

def line(kind='wall_paint', qty=487, rate=20, amount=None): return {'kind': kind, 'qty': qty, 'rate': rate, 'amount': qty * rate if amount is None else amount}

def call(m, p, d=None): return app.handle(m, p, json.dumps(d or {}).encode())

class Rules(unittest.TestCase):
    def test_hand_worked_room(self):          # 2 x (12+15) x 10 = 540, less 21 + 16 + 16 = 487
        self.assertEqual(measure.total(job(), 'wall_paint'), 487)
        self.assertEqual(measure.total(job(), 'wall_paint', False), 540)
    def test_right_bill_is_pay(self):
        c = measure.check(job([line()])); self.assertEqual((c['verdict'], c['now'], c['doubt']), ('pay', 9740, 0))
    def test_doors_left_in(self):
        c = measure.check(job([line(qty=540)])); self.assertEqual((c['verdict'], c['lines'][0]['why']['why'], c['sure'], c['doubt']), ('ask', 'openings', 9740, 1060))
    def test_ceiling_counted_twice(self):
        j = job([line(qty=667), line('ceiling_paint', 180)], [room(work={'wall_paint': True, 'ceiling_paint': True})])
        c = measure.check(j); self.assertEqual(c['lines'][0]['why']['why'], 'ceiling'); self.assertEqual(c['lines'][1]['state'], 'pay')
    def test_one_line_for_walls_and_ceiling_is_fair(self):
        self.assertEqual(measure.check(job([line(qty=667)], [room(work={'wall_paint': True, 'ceiling_paint': True})]))['verdict'], 'pay')
    def test_big_gap_is_hold(self): self.assertEqual(measure.check(job([line(qty=974)]))['verdict'], 'hold')
    def test_two_coats_named(self): self.assertEqual(measure.check(job([line(qty=974)]))['lines'][0]['why']['why'], 'coats')
    def test_billed_less_is_not_raised(self):
        c = measure.check(job([line(qty=400)])); self.assertEqual((c['sure'], c['verdict'], c['lines'][0]['under']), (8000, 'pay', True))
    def test_wrong_multiplication(self):
        c = measure.check(job([line(amount=11740)])); self.assertTrue(c['lines'][0]['badsum']); self.assertEqual((c['sure'], c['verdict']), (9740, 'ask'))
    def test_total_does_not_add_up(self):
        j = job([line()]); j['bill']['total'] = 10740; c = measure.check(j); self.assertEqual((c['addup'], c['doubt'], c['verdict']), (True, 1000, 'ask'))
    def test_agreed_not_to_deduct(self):
        j = job([line(qty=540)]); j['rule']['deduct'] = 'no'; self.assertEqual(measure.check(j)['verdict'], 'pay')
    def test_tiles_below_paint_above(self):
        w = measure.wall(room(tileH=7), 0); self.assertEqual((w['tile'], w['paint']), (12 * 7 - 21, 12 * 3))
        w = measure.wall(room(tileH=4), 1); self.assertEqual((w['tile'], w['paint']), (15 * 4 - 4, 15 * 6 - 12))
    def test_advance(self):
        j = job([line()]); j['bill']['paid'] = 5000; self.assertEqual(measure.check(j)['now'], 4740)
    def test_other_work_needs_a_yes(self):
        l = line('other', 0, 0, 1500); self.assertEqual(measure.check(job([l]))['doubt'], 1500)

    def test_other_measured_work(self):
        r = room(work={k: True for k in ('waterproof', 'skirting', 'wardrobe', 'false_ceiling')}, proofH=2, items=[{'id': 'a', 'w': 6, 'h': 7}])
        a = {x['kind']: x['area'] for x in measure.surfaces(job(rooms=[r]))}
        self.assertEqual(a, {'false_ceiling': 180, 'waterproof': 180 + 51 * 2, 'skirting': 51, 'wardrobe': 42})
    def test_quotes_on_the_same_area(self):   # 487 measured, 180 carpet
        has = dict(putty=True, primer=True, coat2=True, material=True); j = job(); j['quotes'] = [dict(id='a', basis='measured', rate=24, has=has), dict(id='b', basis='carpet', rate=60, has=has), dict(id='c', basis='lump', rate=9000, has={**has, 'putty': False})]
        q = measure.quotes(j); self.assertEqual([r['total'] for r in q['rows']], [11688, 10800, 9000]); self.assertEqual((q['best'], q['like'], q['rows'][2]['missing']), ('b', False, ['putty']))
    def test_material(self):
        self.assertEqual(measure.material(463, 2, 130), 7.5); self.assertEqual(measure.boxes(168, 24, 24, 4), {'tiles': 47, 'boxes': 12})
    def test_payments_count_as_paid(self):
        j = job([line()]); j['payments'] = [{'amount': 3000, 'state': 'sent'}, {'amount': 500, 'state': 'no'}]; self.assertEqual(measure.check(j)['now'], 6740)

class Bills(unittest.TestCase):
    def test_room_from_a_sentence(self):
        f = lambda t: {k: v for k, v in bill.read_room(t).items() if v is not None}
        self.assertEqual(f('Hall 14 by 12, height 10, ek darwaza do khidki'), dict(name='Hall', l=14, w=12, h=10, doors=1, windows=2))
        self.assertEqual(f('bedroom barah by das feet unchai 9'), dict(name='Bedroom', l=12, w=10, h=9))
        self.assertEqual(f('हॉल चौदह गुणा बारह ऊंचाई दस एक दरवाजा दो खिड़की'), dict(name='Hall', l=14, w=12, h=10, doors=1, windows=2))
        self.assertEqual(f('kitchen 10 x 8 x 9.5'), dict(name='Kitchen', l=10, w=8, h=9.5)); self.assertEqual(f('sadhe 12 by 10'), dict(l=12.5, w=10)); self.assertEqual(f('hall 9000 by 2'), dict(name='Hall')); self.assertEqual(f('hello'), {})
    def test_reads_other_work(self):
        o = bill.read_text('False ceiling 168 sqft @ 85 = 14280\nSkirting 49 rft @ 30 = 1470\nWardrobe 42 sqft @ 1450 = 60900\nBathroom waterproofing 90 sft @ 55')['lines']
        self.assertEqual([(l['kind'], l['qty'], l['amount']) for l in o], [('false_ceiling', 168, 14280), ('skirting', 49, 1470), ('wardrobe', 42, 60900), ('waterproof', 90, 4950)])
    def test_reads_a_normal_bill(self):
        o = bill.read_text('Date: 12/11/2026\n1. Wall painting 1,850 sqft @ 22 = 40,700\n2. Ceiling 480 sq.ft x 18 = 8640\nDoor polish Rs 3500\nTotal 52,840/-\nAdvance paid 20000')
        self.assertEqual([(l['kind'], l['qty'], l['rate'], l['amount']) for l in o['lines']], [('wall_paint', 1850, 22, 40700), ('ceiling_paint', 480, 18, 8640), ('other', None, None, 3500)])
        self.assertEqual((o['total'], o['paid']), (52840, 20000))
    def test_table_row_and_tiles(self):
        o = bill.read_text('Floor tiles 220 65 14300\nBathroom wall tile 240 sft rate 70\nदीवार पेंट 900 sqft @ 20 = 18000')['lines']
        self.assertEqual([(l['kind'], l['qty'], l['amount']) for l in o], [('floor_tile', 220, 14300), ('wall_tile', 240, 16800), ('wall_paint', 900, 18000)])
    def test_square_metres(self): self.assertAlmostEqual(bill.read_text('Wall paint 100 sqm @ 200 = 20000')['lines'][0]['qty'], 1076.4, 1)
    def test_junk(self): self.assertEqual(bill.read_text('hello\n\n???')['lines'], [])

class Api(unittest.TestCase):
    def make(self, **k):
        c, o = call('POST', '/api/jobs', job([line(qty=540)], **k)); self.assertEqual(c, 201); return o
    def test_whole_story(self):
        o = self.make(); own, con = '/api/jobs/' + o['owner'], '/api/jobs/' + o['contractor']
        self.assertEqual(call('GET', con)[1]['role'], 'contractor')
        self.assertNotIn('owner', call('GET', con)[1])
        self.assertEqual(call('POST', con + '/act', {'type': 'answer', 'surfaces': ['r1:p1', 'r1:p2', 'r1:p3'], 'state': 'ok'})[0], 200)
        c, v = call('POST', con + '/act', {'type': 'answer', 'surfaces': ['r1:p0'], 'state': 'fix', 'area': 105, 'note': 'niche'})
        self.assertEqual((v['check']['agreed'], v['check']['sure']), (3, 9740))
        c, v = call('POST', own + '/act', {'type': 'settle', 'surface': 'r1:p0', 'take': True})
        self.assertTrue(v['check']['all']); self.assertEqual(v['check']['sure'], 493 * 20); self.assertTrue(v['sealed'])
        c, v = call('POST', con + '/act', {'type': 'extra', 'label': 'Loft paint', 'amount': 900}); e = v['job']['extras'][0]['id']
        self.assertEqual(call('POST', con + '/act', {'type': 'extra_answer', 'id': e, 'yes': True})[0], 400)
        self.assertEqual(call('POST', own + '/act', {'type': 'extra_answer', 'id': e, 'yes': True})[1]['check']['sure'], 493 * 20 + 900)
        j = v['job']; j['rooms'][0]['l'] = 13
        c, v = call('PUT', own, {**j, 'v': j['v']}); self.assertEqual(c, 409)
        j['v'] = call('GET', own)[1]['job']['v']; c, v = call('PUT', own, j)
        self.assertEqual(sorted(v['job']['answers']), ['r1:p1', 'r1:p3'])   # only changed walls are asked again
    def test_work_and_payment(self):
        o = self.make(); own, con = '/api/jobs/' + o['owner'], '/api/jobs/' + o['contractor']; pic = 'data:image/jpeg;base64,' + 'A' * 400
        c, v = call('POST', con + '/act', {'type': 'done', 'surface': 'r1:p0', 'stage': 'putty', 'photo': pic}); self.assertEqual(c, 200)
        ph = v['job']['done']['r1:p0']['putty']['photo']; self.assertEqual(call('GET', own + '/photo/' + ph)[1]['photo'], pic)
        self.assertEqual(call('GET', '/api/jobs/' + self.make()['owner'] + '/photo/' + ph)[0], 404)      # another job cannot open it
        self.assertEqual(call('POST', own + '/act', {'type': 'done', 'surface': 'r1:p0', 'stage': 'primer'})[0], 400)
        self.assertEqual(call('POST', con + '/act', {'type': 'done', 'surface': 'r1:p0', 'stage': 'laid'})[0], 400)
        self.assertEqual(call('POST', con + '/act', {'type': 'upi', 'upi': 'x y@z'})[0], 400); self.assertEqual(call('POST', con + '/act', {'type': 'upi', 'upi': 'ramesh.paint@okaxis'})[0], 200)
        c, v = call('POST', own + '/act', {'type': 'pay', 'label': 'Advance', 'amount': 3000}); i = v['job']['payments'][0]['id']; self.assertEqual(v['check']['paid'], 3000)
        self.assertEqual(call('POST', own + '/act', {'type': 'got', 'id': i, 'yes': True})[0], 400)
        c, v = call('POST', con + '/act', {'type': 'got', 'id': i, 'yes': False}); self.assertEqual((v['check']['paid'], v['sealed']), (0, True))
    def test_quotes_stay_private(self):
        c, o = call('POST', '/api/jobs', {**job(), 'quotes': [dict(id='a', name='Other painter', basis='lump', rate=9000, has={})]})
        self.assertEqual(len(o['job']['quotes']), 1); self.assertNotIn('quotes', call('GET', '/api/jobs/' + o['contractor'])[1]['job'])
    def test_roles(self):
        o = self.make(); con, own = '/api/jobs/' + o['contractor'], '/api/jobs/' + o['owner']
        self.assertEqual(call('PUT', con, {**job(), 'v': 1})[0], 403)
        self.assertEqual(call('POST', own + '/act', {'type': 'answer', 'surfaces': ['r1:p0'], 'state': 'ok'})[0], 403)
        self.assertEqual(call('POST', con + '/act', {'type': 'answer', 'surfaces': ['zz:p0'], 'state': 'ok'})[0], 400)
    def test_bad_input(self):
        for r in ({'l': -1}, {'l': 'x'}, {'h': 1e9}, {'id': '../x'}, {'openings': [{'id': 'a', 'wall': 9}]}, {'l': float('nan')}):
            self.assertEqual(call('POST', '/api/jobs', job(rooms=[room(**r)]))[0], 400, r)
        self.assertEqual(app.handle('POST', '/api/jobs', b'[1]')[0], 400); self.assertEqual(call('GET', '/api/jobs/' + 'a' * 24)[0], 404)
        self.assertEqual(call('POST', '/api/jobs', {'rooms': 5})[0], 400)
    def test_script_in_a_name(self): self.assertNotIn('<', self.make(rooms=[room(name='<script>x')])['job']['rooms'][0]['name'])
    def test_both_press_together(self):
        o = self.make(); con = '/api/jobs/' + o['contractor']
        ts = [threading.Thread(target=call, args=('POST', con + '/act', {'type': 'answer', 'surfaces': ['r1:p%d' % i], 'state': 'ok'})) for i in range(4)]
        [t.start() for t in ts]; [t.join() for t in ts]
        v = call('GET', con)[1]; self.assertTrue(v['check']['all']); self.assertTrue(v['sealed'])
    def test_snags_need_both(self):
        r = self.make(); own, con = r['owner'], r['contractor']
        self.assertEqual(call('POST', '/api/jobs/%s/act' % con, {'type': 'snag', 'label': 'x'})[0], 400)
        g = call('POST', '/api/jobs/%s/act' % own, {'type': 'snag', 'label': 'Patch near switch'})[1]['job']['snags'][0]
        self.assertEqual(call('POST', '/api/jobs/%s/act' % own, {'type': 'snag_ok', 'id': g['id']})[0], 400)
        self.assertEqual(call('POST', '/api/jobs/%s/act' % con, {'type': 'snag_fixed', 'id': g['id']})[1]['job']['snags'][0]['state'], 'fixed')
        self.assertEqual(call('POST', '/api/jobs/%s/act' % own, {'type': 'snag_ok', 'id': g['id']})[1]['job']['snags'][0]['state'], 'ok')

    def test_the_other_side_is_told(self):
        from naap import push
        r = self.make(); own, con = r['owner'], r['contractor']; hits, real = [], push.knock; a, b = 'https://fcm.googleapis.com/fcm/send/own', 'https://web.push.apple.com/con'
        push.knock = lambda d, url, topic: hits.append(url) or url != b
        try:
            for bad in ('http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x', 'https://fcm.googleapis.com@evil.com/', 'https://127.0.0.1/x', 'https://fcm.googleapis.com:8080/x', None): self.assertEqual(call('POST', '/api/jobs/%s/push' % own, {'url': bad, 'on': True})[0], 400)
            self.assertEqual(call('POST', '/api/jobs/%s/push' % ('x' * 24), {'url': a, 'on': True})[0], 404)
            for _ in range(2): self.assertTrue(call('POST', '/api/jobs/%s/push' % own, {'url': a, 'on': True})[1]['ok'])
            self.assertTrue(call('POST', '/api/jobs/%s/push' % con, {'url': b, 'on': True})[1]['ok'])
            call('POST', '/api/jobs/%s/act' % con, {'type': 'upi', 'upi': 'a.b@okaxis'}); self.assertEqual(hits, [a])
            call('POST', '/api/jobs/%s/act' % own, {'type': 'snag', 'label': 'Patch'}); self.assertEqual(hits, [a, b])
            call('POST', '/api/jobs/%s/act' % own, {'type': 'snag', 'label': 'Patch 2'}); self.assertEqual(hits, [a, b])     # b said it is gone, so it was dropped
            call('POST', '/api/jobs/%s/act' % con, {'type': 'pay', 'amount': 5}); self.assertEqual(hits, [a, b])            # refused, nobody is told
            call('POST', '/api/jobs/%s/push' % own, {'url': a, 'on': False}); call('POST', '/api/jobs/%s/act' % con, {'type': 'upi', 'upi': ''}); self.assertEqual(hits, [a, b])
            self.assertNotIn('fcm', json.dumps(call('GET', '/api/jobs/' + con)[1]))
        finally: push.knock = real

    def test_push_signature_is_valid(self):
        from naap import push
        self.assertIsNone(push.mul(push.N)); d = push.key(app.store()); self.assertEqual(d, push.key(app.store())); pub = call('GET', '/api/push')[1]['key']; j = push.token(d, 'https://fcm.googleapis.com/x')
        js = "const [p,j]=process.argv.slice(1),b=Buffer.from(p,'base64url'),k=await crypto.subtle.importKey('raw',b,{name:'ECDSA',namedCurve:'P-256'},false,['verify']),i=j.lastIndexOf('.');console.log(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,Buffer.from(j.slice(i+1),'base64url'),Buffer.from(j.slice(0,i))))"
        self.assertEqual(subprocess.run(['node', '--input-type=module', '-e', js, pub, j], capture_output=True, text=True).stdout.strip(), 'true')

    def test_changed_history_shows(self):
        ref, raw = app.load(self.make()['owner']); j = json.loads(raw); self.assertTrue(app.seal(j)); j['log'][0]['data']['billed'] = 1; self.assertFalse(app.seal(j))
    def test_photo_off_without_key(self): self.assertEqual(call('POST', '/api/read', {'image': 'data:image/png;base64,AAAA'})[0], 501)

class Talk(unittest.TestCase):
    H = [{'id': 'h', 'type': 'hall'}, {'id': 'b', 'type': 'bedroom'}, {'id': 'b2', 'type': 'bedroom'}, {'id': 'k', 'type': 'kitchen'}, {'id': 't', 'type': 'bath'}]
    def say(self, x, rooms=None, **k): app._hits.clear(); return call('POST', '/api/house', {'text': x, 'rooms': self.H if rooms is None else rooms, 'here': 'h', **k})[1]
    def test_whole_house(self):
        for x, want in [('2 BHK, hall 14 by 12, kitchen ke paas balcony', ['balcony', 'bath', 'bath', 'bedroom', 'bedroom', 'hall', 'kitchen']), ('दो बेडरूम, हॉल 15 बाय 12, रसोई के पास बालकनी', ['balcony', 'bedroom', 'bedroom', 'hall', 'kitchen']), ('Hall 14 by 12, two bedrooms 12 by 11, bathroom next to kitchen', ['bath', 'bedroom', 'bedroom', 'hall', 'kitchen'])]:
            o = self.say(x, []); R = o['steps'][0]['rooms']; self.assertEqual(sorted(r['type'] for r in R), want); self.assertEqual(o['by'], 'rules'); self.assertIn(next(r for r in R if r['type'] == 'hall')['l'], (14, 15))
            if 'balcony' in want: self.assertEqual(R[next(r for r in R if r['type'] == 'balcony')['near']]['type'], 'kitchen')
    def test_seen_things_keep_their_place(self):
        w = {'type': 'bedroom', 'l': 14.75, 'w': 11.5, 'h': 9.25, 'photo': True, 'seen': [{'k': 'desk', 'wall': 0, 'at': .1, 'w': 4, 'h': 2.5, 'c': '#305969', 'c2': ['#964b36', 'x'], 'fix': 1}, {'k': 'fan', 'wall': None, 'x': 7, 'y': 6, 'fix': 1}],
             'opens': [{'type': 'window', 'wall': 3, 'x': .4, 'w': 7.75, 'h': 5.75, 'y': 1.8}, {'type': 'hole', 'wall': 3, 'x': 1, 'w': 2, 'h': 2, 'y': 0}, {'type': 'door', 'wall': True, 'x': 1, 'w': 3, 'h': 7, 'y': 0}]}
        from naap import talk
        r = talk.from_photos({'wish': [w]}, [])
        r = next(s for s in (r['steps'] if isinstance(r, dict) else r[0]) if s['op'] == 'new')['rooms'][0]
        self.assertEqual([o['type'] for o in r['opens']], ['window'])
        self.assertEqual((r['seen'][0]['c2'], r['seen'][0]['fix'], r['seen'][1]['x'], r['seen'][1]['y']), (['#964b36'], True, 7, 6))

    def test_photo_answers_are_checked(self):
        from naap import ai
        it = lambda k, b, **o: {'k': k, 'box_2d': b, **o}
        room = ai.boxed({'items': [it('bed', [400, 200, 900, 800]), it('mirror', [200, 820, 700, 990]), it('bed', [400, 830, 600, 980]), it('wallcab', [250, 840, 350, 900]), it('wardrobe', [100, 0, 900, 190]), it('wardrobe', [120, 10, 880, 100])]})
        self.assertEqual(sorted(q['k'] for q in room), ['bed', 'mirror', 'wardrobe'])          # nothing from the mirror, nothing twice
        self.assertEqual(ai.boxed({'objects': [{'label': 'Air conditioner', 'bbox_2d': [100, 50, 600, 550]}, {'label': 'bed', 'bbox_2d': [0, 600, 1100, 1200]}]}, (1100, 1467))[1]['k'], 'ac')
        self.assertEqual(ai.boxed({'items': [it('door', [.1, .2, .9, .4])]})[0]['box'], [.2, .1, .4, .9])

    def test_two_ais_agree(self):
        from naap import ai
        q = lambda k, *b: {'k': k, 'box': list(b)}
        got = ai.both_say([q('window', .5, .37, .74, .52), q('sideboard', .67, .58, .89, .87)], [q('tv', .5, .37, .74, .52), q('desk', .71, .52, .83, .59), q('dresser', .67, .58, .88, .87), q('ac', .82, .09, .97, .31)])
        self.assertEqual([x['k'] for x in got], ['window', 'sideboard', 'desk', 'ac'])

    def test_an_empty_answer_goes_to_the_next(self):
        from naap import talk
        a, b = (lambda m, p, t: '{"items":[]}'), (lambda m, p, t: '{"items":[1]}')
        self.assertEqual(talk.ask([], 9, [(a, 'x'), (b, 'y')], lambda d: d['items'])['items'], [1]); self.assertEqual(talk.ask([], 9, [(a, 'x')], lambda d: d['items'])['items'], [])

    def test_groq_takes_over(self):
        import io, urllib.error, urllib.request
        from naap import ai, talk
        real, asked, good = urllib.request.urlopen, [], [False]
        def fake(req, timeout=None):
            asked.append(req.full_url.split('/')[2])
            if 'google' in req.full_url:
                if not good[0]: raise urllib.error.HTTPError(req.full_url, 403, 'no', {}, None)
                return io.BytesIO(json.dumps({'candidates': [{'content': {'parts': [{'text': '{"items":[{"k":"ac","box_2d":[100,200,300,400]}]}'}]}}]}).encode())
            b = json.loads(req.data)
            self.assertIn('"bbox_2d":[x1,y1,x2,y2]', b['messages'][0]['content']); self.assertEqual(req.get_header('Authorization'), 'Bearer g')
            return io.BytesIO(json.dumps({'choices': [{'message': {'content': '{"items":[{"k":"ac","bbox_2d":[200,100,400,300]}]}'}}]}).encode())
        q = {'task': 'survey', 'lang': 'en', 'text': 'bedroom', 'image': 'data:image/jpeg;base64,AAAA'}
        try:
            urllib.request.urlopen = fake; os.environ['GROQ_API_KEY'] = 'g'
            for gem in ('', 'x'):
                os.environ['GEMINI_API_KEY'] = gem; asked.clear()
                self.assertEqual(ai.run(q)['items'][0]['box'], [.2, .1, .4, .3]); self.assertIn('api.groq.com', asked)
            good[0] = True; asked.clear(); self.assertEqual([x['box'] for x in ai.run(q)['items']], [[.2, .1, .4, .3]])     # both looked, the thing is named once
            pic = {'inline_data': {'mime_type': 'image/jpeg', 'data': 'AA'}}; seen = []
            urllib.request.urlopen = lambda r, timeout=None: (seen.append(json.loads(r.data)), io.BytesIO(b'{"choices":[{"message":{"content":"{}"}}]}'))[1]
            talk.ask([{'text': 'JSON'}] + [pic] * 5, 9, [(talk.groq, 'm')]); self.assertEqual(sum(c['type'] == 'image_url' for c in seen[0]['messages'][1]['content']), 3)
        finally:
            urllib.request.urlopen = real; talk.rest.clear(); os.environ.pop('GEMINI_API_KEY', None); os.environ.pop('GROQ_API_KEY', None)

    def test_changes(self):
        for x, want in [('bedroom ki wall B par ek khidki lagao', [('window', 'b', 1)]), ('sofa hatao aur ek jhula lagao', [('remove', 'h', 'sofa3'), ('add', 'h', 'jhula')]), ('hall ko 16 by 12 karo', [('size', 'h', 16)]), ('paint the hall green', [('paint', 'h', '#a9b67c')]), ('kitchen ka floor marble karo', [('floor', 'k', 'marble')]),
                        ('bedroom 2 mein study table rakho', [('add', 'b2', 'desk')]), ('kitchen hatao', [('drop', 'k', None)]), ('बेडरूमच्या भिंत B वर खिडकी लावा', [('window', 'b', 1)]), ('बेडरूम में एसी लगाओ', [('add', 'b', 'ac')]), ('hello', [])]:
            got = [(s['op'], s.get('room'), s.get('k', s.get('color', s.get('floor', s.get('l', s.get('wall')))))) for s in self.say(x)['steps']]; self.assertEqual(got, want, x)
    def test_ai_is_checked(self):
        from naap import talk
        real, os.environ['GEMINI_API_KEY'] = talk.ask, 'x'
        try:
            talk.ask = lambda parts: {'steps': [{'op': 'add', 'room': 'h', 'k': 'sofa3', 'n': 99}, {'op': 'add', 'room': 'h', 'k': 'dragon'}, {'op': 'add', 'room': 'nope', 'k': 'bed'}, {'op': 'size', 'room': 'h', 'l': 9e9}, {'op': 'paint', 'room': 'h', 'color': 'red;x'}, {'op': 'rm'}, 'x', {'op': 'new', 'rooms': [{'type': 'hall', 'l': 14, 'w': -3, 'name': '<b>x</b>'}, {'type': 'cave'}]}]}
            o = self.say('x'); self.assertEqual(o['by'], 'ai'); self.assertEqual([s['op'] for s in o['steps']], ['add', 'new']); self.assertEqual(o['steps'][0]['n'], 1); r = o['steps'][1]['rooms']; self.assertEqual(len(r), 1); self.assertNotIn('w', r[0]); self.assertNotIn('<', r[0]['name'])
            def broken(parts): raise OSError()
            talk.ask = broken; self.assertEqual(self.say('kitchen hatao')['by'], 'rules'); self.assertEqual(call('POST', '/api/house', {'image': 'data:image/png;base64,AAAA'})[0], 502)
        finally: talk.ask = real; os.environ.pop('GEMINI_API_KEY')
        self.assertEqual(call('POST', '/api/house', {'image': 'data:image/png;base64,AAAA'})[0], 501)

class Photos(unittest.TestCase):
    PIC = {'as': 'room', 'n': 0, 'image': 'data:image/jpeg;base64,AAAA'}
    def send(self, **k): app._hits.clear(); return call('POST', '/api/house', {'rooms': [], **k})
    def test_listed_rooms_without_ai(self):
        s, o = self.send(text='study table in the bedroom', wish=[{'type': 'hall', 'l': 15, 'w': 12, 'color': '#aabbcc', 'floor': 'wood'}, {'type': 'bedroom'}, {'type': 'bedroom', 'l': 11, 'w': 10}, {'type': 'cave'}], style={'cloth': '#883344', 'accent': 'red'}, plan=True)
        R = o['steps'][0]['rooms']; self.assertEqual((s, o['by'], o['missed'], sorted(r['type'] for r in R)), (200, 'rules', True, ['bedroom', 'bedroom', 'hall']))
        h = next(r for r in R if r['type'] == 'hall'); self.assertEqual((h['l'], h['w'], h['color'], h['floor'], h['cloth'], h.get('accent')), (15, 12, '#aabbcc', 'wood', '#883344', None)); self.assertTrue(any('desk' in r['things'] for r in R))
    def test_look_changes_present_house(self):
        o = self.send(rooms=[{'id': 'h', 'type': 'hall'}, {'id': 'k', 'type': 'kitchen'}], style={'cloth': '#883344'})[1]; self.assertEqual(o['steps'], [{'op': 'look', 'room': 'h', 'cloth': '#883344'}])
    def test_ai_keeps_typed_sizes(self):
        from naap import talk
        real, os.environ['GEMINI_API_KEY'] = talk.ask, 'x'; seen = []
        try:
            def fake(parts, wait=0): seen.extend(parts); return {'steps': [{'op': 'new', 'rooms': [{'type': 'hall', 'l': 30, 'w': 30, 'color': '#112233', 'things': ['tv', 'dragon']}, {'type': 'kitchen', 'l': 9, 'w': 8}]}]}
            talk.ask = fake; o = self.send(wish=[{'type': 'hall', 'l': 14, 'w': 12}, {'type': 'bath'}], photos=[self.PIC, {'as': 'plan', 'image': 'http://evil'}], plan=True)[1]; R = o['steps'][0]['rooms']
            self.assertEqual((o['by'], o['missed'], [r['type'] for r in R], R[0]['l'], R[0]['color'], R[0]['things']), ('ai', False, ['hall', 'kitchen', 'bath'], 14, '#112233', ['tv'])); self.assertEqual(sum('inline_data' in p for p in seen), 1)
            def broken(parts, wait=0): raise OSError()
            talk.ask = broken; o = self.send(wish=[{'type': 'hall'}], photos=[self.PIC])[1]; self.assertEqual((o['by'], len(o['steps'][0]['rooms'])), ('rules', 1))
        finally: talk.ask = real; os.environ.pop('GEMINI_API_KEY')

class Deal(unittest.TestCase):
    def setUp(self): app._hits.clear(); s, o = call('POST', '/api/jobs', job([])); self.own, self.con = o['owner'], o['contractor']
    def act(self, who, **k): return call('POST', '/api/jobs/%s/act' % who, k)
    def test_price_change_accept(self):
        self.assertEqual(self.act(self.own, type='offer', rates={'wall_paint': 20})[0], 400); self.assertEqual(self.act(self.con, type='offer', rates={})[0], 400)
        s, o = self.act(self.con, type='offer', rates={'wall_paint': 24, 'dragon': 5}, days=6, start='2027-01-12', note='Two <b>coats'); f = o['job']['offer']; A = sum(x['use'] for x in o['check']['surfaces'] if x['kind'] == 'wall_paint')
        self.assertEqual((s, f['state'], f['total'], list(f['rates']), f['days']), (200, 'sent', round(A * 24), ['wall_paint'], 6)); self.assertNotIn('<', f['note'])
        self.assertEqual(self.act(self.own, type='offer_answer', to='change')[0], 400); self.assertEqual(self.act(self.con, type='offer_answer', to='yes')[0], 400)
        self.assertEqual(self.act(self.own, type='offer_answer', to='change', ask='22 karo')[1]['job']['offer']['ask'], '22 karo'); self.act(self.con, type='offer', rates={'wall_paint': 22})
        o = self.act(self.own, type='offer_answer', to='yes')[1]; self.assertEqual(o['job']['offer']['state'], 'yes'); self.assertTrue(o['sealed']); self.assertEqual(self.act(self.con, type='offer', rates={'wall_paint': 30})[0], 400)
    def test_messages(self):
        self.act(self.own, type='msg', text='Kab aaoge?'); o = self.act(self.con, type='msg', text='Kal subah')[1]; self.assertEqual([(m['by'], m['text']) for m in o['job']['msgs']], [('owner', 'Kab aaoge?'), ('contractor', 'Kal subah')]); self.assertEqual(self.act(self.con, type='msg', text=' ')[0], 400)
    def test_ai_numbers_must_be_real(self):
        from naap import ai
        self.assertTrue(ai.honest('Rs 1,200 lagega', {'a': 1200})); self.assertFalse(ai.honest('Rs 900 lagega', {'a': 1200})); self.assertTrue(ai.honest('\u20b9\u0967\u0968\u0966\u0966', {'a': 1200}))
        self.assertEqual(ai.rules_offer('paint 24, chhat 18, 6 din'), {'rates': {'wall_paint': 24, 'ceiling_paint': 18}, 'days': 6}); U = '/api/jobs/%s/ai' % self.con
        self.assertEqual(call('POST', U, {'task': 'reply'})[0], 501); self.assertEqual(call('POST', U, {'task': 'offer', 'text': 'paint chaubis rupaye'})[1]['rates'], {'wall_paint': 24})
        real, os.environ['GEMINI_API_KEY'] = ai.ask, 'x'
        try:
            ai.ask = lambda p, w=0: {'options': ['Theek hai', '\u20b977777 dijiye', '']}; self.assertEqual(call('POST', U, {'task': 'reply', 'lang': 'hg'})[1]['options'], ['Theek hai'])
            ai.ask = lambda p, w=0: {'lines': ['Pay 500']}; self.assertIsNone(call('POST', U, {'task': 'translate', 'texts': ['400 do']})[1]['lines'])
            ai.ask = lambda p, w=0: {'found': [{'k': 'damp', 'room': 'zz', 'what': 'x', 'sure': 'very'}, {'k': 'ghost'}]}; self.assertEqual(call('POST', '/api/ai', {'task': 'inspect', 'text': 'x'})[1]['found'], [{'k': 'damp', 'room': None, 'what': 'x', 'sure': 'low'}])
            ai.ask = lambda p, w=0: {'answer': 'You owe \u20b999999'}; self.assertEqual(call('POST', U, {'task': 'ask', 'text': 'kitna'})[1]['answer'], '')
        finally: ai.ask = real; os.environ.pop('GEMINI_API_KEY')

class Parity(unittest.TestCase):
    def test_every_language_is_complete(self):
        r = subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'words.mjs')], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_browser_and_server_agree(self):
        rnd, jobs = random.Random(7), []
        for _ in range(400):
            rooms = [room(id='r%d' % i, l=rnd.choice([10, 11.5, 14]), w=rnd.uniform(6, 18), h=rnd.choice([9, 9.5, 10]), tileH=rnd.choice([0, 0, 4, 7]),
                          work={k: rnd.random() < .6 for k in measure.AREAS}, proofH=rnd.choice([1, 3]), off=rnd.sample(['p0', 'p1', 'p2', 'p3', 't0', 't1', 't2', 't3'], rnd.choice([0, 0, 1, 3])), items=[{'id': 'q', 'w': 6, 'h': 7.5}] * rnd.randint(0, 2)) for i in range(rnd.randint(1, 3))]
            j = job([], rooms); j['rule']['deduct'] = rnd.choice(['yes', 'no', 'unsaid']); ls = []
            for i in range(rnd.randint(0, 4)):
                k = rnd.choice(list(measure.KINDS)); q = round(measure.line_area(j, k, rnd.random() < .5, False) * rnd.choice([1, 1, 1.02, 1.1, 2, .8]), 1); r = rnd.choice([12, 18.5, 22, 65])
                ls.append({'id': 'l%d' % i, 'label': 'x', 'ok': rnd.random() < .5, **line(k, q, r, rnd.choice([None, 5000]))})
            j['bill'] = {'lines': ls, 'total': rnd.choice([0, sum(l['amount'] for l in ls), 60000]), 'paid': rnd.choice([0, 9000])}
            j['answers'] = {s['id']: rnd.choice([{'state': 'ok'}, {'state': 'fix', 'area': 90.5}, {'state': 'settled', 'area': 88.2}]) for s in measure.surfaces(j) if rnd.random() < .5}
            j['extras'] = [{'id': 'a', 'label': 'x', 'amount': 700, 'by': 'owner', 'state': rnd.choice(['yes', 'no', 'asked'])}]
            j['payments'] = [{'amount': 1200, 'state': rnd.choice(['sent', 'got', 'no'])}]
            j['quotes'] = [{'id': c, 'basis': rnd.choice(['measured', 'carpet', 'lump']), 'rate': rnd.choice([0, 22, 60, 9000]), 'has': {k: rnd.random() < .7 for k in ('putty', 'primer', 'coat2', 'material')}} for c in 'abc'[:rnd.randint(0, 3)]]
            j['done'] = {s['id']: {'putty': 1, 'laid': 1} for s in measure.surfaces(j)[:3]}
            jobs.append(j)
        js = "import{check,quotes,progress}from'%s/web/js/measure.js';let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(j=>[check(j),quotes(j),progress(j)])))" % ROOT
        out = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], input=json.dumps(jobs), capture_output=True, text=True, check=True).stdout)
        for j, o in zip(jobs, out): self.assertEqual(json.loads(json.dumps([measure.check(j), measure.quotes(j), measure.progress(j)])), o)

if __name__ == '__main__': unittest.main()
