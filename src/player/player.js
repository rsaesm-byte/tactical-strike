// Jogador local: controlador FPS (aceleração, agachar, pular, caminhar silencioso), câmera
// (head bob, recuo, tremor), viewmodel (sway, bob, recarga, inspeção, troca) e mira telescópica.
import * as THREE from 'three';
import { Actor } from '../combat/actor.js';
import { PLAYER, OPTICS } from '../core/config.js';
import { buildWeaponModel, buildArms, buildGrenadeModel, buildThrowKnifeModel } from '../weapons/weapon_models.js';
import { WEAPONS, GRENADES } from '../core/config.js';
import { makeMuzzleFlash } from '../effects/effects.js';
import { flattenMerge } from '../core/merge.js';

export class Player extends Actor {
  constructor({ name, team, camera, viewScene }) {
    super({ name, team, isBot: false });
    this.camera = camera; this.viewScene = viewScene;
    this.viewRoot = new THREE.Group(); viewScene.add(this.viewRoot);
    this.models = {};
    this.bobT = 0; this.bobAmt = 0; this.landKick = 0; this.recoilPitch = 0; this.recoilYaw = 0; this.punch = 0;
    this.swayX = 0; this.swayY = 0; this.shake = 0; this.inspectT = 0; this.scoped = false; this.scopeT = 0;
    this.stepAcc = 0; this.wasOnGround = true; this.fallSpeed = 0; this.prevFireHeld = false;
    this.flashT = 0;
  }

  scopeFov() { const sc = this.weapon.def.scope; return this.zoomLevel === 2 && sc.fov2 ? sc.fov2 : sc.fov; }

  modelKey(def) { return def.skin ? 'knife:' + def.skin : def.optic ? def.id + '|' + def.optic : def.id; }

  ensureModel(id, skin, optic) {
    const key = skin ? 'knife:' + skin : optic ? id + '|' + optic : id;
    if (this.models[key]) return this.models[key];
    const isNade = !!GRENADES[id] || id === 'tknife';
    const w = isNade ? { group: id === 'tknife' ? buildThrowKnifeModel() : buildGrenadeModel(id), muzzle: new THREE.Object3D(), eject: new THREE.Object3D(), mag: null, slide: null } : buildWeaponModel(id, { skin, optic });
    if (id === 'tknife') { w.group.rotation.set(-0.3, 0.2, Math.PI / 2); }
    if (isNade) w.group.add(w.muzzle, w.eject);
    const arms = buildArms(isNade ? 'grenade' : id, this.team);
    flattenMerge(w.group, new Set([w.mag, w.slide, w.handles, w.draw].filter(Boolean))); flattenMerge(arms);
    const g = new THREE.Group(); g.add(w.group, arms);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    // clarão do cano (sprite + luz)
    const cat = WEAPONS[id]?.category;
    const flash = makeMuzzleFlash(this.fxTex, cat === 'sniper' ? 2.6 : cat === 'pistol' ? 1.4 : cat === 'shotgun' ? 2.6 : cat === 'smg' ? 1.7 : 2.1); w.muzzle.add(flash);
    const light = new THREE.PointLight(0xffb060, 0, 2.5, 1.6); light.position.set(0, 0.02, 0.05); w.muzzle.add(light);
    this.models[key] = { root: g, ...w, flash, light };
    g.visible = false; this.viewRoot.add(g);
    return this.models[key];
  }

  setFxTextures(tex) { this.fxTex = tex; }

  showWeapon() {
    for (const m of Object.values(this.models)) m.root.visible = false;
    const m = this.ensureModel(this.weapon.def.id, this.weapon.def.skin, this.weapon.def.optic);
    m.root.visible = true; this.inspectT = 0; this.scoped = false;
  }

