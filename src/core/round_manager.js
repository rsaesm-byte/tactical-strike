// RoundManager — regras puras de rounds (eliminação). Sem dependência de render: testável em Node.
// Fases: 'freeze' (compra/escolha) -> 'live' -> 'end' -> (próximo round | 'over')

export class RoundManager {
  constructor(opts) {
    this.o = { roundsToWin: 5, freezeTime: 5, roundTime: 115, roundEndDelay: 5, ...opts };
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
      if (alive.atk === 0 && alive.def === 0) return this.endRound('def', 'Eliminação mútua — vantagem dos defensores');
      if (alive.atk === 0) return this.endRound('def', 'Atacantes eliminados');
      if (alive.def === 0) return this.endRound('atk', 'Defensores eliminados');
      if (this.timer <= 0) return this.endRound('def', 'Tempo esgotado');
      return;
    }
    if (this.phase === 'end' && this.timer <= 0) {
      if (this.score.atk >= this.o.roundsToWin || this.score.def >= this.o.roundsToWin) {
        this.phase = 'over';
        this.emit('matchOver', { winner: this.score.atk > this.score.def ? 'atk' : 'def', score: { ...this.score } });
      } else this.nextRound();
    }
  }

  endRound(winner, reason) {
    this.score[winner]++;
    this.lastWinner = winner; this.lastReason = reason;
    this.phase = 'end';
    this.timer = this.o.roundEndDelay;
    this.emit('roundEnd', { winner, reason, score: { ...this.score }, round: this.round });
  }
}
