// GameManager — orquestra renderização, partida, jogador, bots, combate, efeitos, áudio e HUD.
import * as THREE from 'three';
import { World } from './world.js';
import { RoundManager } from './round_manager.js';
import { WEAPONS, GRENADES, ECONOMY, DIFFICULTIES, PERSONALITIES, BOT_NAMES, MODE_DEFAULTS } from './config.js';
import { EconomyManager, buy, botShoppingList } from '../combat/economy.js';
import { GrenadeSystem, solveThrowPitch } from '../weapons/grenades.js';
import { ThrowKnifeSystem } from '../weapons/throwknives.js';
import { ProjectileSystem } from '../weapons/projectiles.js';
import { KNIVES, THROW_KNIFE, OPTICS, AMMO } from './config.js';
import { BombSystem, inSite } from './bomb.js';
import { buildWeaponModel } from '../weapons/weapon_models.js';
import { flattenMerge } from './merge.js';
import { BuyMenu } from '../ui/buymenu.js';
import { RadialBuyMenu } from '../ui/radialbuy.js';
import { defineDesertCompound } from '../maps/desert_compound.js';
import { defineRio } from '../maps/rio.js';
import { defineTreino } from '../maps/treino.js';
export const MAPS = { desert_compound: { name: 'Desert Compound', define: defineDesertCompound }, rio: { name: 'Rio de Janeiro', define: defineRio }, treino: { name: 'Campo de Treino', define: defineTreino } };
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
  norte: ['Rua Norte', 'Beco 2', 'Rua Norte Leste', 'Beco 3', 'Bomb A'],
  meioA: ['Caixas Oeste', 'Mercado', 'Caixas Leste', 'Bomb A'],
  meioB: ['Caixas Oeste', 'Mercado', 'Mureta Leste', 'Bomb B'],
  sul: ['Mureta Oeste', 'Pátio Sul', 'Mureta Leste', 'Bomb B'],
  flancoNorte: ['Beco 1', 'Travessa Norte', 'Beco 3', 'Bomb A'],
  flancoSul: ['Travessa Sul', 'Travessa Sul Leste', 'Bomb B'],
};
const HOLDS = { A: ['Bomb A', 'Caixas Leste', 'Rua Norte Leste', 'Beco 3'], B: ['Bomb B', 'Mureta Leste', 'Travessa Sul Leste', 'Pátio Sul'], mid: ['Mercado', 'Portão Leste'] };

export class Game {
  constructor({ canvas, settings, stats, audio, input, hud }) {
    Object.assign(this, { canvas, settings, stats, audio, input, hud });
    this.time = 0; this.running = false; this.paused = false; this.actors = []; this.bots = [];
    this.blackboard = { atk: new Blackboard(), def: new Blackboard() };
    this.tmp = new THREE.Vector3(); this.spectating = null; this.playerBlind = 0;
    this.WEAPONS = WEAPONS; this.pickups = []; this.minimapPings = []; this.lastShotAt = new Map(); this.buyTimeLeft = 0;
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
    // luz de contorno na arma em 1ª pessoa: realça arestas e o brilho do metal
    // sombras na arma em 1ª pessoa (mãos e peças fazem sombra na própria arma)
    this.viewSun.castShadow = true; this.viewSun.shadow.mapSize.set(1024, 1024); this.viewSun.shadow.bias = -0.0008; this.viewSun.shadow.normalBias = 0.002;
    { const c = this.viewSun.shadow.camera; c.left = -0.45; c.right = 0.45; c.top = 0.45; c.bottom = -0.45; c.near = 0.05; c.far = 4; }
    this.viewSun.target.position.set(0.12, -0.18, -0.45);
    this.viewRim = new THREE.DirectionalLight(0xcfe0ff, 1.1); this.viewRim.position.set(-1, 0.6, 1.2); this.viewScene.add(this.viewRim);

    // textura a textura, com progresso (geração procedural)
    const kinds = ['sand', 'plaster', 'sandstone', 'stone', 'wood', 'metal', 'concrete'];
    for (let i = 0; i < kinds.length; i++) { progress?.((i + 1) / (kinds.length + 2), `Gerando materiais: ${kinds[i]}`); await frame(); getMaterialTextures(kinds[i]); }
    const startMap = MAPS[this.settings.data.lastMatch?.map] ? this.settings.data.lastMatch.map : 'desert_compound';
    progress?.(0.85, 'Construindo ' + MAPS[startMap].name); await frame();
    this.effects = new EffectsManager(this.scene, p, BLOOD_LEVELS[this.settings.data.blood]);
    this.effects.onShellLand = (pos) => this.audio.enabled && this.audio.shellTink(pos);
    this.loadMap(startMap);
    addEventListener('resize', () => this.resize()); this.resize();
    progress?.(1, 'Pronto'); await frame();
    // cena do menu: câmera cinematográfica orbitando
    this.menuMode = true; this.loop = this.loop.bind(this); this.last = performance.now(); requestAnimationFrame(this.loop);
  }

  // troca de mapa: desmonta o anterior (geometria, céu, luzes, poeira) e monta o novo
  loadMap(id) {
    if (!MAPS[id]) id = 'desert_compound';
    if (this.mapDef?.id === id) return;
    const p = this.settings.preset;
    if (this.mapGroup) {
      this.scene.remove(this.mapGroup); this.mapGroup.traverse((o) => { o.geometry?.dispose?.(); });
      for (const o of [this.sky, this.hemi, this.sun, this.sun?.target, this.dust]) if (o) this.scene.remove(o);
      this.effects?.clearTransient?.(); this.effects?.clearDecals?.(); for (const gb of this.effects?.gibs || []) gb.m.removeFromParent(); if (this.effects) this.effects.gibs = [];
    }
    this.mapDef = MAPS[id].define();
    this.world = new World();
    this.world.bounds = { minX: this.mapDef.bounds.minX, maxX: this.mapDef.bounds.maxX, minZ: this.mapDef.bounds.minZ, maxZ: this.mapDef.bounds.maxZ };
    for (const b of this.mapDef.solids) this.world.add(b);
    this.nav = new NavGrid(this.world);
    this.mapGroup = buildMap(this.scene, this.mapDef, p);
    this.setupEnvironment();
    this.hud.buildMinimap(this.mapDef);
    this.applyGraphics();
  }

  get routes() { return this.mapDef.routes || ROUTES; }
  get holds() { return this.mapDef.holds || HOLDS; }

  setupEnvironment() {
    const m = this.mapDef;
    this.scene.fog = new THREE.Fog(m.fog.color, m.fog.near, m.fog.far);
    // céu com gradiente e halo do sol
    const sunDir = new THREE.Vector3(...m.sun.dir).normalize(); this.sunDir = sunDir;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: sunDir }, uHor: { value: new THREE.Vector3(...(m.sky?.horizon || [0.86, 0.76, 0.6])) }, uZen: { value: new THREE.Vector3(...(m.sky?.zenith || [0.32, 0.52, 0.78])) } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun; uniform vec3 uHor; uniform vec3 uZen;
        void main(){ float h = max(vDir.y, 0.0);
          vec3 horizon = uHor, zen = uZen;
          vec3 c = mix(horizon, zen, pow(h, 0.55));
          float s = max(dot(normalize(vDir), uSun), 0.0);
          c += vec3(1.0,0.85,0.6) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.25);
          if (vDir.y < 0.0) c = horizon * 0.95;
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    sky.renderOrder = -10; this.sky = sky; this.scene.add(sky);
    // mapa de ambiente (reflexos/iluminação indireta) gerado do próprio céu + chão de areia
    const envScene = new THREE.Scene(); envScene.add(sky.clone());
    const envGround = new THREE.Mesh(new THREE.CircleGeometry(300, 24), new THREE.MeshBasicMaterial({ color: m.envGround ?? 0xb59a74 })); envGround.rotation.x = -Math.PI / 2; envGround.position.y = -2; envScene.add(envGround);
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
    if (cfg.mode === 'train') cfg = { ...cfg, map: 'treino', economy: 'infinite', team: 'atk', allies: 0, enemies: Math.max(1, cfg.enemies || 6), roundsToWin: 99, roundTime: 99999, friendlyFire: false };
    this.loadMap(cfg.map || this.mapDef.id);
    this.cfg = { ...MODE_DEFAULTS, mode: 'bomb', economy: 'comp', ...cfg };
    this.economy = new EconomyManager({ infinite: this.cfg.economy === 'infinite' });
    this.grenades?.reset(); this.grenades = new GrenadeSystem(this);
    this.tknives?.reset(); this.tknives = new ThrowKnifeSystem(this);
    this.projectiles?.reset(); this.projectiles = new ProjectileSystem(this);
    this.bomb?.model.removeFromParent(); this.bomb = new BombSystem(this, this.mapDef.sites);
    this.buyMenu ||= this.input.isTouch || /[?&]radial=1/.test(location.search) ? new RadialBuyMenu(this) : new BuyMenu(this); this.closeBuyMenu();
    for (const pk of this.pickups) pk.mesh.removeFromParent(); this.pickups = [];
    for (const b of this.bots) this.scene.remove(b.model.root);
    if (this.player) this.viewScene.remove(this.player.viewRoot);
    this.actors = []; this.bots = [];
    const player = this.player = new Player({ name: 'Você', team: cfg.team, camera: this.camera, viewScene: this.viewScene });
    player.knifeSkin = this.settings.data.knifeSkin || 'tactical'; player.inventory[3] = player.makeKnife();
    // sombra do próprio corpo no chão: modelo 3D invisível que só projeta sombra
    if (this.playerShadow) this.playerShadow.root.removeFromParent();
    this.playerShadow = new CharacterModel(cfg.team, 0); this.scene.add(this.playerShadow.root);
    player.setFxTextures(this.effects.tex);
    this.actors.push(player);
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    const persIds = Object.keys(PERSONALITIES);
    const mkBot = (team, level, i) => {
      let lv = level;
      if (cfg.mixed) lv = Math.max(1, Math.min(7, level + Math.round((Math.random() - 0.5) * 2.2)));
      const persId = i === 0 ? 'lider' : persIds[(Math.random() * persIds.length) | 0];
      const bot = new Bot({ name: names.pop() || `Bot ${i}`, team, difficulty: DIFFICULTIES[lv - 1], personality: PERSONALITIES[persId], personalityId: persId });
      bot.knifeSkin = Object.keys(KNIVES)[(Math.random() * 5) | 0]; bot.inventory[3] = bot.makeKnife();
      bot.model = new CharacterModel(team, i);
      this.scene.add(bot.model.root);
      this.actors.push(bot); this.bots.push(bot);
    };
    const enemyTeam = cfg.team === 'atk' ? 'def' : 'atk';
    for (let i = 0; i < cfg.allies; i++) mkBot(cfg.team, cfg.diffAlly, i);
    for (let i = 0; i < cfg.enemies; i++) mkBot(enemyTeam, cfg.diffEnemy, i);

