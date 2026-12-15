// Bot — IA tática: percepção (visão + audição + memória), FSM de alto nível escolhida por
// pontuação de utilidade, navegação por A*, mira humana (reação, erro, recuo) e coordenação via blackboard.
// Os bots seguem as mesmas regras do jogador: não veem através de paredes, têm munição finita e erram.
import { Actor } from '../combat/actor.js';
import { PLAYER } from '../core/config.js';

const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export class Bot extends Actor {
  constructor({ name, team, difficulty, personality, personalityId }) {
    super({ name, team, isBot: true });
    this.diff = difficulty; this.pers = personality; this.persId = personalityId;
    this.state = 'idle'; this.stateTime = 0;
    this.path = null; this.pathIdx = 0; this.goal = null; this.repathT = 0;
    this.target = null; this.spot = new Map(); // inimigo -> progresso de detecção (0..1)
    this.memory = null;   // {x,z,y,t,actor}
    this.heard = null;    // {x,z,t}
    this.aimYaw = 0; this.aimPitch = 0; this.aimErrYaw = 0; this.aimErrPitch = 0;
    this.reactionLeft = 0; this.burstLeft = 0; this.burstPause = 0;
    this.strafeDir = 1; this.strafeT = 0;
    this.percT = Math.random() * 0.1; this.decT = Math.random() * 0.3;
    this.stuckT = 0; this.lastPos = { x: 0, z: 0 }; this.progressT = 0;
    this.wantCrouch = false; this.walkQuiet = false;
    this.stepAcc = 0; this.fireHeld = false; this.prevFire = false;
  }

  get aggression() { return Math.max(0, Math.min(1, this.diff.aggression + this.pers.aggression)); }

  onRoundStart(game) {
    this.state = 'advance'; this.stateTime = 0; this.path = null; this.target = null; this.memory = null; this.heard = null; this.spot.clear();
    this.aimYaw = this.yaw; this.aimPitch = 0; this.goal = null;
  }

  // ---------- PERCEPÇÃO ----------
  perceive(game, dt) {
    const d = this.diff, eye = this.eyeY;
    const fov = (d.fov * Math.PI / 180) / 2;
    let best = null, bestScore = -Infinity;
    for (const e of game.actors) {
      if (!e.alive || e.team === this.team) continue;
      const dx = e.x - this.x, dz = e.z - this.z, dist = Math.hypot(dx, dz);
      if (dist > 110) { this.spot.delete(e); continue; }
      const ang = Math.abs(angDiff(this.yaw, Math.atan2(-dx, -dz)));
      const inCone = ang < fov || (dist < 4 && ang < 2.2);
      let visible = false;
      if (inCone && !game.isBlinded?.(this)) {
        // checa cabeça e peito — sem visão através de paredes ou fumaça
        visible = game.world.lineOfSight(this.x, eye, this.z, e.x, e.eyeY, e.z) ||
                  game.world.lineOfSight(this.x, eye, this.z, e.x, e.y + e.height * 0.6, e.z);
        if (visible && game.smokeBlocks?.(this.x, eye, this.z, e.x, e.eyeY, e.z)) visible = false;
      }
      let s = this.spot.get(e) || 0;
      if (visible) {
        // tempo de detecção: reação, distância, periferia, alvo agachado/parado
        const periph = ang > fov * 0.6 ? 1.7 : 1;
        const still = Math.hypot(e.vx, e.vz) < 0.5 ? 1.25 : 1;
        const rate = 1 / Math.max(0.05, d.reaction * periph * still * (0.6 + dist / 60));
        s = Math.min(1.2, s + rate * dt);
      } else s = Math.max(0, s - dt * 0.8);
      this.spot.set(e, s);
      if (visible && s >= 1) {
        const score = -dist - ang * 10 + (e === this.target ? 8 : 0);
        if (score > bestScore) { bestScore = score; best = e; }
        this.memory = { x: e.x, z: e.z, y: e.y, t: game.time, actor: e };
        if (Math.random() < d.coordination) game.blackboard[this.team].report(e, game.time);
      }
    }
    if (best !== this.target) {
      this.target = best;
      if (best) { // nova mira: erro inicial maior, ainda falta "reagir"
        this.reactionLeft = d.reaction * (0.5 + Math.random() * 0.6);
        const e = d.aimError * (1.5 + Math.random());
        this.aimErrYaw = (Math.random() - 0.5) * 2 * e; this.aimErrPitch = (Math.random() - 0.5) * 2 * e * 0.6;
        game.callout?.(this, best);
      }
    }
  }

  hearSound(ev, time) {
    if (!this.alive || ev.team === this.team) return;
    const dist = Math.hypot(ev.x - this.x, ev.z - this.z);
    if (dist > ev.radius * this.diff.hearing) return;
    if (!this.heard || time - this.heard.t > 1 || dist < this.heard.dist) this.heard = { x: ev.x, z: ev.z, t: time, dist, kind: ev.kind };
  }

  // ---------- DECISÃO (utility) ----------
  decide(game) {
    const d = this.diff, now = game.time, w = this.weapon;
    const lowAmmo = w && !w.isMelee && w.mag <= Math.max(1, Math.floor(w.def.magSize * 0.2));
    const memFresh = this.memory && now - this.memory.t < d.memory;
    const hp = this.health;
    const scores = {
      engage: this.target ? 1.0 + this.aggression * 0.4 : 0,
      reload: lowAmmo && !this.target ? 0.9 : (lowAmmo && this.target && w.mag === 0 ? 1.6 : 0),
      cover: this.target && hp < 60 ? (0.5 + (60 - hp) / 60) * this.pers.coverBias * (1 - this.aggression * 0.5) : 0,
      // recuo: só quando ferido e sem vantagem; expira depois de alcançar cobertura
      retreat: hp <= this.pers.retreatHp && (this.target || memFresh) ? (this.state === 'retreat' && this.stateTime > 4 ? 0.2 : this.target ? 0.95 + (this.pers.retreatHp - hp) / 100 : 1.3) : 0,
      hunt: !this.target && memFresh ? 0.7 + this.aggression * 0.5 : 0,
      hold: !this.target && memFresh ? 0.6 + (1 - this.aggression) * 0.5 : 0,
      investigate: !this.target && this.heard && now - this.heard.t < 6 ? 0.55 + this.aggression * 0.2 : 0,
      advance: 0.35,
    };
    // objetivos do modo bomba
    const bomb = game.bomb, bombMode = game.cfg?.mode === 'bomb' && bomb;
    if (bombMode) {
      const urgent = game.rounds.bombPlanted;
      if (this.team === 'atk') {
        if (this.hasBomb) scores.plant = this.target ? 0.4 : 1.25;                 // levar e plantar
        if (bomb.dropped && game.isNearestToBomb?.(this)) scores.getbomb = this.target ? 0.5 : 1.3;
        if (urgent) scores.guard = this.target ? 0.3 : 0.95;                        // proteger a bomba plantada
      } else if (urgent) {
        const dist = Math.hypot(bomb.planted.x - this.x, bomb.planted.z - this.z);
        scores.retake = this.target ? 0.6 : 1.2;                                    // ir até a bomba
        if (dist < 1.4) scores.defuse = this.target ? 0.5 + (game.rounds.bombTimer < (this.hasKit ? 6 : 11) ? 1.2 : 0) : 1.6;
      }
    }
    // informação compartilhada pela equipe
    const intel = game.blackboard[this.team].latest(now, 6);
    if (!this.target && !memFresh && intel) scores.hunt = Math.max(scores.hunt, 0.45 + d.coordination * 0.3);
    // erros de decisão (dificuldades baixas)
    if (Math.random() < d.mistakes) { const keys = Object.keys(scores).filter((k) => scores[k] > 0); scores[keys[(Math.random() * keys.length) | 0]] += 0.5; }
    let best = 'advance', bs = -1;
    for (const [k, v] of Object.entries(scores)) if (v > bs) { bs = v; best = k; }
    if (best !== this.state) { this.state = best; this.stateTime = 0; this.path = null; this.goal = null; }

    switch (this.state) {
      case 'reload': w.startReload() && game.onReload(this); this.setGoalCover(game); break;
      case 'cover': case 'retreat': this.setGoalCover(game, this.state === 'retreat'); if (lowAmmo && w.startReload()) game.onReload(this); break;
      case 'hunt': {
        const m = memFresh ? this.memory : intel;
        if (m) this.setGoal(game, m.x + (Math.random() - 0.5) * 3, m.z + (Math.random() - 0.5) * 3);
        this.walkQuiet = this.aggression < 0.5 && Math.random() < 0.6; break;
      }
      case 'hold': this.goal = null; this.path = null; break;
      case 'investigate': if (this.heard) this.setGoal(game, this.heard.x, this.heard.z); this.walkQuiet = Math.random() < 0.5; break;
      case 'advance': this.setGoal(game, ...game.teamObjective(this)); this.walkQuiet = false; break;
      case 'plant': { const st = game.bombTargetSite(this); this.setGoal(game, st.x + (Math.random() - 0.5) * 2, st.z + (Math.random() - 0.5) * 2); this.walkQuiet = false; break; }
      case 'getbomb': this.setGoal(game, game.bomb.dropped.x, game.bomb.dropped.z); break;
      case 'guard': { const b = game.bomb.planted, a = Math.random() * TAU, r = 3 + Math.random() * 5; const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (game.nav.walkableWorld(x, z)) this.setGoal(game, x, z); this.walkQuiet = true; break; }
      case 'retake': this.setGoal(game, game.bomb.planted.x, game.bomb.planted.z); this.walkQuiet = false; break;
      case 'defuse': this.goal = null; this.path = null; break;
      case 'engage': {
        // pequenos reposicionamentos durante o combate (peek / strafe)
        if (this.target && Math.random() < 0.25 * this.pers.peek) {
          const ang = Math.atan2(this.target.z - this.z, this.target.x - this.x) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
          const r = 1.5 + Math.random() * 2.5;
          if (game.nav.walkableWorld(this.x + Math.cos(ang) * r, this.z + Math.sin(ang) * r)) this.setGoal(game, this.x + Math.cos(ang) * r, this.z + Math.sin(ang) * r);
        }
        break;
      }
    }
    if (!lowAmmo && !this.target && w && w.mag < w.def.magSize * 0.6 && !memFresh) if (w.startReload()) game.onReload(this);
    game.botConsiderGrenade?.(this, memFresh ? this.memory : intel);
  }

  setGoal(game, x, z) {
    if (this.goal && Math.hypot(this.goal[0] - x, this.goal[1] - z) < 1.5 && this.path) return;
    this.goal = [x, z]; this.path = game.nav.findPath(this.x, this.z, x, z); this.pathIdx = 0;
  }

  // procura célula próxima sem linha de visão do inimigo conhecido
  setGoalCover(game, far = false) {
    const threat = this.target || (this.memory && this.memory.actor);
    if (!threat) return;
    let best = null, bestD = Infinity;
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * TAU, r = (far ? 4 : 1.5) + Math.random() * (far ? 9 : 6);
      const x = this.x + Math.cos(a) * r, z = this.z + Math.sin(a) * r;
      if (!game.nav.walkableWorld(x, z)) continue;
      if (game.world.lineOfSight(x, 1.5, z, threat.x, threat.eyeY, threat.z)) continue;
      const dd = Math.hypot(x - this.x, z - this.z) - (far ? Math.hypot(x - threat.x, z - threat.z) * 0.5 : 0);
      if (dd < bestD) { bestD = dd; best = [x, z]; }
    }
    if (best) this.setGoal(game, best[0], best[1]);
  }

  // ---------- ATUALIZAÇÃO ----------
  update(game, dt) {
    if (!this.alive) return;
    if (game.cfg.mode === 'train') return this.trainUpdate(game, dt);
    if (this.blindT > 0) { this.blindT -= dt; if (this.target) { this.target = null; } this.aimErrYaw += (Math.random() - 0.5) * dt * 3; }
    this.stateTime += dt;
    // atualização com frequência variável (otimização): percepção a cada ~0.1s
    this.percT -= dt; if (this.percT <= 0) { this.perceive(game, 0.1 - this.percT); this.percT = 0.1; }
    this.decT -= dt; if (this.decT <= 0) { this.decide(game); this.decT = this.diff.decision * (0.7 + Math.random() * 0.6); }
    for (const k of [1, 2, 3]) this.inventory[k]?.update(dt);

    const w = this.weapon;
    // troca para pistola se primária vazia em combate
    if (this.target && w.mag === 0 && w.reserve > 0 && this.slot === 1 && this.inventory[2].mag > 0 && Math.hypot(this.target.x - this.x, this.target.z - this.z) < 15) { this.switchTo(2); game.onSwitch(this); }
    else if (w.mag === 0 && !w.busy && !w.isMelee) { if (w.startReload()) game.onReload(this); else if (w.reserve === 0 && this.slot === 1) { this.switchTo(2); game.onSwitch(this); } }

    this.updateAim(game, dt);
    this.updateMovement(game, dt);
    this.updateFire(game, dt);
  }

  // Modo treino: alvo vivo que não atira. Fica de frente para o jogador e alterna entre andar de lado,
  // ir para frente/trás, zigue-zague, pular, agachar e parar; muda de ação a cada 0,4–1,6 s.
  trainUpdate(game, dt) {
    for (const k of [1, 2, 3]) this.inventory[k]?.update(dt);
    const p = game.player;
    this.target = null;
    const want = Math.atan2(this.x - p.x, this.z - p.z); let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 6); this.aimYaw = this.yaw; this.pitch = 0;
    this.trT = (this.trT ?? 0) - dt;
    if (this.trT <= 0) {
      const acts = ['left', 'right', 'fwd', 'back', 'zig', 'jump', 'crouch', 'stop', 'left', 'right', 'crouchwalk'];
      this.trAct = acts[(Math.random() * acts.length) | 0]; this.trT = 0.4 + Math.random() * 1.2; this.trZig = Math.random() < 0.5 ? 1 : -1;
      if (this.trAct === 'jump' && this.onGround) this.vy = PLAYER.jumpVelocity;
    }
    // eixos relativos ao jogador: frente = em direção a ele, lado = perpendicular
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), sx = -fz, sz = fx;
    let mx = 0, mz = 0; const a = this.trAct;
    if (a === 'left' || a === 'crouchwalk') { mx = sx; mz = sz; } else if (a === 'right') { mx = -sx; mz = -sz; }
    else if (a === 'fwd') { mx = fx * 0.7; mz = fz * 0.7; } else if (a === 'back') { mx = -fx; mz = -fz; }
    else if (a === 'zig') { const k = Math.sin(game.time * 7) > 0 ? 1 : -1; mx = sx * k; mz = sz * k; }
    else if (a === 'jump') { mx = sx * this.trZig * 0.6; mz = sz * this.trZig * 0.6; if (this.onGround && Math.random() < dt * 1.5) this.vy = PLAYER.jumpVelocity; }
    // não chega muito perto do jogador nem sai do campo (fica a leste da linha de tiro)
    const dp = Math.hypot(this.x - p.x, this.z - p.z);
    if (dp < 7) { mx -= fx; mz -= fz; } if (this.x < -11) mx += 1;
    const b = game.world.bounds; if (this.z < b.minZ + 1.5) mz += 1; if (this.z > b.maxZ - 1.5) mz -= 1; if (this.x > b.maxX - 1.5) mx -= 1;
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    this.wantCrouch = a === 'crouch' || a === 'crouchwalk'; this.crouching = this.wantCrouch;
    this.height += ((this.crouching ? PLAYER.crouchHeight : PLAYER.height) - this.height) * Math.min(1, dt * 10);
    const sp = (this.crouching ? PLAYER.crouchSpeed : PLAYER.walkSpeed) * (this.weapon?.def.moveSpeed || 1), acc = 40 * dt;
    this.vx += Math.max(-acc, Math.min(acc, mx * sp - this.vx)); this.vz += Math.max(-acc, Math.min(acc, mz * sp - this.vz));
    this.vy -= PLAYER.gravity * dt;
    const px = this.x, pz = this.z; game.world.moveBody(this, dt, PLAYER.stepHeight);
    if (ml > 0.3 && Math.hypot(this.x - px, this.z - pz) < 0.2 * sp * dt) this.trT = 0; // bateu em algo: troca de ação
  }

  updateAim(game, dt) {
    const d = this.diff;
    let wantYaw = this.aimYaw, wantPitch = 0;
    if (this.target) {
      const t = this.target, dist = Math.hypot(t.x - this.x, t.z - this.z);
      // ponto de mira: cabeça (mais provável em dificuldades altas) ou peito
      const headBias = Math.min(0.85, (8 - d.level) < 3 ? 0.6 : 0.25) * (dist < 25 ? 1 : 0.6);
      if (!this.aimPoint || Math.random() < dt * 0.8) this.aimPoint = Math.random() < headBias ? 'head' : 'chest';
      const ty = this.aimPoint === 'head' ? t.y + t.height - 0.15 : t.y + t.height * 0.62;
      // antecipação de movimento proporcional à habilidade
      const lead = (dist / 300) * d.recoilControl;
      const tx = t.x + t.vx * lead, tz = t.z + t.vz * lead;
      wantYaw = Math.atan2(-(tx - this.x), -(tz - this.z));
      wantPitch = Math.atan2(ty - this.eyeY, Math.max(0.1, dist));
      // erro decai com o tempo de rastreio
      const decay = Math.exp(-dt * (2 + d.recoilControl * 4));
      this.aimErrYaw *= decay; this.aimErrPitch *= decay;
      // ruído contínuo (mão humana)
      this.aimErrYaw += (Math.random() - 0.5) * d.aimError * dt * 6; this.aimErrPitch += (Math.random() - 0.5) * d.aimError * dt * 4;
      this.reactionLeft -= dt;
    } else {
      // olhar para direção do movimento ou para último ponto conhecido
      const m = this.memory && game.time - this.memory.t < this.diff.memory ? this.memory : null;
      if (m) wantYaw = Math.atan2(-(m.x - this.x), -(m.z - this.z));
      else if (this.heard && game.time - this.heard.t < 3) wantYaw = Math.atan2(-(this.heard.x - this.x), -(this.heard.z - this.z));
      else if (Math.hypot(this.vx, this.vz) > 0.5) wantYaw = Math.atan2(-this.vx, -this.vz);
      else wantYaw = this.aimYaw + Math.sin(game.time * 0.7 + this.id) * 0.01; // varredura lenta
    }
    const rate = d.turnRate * (this.target ? 1 : 0.6);
    const dy = angDiff(this.aimYaw, wantYaw + this.aimErrYaw);
    this.aimYaw += Math.sign(dy) * Math.min(Math.abs(dy), rate * dt * (0.4 + Math.min(1, Math.abs(dy) * 2)));
    const dp = wantPitch + this.aimErrPitch - this.aimPitch;
    this.aimPitch += Math.sign(dp) * Math.min(Math.abs(dp), rate * dt * 0.7);
    // recuperação do recuo (controle depende da dificuldade)
    this.yaw = this.aimYaw; this.pitch = this.aimPitch;
  }

  updateMovement(game, dt) {
    const d = this.diff;
    let mx = 0, mz = 0;
    // seguir caminho
    if (this.path && this.pathIdx < this.path.length) {
      const [px, pz] = this.path[this.pathIdx];
      const dx = px - this.x, dz = pz - this.z, l = Math.hypot(dx, dz);
      if (l < 0.45) this.pathIdx++;
      else { mx = dx / l; mz = dz / l; }
    } else if (this.state === 'advance' || this.state === 'hunt' || this.state === 'investigate') {
      // chegou: volta a decidir rapidamente
      if (this.state === 'investigate') this.heard = null;
      if (this.state === 'hunt' && this.memory && Math.hypot(this.memory.x - this.x, this.memory.z - this.z) < 2) this.memory.t -= 99;
      this.decT = Math.min(this.decT, 0.15);
    }
    // combate: strafe e parada para atirar com precisão
    let speedMul = 1;
    if (this.target && this.state === 'engage') {
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeT = 0.35 + Math.random() * 0.9; this.wantCrouch = Math.random() < 0.25 * (1 - this.aggression); }
      const yaw = this.aimYaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);
      if (!this.path || this.pathIdx >= this.path.length) { mx = rx * this.strafeDir; mz = rz * this.strafeDir; }
      // contra-strafe: bots habilidosos param ao disparar com rifles/snipers
      const precise = this.weapon.def.category !== 'pistol' && this.burstLeft > 0 && Math.random() < d.recoilControl;
      if (precise || this.weapon.def.category === 'sniper') speedMul = 0.05;
      if (!game.nav.walkableWorld(this.x + mx * 0.8, this.z + mz * 0.8)) { this.strafeDir *= -1; mx = -mx; mz = -mz; }
    } else this.wantCrouch = false;
    // separação de aliados (evita ficarem presos uns nos outros)
    for (const o of game.actors) {
      if (o === this || !o.alive) continue;
      const dx = this.x - o.x, dz = this.z - o.z, dd = dx * dx + dz * dz;
      if (dd < 1.0 && dd > 1e-4) { const l = Math.sqrt(dd); mx += dx / l * (1 - l) * 1.5; mz += dz / l * (1 - l) * 1.5; }
    }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }

    this.acting = !this.target && ((this.state === 'plant' && game.bomb?.canPlant(this)) || (this.state === 'defuse' && game.bomb?.canDefuse(this)));
    if (this.acting) { mx = 0; mz = 0; this.wantCrouch = true; }
    this.crouching = this.wantCrouch && !this.weapon.busy;
    this.height += ((this.crouching ? PLAYER.crouchHeight : PLAYER.height) - this.height) * Math.min(1, dt * 10);
    const base = this.crouching ? PLAYER.crouchSpeed : (this.walkQuiet ? PLAYER.quietSpeed : PLAYER.walkSpeed);
    const sp = base * this.weapon.def.moveSpeed * speedMul;
    const tvx = mx * sp, tvz = mz * sp, acc = 40 * dt;
    this.vx += Math.max(-acc, Math.min(acc, tvx - this.vx)); this.vz += Math.max(-acc, Math.min(acc, tvz - this.vz));
    this.vy -= PLAYER.gravity * dt;
    // pequenos degraus/caixas: pula se bloqueado
    const body = this; const px = this.x, pz = this.z;
    game.world.moveBody(body, dt, PLAYER.stepHeight);

    // anti-travamento
    this.progressT += dt;
    if (this.progressT > 0.8) {
      const moved = Math.hypot(this.x - this.lastPos.x, this.z - this.lastPos.z);
      if (!this.acting && ml > 0.3 && moved < 0.25) {
        this.stuckT++;
        if (this.onGround && this.stuckT === 1) this.vy = PLAYER.jumpVelocity;
        if (this.goal) { const g = this.goal; this.goal = null; this.path = null; this.setGoal(game, g[0] + (Math.random() - 0.5) * 2, g[1] + (Math.random() - 0.5) * 2); }
        if (this.stuckT > 3) { this.path = null; this.goal = null; this.decT = 0; this.stuckT = 0; }
      } else this.stuckT = 0;
      this.lastPos = { x: this.x, z: this.z }; this.progressT = 0;
    }
    // passos audíveis
    const hs = Math.hypot(this.vx, this.vz);
    if (this.onGround && hs > 0.8) {
      this.stepAcc += hs * dt;
      const stride = this.crouching || this.walkQuiet ? 0.9 : 1.6;
      if (this.stepAcc > stride) { this.stepAcc = 0; game.onFootstep(this, !(this.crouching || this.walkQuiet)); }
    }
    void px; void pz;
  }

  updateFire(game, dt) {
    const w = this.weapon, d = this.diff;
    this.fireHeld = false;
    if (!this.target || this.reactionLeft > 0 || w.busy) { this.prevFire = false; return; }
    const t = this.target, dist = Math.hypot(t.x - this.x, t.z - this.z);
    if (w.isMelee && dist > 2) { this.prevFire = false; return; }
    // só atira se a mira estiver razoavelmente alinhada
    const wantYaw = Math.atan2(-(t.x - this.x), -(t.z - this.z));
    const tol = Math.max(0.03, Math.atan2(0.45, dist)) * (1 + d.mistakes * 3);
    if (Math.abs(angDiff(this.aimYaw, wantYaw)) > tol * 2.2) { this.prevFire = false; return; }
    // rajadas controladas pela distância
    if (this.burstPause > 0) { this.burstPause -= dt; this.prevFire = false; return; }
    if (this.burstLeft <= 0) {
      this.burstLeft = w.def.auto ? (dist > 25 ? 2 + (Math.random() * 2 | 0) : dist > 12 ? 4 + (Math.random() * 4 | 0) : 8 + (Math.random() * 8 | 0)) : 1;
    }
    const pressed = !this.prevFire;
    this.fireHeld = true;
    if (game.fireWeapon(this, pressed)) {
      this.burstLeft--;
      const kick = w.recoilKick();
      // recuo afeta o bot; o controle compensa parte dele
      this.aimPitch += kick.pitch * (1 - d.recoilControl);
      this.aimYaw += kick.yaw * (1 - d.recoilControl);
      if (this.burstLeft <= 0) this.burstPause = w.def.auto ? 0.12 + (dist / 100) + Math.random() * 0.2 : (60 / w.def.rpm) + d.reaction * 0.4 * Math.random();
      this.prevFire = !w.def.auto ? false : true;
      if (!w.def.auto) this.prevFire = true;
    }
    if (!w.def.auto && this.prevFire && w.cooldown <= 0) this.prevFire = false;
  }
}

// Blackboard de equipe — informações compartilhadas (posições inimigas reportadas)
export class Blackboard {
  constructor() { this.reports = new Map(); }
  report(actor, t) { this.reports.set(actor, { x: actor.x, z: actor.z, t, actor }); }
  latest(now, maxAge) {
    let best = null;
    for (const r of this.reports.values()) if (r.actor.alive && now - r.t < maxAge && (!best || r.t > best.t)) best = r;
    return best;
  }
  clear() { this.reports.clear(); }
}
