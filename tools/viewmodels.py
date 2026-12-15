"""Captura o viewmodel de cada arma (1ª pessoa) para revisão visual. Uso: python3 tools/viewmodels.py"""
import os, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'screens'); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
h = socketserver.TCPServer(('127.0.0.1', 8771), functools.partial(Q, directory=ROOT)); threading.Thread(target=h.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 960, 'height': 540}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8771/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    pg.click('#btn-start'); pg.wait_for_timeout(300)
    pg.evaluate('window.__TS.externalStepping = true; window.__TS.debugStep(30)')
    for slot, name in [(1, 'rifle'), (2, 'pistol'), (3, 'knife')]:
        pg.evaluate(f'''() => {{ const g = window.__TS, p = g.player; p.yaw = -Math.PI/2 + 0.6; p.pitch = 0.05; if ({slot} === 1 && !p.inventory[1]) p.givePrimary('k47'); p.switchTo({slot}); p.showWeapon(); p.weapon.equipping = 0; g.debugStep(3); g.render(true); }}''')
        pg.screenshot(path=f'{OUT}/vm_{name}.png')
    pg.evaluate('''() => { const g = window.__TS, p = g.player; p.givePrimary('sniper'); p.weapon.equipping = 0; p.showWeapon(); g.debugStep(3); g.render(true); }''')
    pg.screenshot(path=f'{OUT}/vm_sniper.png')
    print(errs); b.close()
h.shutdown()