    for (const a of this.actors) a.money = this.economy.startMoney();
    this.applyGraphics();
    this.rounds = new RoundManager({ roundsToWin: cfg.roundsToWin, roundTime: cfg.roundTime, freezeTime: this.cfg.freezeTime, roundEndDelay: this.cfg.roundEndDelay, bomb: this.cfg.mode === 'bomb' });
    this.rounds.on('bombPlanted', () => this.onBombEvent('plantedRound'));
    this.rounds.on('roundPrepare', () => this.prepareRound());
    this.rounds.on('roundStart', () => { this.audio.ui('roundStart'); this.hud.message('Valendo!', this.cfg.mode === 'bomb' ? (this.player.team === 'atk' ? 'Plante a bomba no A ou no B' : 'Defenda os bombsites A e B') : '', 1.6); });
    this.rounds.on('roundEnd', (e) => this.onRoundEnd(e));
    this.rounds.on('matchOver', (e) => this.onMatchOver(e));
    this.matchStats = { kills: 0, deaths: 0, start: this.time };
    this.train = this.cfg.mode === 'train' ? { kills: 0, heads: 0, shots: 0, hits: 0, t0: this.time } : null; this.hud.training?.(null); this.matrixK = 0; this.hud.matrix?.(0);
    this.menuMode = false; this.running = true; this.paused = false;
    this.hud.show(true);
    this.rounds.startMatch();
  }

  prepareRound() {
    const sp = this.mapDef.spawns, idx = { atk: 0, def: 0 };
    const shuffled = { atk: [...sp.atk].sort(() => Math.random() - 0.5), def: [...sp.def].sort(() => Math.random() - 0.5) };
    this.effects.clearTransient(); this.effects.clearDecals();
    this.grenades.reset(); this.tknives.reset(); this.projectiles.reset(); this.bomb.reset(); this.closeBuyMenu();
    for (const pk of this.pickups) pk.mesh.removeFromParent(); this.pickups = [];
    this.blackboard.atk.clear(); this.blackboard.def.clear(); this.minimapPings = []; this.lastShotAt.clear();
    this.nav.cost.fill(1);
    const R = this.routes, plans = Object.keys(R), mainPlan = plans[(Math.random() * plans.length) | 0];
    this.targetSite = R[mainPlan].at(-1) === 'Bomb A' ? 'A' : 'B';
    const holdKeys = ['A', 'B', 'A', 'B', 'mid']; let holdI = 0;
    for (const a of this.actors) {
      const [x, z] = shuffled[a.team][idx[a.team]++ % shuffled[a.team].length];
      a.x = x + (Math.random() - 0.5) * 0.4; a.z = z + (Math.random() - 0.5) * 0.4; a.y = 0;
      a.yaw = a.team === 'atk' ? -Math.PI / 2 : Math.PI / 2; a.pitch = 0;
      a.resetForRound(this.cfg.startHealth, 0); a.hasBomb = false; a.blindT = 0;
      if (this.cfg.economy === 'infinite') a.money = ECONOMY.max;
      if (a.isBot) {
        this.botBuy(a);
        a.routeName = Math.random() < 0.35 + a.diff.coordination * 0.5 ? mainPlan : plans[(Math.random() * plans.length) | 0];
        a.routeIdx = 0; const hk = holdKeys.length ? holdKeys[holdI++ % holdKeys.length] : null; const list = hk ? this.holds[hk] : null; a.holdWp = list?.length ? list[(Math.random() * list.length) | 0] : null;
        a.holdUntil = 25 + Math.random() * 30 * (1 - a.aggression);
        a.onRoundStart(this);
        a.model.reset(); a.model.root.visible = true; a.model.setWeapon(a.weapon.def.id, a.weapon.def.skin);
      } else a.showWeapon();
    }
    // bomba para um Terrorista aleatório
    if (this.cfg.mode === 'bomb') { const ts = this.actors.filter((a) => a.team === 'atk'); if (ts.length) this.bomb.assign(ts[(Math.random() * ts.length) | 0]); }
    this.buyTimeLeft = this.cfg.freezeTime + ECONOMY.buyTime;
    this.spectating = null; this.playerBlind = 0; this.deathCam = null;
    const p = this.player;
    this.hud.message(`Round ${this.rounds.round}`, `${p.team === 'atk' ? 'Terroristas' : 'Contra-Terroristas'} · $${p.money} · aperte B para comprar${p.hasBomb ? ' · você está com a bomba' : ''}`, this.cfg.freezeTime - 0.5);
    this.audio.ui('click');
  }

  // ---------- Compra ----------
  canBuyNow() { if (this.cfg.mode === 'train') return true; return this.player.alive && (this.cfg.economy === 'infinite' ? this.rounds.phase !== 'end' : this.buyTimeLeft > 0) && this.rounds.phase !== 'over'; }
  openBuyMenu() {
    if (!this.canBuyNow()) { this.hud.message('', 'O tempo de compra acabou', 1.2); return; }
    this.buyMenu.open(); this.buyOpen = true; if (document.pointerLockElement) document.exitPointerLock();
  }
  closeBuyMenu() { this.buyMenu?.close(); this.buyOpen = false; if (this.running && !this.input.isTouch && this.input.enabled && !document.pointerLockElement && !this.paused) this.input.requestLock(); }
  playerBuy(id) {
    const p = this.player; if (!id.startsWith('knife:') && !this.canBuyNow()) { this.buyMenu.flash('Tempo de compra encerrado', false); return; }
    const r = buy(p, id);
    if (!r.ok) { this.buyMenu.flash(r.reason, false); this.audio.ui('lose'); return; }
    if (r.dropped && r.dropped.def.id !== 'pistol') this.spawnPickup(r.dropped, p.x - Math.sin(p.yaw) * 0.8, p.z - Math.cos(p.yaw) * 0.8);
    if (r.skin) { this.settings.set('knifeSkin', p.knifeSkin); p.showWeapon(); this.buyMenu.flash(`Faca equipada: ${KNIVES[p.knifeSkin].name}`, true); this.buyMenu.render(); this.audio.ui('click'); return; }
    p.lastBuy = [...(p.boughtThisRound || [])];
    this.settings.set('lastBuy', p.lastBuy);
    if (p.inventory[p.slot]) p.inventory[p.slot].equipping = Math.min(p.inventory[p.slot].equipping, 0.3);
    p.showWeapon(); this.audio.ui('click'); this.buyMenu.flash(`Comprado: ${r.name || id}`, true); this.buyMenu.render();
  }
  rebuy() { const list = this.settings.data.lastBuy || []; for (const id of list) { const r = buy(this.player, id); if (r.ok && r.dropped && r.dropped.def.id !== 'pistol') this.spawnPickup(r.dropped, this.player.x, this.player.z); } this.player.showWeapon(); this.buyMenu.render(); this.audio.ui('click'); }
  botBuy(b) {
    const team = this.actors.filter((a) => a.team === b.team), avg = team.reduce((s, a) => s + a.money, 0) / team.length;
    for (const id of botShoppingList(b, { round: this.rounds.round, teamAvgMoney: avg })) buy(b, id);
    if (b.inventory[1]) b.switchTo(1); else b.switchTo(2);
    if (b.weapon) b.weapon.equipping = 0;
  }

  // ---------- Armas no chão ----------
  spawnPickup(ws, x, z, mesh) {
    if (!mesh) { mesh = buildWeaponModel(ws.def.id, { optic: ws.def.optic }).group; flattenMerge(mesh); mesh.position.set(x, 0.04, z); mesh.rotation.set(0, Math.random() * 6, Math.PI / 2); this.scene.add(mesh); }
    this.pickups.push({ ws, x, z, mesh, t: this.time });
  }
  tryPickup(a, pressE) {
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i]; if (this.time - pk.t < 0.6) continue;
      if (a.isBot && pk.ws.def.category === 'special') continue; // bots não usam armas especiais
      const slot = pk.ws.def.slot, d = Math.hypot(pk.x - a.x, pk.z - a.z);
      if (d > (pressE ? 1.8 : 0.9)) continue;
      if (!pressE && a.inventory[slot]) continue;            // passar por cima só pega se o slot está vazio
      if (a.inventory[slot]) { const old = a.inventory[slot]; this.spawnPickup(old, a.x, a.z); }
      a.inventory[slot] = pk.ws; pk.ws.equipping = 0; a.switchTo(slot);
      pk.mesh.removeFromParent(); this.pickups.splice(i, 1);
      if (a === this.player) { a.showWeapon(); this.audio.reload('switch', null, true, 0.4); } else a.model.setWeapon(a.weapon.def.id);
      return true;
    }
    return false;
  }
  dropWeapon(a) {
    if (a.slot === 3 && a.hasBomb) { this.bomb.drop(a); return; }
    if (a.slot !== 1 && a.slot !== 2) return;
    const ws = a.inventory[a.slot]; if (!ws) return;
    a.inventory[a.slot] = null; this.spawnPickup(ws, a.x - Math.sin(a.yaw) * 1.0, a.z - Math.cos(a.yaw) * 1.0);
    a.switchTo(a.inventory[1] ? 1 : a.inventory[2] ? 2 : 3); if (a === this.player) a.showWeapon();
  }

  onRoundEnd(e) {
    const mine = e.winner === this.player.team;
    setTimeout(() => { if (this.rounds?.phase !== 'over') this.voices?.play(mine ? 'roundWin' : 'roundLose'); }, 700);
    if (e.kind === 'explode') this.bomb.explode();
    this.bomb.planting = null; this.bomb.defusing = null;
    const pay = this.economy.roundEnd(this.actors, e.winner, { planted: e.planted });
    this.hud.money(this.player.money, pay[this.player.id]);
    this.hud.message(mine ? 'Round vencido' : 'Round perdido', `${e.reason} · +$${pay[this.player.id]}`, this.cfg.roundEndDelay - 0.5);
    this.audio.ui(mine ? 'win' : 'lose');
    for (const a of this.actors) if (a.alive && a.team === e.winner) a.score += 1;
  }

  onMatchOver(e) {
    const won = e.winner === this.player.team, p = this.player;
    if (won) setTimeout(() => this.voices?.play('matchWin', { force: true }), 900);
    this.stats.recordMatch({ won, kills: p.kills, deaths: p.deaths, assists: p.assists, difficulty: this.cfg.diffEnemy, rounds: this.rounds.round,
      roundsWon: this.rounds.score[p.team], time: this.time - this.matchStats.start, score: `${this.rounds.score.atk}-${this.rounds.score.def}` });
    this.running = false;
    this.onMatchEnd?.({ won, score: e.score, actors: this.actors, team: p.team });
  }

  // ---------- Modo treino ----------
  updateTraining(dt) {
    const T = this.train ||= { kills: 0, heads: 0, shots: 0, hits: 0, t0: this.time };
    this.player.money = ECONOMY.max; // dinheiro infinito: compra qualquer arma quantas vezes quiser
    const sp = this.mapDef.spawns.def;
    for (const a of this.actors) {
      // munição infinita na reserva
      for (const k of [1, 2]) { const w = a.inventory[k]; if (w && Number.isFinite(w.def.reserve) && w.reserve < w.def.reserve) w.reserve = w.def.reserve; }
      if (a.alive) continue;
      a.respawnT = (a.respawnT ?? 1.6) - dt; if (a.respawnT > 0) continue; a.respawnT = undefined;
      let x, z; if (a === this.player) [x, z] = this.mapDef.spawns.atk[0]; else { const far = sp.filter(([px, pz]) => Math.hypot(px - this.player.x, pz - this.player.z) > 6); [x, z] = (far.length ? far : sp)[(Math.random() * (far.length || sp.length)) | 0]; }
      a.resetForRound(100, a === this.player ? 100 : 0, false); a.alive = true; a.health = 100; a.x = x + (Math.random() - 0.5); a.z = z + (Math.random() - 0.5); a.y = 0; a.vx = a.vz = a.vy = 0;
      if (a.isBot) { a.model.reset(); a.model.root.visible = true; a.model.setWeapon(a.weapon.def.id, a.weapon.def.skin); a.yaw = Math.atan2(a.x - this.player.x, a.z - this.player.z); }
      else { a.switchTo(a.inventory[1] ? 1 : 2); a.showWeapon(); this.deathCam = null; }
    }
    const acc = T.shots ? Math.round(T.hits / T.shots * 100) : 0, hs = T.kills ? Math.round(T.heads / T.kills * 100) : 0, min = Math.max(1 / 60, (this.time - T.t0) / 60);
    this.hud.training?.(`TREINO · abates ${T.kills} · headshots ${hs}% · precisão ${acc}% · ${(T.kills / min).toFixed(1)} abates/min`);
  }

  aliveCount() { const c = { atk: 0, def: 0 }; for (const a of this.actors) if (a.alive) c[a.team]++; return c; }

  teamObjective(bot) {
    const wp = (name) => this.mapDef.waypoints.find((w) => w.name === name);
    const elapsed = this.cfg.roundTime - this.rounds.timer;
    const jit = () => (Math.random() - 0.5) * 3;
    if (bot.team === 'atk') {
      const route = this.routes[bot.routeName] || Object.values(this.routes)[0];
      let w = wp(route[bot.routeIdx]);
      if (Math.hypot(w.x - bot.x, w.z - bot.z) < 4 && bot.routeIdx < route.length - 1) { bot.routeIdx++; w = wp(route[bot.routeIdx]); }
      if (bot.routeIdx === route.length - 1 && Math.hypot(w.x - bot.x, w.z - bot.z) < 4) {
        if (this.cfg.mode === 'bomb') return [w.x + jit() * 2, w.z + jit() * 2];
        return [36 + Math.random() * 6, (Math.random() - 0.5) * 16];
      }
      return [w.x + jit(), w.z + jit()];
    }
    if (this.cfg.mode === 'bomb' || elapsed < bot.holdUntil) { const w = wp(bot.holdWp); return [w.x + jit(), w.z + jit()]; }
    // defensores partem para caçar após segurar posição
    const route = [...(this.routes[bot.routeName] || Object.values(this.routes)[0])].reverse();
    bot.defIdx ??= 0;
    let w = wp(route[Math.min(bot.defIdx, route.length - 1)]);
    if (Math.hypot(w.x - bot.x, w.z - bot.z) < 4) { bot.defIdx++; if (bot.defIdx >= route.length) return [-36 - Math.random() * 6, (Math.random() - 0.5) * 16]; w = wp(route[bot.defIdx]); }
    return [w.x + jit(), w.z + jit()];
  }

  // bombsite alvo do portador: o do plano da equipe (ou o mais próximo)
  bombTargetSite(bot) {
    const route = this.routes[bot.routeName]; const name = route ? route.at(-1).slice(-1) : this.targetSite;
    return this.mapDef.sites.find((s) => s.name === name) || this.mapDef.sites[0];
  }
  isNearestToBomb(bot) {
    const d = this.bomb.dropped; if (!d) return false;
    let best = null, bd = Infinity;
    for (const a of this.actors) if (a.alive && a.team === 'atk' && a.isBot) { const dd = Math.hypot(a.x - d.x, a.z - d.z); if (dd < bd) { bd = dd; best = a; } }
    return best === bot;
  }
  isBlinded(a) { return (a.blindT || 0) > 0; }
  smokeBlocks(ax, ay, az, bx, by, bz) { return this.grenades?.smokeBlocks(ax, ay, az, bx, by, bz); }
  pingMinimap(x, z, team) { if (team !== this.player.team) { this.minimapPings.push({ x, z, t: this.time }); if (this.minimapPings.length > 30) this.minimapPings.shift(); } }

  // eventos da bomba: rádio, mensagens, recompensas
  onBombEvent(kind, actor, site) {
    const p = this.player;
    if (kind === 'planted') {
      this.economy.objectiveReward(actor, 'plant'); this.hud.message('Bomba plantada', `Bombsite ${site?.name || ''} · ${p.team === 'def' ? 'desarme em 40 s!' : 'proteja a bomba'}`, 2.5);
      this.audio.ui('roundStart'); if (actor === p) { this.hud.money(p.money, 300); this.voices?.play('plant', { force: true }); }
      for (const b of this.bots) if (b.team === 'def') b.decT = 0;
    }
    if (kind === 'defused') { this.economy.objectiveReward(actor, 'defuse'); if (actor === p) { this.hud.money(p.money, 300); this.voices?.play('defuse', { force: true }); } }
    if (kind === 'dropped' && p.team === 'atk') this.hud.radio(actor.name, 'Derrubei a bomba!', 'atk');
    if (kind === 'pickup' && p.team === 'atk' && actor !== p) this.hud.radio(actor.name, 'Peguei a bomba.', 'atk');
    if (kind === 'pickup' && actor === p) this.hud.message('', 'Você pegou a bomba', 1.5);
  }

  // ---------- Granadas ----------
  throwGrenade(a, strong = true) {
    const w = a.inventory[4]; if (!w) return false;
    const type = w.def.grenade.id, d = this.aimDir(a);
    const pitchBoost = strong ? 0.12 : 0.05, pitch = a.pitch + pitchBoost;
    const dx = -Math.sin(a.yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(a.yaw) * Math.cos(pitch);
    const ox = a.x + d.x * 0.4, oy = a.eyeY - (strong ? 0.05 : 0.4), oz = a.z + d.z * 0.4;
    this.grenades.throw(a, type, ox, oy, oz, dx, dy, dz, strong ? 15 : 7);
    a.consumeGrenade();
    if (a === this.player) { this.audio.throwWhoosh(); } else { a.model.kick(); }
    return true;
  }

  // ---------- Execução pelas costas com a faca ----------
  // Chegando por trás (até 1,6 m, dentro de 70° das costas) o ataque de faca vira execução:
  // agarra, inclina a cabeça para trás, corta o pescoço e a artéria jorra em pulsos.
  backstabTarget(p) {
    for (const b of this.bots) {
      if (!b.alive || b.heldBy || (b.team === p.team && !this.cfg.friendlyFire)) continue;
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d > 1.6 || Math.abs(p.y - b.y) > 0.6) continue;
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);              // para onde o bot olha
      if ((dx * fx + dz * fz) / d > -Math.cos(70 * Math.PI / 180)) continue; // precisa estar atrás dele
      const ax = -Math.sin(p.yaw), az = -Math.cos(p.yaw);              // e o jogador olhando para ele
      if ((-dx * ax - dz * az) / d < 0.5) continue;
      if (!this.world.lineOfSight(p.x, p.eyeY, p.z, b.x, b.eyeY, b.z)) continue;
      return b;
    }
    return null;
  }

  startTakedown(p, v) {
    v.heldBy = p; v.vx = v.vz = 0; p.scoped = false;
    this.takedown = { v, t: 0, cut: false, sx: p.x, sz: p.z, syaw: p.yaw, spitch: p.pitch };
    this.audio.knifeSwing?.(null, true);
  }

  updateTakedown(dt) {
    const T = this.takedown, p = this.player, v = T.v; T.t += dt;
    const k = Math.min(1, T.t / 0.3), e = k * k * (3 - 2 * k);
    // jogador encaixa atrás da vítima, olhando para o pescoço
    const bx = v.x + Math.sin(v.yaw) * 0.5, bz = v.z + Math.cos(v.yaw) * 0.5;
    p.x = T.sx + (bx - T.sx) * e; p.z = T.sz + (bz - T.sz) * e; p.vx = p.vz = 0;
    let dy = v.yaw - T.syaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    p.yaw = T.syaw + dy * e; p.pitch = T.spitch + (-0.35 - T.spitch) * e;
    // corte: a faca atravessa o pescoço
    if (!T.cut && T.t >= 0.55) {
      T.cut = true; p.weapon.sinceShot = 0; p.shake += 0.4;
      const n = v.model.neckWorld(new THREE.Vector3()), side = { x: Math.cos(v.yaw), y: 0.1, z: -Math.sin(v.yaw) };
      this.audio.impact('flesh', n); this.audio.hitConfirm(false);
      this.effects.bloodHit(n.x, n.y, n.z, side, this.world, true);
      v.model.arteryT = 3.2; v.model.cutThroat = true;
      v.health = 0; v.alive = false;
      this.handleKill(v, p, { ...p.weapon.def, name: 'Execução' }, false, { x: -Math.sin(v.yaw), y: 0, z: -Math.cos(v.yaw) });
      this.hud.message('', 'EXECUÇÃO!', 1.4);
    }
    if (T.t >= 1.15) { v.heldBy = null; this.takedown = null; }
  }

  updatePlayerShadow(dt) {
    const sh = this.playerShadow, p = this.player; if (!sh) return;
    const show = p.alive && this.settings.preset.shadows; sh.root.visible = show; if (!show) return;
    if (sh.currentWeapon !== p.weapon.def.id || !sh.shadowReady) { sh.setWeapon(p.weapon.def.id, p.weapon.def.skin); this.shadowOnly(sh.root); sh.shadowReady = true; }
    sh.root.position.set(p.x, p.y, p.z); sh.root.rotation.y = p.yaw;
    sh.animate(dt, { speed: Math.hypot(p.vx, p.vz), aimPitch: p.pitch, crouch: Math.max(0, Math.min(1, (1.8 - p.height) / 0.6)), reload: p.weapon.reloading > 0 ? 1 - p.weapon.reloading / (p.weapon.reloadTotal || p.weapon.def.reloadTime) : -1 });
  }
  shadowOnly(root) {
    const m = this._shadowMat ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    root.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = true; o.receiveShadow = false; } });
  }

  // headshot fatal: com sangue ligado a cabeça explode; sem sangue só o capacete voa
  blowHead(victim, pos, dir) {
    if (this.effects.blood > 0) { victim.model.explodeHead(dir.x, dir.z); this.effects.headGib(pos.x, pos.y, pos.z, dir, this.world); this.audio.impact('flesh', pos); }
    else victim.model.popHelmet(dir.x, dir.z);
  }

  autoFireEnabled() { const v = this.settings.data.autoFire; return v === 'on' || (v !== 'off' && this.input.isTouch); }
  autoFireTarget(p, dt) {
    const none = { hold: false, press: false }; this.autoAim = null;
    if (!this.autoFireEnabled() || !p.alive || this.buyOpen || !this.rounds || this.rounds.phase !== 'live') { p.autoT = 0; return none; }
    const w = p.weapon, c = w?.def.category; if (!w || ['grenade', 'throwknife'].includes(c) || w.def.projectile === 'arrow') return none;
    const d = this.aimDir(p), ox = p.x, oy = p.eyeY, oz = p.z, range = w.isMelee ? (w.def.range || 2) : Math.min(w.def.range || 120, 120);
    let best = null, bt = range;
    for (const e of this.actors) { if (!e.alive || e === p || e.team === p.team) continue; const h = e.rayHit(ox, oy, oz, d.x, d.y, d.z, bt); if (h) { bt = h.t; best = e; } }
    if (!best) { p.autoT = 0; return none; }
    const wh = this.world.raycast(ox, oy, oz, d.x, d.y, d.z, bt); if (wh || this.smokeBlocks?.(ox, oy, oz, best.x, best.eyeY, best.z)) { p.autoT = 0; return none; }
    p.autoT = (p.autoT || 0) + dt; this.autoAim = best;
    if (p.autoT < 0.09) return none; // tempinho de reação, como um jogador
    // automáticas seguram o gatilho; semiautomáticas "tocam" o gatilho no ritmo da arma
    return w.def.auto ? { hold: true, press: p.autoT - dt < 0.09 } : { hold: false, press: w.cooldown <= 0 && !w.busy };
  }

  // rastreio de mira: depois de matar, a mira "gruda" no inimigo visível mais próximo do centro da tela.
  // Fica mais forte a cada abate da sequência (1 → 5) e sobe do peito para a cabeça. Pode desligar nas configurações.
  aimTrack(p, dt) {
    this.trackTarget = null;
    const lvl = p.streakLevel || 0;
    if (!lvl || this.settings.data.aimTrack === false || !p.alive || this.buyOpen || !this.rounds || this.rounds.phase !== 'live') return;
    const w = p.weapon, c = w?.def.category; if (!w || ['grenade', 'throwknife', 'melee'].includes(c)) return;
    const d = this.aimDir(p), ox = p.x, oy = p.eyeY, oz = p.z, hk = Math.min(1, (lvl - 1) / 3);
    let best = null, bestAng = (7 + lvl * 2.5) * Math.PI / 180, bv = null;
    for (const e of this.actors) {
      if (!e.alive || e === p || e.team === p.team) continue;
      const ty = e.y + e.height * 0.66 + (e.eyeY + 0.03 - (e.y + e.height * 0.66)) * hk;
      const vx = e.x - ox, vy = ty - oy, vz = e.z - oz, dist = Math.hypot(vx, vy, vz); if (dist < 0.5 || dist > 90) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, (vx * d.x + vy * d.y + vz * d.z) / dist))); if (ang >= bestAng) continue;
      if (this.world.raycast(ox, oy, oz, vx / dist, vy / dist, vz / dist, dist - 0.3) || this.smokeBlocks?.(ox, oy, oz, e.x, ty, e.z)) continue;
      best = e; bestAng = ang; bv = { vx, vy, vz, dist };
    }
    if (!best) return;
    const wantYaw = Math.atan2(-bv.vx, -bv.vz), wantPitch = Math.asin(bv.vy / bv.dist);
    const s = 1 - Math.exp(-dt * (2.5 + lvl * 2.5)) * (p.ads ? 0.8 : 1);
    let dy = wantYaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    p.yaw += dy * s; p.pitch += (wantPitch - p.pitch) * s;
    this.trackTarget = best;
  }

  // efeito Matrix: onde cada inimigo visível vai estar daqui a ~0,4 s (posição prevista na tela)
  matrixGhosts() {
    const p = this.player, out = [], v = this._mv ||= new THREE.Vector3(), slow = 1 - this.matrixK, ahead = 0.4;
    this.camera.updateMatrixWorld(); // projeção com a câmera deste quadro
    for (const e of this.actors) {
      if (!e.alive || e === p || e.team === p.team) continue;
      const cy = e.y + e.height * 0.66;
      const dx = e.x - p.x, dy = cy - p.eyeY, dz = e.z - p.z, L = Math.hypot(dx, dy, dz);
      if (L > 90 || this.world.raycast(p.x, p.eyeY, p.z, dx / L, dy / L, dz / L, L - 0.4)) continue;
      v.set(e.x, cy, e.z).project(this.camera); if (v.z > 1) continue; const now = { x: v.x, y: v.y };
      v.set(e.x + e.vx * slow * ahead, cy + Math.max(-0.5, e.vy * slow * ahead), e.z + e.vz * slow * ahead).project(this.camera);
      out.push({ x0: now.x, y0: now.y, x: v.x, y: v.y, d: L });
    }
    return out;
  }

  // faca de arremesso: sai da altura dos olhos na direção da mira
  throwKnife(a) {
    const d = this.aimDir(a), w = a.inventory[5];
    this.tknives.throw(a, a.x + d.x * 0.5, a.eyeY - 0.05 + d.y * 0.5, a.z + d.z * 0.5, d.x, d.y + 0.02, d.z);
    a.throwKnives = w.mag; a.refreshThrowKnives();
    if (!a.inventory[5] && a.slot === 5) { a.switchTo(a.inventory[1] ? 1 : 2); if (a === this.player) a.showWeapon(); }
    this.emitSound(a, 6, 'throw');
  }

  knifeHit(owner, victim, dmg, head, dir, pos) { this.projectileHit(owner, victim, dmg, head, dir, pos, { id: 'tknife', name: 'Faca de arremesso', category: 'throwknife' }); }

  projectileHit(owner, victim, dmg, head, dir, pos, def) {
    if (!victim.alive) return;
    const armored = head ? victim.helmet : victim.armor > 0;
    let hp = armored ? dmg * 0.85 : dmg, ar = armored ? dmg * 0.15 : 0;
    if (head && owner === this.player && victim.team !== owner.team) { hp = victim.health + 999; ar = 0; } // headshot = 1 tiro
    const { killed, dealt } = applyDamage(victim, { health: Math.max(1, Math.round(hp)), armor: Math.round(ar) });
    victim.damageBy.set(owner, (victim.damageBy.get(owner) || 0) + dealt);
    this.effects.bloodHit(pos.x, pos.y, pos.z, dir, this.world, head);
    this.audio.impact('flesh', pos);
    if (owner === this.player) { this.hud.hitmarker(head); this.audio.hitConfirm(head); }
    if (victim === this.player) this.onPlayerHurt(owner, dealt);
    if (victim.isBot && !killed) { victim.model.hit(dir.x, dir.z); victim.heard = { x: owner.x, z: owner.z, t: this.time, dist: 0 }; }
    if (head && killed) { this.effects.headshotBurst(pos.x, pos.y, pos.z, dir, this.world); if (victim.isBot) this.blowHead(victim, pos, dir); }
    if (owner === this.player) this.stats.recordHit(def.id, head);
    if (killed) this.handleKill(victim, owner, def, head, dir);
  }

  // IA: decide arremessar granada (tipo, alvo) de forma justa (só sobre o que sabe)
  botConsiderGrenade(bot, info) {
    if (!bot.grenades.length || this.rounds.phase !== 'live' || bot.target || bot.blindT > 0) return;
    if (this.time - (bot.lastNadeT || -99) < 6 || Math.random() > 0.35 + bot.diff.coordination * 0.3) return;
    const has = (t) => bot.grenades.includes(t);
    let type = null, tx, tz;
    if (info && this.time - info.t < 5) {
      const d = Math.hypot(info.x - bot.x, info.z - bot.z);
      if (d > 6 && d < 28) {
        if (has('he') && Math.random() < 0.6) type = 'he';
        else if (has('molotov') && Math.random() < 0.6) type = 'molotov';
        else if (has('flash') && bot.state === 'hunt') type = 'flash';
        tx = info.x; tz = info.z;
      }
    }
    // fumaça: Terroristas cobrindo a entrada do bombsite; CT para atrasar o ataque
    if (!type && has('smoke') && this.cfg.mode === 'bomb' && bot.team === 'atk' && !this.rounds.bombPlanted) {
      const site = this.bombTargetSite(bot), d = Math.hypot(site.x - bot.x, site.z - bot.z);
      if (d > 8 && d < 20) { type = 'smoke'; tx = site.x + 4; tz = site.z + (Math.random() - 0.5) * 4; }
    }
    if (!type && has('decoy') && Math.random() < 0.2) { type = 'decoy'; tx = bot.x + (Math.random() - 0.5) * 16; tz = bot.z + (Math.random() - 0.5) * 16; }
    if (!type) return;
    const dist = Math.hypot(tx - bot.x, tz - bot.z);
    // linha de arremesso livre até perto do alvo (senão a granada volta na cara)
    const dirx = (tx - bot.x) / dist, dirz = (tz - bot.z) / dist;
    if (!this.world.lineOfSight(bot.x, bot.eyeY, bot.z, bot.x + dirx * Math.min(dist, 6), bot.eyeY + 1.2, bot.z + dirz * Math.min(dist, 6))) return;
    bot.grenadeIdx = bot.grenades.indexOf(type); bot.refreshGrenadeSlot();
    const pitch = solveThrowPitch(dist * 0.9, -bot.eyeY, 15) - 0.12 + (Math.random() - 0.5) * 0.06 * (1 + bot.diff.mistakes * 6);
    const yaw0 = bot.yaw, p0 = bot.pitch; bot.yaw = Math.atan2(-dirx, -dirz); bot.pitch = pitch;
    this.throwGrenade(bot, true); bot.lastNadeT = this.time;
    bot.yaw = yaw0; bot.pitch = p0; bot.aimYaw = bot.yaw;
    if (bot.team === this.player.team && Math.random() < 0.7) this.hud.radio(bot.name, { he: 'Granada!', flash: 'Flash saindo!', smoke: 'Soltando fumaça.', molotov: 'Fogo na área!', decoy: 'Chamariz.' }[type], bot.team);
  }

  // dano de área (granada, fogo, bomba)
  applyAreaDamage(owner, victim, dmg, source, dir, ignoreArmor = false) {
    if (!victim.alive || dmg <= 0) return;
    if (source !== 'bomb' && owner && owner.team === victim.team && owner !== victim && !this.cfg.friendlyFire) return;
    let hp = dmg, ar = 0;
    if (!ignoreArmor && victim.armor > 0 && source !== 'molotov') { hp = dmg * 0.5; ar = dmg * 0.5; }
    const { killed, dealt } = applyDamage(victim, { health: Math.max(1, Math.round(hp)), armor: Math.round(ar) });
    if (owner && owner !== victim) victim.damageBy.set(owner, (victim.damageBy.get(owner) || 0) + dealt);
    if (victim === this.player && owner) this.onPlayerHurt(owner, dealt); else if (victim === this.player) { this.hud.damage(dealt, 0); this.audio.hurt(); }
    if (victim.isBot && !killed && dir) victim.model.hit(dir.x, dir.z);
    if (killed) this.handleKill(victim, source === 'bomb' ? null : owner, (source === 'inc' ? { id: 'inc', name: 'Fogo (incendiária)', category: 'grenade' } : null) || GRENADES[source] || WEAPONS[source] || { name: source === 'bomb' ? 'Bomba' : source, id: source, category: 'grenade' }, false, dir || { x: 0, y: 0, z: 1 });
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
    if (a.y < 0.05) return this.mapDef.groundAt?.(a.x, a.z) || 'sand';
    const near = this.world.query(a.x - 0.1, a.z - 0.1, a.x + 0.1, a.z + 0.1);
    for (const b of near) if (Math.abs(b.maxY - a.y) < 0.1 && a.x >= b.minX && a.x <= b.maxX && a.z >= b.minZ && a.z <= b.maxZ) return b.material;
    return 'sand';
  }

  emitSound(actor, radius, kind) {
    const ev = { x: actor.x, z: actor.z, radius, team: actor.team, kind };
    if (kind === 'shot' || kind === 'explosion') { this.pingMinimap(actor.x, actor.z, actor.team); if (actor.id) this.lastShotAt.set(actor, this.time); }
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
    if (actor === this.player || near) this.audio.reload(actor.weapon.def.id, { x: actor.x, y: actor.eyeY, z: actor.z }, actor === this.player, actor.weapon.reloadTotal || actor.weapon.def.reloadTime);
    if (actor.isBot) this.emitSound(actor, 9, 'reload');
  }

  onSwitch(actor) { actor.bowDraw = 0; if (actor.isBot) actor.model.setWeapon(actor.weapon.def.id); else actor.showWeapon(); }

  // ---------- Disparo (mesmas regras para jogador e bots) ----------
  fireWeapon(actor, pressed) {
    const w = actor.weapon, def = w.def;
    if (this.rounds.phase === 'freeze' || def.category === 'grenade') return false;
    if (!w.tryFire(pressed)) {
      if (actor === this.player && pressed && !w.isMelee && w.mag === 0 && !w.busy) { this.audio.dryFire(); if (w.startReload()) this.onReload(actor); }
      return false;
    }
    const isPlayer = actor === this.player;
    const ox = isPlayer ? this.camera.position.x : actor.x, oy = isPlayer ? this.camera.position.y : actor.eyeY, oz = isPlayer ? this.camera.position.z : actor.z;
    const hs = Math.hypot(actor.vx, actor.vz);
    // dispersão calculada com o estado ANTES do disparo atual
    // sequência de kills: cada kill (até 5) deixa a mira mais precisa
    // mirando pela mira: dispersão cai 65% (rifles) a 55% (pistolas)
    const adsK = actor === this.player ? (actor.adsT || 0) * Math.min(0.85, (def.category === 'pistol' ? 0.55 : 0.65) + (OPTICS[def.optic]?.adsBonus || 0)) : 0;
    const sharp = (1 - 0.15 * (actor.streakLevel || 0)) * (1 - adsK);
    const spread = w.isMelee ? 0 : sharp * Math.max(0, w.currentSpread({ moving: Math.min(1, hs / 5.4), airborne: !actor.onGround, crouching: actor.crouching, scoped: actor.scoped }) - def.spreadPerShot);
    const pellets = def.projectile ? 0 : (def.pellets || 1);
    if (def.projectile) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      const yaw = actor.yaw + Math.cos(a) * r, pitch = actor.pitch + Math.sin(a) * r;
      const dx = -Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      const power = def.projectile === 'arrow' ? (actor.bowPower ?? 1) : 1;
      const speed = def.speedMin ? def.speedMin + (def.speedMax - def.speedMin) * power : def.speedMax;
      this.projectiles.fire(actor, def, ox + dx * 0.35, oy + dy * 0.35 - 0.04, oz + dz * 0.35, dx, dy, dz, speed);
      this.projectiles.flying[this.projectiles.flying.length - 1].power = def.projectile === 'arrow' ? 0.35 + 0.65 * power : 1;
      actor.bowPower = undefined;
    }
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
      const ammo = AMMO[def.ammo]; let dmgMul = 1, wallbang = null;
      // munição perfurante: atravessa parede fina/caixa (até 45 cm) e continua com 55% do dano
      if (!victim && wh && ammo?.wall && wh.t < range - 1) {
        let exitT = -1;
        for (let k = 0.08; k <= 0.45; k += 0.06) { const px = wh.x + dx * k, py = wh.y + dy * k, pz = wh.z + dz * k; if (this.world.fits(px, py - 0.02, pz, 0.01, 0.04)) { exitT = k; break; } }
        if (exitT > 0) {
          const sx = wh.x + dx * exitT, sy = wh.y + dy * exitT, sz = wh.z + dz * exitT, rest = range - wh.t - exitT;
          const wh2 = this.world.raycast(sx, sy, sz, dx, dy, dz, rest); let m2 = wh2 ? wh2.t : rest;
          for (const t of this.actors) { if (t === actor || !t.alive || (t.team === actor.team && !this.cfg.friendlyFire)) continue; const h = t.rayHit(sx, sy, sz, dx, dy, dz, m2); if (h) { m2 = h.t; victim = t; zone = h.zone; } }
          wallbang = { x: sx, y: sy, z: sz };
          this.effects.impact(wh, { x: dx, y: dy, z: dz }); this.audio.impact(wh.material, wh);
          this.effects.impact({ ...wh, x: sx, y: sy, z: sz, nx: dx, ny: dy, nz: dz }, { x: dx, y: dy, z: dz });
          if (victim) { maxT = wh.t + exitT + m2; dmgMul = 0.55; }
        }
      }
      const hx = ox + dx * maxT, hy = oy + dy * maxT, hz = oz + dz * maxT;
      const dir = { x: dx, y: dy, z: dz };
      if (!w.isMelee) {
        // traçante a partir do cano (munição traçante/incendiária: todo tiro, mais grosso e colorido)
        const m = this.muzzleWorld(actor);
        if (ammo?.tracer) this.effects.tracer(m.x, m.y, m.z, hx, hy, hz, ammo.tracer, 3.2);
        else if (Math.random() < (isPlayer ? 0.35 : 0.6)) this.effects.tracer(m.x, m.y, m.z, hx, hy, hz);
        // projétil passando perto do jogador
        if (!isPlayer && this.player.alive) this.checkFlyby(ox, oy, oz, dx, dy, dz, maxT);
      }
      if (victim) {
        anyHit = true;
        const res = computeDamage(def, zone, maxT, victim);
        if (dmgMul !== 1) { res.health = Math.round(res.health * dmgMul); res.armor = Math.round((res.armor || 0) * dmgMul); }
        if (ammo?.burn) { victim.burnT = ammo.burn; victim.burnBy = actor; }
        const head = zone === 'head';
        if (head && isPlayer && victim.team !== actor.team) { res.health = victim.health + 999; res.armor = 0; } // headshot do jogador = morte na hora
        const { killed, dealt } = applyDamage(victim, res);
        victim.damageBy.set(actor, (victim.damageBy.get(actor) || 0) + dealt);
        this.effects.bloodHit(hx, hy, hz, dir, this.world, head);
        if (head && killed) { this.effects.headshotBurst(hx, hy, hz, dir, this.world); if (victim.isBot) this.blowHead(victim, { x: hx, y: hy, z: hz }, dir); }
        this.audio.impact('flesh', { x: hx, y: hy, z: hz });
        if (isPlayer) { this.hud.hitmarker(head); this.audio.hitConfirm(head); this.stats.recordHit(def.id, head); if (this.train && pI === 0) this.train.hits++; }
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
      if (def.silent) this.audio.bowShot(pos, true); else this.audio.gunshot(def, pos, { local: true });
      if (!w.isMelee && def.silent) { this.player.applyRecoil(w.recoilKick()); this.stats.recordShot(def.id); }
      else if (!w.isMelee) {
        { const mw = this.muzzleWorld(actor); this.effects.muzzleLight(mw.x, mw.y, mw.z, def.category === 'shotgun' || def.category === 'sniper' ? 1.6 : def.category === 'pistol' ? 0.8 : 1.1); }
        this.player.heat = Math.min(1.5, (this.player.heat || 0) + (def.category === 'smg' || def.category === 'rifle' || def.category === 'heavy' ? 0.06 : 0.12));
        { const rk = w.recoilKick(), f = (1 - 0.17 * (actor.streakLevel || 0)) * (1 - 0.3 * (actor.adsT || 0));
        this.player.shake += (def.kickShake || (def.category === 'sniper' || def.category === 'shotgun' ? 0.35 : 0.12)) * (1 - 0.15 * (actor.streakLevel || 0)); this.player.applyRecoil({ ...rk, pitch: rk.pitch * f, yaw: rk.yaw * f }); } this.player.flashT = 0.045; this.player.shake += def.category === 'sniper' || def.category === 'shotgun' ? 0.6 : def.id === 'magnum' ? 0.4 : 0.12;
        this.stats.recordShot(def.id);
        const m = this.player.models[this.player.modelKey(def)];
        if (m && def.id !== 'knife' && !def.perShellReload && !def.projectile) { m.eject.updateWorldMatrix(true, false); const v = new THREE.Vector3().setFromMatrixPosition(m.eject.matrixWorld); this.camera.localToWorld(v);
          const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
          this.effects.ejectShell(v, right, up); this.effects.muzzleSmoke(this.muzzleWorld(actor), this.aimDir(actor)); }
      }
    } else {
      const occluded = !this.world.lineOfSight(this.camera.position.x, this.camera.position.y, this.camera.position.z, pos.x, pos.y, pos.z);
      if (def.silent) this.audio.bowShot(pos, false, occluded); else this.audio.gunshot(def, pos, { occluded });
      if (!w.isMelee && !def.silent) { actor.model.kick(); const m = this.muzzleWorld(actor); this.effects.worldFlash(m.x, m.y, m.z, this.aimDir(actor)); }
    }
    if (isPlayer && this.train && !w.isMelee) this.train.shots++;
    if (def.silent) this.emitSound(actor, 7, 'throw');
    else if (AMMO[def.ammo]?.tracer && !w.isMelee) this.emitSound(actor, 75, 'shot'); // traçante entrega a posição de mais longe
    else if (!w.isMelee) this.emitSound(actor, def.category === 'sniper' ? 80 : 55, 'shot');
    if (w.mag === 0 && !w.isMelee && isPlayer && w.reserve > 0) setTimeout(() => { if (w.mag === 0 && w.startReload()) this.onReload(actor); }, 250);
    return true;
  }

  aimDir(a) { return { x: -Math.sin(a.yaw) * Math.cos(a.pitch), y: Math.sin(a.pitch), z: -Math.cos(a.yaw) * Math.cos(a.pitch) }; }

  muzzleWorld(actor) {
    if (actor === this.player) {
      const m = this.player.models[this.player.modelKey(actor.weapon.def)];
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
    this.hud.damage(dmg, rel); this.audio.hurt(); p.shake += 0.4 + dmg / 45; p.punch = Math.max(p.punch, 0.5);
    // tranco na mira (flinch) proporcional ao dano, para um lado aleatório
    const fl = Math.min(0.07, 0.012 + dmg * 0.0011); p.recoilPitch += fl * (0.6 + Math.random() * 0.6); p.recoilYaw += (Math.random() * 2 - 1) * fl;
    p.hurtRoll = (Math.random() < 0.5 ? -1 : 1) * Math.min(0.12, dmg * 0.003);
    this.hud.bloodScreen(dmg, this.effects.blood);
  }

  handleKill(victim, killer, def, head, dir) {
    victim.deaths++;
    if (killer && killer !== victim) {
      killer.kills++; killer.score += 2; if (head) killer.headshots++;
      const reward = this.economy.killReward(killer, victim, def.id);
      if (killer === this.player) this.hud.money(killer.money, reward);
    }
    for (const [a, dmg] of victim.damageBy) if (a !== killer && a.team !== victim.team && dmg >= 40) { a.assists++; a.score += 1; }
    const mine = killer === this.player || victim === this.player;
    const wname = def.category === 'melee' ? 'faca' : def.category === 'throwknife' ? 'faca arremessada' : def.category === 'grenade' ? def.name : (def.name || '').split(' ')[0];
    this.hud.killfeed({ killer: killer && killer !== victim ? killer : null, victim, weapon: wname, head, mine });
    if (killer === this.player && victim !== this.player) {
      this.stats.recordKill(def.id); this.audio.ui('kill');
      // minhas vozes: faca > headshot > sequência rápida > kill comum (headshot sem voz própria usa a voz padrão)
      const p = this.player, multi = this.time - (p.lastKillAt ?? -99) < 4; p.lastKillAt = this.time;
      const ev = def.category === 'melee' ? 'knife' : head ? 'headshot' : multi ? 'multi' : 'kill';
      const played = this.voices?.play(ev, { force: true }) || (ev !== 'kill' && this.voices?.play('kill', { force: true }));
      if (head) { this.hud.headshotToon(victim.team); this.audio.melonSplat(); if (!played) setTimeout(() => this.audio.headshotVoice(), 260); }
    }
    if (victim === this.player) this.voices?.play('death', { force: true });
    if (this.cfg.mode === 'train' && killer === this.player && victim !== this.player && this.train) { this.train.kills++; if (head) this.train.heads++; }
    if (victim === this.player) { this.player.streak = 0; this.player.furyT = 0; }
    if (killer === this.player && victim !== this.player && victim.team !== this.player.team) { const p = this.player; p.streak = Math.min(5, (p.streak || 0) + 1);
      if (def.category === 'melee') { p.furyT = 4; this.hud.message('', 'FÚRIA DA FACA! MÁXIMO POR 4 s', 2); this.audio.hitConfirm(true); }
      this.hud.streak(p.streak); }
    if (victim === this.player) { this.stats.recordDeath(); this.player.scoped = false; this.deathCam = { t: 0, killer: killer || victim }; this.closeBuyMenu(); }
    // bomba e armas caem no chão
    if (victim.hasBomb) this.bomb.drop(victim);
    const drop = victim.inventory[1] || (victim.inventory[2]?.def.id !== 'pistol' ? victim.inventory[2] : null);
    if (victim.isBot) {
      victim.model.die(dir.x, dir.z, head);
      if (drop && victim.model.dropped) { const g = victim.model.dropped.g; flattenMerge(g); this.pickups.push({ ws: drop, x: victim.x, z: victim.z, mesh: g, t: this.time }); }
      else if (drop) this.spawnPickup(drop, victim.x, victim.z);
      setTimeout(() => this.effects.bloodPool(victim.model.root.position.x, victim.model.root.position.z), 900);
    } else if (drop) this.spawnPickup(drop, victim.x, victim.z);
    // área perigosa: bots evitam o local da morte por um tempo
    this.nav.setCostCircle(victim.x, victim.z, 3, 4);
    // aliados reagem à morte (informação de onde veio o disparo)
    if (killer) for (const b of this.bots) if (b.alive && b.team === victim.team && Math.hypot(b.x - victim.x, b.z - victim.z) < 25) b.heard = { x: killer.x, z: killer.z, t: this.time, dist: 0 };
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
    const t = this.time * 0.05, mc = this.mapDef.menuCam || { cx: 0, cz: 0, rx: 18, rz: 12, y: 3.2 };
    this.camera.position.set(mc.cx + Math.cos(t) * mc.rx, mc.y + Math.sin(t * 1.3) * 0.6, mc.cz + Math.sin(t) * mc.rz);
    this.camera.lookAt(mc.cx, 1.8, mc.cz + (mc.rz < 6 ? -6 : 0));
    this.mapGroup.userData.update?.(dt, this.time);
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
      if (this.takedown) this.updateTakedown(dt);
      else if (!frozen && !p.planting) p.updateMovement(dt, input, this, s); else { p.vx = p.vz = 0; p.vy -= 16 * dt; this.world.moveBody(p, dt); }
      for (const k of [1, 2, 3, 4, 5]) p.inventory[k]?.update(dt);
      // menu de compra (B) — números escolhem categoria/item enquanto aberto
      if (input.was('buy') || this.touchBuy) { this.touchBuy = false; if (this.buyOpen) this.closeBuyMenu(); else this.openBuyMenu(); }
      if (this.buyOpen) {
        if (!this.canBuyNow()) this.closeBuyMenu();
        for (let n = 1; n <= 9; n++) if (input.pressed.has('Digit' + n)) this.buyMenu.key(n);
        if (input.pressed.has('Digit0')) this.buyMenu.key(10);
        if (input.pressed.has('Escape')) this.closeBuyMenu();
        this.buyMenuT = (this.buyMenuT || 0) - dt; if (this.buyMenuT <= 0) { this.buyMenuT = 0.5; this.buyMenu.render(); }
      }
      // troca de armas
      let slot = null;
      if (!this.buyOpen) { if (input.was('slot1')) slot = 2; if (input.was('slot2')) slot = 1; if (input.was('slot3')) slot = 3; if (input.was('slot5')) slot = 5; }
      if (!this.buyOpen && (input.was('slot4') || this.touchNade)) { this.touchNade = false; if (p.cycleGrenade()) { p.showWeapon(); this.audio.reload('switch', null, true, 0.4); } }
      if (input.was('last')) slot = p.lastSlot;
      if (input.mouse.wheel || this.touchSwitch) { const order = [2, 1, 3, 4, 5].filter((k) => p.inventory[k]); const i = order.indexOf(p.slot); slot = order[(i + (input.mouse.wheel < 0 ? -1 : 1) + order.length) % order.length]; this.touchSwitch = false; }
      if (slot === 4 && slot !== p.slot) { if (p.cycleGrenade()) p.showWeapon(); slot = null; }
      if (slot && p.inventory[slot] && slot !== p.slot) { p.switchTo(slot); p.showWeapon(); this.audio.reload('switch', null, true, 0.4); }
      if (input.was('drop') && !this.buyOpen) this.dropWeapon(p);
      // E: plantar / desarmar (segurando) ou pegar arma do chão
      const useHeld = input.is('use') || this.touchUse;
      if (this.cfg.mode === 'bomb' && !frozen) {
        let k = 0;
        if (p.hasBomb) k = this.bomb.plantStep(p, dt, useHeld);
        else if (p.team === 'def') k = this.bomb.defuseStep(p, dt, useHeld);
        this.hud.progress(p.hasBomb ? 'Plantando a bomba…' : (p.hasKit ? 'Desarmando (kit)…' : 'Desarmando…'), k > 0 && k < 1 ? k : null);
        if (useHeld && p.hasBomb && !this.bomb.canPlant(p) && input.was('use')) this.hud.message('', 'Vá até o bombsite A ou B para plantar', 1.2);
        p.planting = k > 0 && k < 1;
      } else this.hud.progress('', null);
      if (input.was('use') && !p.planting) this.tryPickup(p, true);
      this.tryPickup(p, false); if (this.bomb.dropped) this.bomb.tryPickup(p);
      if (input.was('reload') || this.touchReload) { this.touchReload = false; if (p.weapon.startReload()) { this.onReload(p); p.scoped = false; } }
      if (input.was('inspect') && !p.weapon.busy) p.inspectT = 2.6;
      // mira telescópica
      if ((input.mouse.rightPressed || this.touchScope) && p.weapon.def.scope && !p.weapon.busy && !this.buyOpen) {
        // sniper: 1º clique zoom, 2º zoom maior, 3º sai; outras lunetas: liga/desliga
        if (!p.scoped) { p.scoped = true; p.zoomLevel = 1; } else if (p.weapon.def.scope.fov2 && p.zoomLevel === 1) p.zoomLevel = 2; else { p.scoped = false; p.zoomLevel = 1; }
      }
      // mirar pela mira da arma (ADS): segurar o botão direito (no celular o botão de mira liga/desliga)
      { const c = p.weapon.def.category, canAds = !p.weapon.def.scope && !['melee', 'grenade', 'throwknife'].includes(c) && !p.weapon.busy && !(p.weapon.reloading > 0) && !this.buyOpen && !p.planting && !this.takedown;
        if (this.touchScope && canAds) p.adsToggle = !p.adsToggle; if (!canAds) p.adsToggle = false;
        p.ads = canAds && (input.mouse.right || !!p.adsToggle); }
      this.touchScope = false;
      if (p.weapon.busy || !p.weapon.def.scope) p.scoped = false;
      // disparo
      // tiro automático (celular): mira em cima de um inimigo visível = atira sozinho (pode desligar)
      this.aimTrack(p, dt);
      const auto = this.autoFireTarget(p, dt);
      const fireHeld = (input.mouse.left || input.touch.fire || auto.hold) && !this.buyOpen && !p.planting;
      const pressed = (input.mouse.leftPressed || input.touch.firePressed || auto.press) && !this.buyOpen;
      const w = p.weapon;
      if (w.def.category === 'grenade') {
        // segurar = puxar o pino; soltar = arremessar (esquerdo forte, direito por baixo)
        const holdL = input.mouse.left || input.touch.fire, holdR = input.mouse.right;
        if ((holdL || holdR) && !w.busy && !w.pinPulled && !this.buyOpen && !frozen) { w.pinPulled = true; w.strong = holdL; this.audio.pinPull(); }
        if (w.pinPulled && !holdL && !holdR) { w.pinPulled = false; w.throwT = 0.5; w.pendingThrow = 0.12; }
        if (w.pendingThrow > 0) { w.pendingThrow -= dt; if (w.pendingThrow <= 0) { w.pendingThrow = 0; this.throwGrenade(p, w.strong); p.showWeapon(); } }
      } else if (w.def.projectile === 'arrow') {
        // arco: segure para puxar a corda, solte para disparar (força = quanto puxou)
        if (fireHeld && !frozen && w.mag > 0 && !w.busy) { if (!p.bowDraw) this.audio.bowDraw?.(); p.bowDraw = Math.min(1, (p.bowDraw || 0) + dt / w.def.draw); }
        else if (p.bowDraw > 0) { if (p.bowDraw > 0.15 && !frozen) { p.bowPower = p.bowDraw; this.fireWeapon(p, true); } p.bowDraw = 0; }
      } else if (w.def.category === 'throwknife') {
        if (pressed && !frozen && w.tryFire(true)) this.throwKnife(p);
      } else if (this.takedown) { /* animação de execução em andamento */
      } else if (w.isMelee && pressed && !frozen && this.backstabTarget(p)) { this.startTakedown(p, this.backstabTarget(p));
      } else if (fireHeld) { if (this.fireWeapon(p, pressed)) { p.inspectT = 0; if (p.weapon.def.category === 'sniper') setTimeout(() => { p.scoped = false; }, 80); } }
      // nível da sequência (0–5); a fúria da faca põe no máximo por 4 s. Afeta recarga, recuo, precisão e velocidade
      if (p.furyT > 0) p.furyT = Math.max(0, p.furyT - dt);
      p.streakLevel = p.furyT > 0 ? 5 : (p.streak || 0);
      for (const k of [1, 2]) if (p.inventory[k]) p.inventory[k].rateMul = 1 + 0.16 * p.streakLevel;
      // carregador vazio cai no chão do mundo durante a recarga
      if (p.magDropEvent) { const mm = p.magDropEvent; p.magDropEvent = null; const v = new THREE.Vector3(); mm.mag.getWorldPosition(v); this.camera.localToWorld(v);
        const c = mm.mag.clone(true); c.quaternion.copy(this.camera.quaternion); c.updateMatrix(); const fw = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        this.effects.spawnMesh(c, v.x, v.y, v.z, fw.x * 0.6 + p.vx, -0.5, fw.z * 0.6 + p.vz, 0.04); this.audio.shellTink?.({ x: v.x, y: 0, z: v.z }); }
      this.updatePlayerShadow(dt);
      // cano quente: depois de muitos tiros sai fumaça fina da boca do cano
      if (p.heat > 0) { p.heat = Math.max(0, p.heat - dt * 0.35); if (p.heat > 0.55 && p.weapon.sinceShot > 0.25 && Math.random() < p.heat * 0.35 && !p.weapon.isMelee) { const mw = this.muzzleWorld(p); this.effects.barrelSmoke(mw.x, mw.y, mw.z, p.heat); } }
      p.updateCamera(dt, s, this.time);
      p.updateViewmodel(dt, input, this.time);
      this.playerSpots(dt);
    } else this.updateSpectator(dt);

    // --- efeito Matrix: a cada abate da sequência os inimigos ficam mais lentos (até 50%) ---
    { const p = this.player, lvl = p.alive && this.settings.data.matrix !== false ? (p.streakLevel || 0) : 0;
      this.matrixK = (this.matrixK || 0) + (lvl * 0.1 - (this.matrixK || 0)) * Math.min(1, dt * 3); if (this.matrixK < 0.004) this.matrixK = 0; }
    const slow = 1 - this.matrixK;
    // --- bots ---
    for (const b of this.bots) {
      const bdt = b.team !== this.player.team ? dt * slow : dt;
      if (b.alive && !frozen && !b.heldBy) {
        b.update(this, bdt);
        if (this.cfg.mode === 'bomb') {
          if (b.hasBomb) this.bomb.plantStep(b, dt, b.acting && b.state === 'plant');
          else if (b.team === 'def') this.bomb.defuseStep(b, dt, b.acting && b.state === 'defuse');
          if (this.bomb.dropped && b.team === 'atk') this.bomb.tryPickup(b);
        }
        if (!b.inventory[1] && this.pickups.length) this.tryPickup(b, false);
      }
      else if (b.alive && frozen) { b.vx = b.vz = 0; b.vy -= 16 * dt; this.world.moveBody(b, dt); }
      const m = b.model;
      if (b.alive) {
        m.root.position.set(b.x, b.y, b.z); m.root.rotation.y = b.yaw;
        if (m.currentWeapon !== b.weapon.def.id || m.currentSkin !== b.weapon.def.skin) m.setWeapon(b.weapon.def.id, b.weapon.def.skin);
        m.animate(bdt, { speed: Math.hypot(b.vx, b.vz), aimPitch: b.pitch, crouch: Math.max(0, Math.min(1, (1.8 - b.height) / 0.6)), reload: b.weapon.reloading > 0 ? 1 - b.weapon.reloading / (b.weapon.reloadTotal || b.weapon.def.reloadTime) : -1 });
        m.bombPack.visible = !!b.hasBomb;
        if (b.heldBy && this.takedown) { const h = Math.min(1, this.takedown.t / 0.35); m.neck.rotation.x = -0.75 * h; m.spine.rotation.x = -0.25 * h; }
      } else m.animate(dt, {});
      m.updateProps(dt);
      if (m.arteryT > 0) { m.arteryT -= dt; this.effects.arterySpurt(m.neckWorld(this._tmpA ||= new THREE.Vector3()), b.yaw, m.arteryT, this.time); }
      if (m.gushT > 0) { m.gushT -= dt; this.effects.neckSpurt(m.neckWorld(this._tmpV ||= new THREE.Vector3()), Math.min(1, m.gushT)); }
    }
    // alvos pegando fogo (munição incendiária): 6 de dano por segundo, chamas no corpo
    for (const a of this.actors) if (a.burnT > 0) {
      if (!a.alive) { a.burnT = 0; continue; }
      a.burnT -= dt; a.burnAcc = (a.burnAcc || 0) + 6 * dt; this.effects.burning(a.x, a.y, a.z);
      if (a.burnAcc >= 2) { const d = a.burnAcc; a.burnAcc = 0; this.applyAreaDamage(a.burnBy, a, d, 'inc', null, true); }
    }
    // fogo permanente do mapa (pneus queimando): chamas e fumaça preta subindo
    this.mapGroup.userData.update?.(dt, this.time);
    for (const f of this.mapDef.fires || []) { if (Math.random() < 0.5) this.effects.burning(f.x, f.y - 0.3, f.z); if (Math.random() < 0.25) this.effects.smoke.spawn(f.x + (Math.random() - 0.5) * 0.4, f.y + 0.6, f.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 1.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3, { life: 3.5, size: 0.35, sizeEnd: 2.4, gravity: -0.2, drag: 0.6, color: [0.08, 0.08, 0.08], alpha: 0.55, ground: false, spin: 0.6 }); }
    this.grenades.update(dt); this.tknives.update(dt); this.projectiles.update(dt); this.bomb.update(dt);
    if (this.rounds.phase === 'live') this.buyTimeLeft -= dt; else if (this.rounds.phase === 'freeze') this.buyTimeLeft = Math.max(this.buyTimeLeft, 0);
    if (this.playerBlind > 0) this.playerBlind = Math.max(0, this.playerBlind - dt);
    if (this.cfg.mode === 'train') this.updateTraining(dt); // treino: round nunca acaba, alvos renascem
    this.rounds.update(dt, this.cfg.mode === 'train' ? { atk: 1, def: 1 } : this.aliveCount());
    this.effects.update(dt, this.camera);
    this.updateDust();
    // áudio: ouvinte na câmera
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.audio.setListener(this.camera.position, f, u);
    this.hud.matrix?.(this.matrixK, this.matrixK > 0 ? this.matrixGhosts() : null);
    this.hud.update(this, dt);
    this.hud.scoreboard(this, input.is('score') || this.touchScore);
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
      this.viewSun.position.copy(this.sunDir).applyQuaternion(this.camera.quaternion.clone().invert()).multiplyScalar(1.6).add(this.viewSun.target.position);
      r.clearDepth(); r.render(this.viewScene, this.viewCamera);
    }
  }

  // passos determinísticos (testes automatizados)
  debugStep(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) { this.update(dt); this.input.endFrame(); } }
}

function frame() { return new Promise((r) => requestAnimationFrame(() => r())); }
