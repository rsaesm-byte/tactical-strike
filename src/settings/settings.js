// SettingsManager + StatisticsManager — persistência local versionada (localStorage).
// Recebe o storage por injeção para ser testável em Node.
import { DEFAULT_BINDINGS } from '../player/input.js';

export const SETTINGS_VERSION = 1;
export const DEFAULT_SETTINGS = {
  version: SETTINGS_VERSION,
  sensitivity: 1.0, invertY: false, fov: 78,
  headBob: true, cameraShake: true, showFps: false,
  volMaster: 0.8, volWeapons: 0.9, volAmbient: 0.6, volUi: 0.7,
  blood: 'alto',            // desativado | baixo | medio | alto
  graphics: 'alto',         // muito_baixo | baixo | medio | alto | ultra
  crosshair: { color: '#5cff8a', size: 7, gap: 4, thickness: 2, dot: false, outline: true, dynamic: true },
  touchSensitivity: 1.0,
  bindings: { ...DEFAULT_BINDINGS },
  lastPrimary: 'rifle',
  lastBuy: [],
  knifeSkin: 'tactical',
  autoFire: 'auto',         // auto (liga só no celular) | on | off
  buyAutoClose: true,
  aimTrack: true,
  matrix: true,
  myVoices: true, volVoices: 1.0,       // loja em roda fecha sozinha ao comprar arma
  lastMatch: null,
};

export const GRAPHICS_PRESETS = {
  muito_baixo: { pixelRatio: 0.6,  shadows: false, shadowSize: 0,    particles: 0.4, dust: false, maxDecals: 40,  antialias: false, charShadows: false },
  baixo:       { pixelRatio: 0.8,  shadows: true,  shadowSize: 1024, particles: 0.6, dust: false, maxDecals: 80,  antialias: false, charShadows: false },
  medio:       { pixelRatio: 1.0,  shadows: true,  shadowSize: 2048, particles: 0.8, dust: true,  maxDecals: 140, antialias: true, charShadows: true },
  alto:        { pixelRatio: 1.25, shadows: true,  shadowSize: 2048, particles: 1.0, dust: true,  maxDecals: 220, antialias: true, charShadows: true },
  ultra:       { pixelRatio: 2.0,  shadows: true,  shadowSize: 4096, particles: 1.3, dust: true,  maxDecals: 320, antialias: true, charShadows: true },
};

export const BLOOD_LEVELS = { desativado: 0, baixo: 0.35, medio: 0.7, alto: 1.0 };

function deepMerge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(over || {})) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') out[k] = deepMerge(base[k], over[k]);
    else if (k in base || base.__open) out[k] = over[k];
  }
  return out;
}

export class SettingsManager {
  constructor(storage, key = 'ts_settings_v1') {
    this.storage = storage; this.key = key;
    this.data = structuredClone(DEFAULT_SETTINGS);
    this.load();
  }
  load() {
    try {
      const raw = this.storage?.getItem(this.key);
      if (raw) this.data = deepMerge(structuredClone(DEFAULT_SETTINGS), JSON.parse(raw));
    } catch { this.data = structuredClone(DEFAULT_SETTINGS); }
    this.data.version = SETTINGS_VERSION;
    return this.data;
  }
  save() { try { this.storage?.setItem(this.key, JSON.stringify(this.data)); } catch { /* armazenamento indisponível */ } }
  set(path, value) {
    const parts = path.split('.'); let o = this.data;
    while (parts.length > 1) o = o[parts.shift()];
    o[parts[0]] = value; this.save();
  }
  reset() { this.data = structuredClone(DEFAULT_SETTINGS); this.save(); }
  get preset() { return GRAPHICS_PRESETS[this.data.graphics] || GRAPHICS_PRESETS.alto; }
}

export const STATS_VERSION = 1;
const EMPTY_STATS = () => ({
  version: STATS_VERSION, matches: 0, wins: 0, losses: 0, rounds: 0, roundsWon: 0,
  kills: 0, deaths: 0, assists: 0, headshots: 0, shots: 0, hits: 0, playTime: 0,
  bestKillsInMatch: 0, winStreak: 0, bestWinStreak: 0, weapons: {}, byDifficulty: {}, history: [],
});

export class StatisticsManager {
  constructor(storage, key = 'ts_stats_v1') {
    this.storage = storage; this.key = key; this.data = EMPTY_STATS(); this.load();
  }
  load() {
    try {
      const raw = this.storage?.getItem(this.key);
      if (raw) { const p = JSON.parse(raw); if (p.version === STATS_VERSION) this.data = { ...EMPTY_STATS(), ...p }; }
    } catch { this.data = EMPTY_STATS(); }
  }
  save() { try { this.storage?.setItem(this.key, JSON.stringify(this.data)); } catch { /* */ } }
  weapon(id) { return (this.data.weapons[id] ||= { kills: 0, shots: 0, hits: 0, headshots: 0 }); }
  recordShot(wid) { this.data.shots++; this.weapon(wid).shots++; }
  recordHit(wid, head) { this.data.hits++; this.weapon(wid).hits++; if (head) { this.data.headshots++; this.weapon(wid).headshots++; } }
  recordKill(wid) { this.data.kills++; this.weapon(wid).kills++; }
  recordDeath() { this.data.deaths++; }
  recordMatch({ won, kills, deaths, assists, difficulty, rounds, roundsWon, time, score }) {
    const d = this.data;
    d.matches++; won ? d.wins++ : d.losses++;
    d.assists += assists; d.rounds += rounds; d.roundsWon += roundsWon; d.playTime += time;
    d.bestKillsInMatch = Math.max(d.bestKillsInMatch, kills);
    d.winStreak = won ? d.winStreak + 1 : 0; d.bestWinStreak = Math.max(d.bestWinStreak, d.winStreak);
    const bd = (d.byDifficulty[difficulty] ||= { matches: 0, wins: 0 }); bd.matches++; if (won) bd.wins++;
    d.history.unshift({ date: new Date().toISOString(), won, kills, deaths, assists, difficulty, score });
    d.history = d.history.slice(0, 30);
    this.save();
  }
  reset() { this.data = EMPTY_STATS(); this.save(); }
}
