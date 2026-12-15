// Ponto de entrada: monta os serviços, menus, controles de toque e o fluxo menu -> partida -> pausa -> fim.
import { SettingsManager, StatisticsManager } from './settings/settings.js';
import { VoicePack } from './audio/voicepack.js';
import { mountVoicesUI } from './ui/voicesui.js';
import { AudioManager } from './audio/audio.js';
import { Input } from './player/input.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Game } from './core/game.js';
import { VERSION, checkForUpdate, applyUpdate } from './core/updater.js';

const $ = (id) => document.getElementById(id);
const store = (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch { return null; } })();
const settings = new SettingsManager(store);
const stats = new StatisticsManager(store);
const audio = new AudioManager();
const canvas = $('game');
const input = new Input(canvas, settings.data.bindings);
const hud = new Hud();
const game = new Game({ canvas, settings, stats, audio, input, hud });
const voices = game.voices = new VoicePack(settings);
window.__TS = game; // usado pelos testes automatizados

if (input.isTouch) document.body.classList.add('touch');

// áudio só pode iniciar após gesto do usuário
const unlockAudio = () => { audio.init(settings.data); audio.resume(); };
addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio); addEventListener('touchstart', unlockAudio);

let returnToPause = false;
const menu = new Menu({
  settings, stats, audio,
  onStart: (cfg) => startMatch(cfg),
  onMapPreview: (id) => { if (game.mapDef) game.loadMap(id); },
  onSettingsChange: (key) => {
    if (key === 'autoFire') syncAuto();
    if (key === 'bindings' || key === 'all') input.bindings = { ...input.bindings, ...settings.data.bindings };
    game.applyGraphics();
  },
});

function startMatch(cfg) {
  menu.show(false); $('match-end').classList.remove('show'); $('pause').classList.remove('show');
  document.body.classList.add('playing');
  input.enabled = true;
  $('touch').classList.toggle('hidden', !input.isTouch);
  game.startMatch(cfg);
  if (!input.isTouch) { input.requestLock(); if (settings.data.fullscreenLock !== false) lockKeyboard(); }
  else tryFullscreen();
}

function toMenu() {
  game.running = false; game.paused = false; game.menuMode = true; input.enabled = false;
  hud.show(false); $('touch').classList.add('hidden'); $('pause').classList.remove('show'); $('match-end').classList.remove('show');
  document.body.classList.remove('playing');
  if (document.pointerLockElement) document.exitPointerLock();
  menu.show(true); refreshUpdateStatus();
}

let pausedAt = 0;
function pause(v) {
  if (!game.running) return;
  if (!v && performance.now() - pausedAt < 350) return; // ESC libera o lock e dispara keydown: evita alternar duas vezes
  if (v) pausedAt = performance.now();
  game.paused = v; $('pause').classList.toggle('show', v);
  if (v && document.pointerLockElement) document.exitPointerLock();
  if (!v && !input.isTouch) input.requestLock();
}

game.onMatchEnd = (r) => { input.enabled = false; hud.show(false); $('touch').classList.add('hidden'); if (document.pointerLockElement) document.exitPointerLock(); menu.showMatchEnd(r); };

// perder o pointer lock durante a partida (ESC do navegador) = pausa
input.onLockChange = (locked) => { if (!locked && game.running && !game.paused && !input.dragLook && !game.buyOpen && game.player?.alive !== undefined) pause(true); };
addEventListener('keydown', (e) => { if (e.code !== 'Escape' || !game.running) return; if (game.buyOpen) { game.closeBuyMenu(); return; } if (input.dragLook || !document.pointerLockElement) pause(!game.paused); });
addEventListener('visibilitychange', () => { if (document.hidden && game.running) pause(true); });

$('btn-resume').addEventListener('click', () => pause(false));
$('btn-quit').addEventListener('click', toMenu);
$('btn-pause-settings').addEventListener('click', () => { $('pause').classList.remove('show'); returnToPause = true; menu.show(true); menu.open('settings'); addBackButton(); });
$('btn-again').addEventListener('click', () => startMatch(settings.data.lastMatch));
$('btn-end-menu').addEventListener('click', toMenu);