  // ---------- Movimento ----------
  updateMovement(dt, input, game, settings) {
    const a = input.axes();
    const wantCrouch = input.is('crouch') || this.touchCrouch;
    if (wantCrouch) this.crouching = true;
    else if (this.crouching && game.world.fits(this.x, this.y, this.z, this.radius, PLAYER.height)) this.crouching = false;
    const targetH = this.crouching ? PLAYER.crouchHeight : PLAYER.height;
    this.height += (targetH - this.height) * Math.min(1, dt * 12);

    const quiet = input.is('walk');
    const w = this.weapon.def;
    let speed = (this.crouching ? PLAYER.crouchSpeed : quiet ? PLAYER.quietSpeed : PLAYER.walkSpeed) * w.moveSpeed;
    if (this.scoped && w.scope) speed *= w.scope.moveMult;
    speed *= 1 - 0.25 * (this.adsT || 0); // mirando: anda mais devagar
    speed *= 1 + 0.05 * (this.streak || 0); // sequência de kills: +5% de velocidade por kill (máx. 5)
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const tvx = (fx * a.y + rx * a.x) * speed, tvz = (fz * a.y + rz * a.x) * speed;
    const accel = this.onGround ? (a.x || a.y ? PLAYER.accelGround : PLAYER.decelGround) : PLAYER.accelAir;
    const dvx = tvx - this.vx, dvz = tvz - this.vz, dl = Math.hypot(dvx, dvz), step = accel * dt;
    if (this.onGround || a.x || a.y) {
      if (dl <= step) { this.vx = tvx; this.vz = tvz; } else { this.vx += dvx / dl * step; this.vz += dvz / dl * step; }
    }
    if ((input.was('jump') || this.touchJump) && this.onGround) { this.vy = PLAYER.jumpVelocity; game.audio.footstep(game.groundMaterialAt(this), null, true, 1.2); }
    this.touchJump = false;
    this.vy -= PLAYER.gravity * dt;
    const preVy = this.vy;
    game.world.moveBody(this, dt, PLAYER.stepHeight);

    // aterrissagem
    if (this.onGround && !this.wasOnGround && preVy < -3) {
      this.landKick = Math.min(1, -preVy / 9); game.audio.land(game.groundMaterialAt(this));
      if (-preVy > 4) game.emitSound(this, 14, 'land');
    }
    this.wasOnGround = this.onGround;

    // passos (silenciosos ao caminhar com Shift ou agachado)
    const hs = Math.hypot(this.vx, this.vz);
    if (this.onGround && hs > 0.5) {
      this.stepAcc += hs * dt;
      const stride = quiet || this.crouching ? 1.1 : 1.75;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        const loud = !(quiet || this.crouching);
        if (loud) { game.audio.footstep(game.groundMaterialAt(this), null, true); game.emitSound(this, 16, 'step'); }
      }
    }
    // head bob
    const moveAmt = this.onGround ? Math.min(1, hs / PLAYER.walkSpeed) : 0;
    this.bobAmt += (moveAmt - this.bobAmt) * Math.min(1, dt * 8);
    this.bobT += dt * hs * 1.8;
  }

  // ---------- Câmera e olhar ----------
  updateLook(dt, input, settings) {
    const base = 0.0022 * settings.sensitivity * (this.scoped ? this.scopeFov() / settings.fov : (this.adsT > 0.01 ? Math.min(1, Math.max(0.25, this.camera.fov / settings.fov)) * (1 - 0.1 * this.adsT) : 1));
    this.yaw -= input.mouse.dx * base;
    this.pitch -= input.mouse.dy * base * (settings.invertY ? -1 : 1);
    const tb = 0.0045 * settings.touchSensitivity * (this.scoped ? 0.3 : 1);
    this.yaw -= input.touch.lookDx * tb; this.pitch -= input.touch.lookDy * tb;
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
  }

  applyRecoil(kick) {
    this.recoilPitch += kick.pitch; this.recoilYaw += kick.yaw; this.punch = 1; this.kickRoll = (Math.random() - 0.5) * 2; this.newFlash = true;
  }

  updateCamera(dt, settings, time) {
    // recuo: parte vai para a mira real (pitch) e parte é visual e se recupera
    const rec = this.weapon.def.recoil?.recover ?? 6;
    const take = Math.min(1, dt * 20);
    const dp = this.recoilPitch * take, dy = this.recoilYaw * take;
    this.pitch += dp * 0.55; this.yaw += dy * 0.55; this.recoilPitch -= dp; this.recoilYaw -= dy;
    this.visualKick = (this.visualKick || 0) + dp * 0.45; this.visualKick *= Math.exp(-dt * rec);
    this.punch *= Math.exp(-dt * 14);
    this.landKick *= Math.exp(-dt * 7);
    this.shake *= Math.exp(-dt * 6);

    const cam = this.camera;
    const bob = settings.headBob ? this.bobAmt : 0;
    const by = Math.abs(Math.sin(this.bobT * 0.5 * Math.PI)) * 0.045 * bob;
    const bx = Math.sin(this.bobT * 0.5 * Math.PI) * 0.025 * bob;
    cam.position.set(this.x + Math.cos(this.yaw) * bx, this.y + this.height - PLAYER.eyeOffset + by - this.landKick * 0.12, this.z - Math.sin(this.yaw) * bx);
    const sh = settings.cameraShake ? this.shake : 0;
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + (Math.random() - 0.5) * sh * 0.02;
    cam.rotation.x = this.pitch + this.visualKick + (Math.random() - 0.5) * sh * 0.02;
    cam.rotation.z = bx * 0.15;
    // FOV com mira telescópica
    this.scopeT += ((this.scoped ? 1 : 0) - this.scopeT) * Math.min(1, dt * 14);
    this.adsT = (this.adsT || 0) + ((this.ads ? 1 : 0) - (this.adsT || 0)) * Math.min(1, dt * 13);
    const opt = OPTICS[this.weapon.def.optic];
    const adsZoom = opt?.zoom ?? (this.weapon.def.category === 'pistol' ? 0.12 : this.weapon.def.id === 'bow' ? 0.15 : 0.2);
    const targetFov = this.scoped && this.weapon.def.scope ? this.scopeFov() : settings.fov * (1 - adsZoom * this.adsT);
    if (Math.abs(cam.fov - targetFov) > 0.05) { cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 16); cam.updateProjectionMatrix(); }
  }

  // ---------- Viewmodel ----------
  updateViewmodel(dt, input, time) {
    const m = this.models[this.modelKey(this.weapon.def)]; if (!m) return;
    const w = this.weapon, def = w.def;
    // sway (atraso da arma em relação ao mouse)
    const mdx = input.mouse.dx + input.touch.lookDx * 2, mdy = input.mouse.dy + input.touch.lookDy * 2;
    this.swayX += (-mdx * 0.0006 - this.swayX) * Math.min(1, dt * 10); this.swayY += (mdy * 0.0006 - this.swayY) * Math.min(1, dt * 10);
    this.swayX = Math.max(-0.05, Math.min(0.05, this.swayX)); this.swayY = Math.max(-0.05, Math.min(0.05, this.swayY));
    const bob = this.bobAmt, bt = this.bobT * 0.5 * Math.PI;
    const r = m.root;
    const cat = def.category;
    const base = { rifle: [0.16, -0.2, -0.52], sniper: [0.16, -0.205, -0.58], pistol: [0.12, -0.15, -0.42], melee: [0.2, -0.2, -0.3], smg: [0.15, -0.19, -0.46], shotgun: [0.16, -0.205, -0.52], heavy: [0.17, -0.22, -0.56], grenade: [0.17, -0.17, -0.36], throwknife: [0.17, -0.17, -0.36] }[cat] || [0.16, -0.2, -0.52];
    let px = base[0] + this.swayX + Math.sin(bt) * 0.012 * bob, py = base[1] + this.swayY - Math.abs(Math.cos(bt)) * 0.012 * bob - this.landKick * 0.05;
    let pz = base[2] + this.punch * (cat === 'sniper' || cat === 'shotgun' ? 0.08 : 0.04);
    let rx = this.punch * (cat === 'pistol' ? (def.id === 'magnum' ? 0.5 : 0.3) : cat === 'sniper' || cat === 'shotgun' ? 0.16 : 0.07), ry = 0.045, rz = this.punch * (this.kickRoll || 0) * 0.05;
    px += this.punch * (this.kickRoll || 0) * 0.006; py += this.punch * 0.008;
    // sniper: ciclo do ferrolho após o disparo (arma gira e volta)
    if ((cat === 'sniper' || def.id === 'shot_s12') && w.sinceShot > 0.15 && w.sinceShot < 1.2 && w.cooldown > 0) {
      const k = (w.sinceShot - 0.15) / 1.05, s = Math.sin(k * Math.PI);
      rz += s * 0.45; py -= s * 0.04; px -= s * 0.03; rx += s * 0.12;
    }
    if (def.id === 'knife') { px = 0.2 + this.swayX; py = -0.2 + this.swayY; pz = -0.3; ry = 0.4; rx = -0.2;
      const swing = Math.max(0, 1 - w.sinceShot / 0.35); if (swing > 0) { ry += Math.sin(swing * Math.PI) * -1.2; px -= Math.sin(swing * Math.PI) * 0.15; pz -= Math.sin(swing * Math.PI) * 0.12; } }
    if (this.crouching) { px -= 0.01; py += 0.008; rz += 0.04; }
    // agachado/movimento: inclinação suave
    rz += -this.swayX * 1.5 + Math.sin(bt) * 0.01 * bob;
    // equipar
    if (w.equipping > 0) { const k = w.equipping / def.equipTime; py -= k * 0.3; rx -= k * 0.6; }
    // recarga: arma inclina, carregador sai e volta
    if (w.reloading > 0) {
      const k = 1 - w.reloading / def.reloadTime, s = Math.sin(Math.min(1, k * 1.15) * Math.PI);
      rz += s * 0.5; rx += s * 0.25; py -= s * 0.06;
      if (m.mag) { m.mag.position.y = (m.magY ??= m.mag.position.y) - (k > 0.15 && k < 0.6 ? Math.min(0.25, (k - 0.15) * 2) : 0); m.mag.visible = !(k > 0.35 && k < 0.55); }
    } else if (m.mag && m.magY !== undefined) { m.mag.position.y = m.magY; m.mag.visible = true; }
    // ferrolho da pistola
    if (m.draw) { m.draw.visible = w.mag > 0 && !(w.reloading > 0); m.draw.userData.set(this.bowDraw || 0); pz += (this.bowDraw || 0) * 0.04; }
    if (def.id === 'gl' && m.mag) m.mag.rotation.z += ((def.magSize - w.mag) * Math.PI / 3 - m.mag.rotation.z) * Math.min(1, dt * 14);
    if (m.slide) m.slide.position.z = Math.max(0, 1 - w.sinceShot * 18) * 0.03 + (w.mag === 0 && cat === 'pistol' ? 0.03 : 0);
    if (m.pump) m.pump.position.z = -0.36 + (w.sinceShot > 0.2 && w.sinceShot < 0.7 ? Math.sin((w.sinceShot - 0.2) / 0.5 * Math.PI) * 0.09 : 0);
    // faca de arremesso: braço vai à frente no lançamento
    if (cat === 'throwknife') { const k = Math.max(0, 1 - w.sinceShot / 0.35); pz -= Math.sin(k * Math.PI) * 0.22; rx += Math.sin(k * Math.PI) * 0.6; m.group.visible = w.sinceShot > 0.2 && w.mag > 0; }
    // granada: puxar o pino (braço recua) e arremessar (braço vai à frente, granada some)
    if (cat === 'grenade') {
      if (w.pinPulled) { pz += 0.12; py += 0.06; rx -= 0.6; px += 0.04; }
      if (w.throwT > 0) { const k = 1 - w.throwT / 0.5; pz -= Math.sin(k * Math.PI) * 0.25; rx += Math.sin(k * Math.PI) * 0.7; py -= k * 0.2; m.group.visible = k < 0.25; } else m.group.visible = true;
    }
    // inspeção
    if (this.inspectT > 0) {
      this.inspectT = Math.max(0, this.inspectT - dt);
      const k = 1 - this.inspectT / 2.6, s = Math.sin(k * Math.PI);
      if (cat === 'melee') {
        // floreio da faca: gira na mão; canivete borboleta abre e fecha os cabos
        rz += s * 0.6; px -= s * 0.06; py += s * 0.05; m.group.rotation.z = k * Math.PI * 2 * (def.skin === 'karambit' ? 2 : 1);
        if (m.handles) m.handles.children.forEach((h) => { h.rotation.z = (h.userData.side || 1) * Math.sin(k * Math.PI * 4) * Math.PI * 0.9; });
      } else { ry += s * 0.9 * Math.sin(k * Math.PI * 2 + 0.5); rz += s * 0.7; px -= s * 0.05; py += s * 0.03; }
    }
    // mirando pela mira (ADS): a arma vem para o centro e a linha de mira fica alinhada com o olho
    const ak = this.adsT || 0;
    if (ak > 0.001 && m.sight) {
      const eye = OPTICS[def.optic]?.eye ?? (cat === 'pistol' ? 0.34 : def.id === 'bow' ? 0.36 : (def.id === 'k47' || cat === 'shotgun' || def.id === 'gl') ? 0.3 : 0.21), e = ak * ak * (3 - 2 * ak);
      const ax = -m.sight.x + this.swayX * 0.25, ay = -m.sight.y + this.swayY * 0.25 - Math.abs(Math.cos(bt)) * 0.004 * bob, az = -eye - m.sight.z + this.punch * 0.05;
      px += (ax - px) * e; py += (ay - py) * e; pz += (az - pz) * e;
      rx *= 1 - e * 0.5; ry *= 1 - e; rz *= 1 - e * 0.85;
    }
    // mira telescópica: esconde a arma
    r.visible = this.scopeT < 0.7;
    r.position.set(px, py, pz); r.rotation.set(rx, ry, rz);
    // clarão
    if (this.flashT > 0) { this.flashT -= dt; if (this.newFlash) { m.flash.userData.fire(); this.newFlash = false; } m.light.intensity = 4 + Math.random() * 4; m.light.color.setHSL(0.07 + Math.random() * 0.04, 1, 0.62); }
    else { m.flash.visible = false; m.light.intensity = 0; }
  }
}
