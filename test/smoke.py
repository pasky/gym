"""Headless smoke test: python3 test/smoke.py  (serves the repo on :8765, drives a few visits, screenshots to /tmp/gym-*.png)"""
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
URL = 'http://localhost:8765/'
errors = []
state = lambda pg: pg.evaluate("JSON.parse(localStorage['gym.v1'])")
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 400, 'height': 860}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        pg.on('dialog', lambda d: d.accept())

        # v1 -> v2 migration of plan-keyed targets
        pg.goto(URL)
        pg.evaluate("""localStorage['gym.v1'] = JSON.stringify({v: 1, sessions: [], active: null, draft: [],
            targets: {'B:lat-pulldown': {load: 40}}, targetLog: [{t: 1, key: 'B:lat-pulldown', k: 'load', from: 35, to: 40}], notes: {}})""")
        pg.reload()
        pg.click('[data-a=pick][data-ex=goblet-box-squat]')  # triggers a save
        st = state(pg)
        assert st['targets'] == {'lat-pulldown': {'load': 40}}, st['targets']
        assert st['targetLog'][0]['ex'] == 'lat-pulldown' and 'draft' not in st, st
        pg.evaluate("localStorage.clear()"); pg.goto(URL); pg.reload()
        pg.screenshot(path='/tmp/gym-home.png', full_page=True)

        # visit 1: pick exercises one by one, straight from home
        pg.click('[data-a=pick][data-ex=goblet-step-up]')
        pg.wait_for_selector('#item-0')
        pg.fill('[data-f=set][data-i="0"][data-j="0"][data-k=w]', '8')
        for j in range(3):
            pg.click(f'[data-a=tick][data-i="0"][data-j="{j}"]')
        pg.click('[data-a=pick][data-ex=seated-cable-row]')
        pg.click('[data-a=addpartner]')  # superset partner suggestion
        pg.click('[data-a=pick][data-ex=deadbug-hold]')
        items = [i['ex'] for i in state(pg)['sessions'][0]['items']]
        print('visit 1:', items)
        assert items == ['goblet-step-up', 'seated-cable-row', 'face-pull', 'deadbug-hold'], items
        for i in range(1, 4):
            pg.click(f'[data-a=tick][data-i="{i}"][data-j="0"]')
        pg.screenshot(path='/tmp/gym-session.png', full_page=True)
        pg.click('[data-a=finish]')
        pg.wait_for_selector('#recap')
        rc = pg.inner_text('#recap'); assert 'kg lifted' in rc and '🆕' in rc and 'Visit #1' in rc, rc
        pg.screenshot(path='/tmp/gym-finished.png', full_page=True)

        # age it, then visit 2 should suggest progression for the step-up
        pg.evaluate("""() => { const s = JSON.parse(localStorage['gym.v1']); s.sessions[0].start -= 3*864e5; s.sessions[0].end -= 3*864e5; localStorage['gym.v1'] = JSON.stringify(s); }""")
        pg.goto(URL); pg.reload()
        pg.click('[data-a=pick][data-ex=goblet-step-up]')
        pg.wait_for_selector('.sug')
        pg.screenshot(path='/tmp/gym-session2.png', full_page=True)
        pg.click('.sug [data-a=apply] >> nth=0')  # → kg
        pg.wait_for_timeout(200)
        for j in range(3):
            pg.click(f'[data-a=tick][data-i="0"][data-j="{j}"]')
        pg.click('[data-a=finish]')
        print('targets:', state(pg)['targets'])
        rc = pg.inner_text('#recap'); assert '1 personal record' in rc and 'Goblet step-up 10 kg' in rc and 'Visit #2' in rc, rc
        pg.click('[data-a=reroll]'); pg.click('[data-a=reroll]')
        # the recap stays on the visit: reopen it from the history list
        pg.goto(URL); pg.click('.list a >> nth=0'); pg.wait_for_selector('#recap')
        assert '1 personal record' in pg.inner_text('#recap')
        tg = state(pg)['targets']; assert tg['goblet-step-up']['load'] == 10 and set(tg) == {'goblet-step-up'}, tg

        # went heavier than the target: prompt names the weight, and bumping reps carries it into the target
        pc = b.new_context(); pp = pc.new_page(); pp.goto(URL)
        pp.evaluate("""localStorage['gym.v1'] = JSON.stringify({v: 3, active: null, targets: {}, targetLog: [], notes: {}, deleted: {}, sessions: [{id: 'h', start: Date.now() - 3*864e5, end: Date.now() - 3*864e5 + 36e5, note: '',
            items: [{ex: 'goblet-step-up', ss: '', note: '', target: {sets: 3, reps: 8, load: 6, rest: 90}, sets: [8, 8, 8].map(w => ({w, r: 8, done: true}))}]}]})""")
        pp.reload(); assert '3 × 8 /side · 8 kg' in pp.inner_text('[data-a=pick][data-ex=goblet-step-up]'), 'exercise list should match the card'
        pp.goto(URL + '#/ex/goblet-step-up'); pp.wait_for_selector('h1'); assert '3 × 8 /side · 8 kg' in pp.inner_text('#main')
        pp.goto(URL); pp.click('[data-a=pick][data-ex=goblet-step-up]'); pp.wait_for_selector('.sug')
        assert '3×8 @ 8 kg' in pp.inner_text('.sug'), pp.inner_text('.sug')
        assert pp.get_attribute('[data-j="0"][data-k=w]', 'placeholder') == '8', 'default weight should be last time\'s 8, not target 6'
        assert pp.inner_text('#item-0 .target') == '🎯 3 × 8 /side · 8 kg · rest 90 s', 'headline should show the prefilled weight'
        assert '(target 6 kg)' in pp.inner_text('#item-0 .last'), pp.inner_text('#item-0 .last')
        pp.click('.sug [data-a=apply] >> nth=1')  # → 9 reps @ 8 kg
        assert pp.get_attribute('[data-j="0"][data-k=w]', 'placeholder') == '8', 'weight not carried into the set defaults'
        assert pp.get_attribute('[data-j="0"][data-k=r]', 'placeholder') == '9'
        assert pp.inner_text('#item-0 .target') == '🎯 3 × 9 /side · 8 kg · rest 90 s', pp.inner_text('#item-0 .target')
        assert 'target' not in pp.inner_text('#item-0 .last')
        pt = state(pp)['targets']['goblet-step-up']; assert pt['load'] == 8 and pt['reps'] == 9, pt
        pp.fill('[data-j="0"][data-k=w]', '9'); pp.click('[data-a=tick][data-j="0"]')
        assert pp.get_attribute('[data-j="1"][data-k=w]', 'placeholder') == '9', 'default weight should follow the previous set'
        pp.click('[data-a=tick][data-j="1"]'); assert state(pp)['sessions'][-1]['items'][0]['sets'][1]['w'] == 9
        pc.close()

        # per-side exercises log left/right reps separately; a weaker side doesn't count as hitting the target
        pc = b.new_context(); pp = pc.new_page(); pp.goto(URL)
        pp.evaluate("""localStorage['gym.v1'] = JSON.stringify({v: 3, active: null, targets: {}, targetLog: [], notes: {}, deleted: {}, sessions: [{id: 'ps', start: Date.now() - 3*864e5, end: Date.now() - 3*864e5 + 36e5, note: '',
            items: [{ex: 'one-arm-db-row', ss: '', note: '', target: {sets: 3, reps: 10, load: 14, rest: 90}, sets: [9, 10, 10].map(r2 => ({w: 14, r: 10, r2, done: true}))}]}]})""")
        pp.reload(); pp.click('[data-a=pick][data-ex=one-arm-db-row]'); pp.wait_for_selector('#item-0')
        assert '14 kg × 10/9, 10, 10' in pp.inner_text('#item-0 .last'), pp.inner_text('#item-0')
        assert not pp.is_visible('#item-0 .sug'), 'right side missed a rep: no progression prompt'
        pp.fill('[data-j="0"][data-k=r]', '8'); pp.click('[data-a=tick][data-j="0"]')
        x = state(pp)['sessions'][-1]['items'][0]['sets'][0]; assert (x['r'], x['r2']) == (8, 10), x
        pc.close()

        # a visit note stays on the card after a later visit without a note
        pc = b.new_context(); pp = pc.new_page(); pp.goto(URL)
        pp.evaluate("""const it = note => ({ex: 'cable-trunk-twist', ss: '', note, target: {sets: 3, reps: 10, load: 7.5, rest: 90}, sets: [{w: 7.5, r: 10, done: true}]});
            localStorage['gym.v1'] = JSON.stringify({v: 3, active: null, targets: {}, targetLog: [], notes: {}, deleted: {}, sessions: [
            {id: 'n1', start: Date.now() - 9*864e5, end: Date.now() - 9*864e5 + 36e5, note: '', items: [it('Pos 21')]},
            {id: 'n2', start: Date.now() - 2*864e5, end: Date.now() - 2*864e5 + 36e5, note: '', items: [it('')]}]})""")
        pp.reload(); pp.click('[data-a=pick][data-ex=cable-trunk-twist]'); pp.wait_for_selector('#item-0')
        # the live card's note field is prefilled with it, without copying it into this visit
        note = lambda: pp.input_value('#item-0 [data-f=inote]')
        assert note() == 'Pos 21', note()
        assert state(pp)['sessions'][-1]['items'][0]['note'] == ''
        # one note: the exercise page edits the same note, and clearing it hides it
        pp.goto(URL + '#/ex/cable-trunk-twist'); pp.wait_for_selector('[data-f=exnote]')
        assert pp.input_value('[data-f=exnote]') == 'Pos 21'
        pp.fill('[data-f=exnote]', 'Pos 22'); pp.goto(URL + '#/s/' + state(pp)['active'])
        pp.wait_for_selector('#item-0'); assert note() == 'Pos 22', note()
        pp.goto(URL + '#/ex/cable-trunk-twist'); pp.fill('[data-f=exnote]', ''); pp.goto(URL + '#/s/' + state(pp)['active'])
        pp.wait_for_selector('#item-0'); assert note() == '', note()
        # clearing the prefilled field on the card clears the carried note too
        pp.goto(URL + '#/ex/cable-trunk-twist'); pp.fill('[data-f=exnote]', 'Pos 23'); pp.goto(URL + '#/s/' + state(pp)['active'])
        pp.wait_for_selector('#item-0'); assert note() == 'Pos 23', note()
        pp.fill('#item-0 [data-f=inote]', ''); pp.reload(); pp.wait_for_selector('#item-0'); assert note() == '', note()
        # 😎 easy: no prompt without hitting the targets, until the visit is marked easy
        pp.on('dialog', lambda d: d.accept())  # "2 set(s) not ticked" on finish
        pp.click('[data-a=tick][data-j="0"]')
        pp.click('[data-a=easy]'); assert state(pp)['sessions'][-1]['items'][0]['easy'] is True
        pp.click('[data-a=finish]'); pp.reload()
        assert state(pp)['sessions'][-1]['items'][0]['easy'] is True, 'easy flag lost on load'
        pp.goto(URL); pp.click('[data-a=pick][data-ex=cable-trunk-twist]'); pp.wait_for_selector('#item-0 .sug')
        assert 'felt easy' in pp.inner_text('#item-0 .sug'), pp.inner_text('#item-0')
        pp.click('#item-0 .sug [data-a=apply] >> nth=0')  # raised: the prompt goes away
        assert not pp.is_visible('#item-0 .sug')
        pc.close()

        # superset rest: partner added after its sets are done must not suppress rest on the other
        pg.goto(URL); pg.click('[data-a=pick][data-ex=face-pull]'); pg.wait_for_selector('#item-0')
        for j in range(3):
            pg.click(f'[data-a=tick][data-i="0"][data-j="{j}"]')
        pg.click('[data-a=addpartner]')
        assert [i['ex'] for i in state(pg)['sessions'][-1]['items']] == ['seated-cable-row', 'face-pull']
        pg.click('[data-a=tick][data-i="0"][data-j="0"]')
        assert pg.is_visible('#rest'), 'row should rest when face pull is already done'
        # untick everything, finish => discard, timer must stop
        pg.click('[data-a=tick][data-i="0"][data-j="0"]')
        for j in range(3):
            pg.click(f'[data-a=tick][data-i="1"][data-j="{j}"]')
        pg.click('[data-a=finish]')
        assert len(state(pg)['sessions']) == 2 and not pg.is_visible('#rest')
        # finishing an empty visit discards it
        pg.goto(URL); pg.click('[data-a=pick][data-ex=lat-pulldown]'); pg.click('[data-a=finish]')
        assert len(state(pg)['sessions']) == 2 and state(pg)['active'] is None

        pg.goto(URL + '#/ex/goblet-step-up'); pg.screenshot(path='/tmp/gym-ex.png', full_page=True)
        pg.goto(URL + '#/progress'); pg.screenshot(path='/tmp/gym-progress.png', full_page=True)
        pg.goto(URL + '#/targets/face-pull'); pg.screenshot(path='/tmp/gym-targets.png')

        # narrow phone: reps input must fit two digits
        pg.set_viewport_size({'width': 320, 'height': 700})
        pg.goto(URL); pg.click('[data-a=pick][data-ex=cable-trunk-twist]'); pg.wait_for_selector('#item-0')
        w = min(pg.eval_on_selector(f'[data-f=set][data-i="0"][data-j="0"][data-k={k}]', 'e => e.clientWidth') for k in ('r', 'r2'))
        print('reps input width @320px:', w); assert w >= 30, w
        pg.screenshot(path='/tmp/gym-narrow.png')
        # service worker: app opens offline, and serves updated files when online
        pg.evaluate("navigator.serviceWorker.ready")
        pg.reload(); pg.wait_for_selector('#main')
        pg.context.set_offline(True)
        pg.reload(); pg.wait_for_selector('.pick, .card')
        print('offline reload renders:', pg.locator('#main').inner_text()[:40].replace(chr(10), ' '))
        assert pg.locator('#nav a').count() == 4
        pg.context.set_offline(False)
        # import survives a re-render while the file picker is open (it used to silently do nothing)
        import json as _j, tempfile
        bk = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False)
        _j.dump({'v': 2, 'sessions': [{'id': 'imp1', 'start': 1700000000000, 'end': 1700000600000, 'note': '', 'items': [
            {'ex': 'lat-pulldown', 'target': {'sets': 3, 'reps': 10, 'load': 35, 'rest': 90}, 'sets': [{'w': 35, 'r': 10, 'done': True}], 'note': ''}]}],
            'active': None, 'targets': {}, 'targetLog': [], 'notes': {'lat-pulldown': 'seat 4'}}, bk); bk.close()
        pg.goto('http://localhost:8765/#/data'); pg.wait_for_selector('#import', state='attached')
        with pg.expect_file_chooser() as fc: pg.click('text=Import backup')
        pg.evaluate("document.dispatchEvent(new Event('visibilitychange')); rerender()")
        fc.value.set_files(bk.name); pg.wait_for_selector('[data-a=import-merge]')
        assert '1 visit' in pg.inner_text('#import-out'), pg.inner_text('#import-out')
        pg.click('[data-a=import-merge]'); pg.wait_for_timeout(300)
        st = state(pg)
        assert any(x['id'] == 'imp1' for x in st['sessions']) and st['notes']['lat-pulldown']['t'] == 'seat 4', 'import after re-render failed'
        print('import after re-render: ok')
        # Sync page form keeps typed values when the app comes back to the foreground
        pg.goto('http://localhost:8765/#/data'); pg.click('text=Set it up yourself'); pg.fill('#c-repo', 'me/gym-data')
        pg.evaluate("document.activeElement.blur(); document.dispatchEvent(new Event('visibilitychange'))")
        assert pg.input_value('#c-repo') == 'me/gym-data', 'form cleared on resume'
        print('form survives resume: ok')
        # version check: Sync page says latest; a newer server copy triggers the update banner
        pg.goto('http://localhost:8765/#/data'); pg.wait_for_function("() => /latest/.test(document.querySelector('#appver')?.textContent || '')")
        # (fresh context without service workers: Playwright can't intercept requests a SW makes)
        vctx = b.new_context(service_workers='block'); vp = vctx.new_page()
        vp.route('**/app.js?check=*', lambda r: r.fulfill(status=200, content_type='text/javascript', body="const APP_VERSION = '2099-01-01.0000';"))
        vp.goto('http://localhost:8765/#/data')
        vp.wait_for_selector('.update', timeout=8000); vp.wait_for_selector('#appver button[data-a=reload]')
        print('update detection: ok'); vctx.close()
        # invalid import must not clobber data
        before = pg.evaluate("localStorage['gym.v1']")
        pg.goto(URL + '#/data')
        pg.set_input_files('#import', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': b'{"sessions":[null]}'}])
        pg.wait_for_timeout(300)
        assert pg.evaluate("localStorage['gym.v1']") == before, 'import clobbered data'
        assert 'Import failed' in pg.inner_text('#import-out'), 'no inline error for a bad backup'
        b.close()
finally:
    srv.terminate()
print('errors:', errors)
sys.exit(1 if errors else 0)