// botão "voltar ao jogo" quando as configurações são abertas pela pausa
function addBackButton() {
  let b = $('btn-back-game');
  if (!b) { b = document.createElement('button'); b.id = 'btn-back-game'; b.className = 'primary'; b.textContent = 'Voltar ao jogo'; $('panel-settings').appendChild(b);
    b.addEventListener('click', () => { menu.show(false); b.remove(); returnToPause = false; pause(false); }); }
}

// controles de toque
input.bindTouchUI($('touch'), {
  jump: () => { game.player && (game.player.touchJump = true); },
  crouch: () => { game.player && (game.player.touchCrouch = !game.player.touchCrouch); },
  reload: () => { game.touchReload = true; },
  scope: () => { game.touchScope = true; },
  switch: () => { game.touchSwitch = true; },
  buy: () => { game.touchBuy = true; },
  score: () => { game.touchScore = !game.touchScore; },
  pause: () => pause(true),
  use: () => { game.touchUse = true; },
  useUp: () => { game.touchUse = false; },
  nade: () => { game.touchNade = true; },
  // liga/desliga o tiro automático direto na tela de jogo
  autofire: () => { const on = !game.autoFireEnabled(); settings.set('autoFire', on ? 'on' : 'off'); syncAuto(); game.hud.message('', on ? 'Tiro automático LIGADO' : 'Tiro automático DESLIGADO', 1.2); },
});
mountVoicesUI(document.getElementById('voice-list'), voices);
function syncAuto() { const b = document.querySelector('.t-auto'); if (b) b.classList.toggle('off', !game.autoFireEnabled()); }
syncAuto();

// Ctrl+W (agachar + andar) fecharia a aba: em tela cheia o Keyboard Lock manda esses atalhos para o jogo.
// Fora da tela cheia o navegador não permite bloquear; aí o aviso de "sair do site?" evita fechar sem querer.
function lockKeyboard() {
  const el = document.documentElement;
  try {
    const p = el.requestFullscreen?.({ navigationUI: 'hide' });
    (p || Promise.resolve()).then(() => navigator.keyboard?.lock?.()).catch(() => {});
  } catch { /* opcional */ }
}
window.addEventListener('beforeunload', (e) => { if (game.running && !game.menuMode) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', (e) => { if (game.running && (e.ctrlKey || e.metaKey) && ['KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyR', 'KeyF'].includes(e.code)) e.preventDefault(); }, true);

function tryFullscreen() { const el = document.documentElement; try { (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el).catch?.(() => {}); screen.orientation?.lock?.('landscape').catch(() => {}); } catch { /* opcional */ } }

// ---------- Atualizar jogo ----------
$('ver').textContent = VERSION;
async function refreshUpdateStatus() {
  const st = $('update-status'), btn = $('btn-update');
  const r = await checkForUpdate();
  if (!r.ok) { st.textContent = `Versão ${VERSION}`; st.className = ''; btn.classList.remove('new'); return; }
  if (r.newer) { st.textContent = `Nova versão ${r.latest} disponível`; st.className = 'new'; btn.classList.add('new'); }
  else { st.textContent = `Versão ${VERSION} · atualizada`; st.className = ''; btn.classList.remove('new'); }
}
async function doUpdate(btn) {
  btn.disabled = true; const st = $('update-status');
  await applyUpdate((n, total) => { const t = `Baixando… ${Math.round(n / total * 100)}%`; btn.textContent = t; st.textContent = t; });
}
$('btn-update').addEventListener('click', (e) => doUpdate(e.currentTarget));
$('btn-update-pause').addEventListener('click', (e) => doUpdate(e.currentTarget));
setInterval(() => { if (!game.running) refreshUpdateStatus(); }, 5 * 60 * 1000);

// carregamento
(async () => {
  try {
    await game.init((p, text) => { $('load-fill').style.width = (p * 100) + '%'; $('load-text').textContent = text; });
    $('loading').classList.remove('show');
    menu.show(true);
    refreshUpdateStatus();
  } catch (err) {
    console.error(err);
    $('load-text').textContent = 'Erro ao iniciar: ' + err.message + ' — verifique se o navegador suporta WebGL.';
  }
})();
