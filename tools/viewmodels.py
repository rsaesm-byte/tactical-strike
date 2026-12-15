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
    # disparo: clarão iluminando arma, mãos e ambiente (lugar sombreado para ver a luz)
    pg.evaluate('''() => { const g = window.__TS, p = g.player; g.audio.enabled = false; p.givePrimary('rifle'); p.switchTo(1); p.showWeapon(); p.weapon.equipping = 0; p.x = 4; p.z = -9; p.yaw = Math.PI * 0.75; p.pitch = 0.0; g.debugStep(20);
      g.rounds.phase = 'live'; g.fireWeapon(p, true); p.newFlash = true; g.debugStep(1); g.render(true); }''')
    pg.screenshot(path=f'{OUT}/vm_fire.png')
    pg.evaluate('''() => { const g = window.__TS; g.debugStep(12); g.render(true); }''')
    pg.screenshot(path=f'{OUT}/vm_fire_after.png')
    # close-up (zoom na arma) para revisar detalhes
    for gun in ['rifle', 'k47', 'smg_u45', 'pistol']:
        pg.evaluate('''(gun) => { const g = window.__TS, p = g.player; if (gun === 'pistol') p.switchTo(2); else { p.givePrimary(gun); p.switchTo(1); } p.showWeapon(); p.weapon.equipping = 0; p.x = -20; p.z = 0; p.yaw = Math.PI * 0.5; p.pitch = 0.05; g.debugStep(20);
          const vc = g.viewCamera; vc.fov = 28; vc.updateProjectionMatrix(); vc.position.set(0.42, -0.06, -0.25); vc.lookAt(0.12, -0.19, -0.5); g.render(true); vc.position.set(0, 0, 0); vc.rotation.set(0, 0, 0); }''', gun)
        pg.screenshot(path=f'{OUT}/vm_close_{gun}.png')
    print(errs); b.close()
h.shutdown()
