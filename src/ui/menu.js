// Menus: painéis do menu principal, configurações (aplicadas e salvas na hora), editor de mira,
// remapeamento de teclas, estatísticas com gráfico e tela de fim de partida.
import { DIFFICULTIES, WEAPONS, KNIVES } from '../core/config.js';
import { DEFAULT_BINDINGS } from '../player/input.js';

const $ = (id) => document.getElementById(id);
const ACTION_LABELS = { forward: 'Frente', back: 'Trás', left: 'Esquerda', right: 'Direita', jump: 'Pular', crouch: 'Agachar', walk: 'Andar em silêncio',
  reload: 'Recarregar', inspect: 'Inspecionar', buy: 'Menu de compra', slot4: 'Granadas', use: 'Plantar / desarmar / pegar', drop: 'Soltar arma', slot1: 'Pistola', slot2: 'Arma principal', slot3: 'Faca', slot5: 'Facas de arremesso', last: 'Última arma', score: 'Placar' };

export class Menu {
  constructor({ settings, stats, audio, onStart, onSettingsChange, onMapPreview }) {
    this.onMapPreview = onMapPreview;
    Object.assign(this, { settings, stats, audio, onStart, onSettingsChange });
    this.bindNav(); this.bindPlay(); this.bindSettings(); this.bindStats();
    document.querySelectorAll('button').forEach((b) => { b.addEventListener('mouseenter', () => this.audio.ui('hover')); b.addEventListener('click', () => this.audio.ui('click')); });
  }

  show(v) { $('menu').classList.toggle('show', v); if (v) { this.open(this.current || 'play'); this.renderProfile(); } }

  bindNav() {
    document.querySelectorAll('#menu-nav button').forEach((b) => b.addEventListener('click', () => this.open(b.dataset.panel)));
  }

