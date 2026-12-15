"""Teste de fumaça no navegador real (Chrome headless + WebGL por software).
Sobe um servidor local, abre o jogo, verifica erros de console, inicia partida, simula
gameplay com passos determinísticos e salva capturas em tests/screens/.
Uso: python3 tests/browser_smoke.py [segundos_simulados]
"""
import sys, os, json, threading, http.server, socketserver, functools, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'screens'); os.makedirs(OUT, exist_ok=True)
SIM = float(sys.argv[1]) if len(sys.argv) > 1 else 90

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 8765), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

errors, results = [], {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    t0 = time.time()
    page.goto('http://127.0.0.1:8765/index.html')
    page.wait_for_selector('#menu.show', timeout=120000)
    results['load_seconds'] = round(time.time() - t0, 1)
    page.wait_for_timeout(1500)
    page.screenshot(path=f'{OUT}/01_menu.png')
    # configurações: abre painel de mira (verifica que painel renderiza)
    page.click('[data-panel=settings]'); page.click('[data-tab=s-cross]'); page.screenshot(path=f'{OUT}/02_settings.png')
    page.click('[data-panel=play]')
    page.select_option('#m-diff-enemy', '5'); page.select_option('#m-diff-ally', '5')
    page.click('#btn-start')
    page.wait_for_timeout(500)
    page.evaluate('window.__TS.externalStepping = true')
    page.evaluate('window.__TS.debugStep(30); window.__TS.render(true)')
    page.screenshot(path=f'{OUT}/03_freeze.png')
    # termina o congelamento
    page.evaluate('window.__TS.debugStep(300)')
    # jogador mira e atira algumas vezes (teste do pipeline de disparo)
    shot = page.evaluate('''() => { const g = window.__TS, p = g.player, before = p.weapon.mag;
        g.input.mouse.left = true; g.input.mouse.leftPressed = true; g.debugStep(20); g.input.mouse.left = false; g.debugStep(5);
        return { before, after: p.weapon.mag, phase: g.rounds.phase }; }''')
    results['player_fire'] = shot
    page.evaluate('window.__TS.render(true)')
    page.screenshot(path=f'{OUT}/04_firing.png')
    # posiciona câmera de inspeção visual do mapa
    snaps = []
    steps = int(SIM)
    for s in range(steps):
        page.evaluate('window.__TS.debugStep(60)')
        if s in (8, 20, 40):
            info = page.evaluate('''() => { const g = window.__TS; g.render(true); return { round: g.rounds.round, phase: g.rounds.phase, score: g.rounds.score,
                alive: g.aliveCount(), states: g.bots.map(b => b.alive ? b.state : 'dead'), playerHp: g.player.health }; }''')
            snaps.append(info); page.screenshot(path=f'{OUT}/05_sim_{s:03d}.png')
    results['snapshots'] = snaps
    final = page.evaluate('''() => { const g = window.__TS; return { round: g.rounds.round, phase: g.rounds.phase, score: g.rounds.score,
        kills: g.actors.map(a => [a.name, a.team, a.kills, a.deaths]), botsStuck: g.bots.filter(b => b.alive && b.stuckT > 2).length,
        outOfBounds: g.actors.filter(a => Math.abs(a.x) > 45 || Math.abs(a.z) > 29 || a.y < -0.01).length,
        decals: g.effects.decals.length, particles: g.effects.normal.n + g.effects.add.n }; }''')
    results['final'] = final
    # visão de espectador/morte: força morte do jogador e verifica câmera
    page.evaluate('''() => { const g = window.__TS; if (g.player.alive) { g.player.health = 1; const e = g.actors.find(a => a.team !== g.player.team);
        g.handleKill(g.player, e, e.weapon.def, false, {x:1,y:0,z:0}); g.player.alive = false; } g.debugStep(180); g.render(true); }''')
    page.screenshot(path=f'{OUT}/06_spectator.png')
    # FPS real (render loop) por 3 s
    page.evaluate('window.__TS.externalStepping = false')
    fps = page.evaluate('''() => new Promise(r => { let n = 0; const t0 = performance.now(); function f(){ n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(n / 3); } requestAnimationFrame(f); })''')
    results['fps_swiftshader'] = round(fps, 1)
    b.close()
httpd.shutdown()
results['console_errors'] = errors[:20]
print(json.dumps(results, indent=1, ensure_ascii=False))
