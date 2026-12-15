// GameManager — orquestra renderização, partida, jogador, bots, combate, efeitos, áudio e HUD.
import * as THREE from 'three';
import { World } from './world.js';
import { RoundManager } from './round_manager.js';
import { WEAPONS, DIFFICULTIES, PERSONALITIES, BOT_NAMES, MODE_DEFAULTS } from './config.js';
import { defineDesertCompound } from '../maps/desert_compound.js';
import { buildMap } from '../maps/map_builder.js';
import { getMaterialTextures } from '../maps/textures.js';
import { NavGrid } from '../ai/navgrid.js';
import { Bot, Blackboard } from '../ai/bot.js';
import { CharacterModel } from '../ai/character_model.js';
import { Player } from '../player/player.js';
import { computeDamage, applyDamage } from '../combat/damage.js';
import { EffectsManager } from '../effects/effects.js';
import { BLOOD_LEVELS } from '../settings/settings.js';

const ROUTES = {
  norte: ['Rua Norte', 'Beco 2', 'Rua Norte Leste', 'Beco 3', 'Caixas Leste', 'Portão Leste'],
  meio: ['Caixas Oeste', 'Mercado', 'Caixas Leste', 'Portão Leste'],
  sul: ['Mureta Oeste', 'Pátio Sul', 'Mureta Leste', 'Caixas Leste', 'Portão Leste'],
  flancoNorte: ['Beco 1', 'Travessa Norte', 'Beco 3', 'Portão Leste'],
  flancoSul: ['Travessa Sul', 'Travessa Sul Leste', 'Mureta Leste', 'Portão Leste'],
};
const HOLDS = ['Caixas Leste', 'Mureta Leste', 'Rua Norte Leste', 'Mercado', 'Beco 3', 'Portão Leste', 'Pátio Sul'];

export class Game {
  constructor({ canvas, settings, stats, audio, input, hud }) {
    Object.assign(this, { canvas, settings, stats, audio, input, hud });
    this.time = 0; this.running = false; this.paused = false; this.actors = []; this.bots = [];
    this.blackboard = { atk: new Blackboard(), def: new Blackboard() };
    this.tmp = new THREE.Vector3(); this.spectating = null; this.playerBlind = 0;
  }

