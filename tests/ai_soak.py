"""Teste de partidas prolongadas da IA (sem renderização): roda partidas completas em várias dificuldades e mede
duração dos rounds, rounds por tempo esgotado, bots presos, erros e equilíbrio. Uso: python3 tests/ai_soak.py"""
import os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
h = socketserver.TCPServer(('127.0.0.1', 8770), functools.partial(Q, directory=ROOT)); threading.Thread(target=h.serve_forever, daemon=True).start()
out, errs = [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8770/index.html'); pg.wait_for_selector('#menu.show', timeout=120000)
    for (ea, ed) in [(1, 7), (3, 3), (7, 7), (5, 2)]:
        r = pg.evaluate('''([da, dd]) => { const g = window.__TS; g.externalStepping = true;
          // partida só de bots: o "jogador" fica fora do mapa (espectador) para medir a IA pura
          g.startMatch({ team: 'atk', mode: 'bomb', economy: 'comp', allies: 5, enemies: 5, diffAlly: da, diffEnemy: dd, roundsToWin: 5, roundTime: 115, mixed: false, friendlyFire: false });
          const kinds = { explode: 0, defuse: 0, plant: 0, nades: 0, buys: 0 }; g.rounds.on('bombPlanted', () => kinds.plant++);
          const thr = g.grenades.throw.bind(g.grenades); g.grenades.throw = (...a) => { kinds.nades++; return thr(...a); };
          const rounds = []; let start = g.time, stuckMax = 0, oob = 0;
          g.rounds.on('roundEnd', (e) => { rounds.push({ w: e.winner, reason: e.reason, len: +(g.time - start).toFixed(1) }); if (e.kind) kinds[e.kind]++; });
          g.rounds.on('roundStart', () => { start = g.time; });
          g.rounds.on('roundPrepare', () => { const p = g.player; if (p.hasBomb) { g.bomb.reset(); const t = g.bots.find(b => b.team === 'atk'); if (t) g.bomb.assign(t); } p.hasBomb = false; p.alive = false; p.x = 44; p.z = 27; kinds.buys += g.bots.filter(b => b.inventory[1]).length; });
          if (g.player.hasBomb) { g.bomb.reset(); g.bomb.assign(g.bots.find(b => b.team === 'atk')); } g.player.hasBomb = false; g.player.alive = false; g.player.x = 44; g.player.z = 27;
          let steps = 0;
          while (g.running && steps < 60 * 60 * 25) { g.update(1 / 60); g.input.endFrame(); steps++;
            if (steps % 30 === 0) for (const b of g.bots) { if (b.alive) { stuckMax = Math.max(stuckMax, b.stuckT); if (Math.abs(b.x) > 45 || Math.abs(b.z) > 29) oob++; } } }
          const kd = g.bots.map(b => [b.team, b.kills, b.deaths]);
          const atkK = kd.filter(x => x[0] === 'atk').reduce((s, x) => s + x[1], 0), defK = kd.filter(x => x[0] === 'def').reduce((s, x) => s + x[1], 0);
          return { diffs: `atk ${da} x def ${dd}`, finished: !g.running, score: g.rounds.score, rounds: rounds.length,
            timeouts: rounds.filter(r => r.reason === 'Tempo esgotado').length, avgRoundSec: +(rounds.reduce((s, r) => s + r.len, 0) / Math.max(1, rounds.length)).toFixed(1),
            killsAtk: atkK, killsDef: defK, stuckMax, outOfBounds: oob, simMinutes: +(steps / 3600).toFixed(1), reasons: [...new Set(rounds.map(r => r.reason))], ...kinds }; }''', [ea, ed])
        out.append(r)
    b.close()
h.shutdown()
print(json.dumps({'results': out, 'errors': errs[:10]}, indent=1, ensure_ascii=False))
