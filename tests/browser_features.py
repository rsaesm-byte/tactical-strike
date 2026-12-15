"""Testes funcionais no navegador: luneta, faca, recarga, agachar, pulo, troca de arma, persistência de
configurações e estatísticas, fim de partida, interface de toque e métricas de desempenho (CPU).
Uso: python3 tests/browser_features.py"""
import os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'tests', 'screens'); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 8768), functools.partial(Q, directory=ROOT)); threading.Thread(target=httpd.serve_forever, daemon=True).start()
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
R, errs = {}, []
def check(name, cond, info=None): R[name] = {'ok': bool(cond), **({'info': info} if info is not None else {})}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    # --- persistência de configurações ---
    pg.click('[data-panel=settings]')
    pg.eval_on_selector('[data-set=sensitivity]', 'e => { e.value = 2.4; e.dispatchEvent(new Event("input")); }')
    pg.click('[data-tab=s-video]'); pg.select_option('[data-set=graphics]', 'medio')
    pg.reload(); pg.wait_for_selector('#menu.show', timeout=120000)
    saved = pg.evaluate('() => [window.__TS.settings.data.sensitivity, window.__TS.settings.data.graphics]')
    check('configuracoes_persistem_apos_recarregar', saved == [2.4, 'medio'], saved)
    # --- partida curta 1v1 para testar mecânicas ---
    pg.click('[data-panel=play]'); pg.select_option('#m-primary', 'sniper'); pg.select_option('#m-rounds', '3')
    pg.eval_on_selector('#m-allies', 'e => { e.value = 0; e.dispatchEvent(new Event("input")); }')
    pg.eval_on_selector('#m-enemies', 'e => { e.value = 1; e.dispatchEvent(new Event("input")); }')
    pg.click('#btn-start'); pg.wait_for_timeout(300)
    pg.evaluate('window.__TS.externalStepping = true; window.__TS.bots[0].update = () => {}; window.__TS.debugStep(320)')
    r = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input, out = {};
      out.primary = p.weapon.def.id;
      i.mouse.rightPressed = true; g.debugStep(1); g.debugStep(30); out.scoped = p.scoped; out.fovScoped = g.camera.fov;
      i.mouse.rightPressed = true; g.debugStep(1); g.debugStep(30); out.fovUnscoped = Math.round(g.camera.fov);
      i.pressed.add('Digit2'); g.debugStep(1); out.afterSlot2 = p.weapon.def.id;
      i.pressed.add('KeyQ'); g.debugStep(1); out.afterQ = p.weapon.def.id;
      i.pressed.add('Digit2'); g.debugStep(60);
      i.mouse.left = true; i.mouse.leftPressed = true; g.debugStep(1); i.mouse.left = false; g.debugStep(10);
      out.pistolMag = p.weapon.mag;
      i.pressed.add('KeyR'); g.debugStep(1); out.reloading = p.weapon.reloading > 0; g.debugStep(140); out.pistolMagAfter = p.weapon.mag; out.pistolRes = p.weapon.reserve;
      i.down.add('ControlLeft'); g.debugStep(40); out.crouchH = +p.height.toFixed(2); i.down.delete('ControlLeft'); g.debugStep(40); out.standH = +p.height.toFixed(2);
      i.pressed.add('Space'); g.debugStep(12); out.jumpY = +p.y.toFixed(2); g.debugStep(60); out.landY = +p.y.toFixed(2);
      const y0 = p.x; i.down.add('KeyW'); g.debugStep(60); i.down.delete('KeyW'); out.walked = +(Math.abs(p.x - y0)).toFixed(2); g.debugStep(30);
      // faca: inimigo colocado à frente do jogador
      const e = g.bots[0]; i.pressed.add('Digit3'); g.debugStep(30); out.knife = p.weapon.def.id; p.x = -28; p.z = 0; p.yaw = -Math.PI / 2; g.debugStep(2);
      e.x = p.x - Math.sin(p.yaw) * 1.2; e.z = p.z - Math.cos(p.yaw) * 1.2; e.y = 0; e.armor = 0; e.helmet = false; p.pitch = -0.25; e.update = () => {};
      let swings = 0; while (e.alive && swings < 8) { i.mouse.left = true; i.mouse.leftPressed = true; g.debugStep(1); i.mouse.left = false; g.debugStep(40); swings++; }
      out.knifeKilled = !e.alive; out.swings = swings; out.kills = p.kills; out.phase = g.rounds.phase; out.playerAlive = p.alive; out.enemyHp = e.health;
      return out; }''')
    check('luneta_reduz_fov', r['scoped'] and r['fovScoped'] < 25 and r['fovUnscoped'] > 60, r)
    check('troca_de_armas_1_2_3_Q', r['afterSlot2'] == 'pistol' and r['afterQ'] == 'sniper' and r['knife'] == 'knife')
    check('disparo_consome_municao_e_recarga', r['pistolMag'] == 11 and r['reloading'] and r['pistolMagAfter'] == 12 and r['pistolRes'] == 47, {k: r[k] for k in ('pistolMag', 'pistolMagAfter', 'pistolRes')})
    check('agachar_reduz_altura', r['crouchH'] < 1.3 and r['standH'] > 1.75, [r['crouchH'], r['standH']])
    check('pulo_e_aterrissagem', r['jumpY'] > 0.5 and r['landY'] < 0.05, [r['jumpY'], r['landY']])
    check('movimento_w', r['walked'] > 3, r['walked'])
    check('faca_elimina_bot', r['knifeKilled'] and r['kills'] == 1, {k: r[k] for k in ('swings', 'phase', 'playerAlive', 'enemyHp')})
    pg.evaluate('window.__TS.render(true)'); pg.screenshot(path=f'{OUT}/f_knife.png')
    # --- fim de partida e estatísticas ---
    end = pg.evaluate('''() => { const g = window.__TS; let guard = 0;
      while (g.running && guard++ < 60) { for (const b of g.bots) if (b.alive) { b.health = 0; b.alive = false; } g.debugStep(400); }
      return { running: g.running, shown: document.getElementById('match-end').classList.contains('show'), title: document.getElementById('end-title').textContent,
               stats: { matches: g.stats.data.matches, wins: g.stats.data.wins, kills: g.stats.data.kills } }; }''')
    check('fim_de_partida_e_tela_final', not end['running'] and end['shown'] and end['title'] == 'Vitória', end)
    pg.screenshot(path=f'{OUT}/f_match_end.png')
    pg.reload(); pg.wait_for_selector('#menu.show', timeout=120000)
    st = pg.evaluate('() => window.__TS.stats.data.matches')
    check('estatisticas_persistem', st >= 1, st)
    pg.click('[data-panel=stats]'); pg.wait_for_timeout(200); pg.screenshot(path=f'{OUT}/f_stats.png')
    # --- desempenho de CPU (sem custo de GPU): 7v7 ---
    pg.click('[data-panel=play]'); pg.select_option('#m-diff-enemy', '7')
    pg.eval_on_selector('#m-allies', 'e => { e.value = 6; e.dispatchEvent(new Event("input")); }')
    pg.eval_on_selector('#m-enemies', 'e => { e.value = 7; e.dispatchEvent(new Event("input")); }')
    pg.click('#btn-start'); pg.wait_for_timeout(300)
    perf = pg.evaluate('''() => { const g = window.__TS; g.externalStepping = true; g.debugStep(320);
      const t0 = performance.now(); g.debugStep(600); const upd = (performance.now() - t0) / 600;
      g.renderer.info.autoReset = false; g.renderer.info.reset(); g.render(true); const inf = { ...g.renderer.info.render }; g.renderer.info.autoReset = true;
      return { updateMsPerFrame: +upd.toFixed(3), drawCalls: inf.calls, triangles: inf.triangles, actors: g.actors.length }; }''')
    check('cpu_update_7v7_abaixo_de_4ms', perf['updateMsPerFrame'] < 4, perf)
    # --- botão Atualizar: sem versão nova e com versão nova (version.json simulado) ---
    pg.evaluate('window.__TS.externalStepping = false'); pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    pg.wait_for_function('document.getElementById("update-status").textContent.length > 0', timeout=15000)
    st1 = pg.text_content('#update-status')
    pg.route('**/version.json*', lambda route: route.fulfill(status=200, content_type='application/json', body='{"version":"9.9.9","files":["style.css","src/main.js"]}'))
    pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    pg.wait_for_function('document.getElementById("update-status").textContent.includes("9.9.9")', timeout=15000)
    st2 = pg.text_content('#update-status'); highlighted = pg.eval_on_selector('#btn-update', 'b => b.classList.contains("new")')
    with pg.expect_navigation(timeout=30000): pg.click('#btn-update')
    check('botao_atualizar', 'atualizada' in st1 and '9.9.9' in st2 and highlighted and 'v=9.9.9' in pg.url, {'antes': st1, 'nova': st2, 'url': pg.url})
    pg.unroute('**/version.json*')
    ctx.close()
    # --- celular (emulação de toque, paisagem) ---
    m = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)
    mp = m.new_page(); mp.on('pageerror', lambda e: errs.append('mobile: ' + str(e)))
    mp.goto('http://127.0.0.1:8768/index.html'); mp.wait_for_selector('#menu.show', timeout=120000)
    mp.screenshot(path=f'{OUT}/m_menu.png')
    mp.tap('#btn-start'); mp.wait_for_timeout(400)
    mp.evaluate('window.__TS.externalStepping = true; window.__TS.debugStep(30); window.__TS.render(true)')
    vis = mp.evaluate('() => !document.getElementById("touch").classList.contains("hidden") && document.body.classList.contains("touch")')
    mp.screenshot(path=f'{OUT}/m_game.png')
    # toque no botão de pulo
    mp.evaluate('window.__TS.debugStep(300)')
    jy = mp.evaluate('''() => { const g = window.__TS; const btn = document.querySelector('[data-act=jump]'); const r = btn.getBoundingClientRect();
        const t = new Touch({ identifier: 9, target: btn, clientX: r.x + 5, clientY: r.y + 5 });
        btn.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
        g.debugStep(12); return g.player.y; }''')
    check('celular_controles_de_toque', vis and jy > 0.3, {'touchUI': vis, 'jumpY': jy})
    m.close(); b.close()
httpd.shutdown()
R['console_errors'] = errs[:10]
print(json.dumps(R, indent=1, ensure_ascii=False))
print('RESUMO:', sum(1 for k, v in R.items() if isinstance(v, dict) and v.get('ok')), 'de', sum(1 for v in R.values() if isinstance(v, dict)), 'passaram')
