"""Ferramenta de inspeção visual: inicia partida e salva capturas (primeira pessoa, close de bot, visão aérea).
Uso: python3 tools/screenshot.py [arma]"""
import sys, os, threading, http.server, socketserver, functools, json
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'screens'); os.makedirs(OUT, exist_ok=True)
weapon = sys.argv[1] if len(sys.argv) > 1 else 'rifle'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 8767), functools.partial(Q, directory=ROOT)); threading.Thread(target=httpd.serve_forever, daemon=True).start()
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8767/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    pg.select_option('#m-primary', weapon); pg.click('#btn-start'); pg.wait_for_timeout(300)
    pg.evaluate('window.__TS.externalStepping = true; window.__TS.debugStep(40)')
    pg.evaluate('''() => { const g = window.__TS; g.player.yaw = -Math.PI/2 + 0.15; g.player.pitch = -0.02; g.debugStep(2); g.render(true); }''')
    pg.screenshot(path=f'{OUT}/v_fp_{weapon}.png')
    # close de um bot inimigo
    pg.evaluate('''() => { const g = window.__TS; const e = g.bots.find(b => b.team !== g.player.team); const c = g.camera;
       g.player.alive = false; g.deathCam = null; g.spectating = null; g.update = () => {};
       e.model.root.position.set(e.x, 0, e.z); c.position.set(e.x + 1.6 * Math.sin(e.yaw) * -1 + 0.6, 1.55, e.z - Math.cos(e.yaw) * 1.6); c.lookAt(e.x, 1.1, e.z); g.render(false); }''')
    pg.screenshot(path=f'{OUT}/v_bot_close.png')
    pg.evaluate('''() => { const g = window.__TS, c = g.camera; c.position.set(0, 55, 38); c.lookAt(0, 0, 0); g.render(false); }''')
    pg.screenshot(path=f'{OUT}/v_aerial.png')
    b.close()
httpd.shutdown(); print(json.dumps(errs[:10]))
