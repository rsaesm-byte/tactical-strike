"""Fila de personagens para revisão visual: parado, andando, agachado recarregando, pistola, caído.
Uso: python3 tools/characters.py"""
import os, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'screens'); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
h = socketserver.TCPServer(('127.0.0.1', 8772), functools.partial(Q, directory=ROOT)); threading.Thread(target=h.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8772/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    pg.eval_on_selector('#m-allies', 'e => { e.value = 3; e.dispatchEvent(new Event("input")); }')
    pg.eval_on_selector('#m-enemies', 'e => { e.value = 3; e.dispatchEvent(new Event("input")); }')
    pg.click('#btn-start'); pg.wait_for_timeout(300)
    for view, cam in [('back', [16, 1.5, 4.2]), ('side', [20.5, 1.4, 2.2]), ('face', [15.5, 1.5, -3.6])]:
        pg.evaluate('''(cam) => { const g = window.__TS; g.externalStepping = true; g.debugStep(10);
          const B = g.bots; const poses = [
            { w: 'rifle', speed: 0, crouch: 0, reload: -1, pitch: 0 }, { w: 'rifle', speed: 4.5, crouch: 0, reload: -1, pitch: 0 },
            { w: 'rifle', speed: 0, crouch: 1, reload: 0.45, pitch: 0 }, { w: 'pistol', speed: 0, crouch: 0, reload: -1, pitch: 0.1 },
            { w: 'sniper', speed: 0, crouch: 0, reload: -1, pitch: -0.1 }, { w: 'knife', speed: 2, crouch: 0, reload: -1, pitch: 0 } ];
          B.forEach((b, i) => { const m = b.model; const ps = poses[i]; m.reset(); m.setWeapon(ps.w);
            m.root.position.set(13 + i * 1.6, 0, 0); m.root.rotation.y = 0; m.root.visible = true;
            for (let k = 0; k < 20; k++) m.animate(1/60, { speed: ps.speed, aimPitch: ps.pitch, crouch: ps.crouch, reload: ps.reload }); });
          g.player.alive = false; g.deathCam = null; g.update = () => {}; const c = g.camera; c.fov = 50; c.updateProjectionMatrix();
          c.position.set(...cam); c.lookAt(17, 1.0, 0); g.render(false); }''', cam)
        pg.screenshot(path=f'{OUT}/c_lineup_{view}.png')
    for nm, cam, look in [('close_ct', [14.6, 1.62, -1.0], [13.0, 1.4, 0]), ('close_t', [21.4, 1.55, -1.1], [21.0, 1.3, 0])]:
        pg.evaluate('''([cam, look]) => { const g = window.__TS, c = g.camera; c.fov = 40; c.updateProjectionMatrix(); c.position.set(...cam); c.lookAt(...look); g.render(false); }''', [cam, look])
        pg.screenshot(path=f'{OUT}/c_{nm}.png')
    # queda
    pg.evaluate('''() => { const g = window.__TS; const m = g.bots[0].model; m.die(0, 1, false); for (let k = 0; k < 90; k++) m.animate(1/60, {});
        const c = g.camera; c.position.set(13.5, 1.6, 3.2); c.lookAt(13, 0.3, 0.4); g.render(false); }''')
    pg.screenshot(path=f'{OUT}/c_dead.png')
    print(errs); b.close()
h.shutdown()
