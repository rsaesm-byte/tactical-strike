// "Minhas vozes": áudios do próprio jogador (gravados no microfone ou enviados) que tocam em momentos do jogo.
// Ficam salvos só neste aparelho (IndexedDB). Vários áudios no mesmo momento = o jogo sorteia um.
export const VOICE_EVENTS = [
  { id: 'kill', name: 'Matar alguém', icon: '💀' },
  { id: 'headshot', name: 'Headshot', icon: '🎯' },
  { id: 'knife', name: 'Matar na faca / execução', icon: '🔪' },
  { id: 'multi', name: 'Matar 2+ seguidos (até 4 s)', icon: '🔥' },
  { id: 'death', name: 'Morrer', icon: '☠' },
  { id: 'plant', name: 'Plantar a bomba', icon: '💣' },
  { id: 'defuse', name: 'Desarmar a bomba', icon: '✂' },
  { id: 'roundWin', name: 'Ganhar o round', icon: '🏆' },
  { id: 'roundLose', name: 'Perder o round', icon: '😩' },
  { id: 'matchWin', name: 'Ganhar a partida', icon: '👑' },
];

const DB = 'tactical-strike-voices', STORE = 'clips';
function openDb() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in globalThis)) { rej(new Error('sem IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = async (mode, fn) => { const db = await openDb(); return new Promise((res, rej) => { const t = db.transaction(STORE, mode), st = t.objectStore(STORE), out = fn(st); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); };

export class VoicePack {
  constructor(settings) { this.settings = settings; this.clips = []; this.urls = new Map(); this.lastAt = 0; this.ready = this.load().catch(() => {}); }

  async load() { this.clips = (await tx('readonly', (s) => s.getAll())) || []; }
  list(event) { return this.clips.filter((c) => c.event === event); }
  async add(event, blob, name) {
    if (blob.size > 2.5e6) throw new Error('Áudio muito grande (máx. 2,5 MB, uns 20 s)');
    await tx('readwrite', (s) => s.add({ event, blob, name: name || 'Gravação', at: Date.now() })); await this.load();
  }
  async remove(id) { await tx('readwrite', (s) => s.delete(id)); const u = this.urls.get(id); if (u) URL.revokeObjectURL(u); this.urls.delete(id); await this.load(); }
  url(c) { if (!this.urls.has(c.id)) this.urls.set(c.id, URL.createObjectURL(c.blob)); return this.urls.get(c.id); }

  // toca um áudio do momento (sorteado). Não sobrepõe: espera o anterior terminar, exceto momentos mais importantes.
  play(event, { force = false } = {}) {
    const d = this.settings.data; if (d.myVoices === false) return false;
    const list = this.list(event); if (!list.length) return false;
    const now = performance.now(); if (!force && this.playing && now - this.lastAt < 1200) return false;
    let c = list[(Math.random() * list.length) | 0]; if (list.length > 1 && c.id === this.lastId) c = list.find((x) => x.id !== this.lastId);
    this.stop();
    const a = new Audio(this.url(c)); a.volume = Math.max(0, Math.min(1, (d.volVoices ?? 1) * (d.volMaster ?? 1)));
    this.playing = a; this.lastAt = now; this.lastId = c.id; a.onended = () => { if (this.playing === a) this.playing = null; };
    a.play().catch(() => {}); return true;
  }
  preview(c) { this.stop(); const a = new Audio(this.url(c)); a.volume = Math.max(0, Math.min(1, (this.settings.data.volVoices ?? 1))); this.playing = a; a.play().catch(() => {}); }
  stop() { if (this.playing) { try { this.playing.pause(); } catch { /* ok */ } this.playing = null; } }
}

// gravador do microfone (MediaRecorder): até 8 s, devolve um Blob
export async function recordVoice(onTick, maxSec = 8) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
  const mimeType = types.find((t) => globalThis.MediaRecorder?.isTypeSupported?.(t));
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((res) => { rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); res(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })); }; });
  rec.start(); const t0 = performance.now();
  const iv = setInterval(() => { const s = (performance.now() - t0) / 1000; onTick?.(s); if (s >= maxSec && rec.state === 'recording') rec.stop(); }, 100);
  return { stop: () => { if (rec.state === 'recording') rec.stop(); }, done: done.finally(() => clearInterval(iv)) };
}