  open(id) {
    this.current = id;
    document.querySelectorAll('#menu-nav button').forEach((b) => b.classList.toggle('on', b.dataset.panel === id));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('show', p.id === 'panel-' + id));
    if (id === 'stats') this.renderStats();
    if (id === 'settings') this.refreshSettings();
  }

  bindPlay() {
    for (const sel of ['m-diff-enemy', 'm-diff-ally']) $(sel).innerHTML = DIFFICULTIES.map((d) => `<option value="${d.level}">${d.level} · ${d.name}</option>`).join('');
    $('m-knife').innerHTML = Object.values(KNIVES).map((k) => `<option value="${k.id}">${k.name}</option>`).join('');
    $('m-knife').value = this.settings.data.knifeSkin || 'tactical';
    $('m-knife').addEventListener('change', () => this.settings.set('knifeSkin', $('m-knife').value));
    const last = this.settings.data.lastMatch || {};
    $('m-diff-enemy').value = last.diffEnemy || 3; $('m-diff-ally').value = last.diffAlly || 3;
    if (last.team) $('m-team').value = last.team; if (last.allies !== undefined) $('m-allies').value = last.allies; if (last.enemies) $('m-enemies').value = last.enemies;
    if (last.roundsToWin) $('m-rounds').value = last.roundsToWin; if (last.roundTime) $('m-time').value = last.roundTime;
    if (last.map) $('m-map').value = last.map;
    const mapName = () => { $('m-map-name').textContent = $('m-map').selectedOptions[0].textContent; };
    mapName(); $('m-map').addEventListener('change', () => { mapName(); this.onMapPreview?.($('m-map').value); }); // mostra o mapa no fundo do menu
    if (last.mode) $('m-mode').value = last.mode;
    // treino: mapa pequeno próprio, sem aliados; só escolhe quantos alvos e a dificuldade não importa
    const syncMode = () => { const tr = $('m-mode').value === 'train'; for (const id of ['m-map', 'm-team', 'm-eco', 'm-allies', 'm-rounds', 'm-time', 'm-ff']) { const el = $(id); if (el) { el.disabled = tr; el.closest('label')?.classList.toggle('dim', tr); } }
      $('m-map-sub').textContent = tr ? 'alvos móveis que não atiram, dinheiro e munição infinitos' : 'bombsites A e B';
      if (tr) $('m-map-name').textContent = 'Campo de Treino'; else $('m-map-name').textContent = $('m-map').selectedOptions[0].textContent; };
    $('m-mode').addEventListener('change', syncMode); syncMode(); if (last.economy) $('m-eco').value = last.economy; $('m-mixed').checked = !!last.mixed; $('m-ff').checked = !!last.friendlyFire;
    document.querySelectorAll('#panel-play input[type=range]').forEach((r) => { const o = r.nextElementSibling; const upd = () => { o.textContent = r.value; }; r.addEventListener('input', upd); upd(); });
    $('btn-start').addEventListener('click', () => {
      const cfg = {
        map: $('m-map').value, team: $('m-team').value, mode: $('m-mode').value, economy: $('m-eco').value, allies: +$('m-allies').value, enemies: +$('m-enemies').value,
        diffEnemy: +$('m-diff-enemy').value, diffAlly: +$('m-diff-ally').value, roundsToWin: +$('m-rounds').value, roundTime: +$('m-time').value,
        mixed: $('m-mixed').checked, friendlyFire: $('m-ff').checked,
      };
      this.settings.set('lastMatch', cfg);
      this.onStart(cfg);
    });
  }

  bindSettings() {
    document.querySelectorAll('#panel-settings .tabs button').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('#panel-settings .tabs button').forEach((x) => x.classList.toggle('on', x === b));
      document.querySelectorAll('#panel-settings .tab').forEach((t) => t.classList.toggle('show', t.id === b.dataset.tab));
    }));
    document.querySelectorAll('[data-set]').forEach((el) => {
      const ev = el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color' ? 'change' : 'input';
      el.addEventListener(ev, () => {
        const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
        this.settings.set(el.dataset.set, v);
        if (el.nextElementSibling?.tagName === 'OUTPUT') el.nextElementSibling.textContent = fmt(v);
        if (el.type === 'color') el.addEventListener('input', () => {}, { once: true });
        this.drawCrossPreview(); this.onSettingsChange?.(el.dataset.set);
      });
      if (el.type === 'color') el.addEventListener('input', () => { this.settings.set(el.dataset.set, el.value); this.drawCrossPreview(); });
    });
    $('btn-reset-settings').addEventListener('click', () => { this.settings.reset(); this.refreshSettings(); this.onSettingsChange?.('all'); });
    this.renderKeys();
  }

  refreshSettings() {
    document.querySelectorAll('[data-set]').forEach((el) => {
      const v = el.dataset.set.split('.').reduce((o, k) => o?.[k], this.settings.data);
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
      if (el.nextElementSibling?.tagName === 'OUTPUT') el.nextElementSibling.textContent = fmt(v);
    });
    this.drawCrossPreview(); this.renderKeys();
  }

  drawCrossPreview() {
    const c = $('cross-preview').getContext('2d'), cs = this.settings.data.crosshair;
    c.clearRect(0, 0, 160, 160);
    const g = cs.gap + (cs.dynamic ? 3 : 0), L = cs.size, T = cs.thickness, cx = 80, cy = 80;
    const bars = [[cx - g - L, cy - T / 2, L, T], [cx + g, cy - T / 2, L, T], [cx - T / 2, cy - g - L, T, L], [cx - T / 2, cy + g, T, L]];
    if (cs.dot) bars.push([cx - T / 2, cy - T / 2, T, T]);
    if (cs.outline) { c.fillStyle = '#000'; for (const [x, y, w, h] of bars) c.fillRect(x - 1, y - 1, w + 2, h + 2); }
    c.fillStyle = cs.color; for (const [x, y, w, h] of bars) c.fillRect(x, y, w, h);
  }

  renderKeys() {
    const list = $('keys-list'), b = this.settings.data.bindings;
    list.innerHTML = Object.entries(ACTION_LABELS).map(([k, label]) => `<div class="keyrow"><span>${label}</span><button data-bind="${k}">${keyName(b[k] || DEFAULT_BINDINGS[k])}</button></div>`).join('');
    list.querySelectorAll('[data-bind]').forEach((btn) => btn.addEventListener('click', () => {
      btn.classList.add('wait'); btn.textContent = '…';
      const h = (e) => {
        e.preventDefault(); removeEventListener('keydown', h, true);
        if (e.code !== 'Escape') { this.settings.data.bindings[btn.dataset.bind] = e.code; this.settings.save(); this.onSettingsChange?.('bindings'); }
        this.renderKeys();
      };
      addEventListener('keydown', h, true);
    }));
  }

  bindStats() {
    const b = $('btn-reset-stats'); let armed = false, t;
    b.addEventListener('click', () => {
      if (!armed) { armed = true; b.textContent = 'Clique de novo para confirmar'; t = setTimeout(() => { armed = false; b.textContent = 'Zerar estatísticas'; }, 3000); return; }
      clearTimeout(t); armed = false; b.textContent = 'Zerar estatísticas'; this.stats.reset(); this.renderStats(); this.renderProfile();
    });
  }

  renderProfile() {
    const d = this.stats.data, kd = d.deaths ? (d.kills / d.deaths).toFixed(2) : d.kills;
    const level = 1 + Math.floor(Math.sqrt((d.kills * 10 + d.wins * 50 + d.roundsWon * 5) / 50));
    $('profile-line').innerHTML = `Nível ${level} · ${d.matches} partidas · ${d.wins} vitórias · K/D ${kd}`;
  }

  renderStats() {
    const d = this.stats.data;
    const kd = d.deaths ? (d.kills / d.deaths).toFixed(2) : String(d.kills);
    const acc = d.shots ? Math.round(d.hits / d.shots * 100) + '%' : '—';
    const hs = d.kills ? Math.round(d.headshots / Math.max(1, d.hits) * 100) + '%' : '—';
    const mins = Math.round(d.playTime / 60);
    const cards = [['Partidas', d.matches], ['Vitórias', d.wins], ['Derrotas', d.losses], ['Taxa de vitória', d.matches ? Math.round(d.wins / d.matches * 100) + '%' : '—'],
      ['Eliminações', d.kills], ['Mortes', d.deaths], ['Assistências', d.assists], ['K/D', kd], ['Precisão', acc], ['Acertos na cabeça', hs],
      ['Melhor partida', d.bestKillsInMatch + ' elim.'], ['Melhor sequência', d.bestWinStreak], ['Tempo de jogo', mins + ' min'], ['Rounds vencidos', `${d.roundsWon}/${d.rounds}`]];
    $('stats-cards').innerHTML = cards.map(([k, v]) => `<div class="card"><b>${v}</b><small>${k}</small></div>`).join('');
    const rows = Object.entries(d.weapons).sort((a, b) => b[1].kills - a[1].kills);
    $('stats-weapons').innerHTML = '<tr><th>Arma</th><th>Elim.</th><th>Disparos</th><th>Acertos</th><th>Precisão</th><th>Cabeça</th></tr>' +
      (rows.length ? rows.map(([id, w]) => `<tr><td>${WEAPONS[id]?.name || id}</td><td>${w.kills}</td><td>${w.shots}</td><td>${w.hits}</td><td>${w.shots ? Math.round(w.hits / w.shots * 100) + '%' : '—'}</td><td>${w.headshots}</td></tr>`).join('') : '<tr><td colspan="6" class="muted">Jogue uma partida para ver dados.</td></tr>');
    // gráfico de barras: eliminações nas últimas partidas (verde = vitória)
    const cv = $('stats-chart'), c = cv.getContext('2d'), H = cv.height, W = cv.width;
    c.clearRect(0, 0, W, H);
    const hist = [...d.history].reverse().slice(-20);
    if (!hist.length) { c.fillStyle = '#777'; c.font = '13px sans-serif'; c.fillText('Sem partidas registradas ainda.', 14, H / 2); return; }
    const max = Math.max(5, ...hist.map((h) => h.kills)), bw = W / 20;
    hist.forEach((h, i) => {
      const bh = (h.kills / max) * (H - 30);
      c.fillStyle = h.won ? '#5cd68a' : '#e0503a'; c.fillRect(i * bw + 4, H - 18 - bh, bw - 8, bh);
      c.fillStyle = '#aaa'; c.font = '10px monospace'; c.fillText(h.kills, i * bw + 6, H - 22 - bh); c.fillText(h.score, i * bw + 2, H - 4);
    });
  }

  showMatchEnd({ won, score, actors, team }) {
    $('end-title').textContent = won ? 'Vitória' : 'Derrota'; $('end-title').className = won ? 'win' : 'lose';
    $('end-score').innerHTML = `<span style="color:#e9a24c">${score.atk}</span> : <span style="color:#66a6ee">${score.def}</span> <small style="font-size:14px;color:#888">(você: ${team === 'atk' ? 'Terroristas' : 'Contra-Terroristas'})</small>`;
    const sorted = [...actors].sort((a, b) => b.score - a.score);
    $('end-board').innerHTML = `<table><tr><th>Jogador</th><th>Equipe</th><th>E</th><th>M</th><th>A</th><th>Pts</th></tr>${sorted.map((a) =>
      `<tr style="${a.isBot ? '' : 'color:#e0a63a'}"><td>${a.name}${a.isBot ? ` <small style="color:#777">${a.diff.name}</small>` : ''}</td><td>${a.team === 'atk' ? 'TR' : 'CT'}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.assists}</td><td>${a.score}</td></tr>`).join('')}</table>`;
    $('match-end').classList.add('show');
  }
}

function fmt(v) { return typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(2)) : v; }
function keyName(code) { return (code || '').replace('Key', '').replace('Digit', '').replace('Left', ' Esq').replace('Right', ' Dir').replace('Control', 'Ctrl').replace('Space', 'Espaço'); }
