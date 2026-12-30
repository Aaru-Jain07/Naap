import json, os, random, subprocess, sys, tempfile, threading, unittest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ['NAAP_DB'] = os.path.join(tempfile.mkdtemp(), 't.db')
for k in ('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'GEMINI_API_KEY', 'VERCEL'): os.environ.pop(k, None)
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

class Bills(unittest.TestCase):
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
    def test_changed_history_shows(self):
        ref, raw = app.load(self.make()['owner']); j = json.loads(raw); self.assertTrue(app.seal(j)); j['log'][0]['data']['billed'] = 1; self.assertFalse(app.seal(j))
    def test_photo_off_without_key(self): self.assertEqual(call('POST', '/api/read', {'image': 'data:image/png;base64,AAAA'})[0], 501)

class Parity(unittest.TestCase):
    def test_browser_and_server_agree(self):
        rnd, jobs = random.Random(7), []
        for _ in range(400):
            rooms = [room(id='r%d' % i, l=rnd.choice([10, 11.5, 14]), w=rnd.uniform(6, 18), h=rnd.choice([9, 9.5, 10]), tileH=rnd.choice([0, 0, 4, 7]),
                          work={k: rnd.random() < .7 for k in ('wall_paint', 'ceiling_paint', 'floor_tile', 'wall_tile')}) for i in range(rnd.randint(1, 3))]
            j = job([], rooms); j['rule']['deduct'] = rnd.choice(['yes', 'no', 'unsaid']); ls = []
            for i in range(rnd.randint(0, 4)):
                k = rnd.choice(list(measure.KINDS)); q = round(measure.line_area(j, k, rnd.random() < .5, False) * rnd.choice([1, 1, 1.02, 1.1, 2, .8]), 1); r = rnd.choice([12, 18.5, 22, 65])
                ls.append({'id': 'l%d' % i, 'label': 'x', 'ok': rnd.random() < .5, **line(k, q, r, rnd.choice([None, 5000]))})
            j['bill'] = {'lines': ls, 'total': rnd.choice([0, sum(l['amount'] for l in ls), 60000]), 'paid': rnd.choice([0, 9000])}
            j['answers'] = {s['id']: rnd.choice([{'state': 'ok'}, {'state': 'fix', 'area': 90.5}, {'state': 'settled', 'area': 88.2}]) for s in measure.surfaces(j) if rnd.random() < .5}
            j['extras'] = [{'id': 'a', 'label': 'x', 'amount': 700, 'by': 'owner', 'state': rnd.choice(['yes', 'no', 'asked'])}]
            jobs.append(j)
        js = "import{check}from'%s/web/js/measure.js';let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(check)))" % ROOT
        out = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], input=json.dumps(jobs), capture_output=True, text=True, check=True).stdout)
        for j, o in zip(jobs, out): self.assertEqual(json.loads(json.dumps(measure.check(j))), o)

if __name__ == '__main__': unittest.main()
