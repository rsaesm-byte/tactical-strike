// RoundManager — regras puras de rounds (eliminação). Sem dependência de render: testável em Node.
// Fases: 'freeze' (compra/escolha) -> 'live' -> 'end' -> (próximo round | 'over')

export class RoundManager {
  constructor(opts) {
    this.o = { roundsToWin: 5, freezeTime: 5, roundTime: 115, roundEndDelay: 5, bomb: false, bombTime: 40, ...opts };
    this.bombPlanted = false; this.bombTimer = 0; this.bombDefused = false;
    this.score = { atk: 0, def: 0 };
    this.round = 0;
    this.phase = 'idle';
    this.timer = 0;
    this.lastWinner = null;
    this.lastReason = '';
    this.listeners = {};
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, data) { for (const fn of this.listeners[ev] || []) fn(data); }

  startMatch() { this.score = { atk: 0, def: 0 }; this.round = 0; this.nextRound(); }

  nextRound() {
    this.round++;
    this.phase = 'freeze';
    this.timer = this.o.freezeTime;
    this.bombPlanted = false; this.bombTimer = 0; this.bombDefused = false;
    this.emit('roundPrepare', { round: this.round });
  }

  // alive: {atk:number, def:number}
  update(dt, alive) {
    if (this.phase === 'idle' || this.phase === 'over') return;
    this.timer -= dt;
    if (this.phase === 'freeze') {
      if (this.timer <= 0) { this.phase = 'live'; this.timer = this.o.roundTime; this.emit('roundStart', { round: this.round }); }
      return;
    }
    if (this.phase === 'live') {
      if (this.bombPlanted) {
        // com a bomba plantada o relógio do round para; vale o tempo da bomba
        this.timer += dt; this.bombTimer -= dt;
        if (this.bombTimer <= 0) return this.endRound('atk', 'A bomba explodiu', 'explode');
        if (alive.def === 0) return this.endRound('atk', 'Contra-Terroristas eliminados');
        return;
      }
      if (alive.atk === 0 && alive.def === 0) return this.endRound('def', 'Eliminação mútua — vantagem dos Contra-Terroristas');
      if (alive.atk === 0) return this.endRound('def', 'Terroristas eliminados');
      if (alive.def === 0) return this.endRound('atk', 'Contra-Terroristas eliminados');
      if (this.timer <= 0) return this.endRound('def', this.o.bomb ? 'Tempo esgotado — bomba não foi plantada' : 'Tempo esgotado');
      return;
    }
    if (this.phase === 'end' && this.timer <= 0) {
      if (this.score.atk >= this.o.roundsToWin || this.score.def >= this.o.roundsToWin) {
        this.phase = 'over';
        this.emit('matchOver', { winner: this.score.atk > this.score.def ? 'atk' : 'def', score: { ...this.score } });
      } else this.nextRound();
    }
  }

  plantBomb() { if (this.phase !== 'live' || this.bombPlanted) return false; this.bombPlanted = true; this.bombTimer = this.o.bombTime; this.emit('bombPlanted', {}); return true; }
  defuseBomb() { if (!this.bombPlanted || this.phase !== 'live') return false; this.bombDefused = true; this.endRound('def', 'Bomba desarmada', 'defuse'); return true; }

  endRound(winner, reason, kind = '') {
    this.score[winner]++;
    this.lastWinner = winner; this.lastReason = reason;
    this.phase = 'end';
    this.timer = this.o.roundEndDelay;
    this.emit('roundEnd', { winner, reason, kind, planted: this.bombPlanted, score: { ...this.score }, round: this.round });
  }
}