  // ---------- Inicialização ----------
  async init(progress) {
    const p = this.settings.preset;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: p.antialias, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.data.fov, innerWidth / innerHeight, 0.03, 600);
    this.viewScene = new THREE.Scene();
    this.viewCamera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 10);
    this.viewHemi = new THREE.HemisphereLight(0xfff0dc, 0x6b5a44, 1.4); this.viewScene.add(this.viewHemi);
    this.viewSun = new THREE.DirectionalLight(0xfff0d6, 2.2); this.viewScene.add(this.viewSun, this.viewSun.target);

    // textura a textura, com progresso (geração procedural)
    const kinds = ['sand', 'plaster', 'sandstone', 'stone', 'wood', 'metal', 'concrete'];
    for (let i = 0; i < kinds.length; i++) { progress?.((i + 1) / (kinds.length + 2), `Gerando materiais: ${kinds[i]}`); await frame(); getMaterialTextures(kinds[i]); }
    progress?.(0.85, 'Construindo Desert Compound'); await frame();
    this.mapDef = defineDesertCompound();
    this.world = new World();
    this.world.bounds = { minX: this.mapDef.bounds.minX, maxX: this.mapDef.bounds.maxX, minZ: this.mapDef.bounds.minZ, maxZ: this.mapDef.bounds.maxZ };
    for (const b of this.mapDef.solids) this.world.add(b);
    this.nav = new NavGrid(this.world);
    this.mapGroup = buildMap(this.scene, this.mapDef, p);
    this.setupEnvironment();
    this.effects = new EffectsManager(this.scene, p, BLOOD_LEVELS[this.settings.data.blood]);
    this.effects.onShellLand = (pos) => this.audio.enabled && this.audio.shellTink(pos);
    this.hud.buildMinimap(this.mapDef);
    this.applyGraphics();
    addEventListener('resize', () => this.resize()); this.resize();
    progress?.(1, 'Pronto'); await frame();
    // cena do menu: câmera cinematográfica orbitando
    this.menuMode = true; this.loop = this.loop.bind(this); this.last = performance.now(); requestAnimationFrame(this.loop);
  }

  setupEnvironment() {
    const m = this.mapDef;
    this.scene.fog = new THREE.Fog(m.fog.color, m.fog.near, m.fog.far);
    // céu com gradiente e halo do sol
    const sunDir = new THREE.Vector3(...m.sun.dir).normalize(); this.sunDir = sunDir;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: sunDir } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun;
        void main(){ float h = max(vDir.y, 0.0);
          vec3 horizon = vec3(0.86,0.76,0.6), zen = vec3(0.32,0.52,0.78);
          vec3 c = mix(horizon, zen, pow(h, 0.55));
          float s = max(dot(normalize(vDir), uSun), 0.0);
          c += vec3(1.0,0.85,0.6) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.25);
          if (vDir.y < 0.0) c = horizon * 0.95;
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    sky.renderOrder = -10; this.sky = sky; this.scene.add(sky);
    // mapa de ambiente (reflexos/iluminação indireta) gerado do próprio céu + chão de areia
    const envScene = new THREE.Scene(); envScene.add(sky.clone());
    const envGround = new THREE.Mesh(new THREE.CircleGeometry(300, 24), new THREE.MeshBasicMaterial({ color: 0xb59a74 })); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -2; envScene.add(envGround);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(envScene, 0.04).texture; pmrem.dispose();
    this.scene.environment = env; this.scene.environmentIntensity = 0.55;
    this.viewScene.environment = env; this.viewScene.environmentIntensity = 0.8;
    this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0xa08460, 0.9); this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(m.sun.color, m.sun.intensity);
    sun.position.copy(sunDir).multiplyScalar(80); sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    const sc = sun.shadow.camera; sc.left = -56; sc.right = 56; sc.top = 40; sc.bottom = -40; sc.near = 10; sc.far = 180;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target);
    // poeira atmosférica em suspensão
    const N = 900, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = (Math.random() - 0.5) * 40; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8d6b0, size: 0.035, transparent: true, opacity: 0.45, depthWrite: false }));
    this.dust.frustumCulled = false; this.scene.add(this.dust);
  }

  applyGraphics() {
    const p = this.settings.preset, s = this.settings.data;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * (p.pixelRatio / 1.25) || 1);
    this.renderer.shadowMap.enabled = p.shadows;
    if (p.shadows && this.sun.shadow.mapSize.x !== p.shadowSize) { this.sun.shadow.mapSize.set(p.shadowSize, p.shadowSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.dust.visible = p.dust;
    for (const b of this.bots) b.model.root.traverse((o) => { if (o.isMesh) o.castShadow = p.charShadows && (o.userData.castShadow ??= o.castShadow); });
    this.effects?.setQuality(p, BLOOD_LEVELS[s.blood]);
    this.camera.fov = s.fov; this.camera.updateProjectionMatrix();
    this.audio.applyVolumes(s);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.viewCamera.aspect = w / h; this.camera.updateProjectionMatrix(); this.viewCamera.updateProjectionMatrix();
  }

  // ---------- Partida ----------
  startMatch(cfg) {
    this.cfg = { ...MODE_DEFAULTS, ...cfg };
    for (const b of this.bots) this.scene.remove(b.model.root);
    if (this.player) this.viewScene.remove(this.player.viewRoot);
    this.actors = []; this.bots = [];
    const player = this.player = new Player({ name: 'Você', team: cfg.team, camera: this.camera, viewScene: this.viewScene });
    player.setFxTextures(this.effects.tex);
    this.actors.push(player);
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    const persIds = Object.keys(PERSONALITIES);
    const mkBot = (team, level, i) => {
      let lv = level;
      if (cfg.mixed) lv = Math.max(1, Math.min(7, level + Math.round((Math.random() - 0.5) * 2.2)));
      const persId = i === 0 ? 'lider' : persIds[(Math.random() * persIds.length) | 0];
      const bot = new Bot({ name: names.pop() || `Bot ${i}`, team, difficulty: DIFFICULTIES[lv - 1], personality: PERSONALITIES[persId], personalityId: persId });
      bot.model = new CharacterModel(team, i);
      this.scene.add(bot.model.root);
      this.actors.push(bot); this.bots.push(bot);
    };
    const enemyTeam = cfg.team === 'atk' ? 'def' : 'atk';
    for (let i = 0; i < cfg.allies; i++) mkBot(cfg.team, cfg.diffAlly, i);
    for (let i = 0; i < cfg.enemies; i++) mkBot(enemyTeam, cfg.diffEnemy, i);

    this.applyGraphics();
    this.rounds = new RoundManager({ roundsToWin: cfg.roundsToWin, roundTime: cfg.roundTime, freezeTime: this.cfg.freezeTime, roundEndDelay: this.cfg.roundEndDelay });
    this.rounds.on('roundPrepare', () => this.prepareRound());
    this.rounds.on('roundStart', () => { this.audio.ui('roundStart'); this.hud.message('Valendo!', '', 1.2); this.hud.showBuy(false); this.buyOpen = false; });
    this.rounds.on('roundEnd', (e) => this.onRoundEnd(e));
    this.rounds.on('matchOver', (e) => this.onMatchOver(e));
    this.matchStats = { kills: 0, deaths: 0, start: this.time };
    this.menuMode = false; this.running = true; this.paused = false;
    this.hud.show(true);
    this.rounds.startMatch();
  }

  prepareRound() {
    const sp = this.mapDef.spawns, idx = { atk: 0, def: 0 };
    const shuffled = { atk: [...sp.atk].sort(() => Math.random() - 0.5), def: [...sp.def].sort(() => Math.random() - 0.5) };
    this.effects.clearTransient(); this.effects.clearDecals();
    this.blackboard.atk.clear(); this.blackboard.def.clear();
    this.nav.cost.fill(1);
    const plans = Object.keys(ROUTES), mainPlan = plans[(Math.random() * 3) | 0];
    let holdI = (Math.random() * HOLDS.length) | 0;
    for (const a of this.actors) {
      const [x, z] = shuffled[a.team][idx[a.team]++ % shuffled[a.team].length];
      a.x = x + (Math.random() - 0.5) * 0.4; a.z = z + (Math.random() - 0.5) * 0.4; a.y = 0;
      a.yaw = a.team === 'atk' ? -Math.PI / 2 : Math.PI / 2; a.pitch = 0;
      a.resetForRound(this.cfg.startHealth, this.cfg.startArmor);
      if (a.isBot) {
        const prefer = a.pers.prefer === 'sniper' && Math.random() < 0.85 ? 'sniper' : (Math.random() < 0.08 ? 'sniper' : 'rifle');
        a.givePrimary(prefer); a.inventory[1].equipping = 0;
        a.routeName = Math.random() < 0.35 + a.diff.coordination * 0.5 ? mainPlan : plans[(Math.random() * plans.length) | 0];
        a.routeIdx = 0; a.holdWp = HOLDS[holdI++ % HOLDS.length]; a.holdUntil = 25 + Math.random() * 30 * (1 - a.aggression);
        a.onRoundStart(this);
        a.model.reset(); a.model.root.visible = true; a.model.setWeapon(a.weapon.def.id);
      } else {
        a.givePrimary(this.settings.data.lastPrimary || this.cfg.primary || 'rifle'); a.inventory[1].equipping = 0;
        a.showWeapon();
      }
    }
    this.spectating = null; this.playerBlind = 0;
    this.hud.message(`Round ${this.rounds.round}`, `Prepare-se · ${this.player.team === 'atk' ? 'ataque pelo oeste' : 'defenda o leste'} · B para escolher arma`, this.cfg.freezeTime - 0.5);
    this.audio.ui('click');
  }

  onRoundEnd(e) {
    const mine = e.winner === this.player.team;
    this.hud.message(mine ? 'Round vencido' : 'Round perdido', e.reason, this.cfg.roundEndDelay - 0.5);
    this.audio.ui(mine ? 'win' : 'lose');
    for (const a of this.actors) if (a.alive && a.team === e.winner) a.score += 1;
  }

  onMatchOver(e) {
    const won = e.winner === this.player.team, p = this.player;
    this.stats.recordMatch({ won, kills: p.kills, deaths: p.deaths, assists: p.assists, difficulty: this.cfg.diffEnemy, rounds: this.rounds.round,
      roundsWon: this.rounds.score[p.team], time: this.time - this.matchStats.start, score: `${this.rounds.score.atk}-${this.rounds.score.def}` });
    this.running = false;
    this.onMatchEnd?.({ won, score: e.score, actors: this.actors, team: p.team });
  }

  aliveCount() { const c = { atk: 0, def: 0 }; for (const a of this.actors) if (a.alive) c[a.team]++; return c; }

  teamObjective(bot) {
    const wp = (name) => this.mapDef.waypoints.find((w) => w.name === name);
    const elapsed = this.cfg.roundTime - this.rounds.timer;
    const jit = () => (Math.random() - 0.5) * 3;
    if (bot.team === 'atk') {
      const route = ROUTES[bot.routeName] || ROUTES.meio;
      let w = wp(route[bot.routeIdx]);
      if (Math.hypot(w.x - bot.x, w.z - bot.z) < 4 && bot.routeIdx < route.length - 1) { bot.routeIdx++; w = wp(route[bot.routeIdx]); }
      if (bot.routeIdx === route.length - 1 && Math.hypot(w.x - bot.x, w.z - bot.z) < 4) return [36 + Math.random() * 6, (Math.random() - 0.5) * 16];
      return [w.x + jit(), w.z + jit()];
    }
    if (elapsed < bot.holdUntil) { const w = wp(bot.holdWp); return [w.x + jit(), w.z + jit()]; }
    // defensores partem para caçar após segurar posição
    const route = [...(ROUTES[bot.routeName] || ROUTES.meio)].reverse();
    bot.defIdx ??= 0;
    let w = wp(route[Math.min(bot.defIdx, route.length - 1)]);
    if (Math.hypot(w.x - bot.x, w.z - bot.z) < 4) { bot.defIdx++; if (bot.defIdx >= route.length) return [-36 - Math.random() * 6, (Math.random() - 0.5) * 16]; w = wp(route[bot.defIdx]); }
    return [w.x + jit(), w.z + jit()];
  }

  nearestWaypointName(x, z) {
    let best = null, bd = Infinity;
    for (const w of this.mapDef.waypoints) { const d = Math.hypot(w.x - x, w.z - z); if (d < bd) { bd = d; best = w; } }
    return best ? best.name : '';
  }

  // comunicação de bots aliados (rádio em texto)
  callout(bot, enemy) {
    if (bot.team !== this.player.team || this.time - (this.lastCallout || -9) < 3.5) return;
    this.lastCallout = this.time;
    const lines = [`Contato em ${this.nearestWaypointName(enemy.x, enemy.z)}!`, `Inimigo avistado — ${this.nearestWaypointName(enemy.x, enemy.z)}`, `Tem um em ${this.nearestWaypointName(enemy.x, enemy.z)}!`];
    this.hud.radio(bot.name, lines[(Math.random() * lines.length) | 0], bot.team);
  }

  groundMaterialAt(a) {
    if (a.y < 0.05) return 'sand';
    const near = this.world.query(a.x - 0.1, a.z - 0.1, a.x + 0.1, a.z + 0.1);
    for (const b of near) if (Math.abs(b.maxY - a.y) < 0.1 && a.x >= b.minX && a.x <= b.maxX && a.z >= b.minZ && a.z <= b.maxZ) return b.material;
    return 'sand';
  }

  emitSound(actor, radius, kind) {
    const ev = { x: actor.x, z: actor.z, radius, team: actor.team, kind };
    for (const b of this.bots) b.hearSound(ev, this.time);
  }

  onFootstep(bot, loud) {
    if (!loud) return;
    const occluded = !this.world.lineOfSight(this.camera.position.x, this.camera.position.y, this.camera.position.z, bot.x, bot.y + 1, bot.z);
    if (Math.hypot(bot.x - this.player.x, bot.z - this.player.z) < 28) this.audio.footstep(this.groundMaterialAt(bot), { x: bot.x, y: bot.y + 0.1, z: bot.z }, false, occluded ? 0.5 : 1);
    this.emitSound(bot, 16, 'step');
  }

  onReload(actor) {
    const near = Math.hypot(actor.x - this.player.x, actor.z - this.player.z) < 20;
    if (actor === this.player || near) this.audio.reload(actor.weapon.def.id, { x: actor.x, y: actor.eyeY, z: actor.z }, actor === this.player, actor.weapon.def.reloadTime);
    if (actor.isBot) this.emitSound(actor, 9, 'reload');
  }

  onSwitch(actor) { if (actor.isBot) actor.model.setWeapon(actor.weapon.def.id); else actor.showWeapon(); }

  // ---------- Disparo (mesmas regras para jogador e bots) ----------
  fireWeapon(actor, pressed) {
    const w = actor.weapon, def = w.def;
    if (this.rounds.phase === 'freeze') return false;
    if (!w.tryFire(pressed)) {
      if (actor === this.player && pressed && !w.isMelee && w.mag === 0 && !w.busy) { this.audio.dryFire(); if (w.startReload()) this.onReload(actor); }
      return false;
    }
    const isPlayer = actor === this.player;
    const ox = isPlayer ? this.camera.position.x : actor.x, oy = isPlayer ? this.camera.position.y : actor.eyeY, oz = isPlayer ? this.camera.position.z : actor.z;
    const hs = Math.hypot(actor.vx, actor.vz);
    // dispersão calculada com o estado ANTES do disparo atual
    const spread = w.isMelee ? 0 : Math.max(0, w.currentSpread({ moving: Math.min(1, hs / 5.4), airborne: !actor.onGround, crouching: actor.crouching, scoped: actor.scoped }) - def.spreadPerShot);
    const pellets = def.pellets || 1;
    let anyHit = false;
    for (let pI = 0; pI < pellets; pI++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      const yaw = actor.yaw + Math.cos(a) * r, pitch = actor.pitch + Math.sin(a) * r;
      const dx = -Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      const range = def.range;
      const wh = this.world.raycast(ox, oy, oz, dx, dy, dz, range);
      let maxT = wh ? wh.t : range, victim = null, zone = null;
      for (const t of this.actors) {
        if (t === actor || !t.alive) continue;
        if (t.team === actor.team && !this.cfg.friendlyFire) continue;
        const h = t.rayHit(ox, oy, oz, dx, dy, dz, maxT);
        if (h) { maxT = h.t; victim = t; zone = h.zone; }
      }
      const hx = ox + dx * maxT, hy = oy + dy * maxT, hz = oz + dz * maxT;
      const dir = { x: dx, y: dy, z: dz };
      if (!w.isMelee) {
        // traçante a partir do cano
        const m = this.muzzleWorld(actor);
        if (Math.random() < (isPlayer ? 0.35 : 0.6)) this.effects.tracer(m.x, m.y, m.z, hx, hy, hz);
        // projétil passando perto do jogador
        if (!isPlayer && this.player.alive) this.checkFlyby(ox, oy, oz, dx, dy, dz, maxT);
      }
      if (victim) {
        anyHit = true;
        const res = computeDamage(def, zone, maxT, victim);
        const head = zone === 'head';
        const { killed, dealt } = applyDamage(victim, res);
        victim.damageBy.set(actor, (victim.damageBy.get(actor) || 0) + dealt);
        this.effects.bloodHit(hx, hy, hz, dir, this.world, head);
        this.audio.impact('flesh', { x: hx, y: hy, z: hz });
        if (isPlayer) { this.hud.hitmarker(head); this.audio.hitConfirm(head); this.stats.recordHit(def.id, head); }
        if (victim === this.player) this.onPlayerHurt(actor, dealt);
        if (victim.isBot && !killed) victim.model.hit(dx, dz);
        if (victim.isBot && !killed) { // reage ao ser atingido: sabe a direção do disparo
          victim.heard = { x: actor.x, z: actor.z, t: this.time, dist: maxT };
          if (!victim.target) { victim.memory = { x: actor.x, z: actor.z, y: actor.y, t: this.time, actor }; victim.spot.set(actor, Math.max(victim.spot.get(actor) || 0, 0.7)); }
        }
        if (killed) this.handleKill(victim, actor, def, head, dir);
      } else if (wh && !w.isMelee) {
        this.effects.impact(wh, dir);
        this.audio.impact(wh.material, wh);
      } else if (w.isMelee && wh && wh.t <= def.range) { this.audio.impact(wh.material, wh); }
    }
    // som e efeitos do disparo
    const pos = { x: actor.x, y: actor.eyeY, z: actor.z };
    if (isPlayer) {
      this.audio.gunshot(def, pos, { local: true });
      if (!w.isMelee) {
        this.player.applyRecoil(w.recoilKick()); this.player.flashT = 0.045; this.player.shake += def.id === 'sniper' ? 0.6 : 0.12;
        this.stats.recordShot(def.id);
        const m = this.player.models[def.id];
        if (m && def.id !== 'knife') { m.eject.updateWorldMatrix(true, false); const v = new THREE.Vector3().setFromMatrixPosition(m.eject.matrixWorld); this.camera.localToWorld(v);
          const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
          this.effects.ejectShell(v, right, up); this.effects.muzzleSmoke(this.muzzleWorld(actor), this.aimDir(actor)); }
      }
    } else {
      const occluded = !this.world.lineOfSight(this.camera.position.x, this.camera.position.y, this.camera.position.z, pos.x, pos.y, pos.z);
      this.audio.gunshot(def, pos, { occluded });
      if (!w.isMelee) { actor.model.kick(); const m = this.muzzleWorld(actor); this.effects.worldFlash(m.x, m.y, m.z, this.aimDir(actor)); }
    }
    if (!w.isMelee) this.emitSound(actor, def.id === 'sniper' ? 80 : 55, 'shot');
    if (w.mag === 0 && !w.isMelee && isPlayer && w.reserve > 0) setTimeout(() => { if (w.mag === 0 && w.startReload()) this.onReload(actor); }, 250);
    return true;
  }

  aimDir(a) { return { x: -Math.sin(a.yaw) * Math.cos(a.pitch), y: Math.sin(a.pitch), z: -Math.cos(a.yaw) * Math.cos(a.pitch) }; }

  muzzleWorld(actor) {
    if (actor === this.player) {
      const m = this.player.models[actor.weapon.def.id];
      if (m) { m.muzzle.updateWorldMatrix(true, false); const v = new THREE.Vector3().setFromMatrixPosition(m.muzzle.matrixWorld); return this.camera.localToWorld(v); }
      return this.camera.position.clone();
    }
    if (actor.model?.muzzle) { actor.model.root.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(actor.model.muzzle.matrixWorld); }
    return new THREE.Vector3(actor.x, actor.eyeY, actor.z);
  }

  checkFlyby(ox, oy, oz, dx, dy, dz, maxT) {
    const p = this.camera.position, lx = p.x - ox, ly = p.y - oy, lz = p.z - oz;
    const t = lx * dx + ly * dy + lz * dz;
    if (t < 0 || t > maxT) return;
    const cx = ox + dx * t, cy = oy + dy * t, cz = oz + dz * t, d = Math.hypot(cx - p.x, cy - p.y, cz - p.z);
    if (d < 1.8 && d > 0.25) this.audio.bulletFlyby({ x: cx, y: cy, z: cz });
  }

  onPlayerHurt(attacker, dmg) {
    const p = this.player;
    const ang = Math.atan2(attacker.x - p.x, attacker.z - p.z);
    const rel = -(ang - Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)));
    this.hud.damage(dmg, rel); this.audio.hurt(); p.shake += 0.4; p.punch = Math.max(p.punch, 0.5);
  }

  handleKill(victim, killer, def, head, dir) {
    victim.deaths++; killer.kills++; killer.score += 2; if (head) killer.headshots++;
    for (const [a, dmg] of victim.damageBy) if (a !== killer && a.team !== victim.team && dmg >= 40) { a.assists++; a.score += 1; }
    const mine = killer === this.player || victim === this.player;
    this.hud.killfeed({ killer, victim, weapon: def.category === 'melee' ? 'faca' : def.name.split(' ')[0], head, mine });
    if (killer === this.player) { this.stats.recordKill(def.id); this.audio.ui('kill'); }
    if (victim === this.player) { this.stats.recordDeath(); this.player.scoped = false; this.deathCam = { t: 0, killer }; }
    if (victim.isBot) {
      victim.model.die(dir.x, dir.z, head);
      setTimeout(() => this.effects.bloodPool(victim.model.root.position.x, victim.model.root.position.z), 900);
    }
    // área perigosa: bots evitam o local da morte por um tempo
    this.nav.setCostCircle(victim.x, victim.z, 3, 4);
    // aliados reagem à morte (informação de onde veio o disparo)
    for (const b of this.bots) if (b.alive && b.team === victim.team && Math.hypot(b.x - victim.x, b.z - victim.z) < 25) b.heard = { x: killer.x, z: killer.z, t: this.time, dist: 0 };
  }

  // ---------- Loop ----------
  loop(now) {
    requestAnimationFrame(this.loop);
    let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.externalStepping) return;
    this.frame(dt);
  }

  frame(dt) {
    if (this.menuMode) { this.updateMenuCamera(dt); this.effects.update(dt, this.camera); this.render(false); return; }
    if (!this.paused) this.update(dt);
    this.render(true);
    this.input.endFrame();
  }

  updateMenuCamera(dt) {
    this.time += dt;
    const t = this.time * 0.05;
    this.camera.position.set(Math.cos(t) * 18, 3.2 + Math.sin(t * 1.3) * 0.6, Math.sin(t) * 12);
    this.camera.lookAt(0, 1.8, 0);
    this.updateDust();
  }

  updateDust() {
    if (!this.dust.visible) return;
    const p = this.dust.geometry.attributes.position, c = this.camera.position, t = this.time;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) + Math.sin(t * 0.3 + i) * 0.003 + 0.004, y = p.getY(i) + Math.sin(t * 0.5 + i * 1.7) * 0.002, z = p.getZ(i);
      if (x - c.x > 20) x -= 40; if (x - c.x < -20) x += 40; if (z - c.z > 20) z -= 40; if (z - c.z < -20) z += 40;
      p.setXYZ(i, x, y, z);
    }
    p.needsUpdate = true;
  }

  update(dt) {
    this.time += dt;
    const input = this.input, p = this.player, s = this.settings.data, phase = this.rounds.phase;
    const frozen = phase === 'freeze';
    // --- jogador ---
    if (p.alive) {
      p.updateLook(dt, input, s);
      if (!frozen) p.updateMovement(dt, input, this, s); else { p.vx = p.vz = 0; p.vy -= 16 * dt; this.world.moveBody(p, dt); }
      for (const k of [1, 2, 3]) p.inventory[k]?.update(dt);
      // troca de armas
      let slot = null;
      if (input.was('slot1')) slot = 1; if (input.was('slot2')) slot = 2; if (input.was('slot3')) slot = 3;
      if (input.was('last')) slot = p.lastSlot;
      if (input.mouse.wheel || this.touchSwitch) { const order = [1, 2, 3].filter((k) => p.inventory[k]); const i = order.indexOf(p.slot); slot = order[(i + (input.mouse.wheel < 0 ? -1 : 1) + order.length) % order.length]; this.touchSwitch = false; }
      if (slot && p.inventory[slot] && slot !== p.slot) { p.switchTo(slot); p.showWeapon(); this.audio.reload('switch', null, true, 0.4); }
      if (input.was('reload') || this.touchReload) { this.touchReload = false; if (p.weapon.startReload()) { this.onReload(p); p.scoped = false; } }
      if (input.was('inspect') && !p.weapon.busy) p.inspectT = 2.6;
      // mira telescópica
      if ((input.mouse.rightPressed || this.touchScope) && p.weapon.def.scope && !p.weapon.busy) p.scoped = !p.scoped;
      this.touchScope = false;
      if (p.weapon.busy || !p.weapon.def.scope) p.scoped = false;
      // disparo
      const fireHeld = (input.mouse.left || input.touch.fire) && !this.buyOpen;
      const pressed = (input.mouse.leftPressed || input.touch.firePressed) && !this.buyOpen;
      if (fireHeld) { if (this.fireWeapon(p, pressed)) { p.inspectT = 0; if (p.weapon.def.id === 'sniper') setTimeout(() => { p.scoped = false; }, 80); } }
      // menu de escolha (somente no congelamento)
      if (input.was('buy') || this.touchBuy) { this.touchBuy = false; if (frozen) { this.buyOpen = !this.buyOpen; this.hud.showBuy(this.buyOpen, p.inventory[1]?.def.id); } }
      if (this.buyOpen && frozen) { if (input.was('slot1')) this.buyPrimary('rifle'); if (input.was('slot2')) this.buyPrimary('sniper'); }
      p.updateCamera(dt, s, this.time);
      p.updateViewmodel(dt, input, this.time);
      this.playerSpots(dt);
    } else this.updateSpectator(dt);

    // --- bots ---
    for (const b of this.bots) {
      if (b.alive && !frozen) b.update(this, dt);
      else if (b.alive && frozen) { b.vx = b.vz = 0; b.vy -= 16 * dt; this.world.moveBody(b, dt); }
      const m = b.model;
      if (b.alive) {
        m.root.position.set(b.x, b.y, b.z); m.root.rotation.y = b.yaw;
        m.animate(dt, { speed: Math.hypot(b.vx, b.vz), aimPitch: b.pitch, crouch: Math.max(0, Math.min(1, (1.8 - b.height) / 0.6)), reload: b.weapon.reloading > 0 ? 1 - b.weapon.reloading / b.weapon.def.reloadTime : -1 });
        if (m.currentWeapon !== b.weapon.def.id) m.setWeapon(b.weapon.def.id);
      } else m.animate(dt, {});
    }
    this.rounds.update(dt, this.aliveCount());
    this.effects.update(dt, this.camera);
    this.updateDust();
    // áudio: ouvinte na câmera
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.audio.setListener(this.camera.position, f, u);
    this.hud.update(this, dt);
    this.hud.scoreboard(this, input.is('score') || this.touchScore);
  }

  buyPrimary(id) {
    const p = this.player; p.givePrimary(id); p.inventory[1].equipping = 0.2; p.showWeapon();
    this.settings.set('lastPrimary', id); this.hud.showBuy(true, id); this.audio.ui('click');
  }

  // jogador também reporta inimigos que vê (minimapa da equipe)
  playerSpots(dt) {
    this.spotT = (this.spotT || 0) - dt; if (this.spotT > 0) return; this.spotT = 0.2;
    const p = this.player, fov = this.camera.fov * Math.PI / 180 * 0.75;
    for (const e of this.actors) {
      if (e.team === p.team || !e.alive) continue;
      const ang = Math.atan2(-(e.x - p.x), -(e.z - p.z)); let d = ang - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < fov && this.world.lineOfSight(p.x, p.eyeY, p.z, e.x, e.eyeY, e.z)) this.blackboard[p.team].report(e, this.time);
    }
  }

  updateSpectator(dt) {
    // câmera da morte: olha para quem eliminou por 2s, depois observa aliados em 3ª pessoa
    const dc = this.deathCam;
    if (dc && dc.t < 2) {
      dc.t += dt; const k = dc.killer, c = this.camera;
      c.position.lerp(new THREE.Vector3(this.player.x, 0.6, this.player.z), Math.min(1, dt * 3));
      c.lookAt(k.x, k.eyeY, k.z); this.player.viewRoot.visible = false; return;
    }
    const allies = this.actors.filter((a) => a.alive && a.team === this.player.team && a !== this.player);
    if (!allies.length) { this.spectating = null; return; }
    if (!this.spectating || !this.spectating.alive || this.input.mouse.leftPressed || this.input.touch.firePressed) {
      const i = allies.indexOf(this.spectating); this.spectating = allies[(i + 1) % allies.length];
    }
    const t = this.spectating, back = 2.6, c = this.camera;
    const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw);
    const ex = t.x, ey = t.y + 2.0, ez = t.z;
    const h = this.world.raycast(ex, ey, ez, -fx, 0, -fz, back);
    const dist = h ? Math.max(0.4, h.t - 0.2) : back;
    c.position.set(ex - fx * dist + Math.cos(t.yaw) * 0.5, ey, ez - fz * dist - Math.sin(t.yaw) * 0.5);
    c.rotation.order = 'YXZ'; c.rotation.set(t.pitch * 0.8 - 0.1, t.yaw, 0);
    if (c.fov !== this.settings.data.fov) { c.fov = this.settings.data.fov; c.updateProjectionMatrix(); }
  }

  render(withView) {
    const r = this.renderer;
    this.sky.position.copy(this.camera.position);
    r.clear(); r.render(this.scene, this.camera);
    if (withView && this.player?.alive) {
      this.player.viewRoot.visible = true;
      // luz do viewmodel acompanha o sol no espaço da câmera
      this.viewSun.position.copy(this.sunDir).applyQuaternion(this.camera.quaternion.clone().invert());
      r.clearDepth(); r.render(this.viewScene, this.viewCamera);
    }
  }

  // passos determinísticos (testes automatizados)
  debugStep(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) { this.update(dt); this.input.endFrame(); } }
}

function frame() { return new Promise((r) => requestAnimationFrame(() => r())); }
