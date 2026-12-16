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
    pg.click('[data-panel=play]'); pg.select_option('#m-eco', 'infinite'); pg.select_option('#m-mode', 'bomb'); pg.select_option('#m-rounds', '3')
    pg.eval_on_selector('#m-allies', 'e => { e.value = 0; e.dispatchEvent(new Event("input")); }')
    pg.eval_on_selector('#m-enemies', 'e => { e.value = 1; e.dispatchEvent(new Event("input")); }')
    pg.click('#btn-start'); pg.wait_for_timeout(300)
    pg.evaluate('window.__TS.externalStepping = true; window.__TS.bots[0].update = () => {}; window.__TS.debugStep(20); window.__TS.playerBuy("sniper"); window.__TS.debugStep(300)')
    r = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input, out = {};
      out.primary = p.weapon.def.id;
      i.mouse.rightPressed = true; g.debugStep(1); g.debugStep(30); out.scoped = p.scoped; out.fovScoped = g.camera.fov;
      i.mouse.rightPressed = true; g.debugStep(1); g.debugStep(30); out.fovZoom2 = Math.round(g.camera.fov);
      i.mouse.rightPressed = true; g.debugStep(1); g.debugStep(30); out.fovUnscoped = Math.round(g.camera.fov);
      i.pressed.add('Digit1'); g.debugStep(1); out.afterSlot2 = p.weapon.def.id;
      i.pressed.add('KeyQ'); g.debugStep(1); out.afterQ = p.weapon.def.id;
      i.pressed.add('Digit1'); g.debugStep(60);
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
    check('sniper_zoom_duplo_botao_direito', r['scoped'] and r['fovScoped'] < 30 and r['fovZoom2'] < 12 and r['fovUnscoped'] > 60, {k: r[k] for k in ('fovScoped', 'fovZoom2', 'fovUnscoped')})
    check('troca_de_armas_1pistola_Q_3faca', r['afterSlot2'] == 'pistol' and r['afterQ'] == 'sniper' and r['knife'] == 'knife')
    check('disparo_consome_municao_e_recarga', r['pistolMag'] == 11 and r['reloading'] and r['pistolMagAfter'] == 12 and r['pistolRes'] == 47, {k: r[k] for k in ('pistolMag', 'pistolMagAfter', 'pistolRes')})
    check('agachar_reduz_altura', r['crouchH'] < 1.3 and r['standH'] > 1.75, [r['crouchH'], r['standH']])
    check('pulo_e_aterrissagem', r['jumpY'] > 0.5 and r['landY'] < 0.05, [r['jumpY'], r['landY']])
    check('movimento_w', r['walked'] > 3, r['walked'])
    check('faca_elimina_bot', r['knifeKilled'] and r['kills'] == 1, {k: r[k] for k in ('swings', 'phase', 'playerAlive', 'enemyHp')})
    pg.evaluate('window.__TS.render(true)'); pg.screenshot(path=f'{OUT}/f_knife.png')
    # --- compra, granadas, bomba, headshot e minimapa (nova partida 1v1 contra CT, modo bomba) ---
    pg.evaluate('''() => { const g = window.__TS; g.startMatch({ team: 'atk', mode: 'bomb', economy: 'infinite', allies: 0, enemies: 1, diffEnemy: 3, diffAlly: 3, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false });
        g.bots[0].update = () => {}; g.debugStep(10); }''')
    bm = pg.evaluate('''() => { const g = window.__TS, i = g.input, p = g.player; i.pressed.add('KeyB'); g.debugStep(1); const open = g.buyOpen && getComputedStyle(document.getElementById('buy-menu')).display !== 'none';
        const m0 = p.money; g.playerBuy('k47'); g.playerBuy('he'); g.playerBuy('smoke'); g.playerBuy('flash'); g.playerBuy('vestHelmet');
        const items = document.querySelectorAll('#bm-items [data-item]').length; i.pressed.add('KeyB'); g.debugStep(1);
        return { open, closed: !g.buyOpen, spent: m0 - p.money, primary: p.inventory[1]?.def.id, nades: p.grenades.slice(), armor: p.armor, helmet: p.helmet, items }; }''')
    check('menu_de_compra_B', bm['open'] and bm['closed'] and bm['primary'] == 'k47' and bm['spent'] == 2700 + 300 + 300 + 200 + 1000 and bm['armor'] == 100 and bm['helmet'], bm)
    pg.evaluate('window.__TS.debugStep(300)')
    he = pg.evaluate('''() => { const g = window.__TS, p = g.player, e = g.bots[0], i = g.input;
        p.x = -20; p.z = 0; p.yaw = -Math.PI / 2; p.pitch = -0.1; e.x = -16.5; e.z = 0; e.armor = 0; e.health = 100; g.debugStep(2);
        p.grenadeIdx = p.grenades.indexOf('he'); p.refreshGrenadeSlot(); p.slot = 4; p.inventory[4].equipping = 0; p.showWeapon();
        i.mouse.right = true; g.debugStep(10); i.mouse.right = false; g.debugStep(150);
        return { hp: e.health, alive: e.alive, nadesLeft: p.grenades.length }; }''')
    check('granada_HE_causa_dano', he['hp'] < 100 or not he['alive'], he)
    sm = pg.evaluate('''() => { const g = window.__TS, p = g.player, e = g.bots[0]; e.alive = true; e.health = 100; e.x = 30; e.z = 0;
        p.x = -20; p.z = 0; p.yaw = -Math.PI / 2; p.pitch = -0.25; p.grenades.push('smoke'); p.grenadeIdx = p.grenades.indexOf('smoke'); p.refreshGrenadeSlot(); p.slot = 4;
        g.throwGrenade(p, true); g.debugStep(300);
        const s = g.grenades.smokes[0]; if (!s) return { smoke: false };
        return { smoke: true, blocks: g.smokeBlocks(s.x - 8, 1.6, s.z, s.x + 8, 1.6, s.z), clear: g.smokeBlocks(s.x - 8, 1.6, s.z + 12, s.x + 8, 1.6, s.z + 12), r: +s.r.toFixed(2) }; }''')
    pg.evaluate('window.__TS.render(true)'); pg.screenshot(path=f'{OUT}/f_smoke.png')
    check('fumaca_bloqueia_visao', sm.get('smoke') and sm['blocks'] and not sm['clear'], sm)
    fl = pg.evaluate('''() => { const g = window.__TS, e = g.bots[0]; e.x = 10; e.z = 14; e.yaw = Math.PI / 2; e.pitch = 0; e.blindT = 0;
        g.grenades.throw(g.player, 'flash', 6, 1.5, 14, 0, 0.1, 0, 1); g.debugStep(110); return { blind: +(e.blindT || 0).toFixed(2), isBlind: g.isBlinded(e) }; }''')
    check('flash_cega_bot_olhando', fl['blind'] > 1 and fl['isBlind'], fl)
    bomb = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input; g.grenades.reset(); g.debugStep(1);
        if (!p.hasBomb) { g.bomb.assign(p); } const site = g.mapDef.sites[0]; p.x = site.x; p.z = site.z; p.y = 0;
        i.down.add('KeyE'); g.debugStep(60); const mid = document.getElementById('progress').style.display; g.debugStep(160); i.down.delete('KeyE');
        const planted = g.rounds.bombPlanted; const e = g.bots[0]; e.alive = true; e.health = 100; e.x = site.x + 0.5; e.z = site.z; e.hasKit = true;
        e.acting = true; e.state = 'defuse'; for (let n = 0; n < 400 && g.rounds.phase === 'live'; n++) g.debugStep(1);
        return { planted, progressShown: mid === 'block', phase: g.rounds.phase, winner: g.rounds.lastWinner, reason: g.rounds.lastReason }; }''')
    check('bomba_plantar_e_desarmar', bomb['planted'] and bomb['progressShown'] and bomb['winner'] == 'def' and bomb['reason'] == 'Bomba desarmada', bomb)
    hs = pg.evaluate('''() => { const g = window.__TS; g.debugStep(400); const e = g.bots.find((b) => b.alive) || g.bots[0]; e.alive = true; e.health = 100;
        g.handleKill(e, g.player, g.WEAPONS.k47, true, { x: 1, y: 0, z: 0 }); return { toon: getComputedStyle(document.getElementById('toon')).display !== 'none' }; }''')
    pg.wait_for_timeout(250); pg.screenshot(path=f'{OUT}/f_headshot_toon.png')
    check('headshot_cartoon', hs['toon'], hs)
    mm = pg.evaluate('''() => { const g = window.__TS; const e = g.bots[0]; e.alive = true; g.emitSound(e, 55, 'shot'); return { pings: g.minimapPings.length, shot: g.lastShotAt.has(e) }; }''')
    check('minimapa_mostra_quem_atira', mm['pings'] > 0 and mm['shot'], mm)
    # --- teclas 1-5, facas escolhíveis, facas de arremesso, arco, besta, lança-granadas, cabeça explodindo ---
    pg.evaluate('''() => { const g = window.__TS; g.startMatch({ team: 'atk', mode: 'elim', economy: 'infinite', allies: 0, enemies: 1, diffEnemy: 3, diffAlly: 3, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false });
        g.bots[0].update = () => {}; g.debugStep(10); }''')
    nw = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input, e = g.bots[0], out = {};
        g.playerBuy('k47'); g.playerBuy('tknife'); g.playerBuy('tknife'); g.playerBuy('knife:karambit'); out.skin = p.inventory[3].def.skin; out.tk = p.throwKnives;
        g.debugStep(30);
        const key = (k) => { i.pressed.add(k); g.debugStep(40); return p.weapon.def.id; };
        out.k1 = key('Digit1'); out.k2 = key('Digit2'); out.k3 = key('Digit3'); out.k5 = key('Digit5');
        g.debugStep(300);
        const live = () => { for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1); };
        const place = (d) => { live(); p.x = -20; p.z = 0; p.y = 0; p.yaw = -Math.PI / 2; p.pitch = 0; e.alive = true; e.health = 100; e.armor = 0; e.helmet = false; e.x = -20 + d; e.z = 0; e.y = 0; e.model.reset(); g.debugStep(2); };
        const aimAt = (h) => { p.pitch = Math.atan2(e.y + h - p.eyeY, Math.hypot(e.x - p.x, e.z - p.z)); };
        const click = () => { i.mouse.left = true; i.mouse.leftPressed = true; g.debugStep(1); i.mouse.left = false; g.debugStep(1); };
        // faca de arremesso na cabeça a 6 m
        place(6); i.pressed.add('Digit5'); g.debugStep(40); aimAt(1.62); const k0 = p.throwKnives; click(); g.debugStep(60);
        out.tkHit = !e.alive || e.health < 100; out.tkUsed = k0 - p.throwKnives; out.headless = !e.model.head.visible;
        // recuperar a faca caída
        const st = g.tknives.stuck[0]; if (st) { p.x = st.x; p.z = st.z; g.debugStep(40); } out.tkBack = p.throwKnives;
        // arco: puxar 1 s e soltar a 15 m no peito
        live(); g.playerBuy('bow'); g.debugStep(10); out.w_bow = p.inventory[1]?.def.id; i.pressed.add('Digit2'); g.debugStep(60); out.bow = p.weapon.def.id;
        place(15); e.health = 400; aimAt(1.3); i.mouse.left = true; i.mouse.leftPressed = true; g.debugStep(70); out.draw = +(p.bowDraw || 0).toFixed(2); i.mouse.left = false; g.debugStep(60);
        out.bowHp = e.health; out.bowStuckOrHit = out.bowHp < 400;
        // besta de repetição: segurar e disparar em sequência
        live(); g.playerBuy('xbow'); g.debugStep(10); out.w_xbow = p.inventory[1]?.def.id; i.pressed.add('Digit2'); g.debugStep(60);
        place(12); e.health = 400; aimAt(1.3); const m0 = p.weapon.mag; i.mouse.left = true; i.mouse.leftPressed = true; g.debugStep(60); i.mouse.left = false; g.debugStep(40);
        out.xbowShots = m0 - p.weapon.mag; out.xbowDmg = 400 - e.health;
        // lança-granadas: explode perto do alvo
        live(); g.playerBuy('gl'); g.debugStep(10); out.w_gl = p.inventory[1]?.def.id; i.pressed.add('Digit2'); g.debugStep(70);
        place(12); aimAt(0.4); click(); g.debugStep(60); out.glHp = e.alive ? e.health : 0;
        return out; }''')
    ex = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input, e = g.bots[0];
        for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1);
        i.pressed.add('Digit3'); g.debugStep(40); e.alive = true; e.health = 100; e.armor = 100; e.helmet = true; e.model.reset();
        e.x = -20; e.z = 0; e.y = 0; e.yaw = Math.PI / 2; p.x = -18.8; p.z = 0; p.y = 0; p.yaw = Math.PI / 2; p.pitch = -0.2; g.debugStep(2);
        const tgt = !!g.backstabTarget(p); i.mouse.left = true; i.mouse.leftPressed = true; g.debugStep(1); i.mouse.left = false;
        const started = !!g.takedown; g.debugStep(40); const artery = e.model.arteryT > 0; g.debugStep(40);
        // de frente não executa
        e.alive = true; e.health = 100; e.model.reset(); e.yaw = -Math.PI / 2; e.x = -20; p.x = -18.8; g.debugStep(2); const front = !!g.backstabTarget(p);
        return { tgt, started, killed: !e.alive || artery, artery, done: !g.takedown, front }; }''')
    check('execucao_pelas_costas', ex['tgt'] and ex['started'] and ex['artery'] and ex['done'] and not ex['front'], ex)
    ad = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input; for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1);
        g.playerBuy('rifle'); g.debugStep(5); i.pressed.add('Digit2'); g.debugStep(60); const w = p.weapon; w.shotsFired = 0;
        const fov0 = g.camera.fov; const s0 = w.currentSpread({ moving: 0, airborne: false, crouching: false, scoped: false });
        i.mouse.right = true; g.debugStep(40); const out = { ads: +p.adsT.toFixed(2), fovDrop: +(fov0 - g.camera.fov).toFixed(1), sight: !!p.models[p.modelKey(w.def)].sight,
          cross: getComputedStyle(document.getElementById('crosshair')).display };
        i.mouse.right = false; g.debugStep(40); out.back = +p.adsT.toFixed(2); return out; }''')
    check('mirar_pela_mira_ADS', ad['ads'] > 0.95 and ad['fovDrop'] > 5 and ad['sight'] and ad['cross'] == 'none' and ad['back'] < 0.05, ad)
    am = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input, e = g.bots[0]; const live = () => { for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1); };
        live(); g.playerBuy('rifle'); g.playerBuy('ammo:fmj'); i.pressed.add('Digit2'); g.debugStep(60);
        g.world.add({ minX: -17.2, minY: 0, minZ: -2, maxX: -16.9, maxY: 3, maxZ: 2, material: 'wood', tag: 'teste' });
        const setup = () => { live(); p.x = -20; p.z = 0; p.y = 0; p.yaw = -Math.PI / 2; p.pitch = Math.atan2(1.3 - p.eyeY, 6); e.alive = true; e.health = 100; e.armor = 0; e.helmet = false; e.x = -14; e.z = 0; e.y = 0; e.model.reset(); p.weapon.shotsFired = 0; p.weapon.cooldown = 0; g.debugStep(3); };
        const shoot = () => { const h0 = e.health; p.weapon.shotsFired = 0; g.fireWeapon(p, true); g.debugStep(1); return h0 - e.health; };
        setup(); const fmj = shoot();
        live(); g.playerBuy('ammo:ap'); setup(); const ap = shoot();
        live(); g.playerBuy('ammo:tracer'); setup(); g.world.boxes = g.world.boxes.filter((b) => b.tag !== 'teste'); g.world.grid.forEach((v, k) => g.world.grid.set(k, v.filter((b) => b.tag !== 'teste')));
        const tr0 = g.effects.tracers.filter((t) => t.active).length; g.fireWeapon(p, true); const tracerOn = g.effects.tracers.some((t) => t.active && t.m.material.color.getHex() === 0xff4a1e);
        live(); g.playerBuy('ammo:inc'); setup(); e.health = 100; const hitInc = shoot(); const hAfter = e.health; g.debugStep(60); const burned = hAfter - e.health;
        return { fmj, ap, tracerOn, hitInc, burned, name: document.getElementById('weapon-name').textContent }; }''')
    check('municao_perfurante_atravessa_parede', am['fmj'] == 0 and am['ap'] > 0, am)
    check('municao_tracante_e_incendiaria', am['tracerOn'] and am['hitInc'] > 0 and am['burned'] > 0, am)
    fu = pg.evaluate('''() => { const g = window.__TS, p = g.player, i = g.input, e = g.bots[0]; for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1);
        g.playerBuy('k47'); i.pressed.add('Digit2'); g.debugStep(60); p.streak = 0; p.furyT = 0; g.debugStep(1);
        const w = p.weapon; w.mag = 5; w.startReload(); const t0 = w.reloadTotal; w.reloading = 0; w.mag = w.def.magSize;
        // matar com a faca -> fúria (nível máximo por 4 s)
        e.alive = true; e.health = 1; g.handleKill(e, p, { ...g.WEAPONS.knife }, false, { x: 0, y: 0, z: 1 }); g.debugStep(2);
        const lvl = p.streakLevel, fury = +p.furyT.toFixed(1); w.mag = 5; w.startReload(); const t1 = w.reloadTotal; w.reloading = 0; w.mag = w.def.magSize;
        w.shotsFired = 1; const k = w.recoilKick();
        g.debugStep(260); const after = p.streakLevel;
        p.health = 100; g.onPlayerHurt(e, 30); g.hud.update(g, 0.016); const blur = document.getElementById('game').style.filter, bloodOp = +document.getElementById('blood-screen').style.opacity;
        return { t0: +t0.toFixed(2), t1: +t1.toFixed(2), lvl, fury, after, blur, bloodOp }; }''')
    check('furia_da_faca_e_recarga_rapida', fu['lvl'] == 5 and fu['fury'] > 3.5 and fu['t1'] < fu['t0'] * 0.6 and 1 <= fu['after'] < 5, fu)
    check('tomar_tiro_sangue_e_embacado', 'blur' in fu['blur'] and fu['bloodOp'] > 0.3, fu)
    rio = pg.evaluate('''() => { const g = window.__TS; const prev = g.mapDef.id;
        g.startMatch({ map: 'rio', team: 'atk', mode: 'bomb', economy: 'comp', allies: 4, enemies: 5, diffAlly: 3, diffEnemy: 3, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false });
        for (let n = 0; n < 400; n++) g.debugStep(1); g.render(true); const r = g.renderer.info.render;
        const paths = ['Bomb A', 'Bomb B'].map((nm) => { const w = g.mapDef.waypoints.find((q) => q.name === nm); return !!g.nav.findPath(-39, -10, w.x, w.z) && !!g.nav.findPath(39, -10, w.x, w.z); });
        const out = { map: g.mapDef.id, calls: r.calls, tris: r.triangles, paths, sites: g.mapDef.sites.length, alive: g.bots.filter((b) => b.alive).length };
        g.startMatch({ map: prev, team: 'atk', mode: 'elim', economy: 'infinite', allies: 0, enemies: 1, diffAlly: 3, diffEnemy: 3, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false }); g.bots[0].update = () => {}; g.debugStep(5);
        out.back = g.mapDef.id; return out; }''')
    check('mapa_rio_carrega_e_navega', rio['map'] == 'rio' and all(rio['paths']) and rio['back'] != 'rio', rio)
    tr = pg.evaluate('''() => { const g = window.__TS; const prev = g.mapDef.id;
        g.startMatch({ mode: 'train', enemies: 5, diffEnemy: 3, diffAlly: 3, team: 'def', economy: 'comp', allies: 3, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false }); const p = g.player;
        for (let n = 0; n < 200; n++) g.debugStep(1); const pos0 = g.bots.map((b) => [b.x, b.z]); let jumps = 0, crouch = 0, shots = 0;
        for (let n = 0; n < 500; n++) { g.debugStep(1); for (const b of g.bots) { if (b.y > 0.3) jumps++; if (b.crouching) crouch++; } }
        const moved = g.bots.filter((b, i) => Math.hypot(b.x - pos0[i][0], b.z - pos0[i][1]) > 1).length;
        const e = g.bots[0]; e.health = 1; e.alive = false; e.model.root.visible = false; for (let n = 0; n < 140; n++) g.debugStep(1);
        const buy = g.canBuyNow(p) && (g.playerBuy('sniper'), p.inventory[1]?.def.id === 'sniper');
        const out = { map: g.mapDef.id, allies: g.bots.filter((b) => b.team === p.team).length, hp: p.health, moved, jumps, crouch, respawn: e.alive, buy, phase: g.rounds.phase };
        g.startMatch({ map: prev, team: 'atk', mode: 'elim', economy: 'infinite', allies: 0, enemies: 1, diffAlly: 3, diffEnemy: 3, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false }); g.bots[0].update = () => {}; g.debugStep(5);
        return out; }''')
    check('modo_treino_alvos_moveis_sem_tiro', tr['map'] == 'treino' and tr['allies'] == 0 and tr['hp'] == 100 and tr['moved'] >= 3 and tr['jumps'] > 0 and tr['crouch'] > 0 and tr['respawn'] and tr['buy'] and tr['phase'] == 'live', tr)
    hs = pg.evaluate('''() => { const g = window.__TS, p = g.player; for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1);
        const e = g.bots[0]; e.update = () => {}; e.alive = true; e.health = 100; e.model.reset(); e.x = -10; e.z = 1.2; e.y = 0; p.x = -20; p.z = 0; p.y = 0; g.playerBuy('k47'); p.switchTo(1); g.debugStep(2);
        const ang = () => { const d = g.aimDir(p), vx = e.x - p.x, vy = e.eyeY - p.eyeY, vz = e.z - p.z, L = Math.hypot(vx, vy, vz); return Math.acos((d.x*vx + d.y*vy + d.z*vz) / L) * 180 / Math.PI; };
        g.settings.data.autoFire = 'off'; p.streak = 0; p.yaw = -Math.PI / 2; p.pitch = 0; for (let n = 0; n < 30; n++) g.debugStep(1); const a0 = ang();
        p.streak = 3; p.yaw = -Math.PI / 2; p.pitch = 0; for (let n = 0; n < 30; n++) g.debugStep(1); const a3 = ang(); p.streak = 0;
        e.health = 100; e.armor = 100; e.helmet = true; p.switchTo(2); p.weapon.equipping = 0; p.weapon.cooldown = 0;
        const vx = e.x - p.x, vz = e.z - p.z, vy = (e.eyeY + 0.03) - p.eyeY; p.yaw = Math.atan2(-vx, -vz); p.pitch = Math.asin(vy / Math.hypot(vx, vy, vz)); p.weapon.shotsFired = 0;
        g.fireWeapon(p, true); for (let n = 0; n < 3; n++) g.debugStep(1); g.settings.data.autoFire = 'auto';
        return { a0: +a0.toFixed(1), a3: +a3.toFixed(1), headKill: !e.alive, melon: typeof g.audio.melonSplat }; }''')
    check('rastreio_de_mira_e_headshot_1_tiro', hs['a0'] > 5 and hs['a3'] < 2 and hs['headKill'] and hs['melon'] == 'function', hs)
    mx = pg.evaluate('''() => { const g = window.__TS, p = g.player; p.streak = 5; for (let n = 0; n < 120; n++) g.debugStep(1); const k5 = g.matrixK, vis = document.getElementById('matrix-fx').style.display;
        p.streak = 0; for (let n = 0; n < 200; n++) g.debugStep(1); return { k5: +k5.toFixed(2), vis, k0: g.matrixK, hidden: document.getElementById('matrix-fx').style.display }; }''')
    check('efeito_matrix_inimigos_lentos', mx['k5'] > 0.45 and mx['vis'] == 'block' and mx['k0'] == 0 and mx['hidden'] == 'none', mx)
    af = pg.evaluate('''() => { const g = window.__TS, p = g.player; for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1);
        const e = g.bots[0]; e.update = () => {}; e.alive = true; e.health = 100; e.armor = 0; e.model.reset(); g.playerBuy('k47'); p.switchTo(1); p.weapon.equipping = 0;
        p.x = -20; p.z = 0; p.y = 0; p.yaw = -Math.PI / 2; e.x = -12; e.z = 0; e.y = 0; p.pitch = Math.atan2(1.3 - p.eyeY, 8); g.debugStep(2);
        g.settings.set('autoFire', 'on'); const m0 = p.weapon.mag; for (let k = 0; k < 40; k++) g.debugStep(1); const fired = m0 - p.weapon.mag, killed = !e.alive || e.health < 100;
        g.settings.set('autoFire', 'off'); for (let n = 0; n < 3000 && g.rounds.phase !== 'live'; n++) g.debugStep(1); e.alive = true; e.health = 100; e.model.reset(); e.x = -12; e.z = 0; p.x = -20; p.z = 0; p.yaw = -Math.PI / 2; p.pitch = Math.atan2(1.3 - p.eyeY, 8); p.weapon.mag = p.weapon.def.magSize; for (let k = 0; k < 40; k++) g.debugStep(1);
        const firedOff = p.weapon.def.magSize - p.weapon.mag; g.settings.set('autoFire', 'auto'); return { fired, killed, firedOff }; }''')
    check('tiro_automatico_liga_e_desliga', af['fired'] > 0 and af['killed'] and af['firedOff'] == 0, af)
    pg.evaluate('window.__TS.render(true)'); pg.screenshot(path=f'{OUT}/f_specials.png')
    check('teclas_1pistola_2principal_3faca_5arremesso', nw['k1'] == 'pistol' and nw['k2'] == 'k47' and nw['k3'] == 'knife' and nw['k5'] == 'tknife', nw)
    check('faca_escolhivel_karambit', nw['skin'] == 'karambit', nw['skin'])
    check('faca_de_arremesso_acerta_e_recupera', nw['tkHit'] and nw['tkUsed'] == 1 and nw['tkBack'] >= nw['tk'] - 1, nw)
    check('headshot_explode_a_cabeca', nw['headless'], nw['headless'])
    check('arco_puxar_e_soltar', nw['bow'] == 'bow' and nw['draw'] > 0.9 and nw['bowStuckOrHit'], {k: nw[k] for k in ('bow', 'draw', 'bowHp')})
    check('besta_de_repeticao_automatica', nw['w_xbow'] == 'xbow' and nw['xbowShots'] >= 3 and nw['xbowDmg'] > 0, {k: nw[k] for k in ('xbowShots', 'xbowDmg')})
    check('lanca_granadas_explode', nw['w_gl'] == 'gl' and nw['glHp'] < 100, nw['glHp'])
    # --- fim de partida e estatísticas ---
    pg.evaluate('''() => { const g = window.__TS; g.startMatch({ team: 'atk', mode: 'elim', economy: 'comp', allies: 0, enemies: 1, diffEnemy: 1, diffAlly: 1, roundsToWin: 3, roundTime: 115, mixed: false, friendlyFire: false }); g.bots[0].update = () => {}; }''')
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
