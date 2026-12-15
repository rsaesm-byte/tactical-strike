// Menu de compra (tecla B): categorias, preços, atributos, prévia 3D girando, recompra e atalhos
// numéricos (categoria e depois item), funciona com mouse, teclado e toque.
import * as THREE from 'three';
import { WEAPONS, GRENADES, BUY_MENU } from '../core/config.js';
import { itemInfo, cannotBuy, effectivePrice } from '../combat/economy.js';
import { buildWeaponModel, buildGrenadeModel, buildOpticModel, buildAmmoModel } from '../weapons/weapon_models.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function stats(def) {
  if (!def || !def.damage) return '';
  const dps = def.damage * (def.pellets || 1) * def.rpm / 60;
  const acc = 1 - Math.min(1, ((def.spreadBase || 0) + (def.spreadUnscoped || 0) * 0.5) / 0.05);
  const rows = [['Dano', Math.min(1, def.damage * (def.pellets || 1) / 180)], ['Cadência', Math.min(1, def.rpm / 900)], ['Precisão', acc], ['Mobilidade', (def.moveSpeed - 0.7) / 0.3], ['Penetração no colete', def.armorPen || 0]];
  return `<div class="bm-stats">${rows.map(([n, v]) => `<div><span>${n}</span><i><em style="width:${Math.max(4, Math.min(100, v * 100))}%"></em></i></div>`).join('')}
    <div class="bm-nums">${def.magSize === Infinity ? '' : `Pente ${def.magSize}/${def.reserve} · `}${Math.round(dps)} dano/s · ${def.rpm} disparos/min${def.pellets > 1 ? ` · ${def.pellets} chumbos` : ''}${def.scope ? ' · luneta' : ''}</div></div>`;
}

export class BuyMenu {
  key(n) { return BuyMenuTail.prototype.key.call(this, n); }
  flash(msg, ok) { return BuyMenuTail.prototype.flash.call(this, msg, ok); }
  constructor(game) {
    this.game = game; this.el = $('buy-menu'); this.cat = 0; this.isOpen = false; this.hover = null;
    this.el.innerHTML = `
      <div class="bm-head"><div><b>Loja</b> <span id="bm-time"></span></div><div class="bm-money" id="bm-money"></div>
        <div class="bm-actions"><button id="bm-rebuy">Recompra</button><button id="bm-close">Fechar (B)</button></div></div>
      <div class="bm-body"><nav id="bm-cats"></nav><div id="bm-items"></div>
        <aside class="bm-detail"><canvas id="bm-preview" width="320" height="170"></canvas><div id="bm-info"></div></aside></div>
      <div class="bm-msg" id="bm-msg"></div>`;
    $('bm-close').onclick = () => game.closeBuyMenu();
    $('bm-rebuy').onclick = () => game.rebuy();
    this.renderCats();
  }

  open() { this.isOpen = true; this.el.style.display = 'flex'; this.render(); }
  close() { this.isOpen = false; this.el.style.display = 'none'; }

  renderCats() {
    $('bm-cats').innerHTML = BUY_MENU.map((c, i) => `<button data-cat="${i}" class="${i === this.cat ? 'on' : ''}"><b>${i + 1}</b>${c.name}</button>`).join('');
    $('bm-cats').querySelectorAll('[data-cat]').forEach((b) => b.onclick = () => { this.cat = +b.dataset.cat; this.render(); });
  }

  render() {
    if (!this.isOpen) return;
    const p = this.game.player;
    this.renderCats();
    $('bm-money').textContent = `$ ${p.money}`;
    const items = BUY_MENU[this.cat].items.filter((id) => id !== 'kit' || p.team === 'def');
    if (BUY_MENU[this.cat].id === 'gear' && p.team === 'def' && !items.includes('kit')) items.splice(2, 0, 'kit');
    $('bm-items').innerHTML = items.map((id, i) => {
      const info = itemInfo(id), why = cannotBuy(p, id), price = effectivePrice(p, id);
      const owned = why === 'Já possui' || why === 'Limite deste tipo' || why === 'Limite de granadas';
      const count = info.type === 'grenade' ? p.grenades.filter((g) => g === id).length : 0;
      return `<button data-item="${id}" class="${why ? (owned ? 'owned' : 'off') : ''}"><b>${i + 1}</b><span class="n">${esc(info.name)}${count ? ` ×${count}` : ''}</span><span class="p">$ ${price}</span><small>${esc(why || info.def?.desc || (id === 'kit' ? 'Desarma em 5 s em vez de 10 s' : info.type === 'armor' ? 'Reduz o dano no tronco' + (id === 'vestHelmet' ? ' e na cabeça' : '') : ''))}</small></button>`;
    }).join('');
    $('bm-items').querySelectorAll('[data-item]').forEach((b) => {
      b.onclick = () => this.game.playerBuy(b.dataset.item);
      b.onmouseenter = () => this.showDetail(b.dataset.item);
    });
    if (!this.hover || !items.includes(this.hover)) this.showDetail(items[0]);
    const left = Math.max(0, Math.ceil(this.game.buyTimeLeft)); $('bm-time').textContent = this.game.cfg.economy === 'infinite' ? '' : `· ${left}s para comprar`;
  }

  showDetail(id) {
    this.hover = id; const info = itemInfo(id); if (!info) return;
    const g = info.type === 'grenade' ? info.def : null;
    const extra = g ? `<div class="bm-nums">${g.damage ? `Dano máximo ${g.damage} · raio ${g.radius} m · ` : ''}${g.duration ? `dura ${g.duration} s · ` : ''}máx. ${g.maxEach} por jogador · até 4 granadas no total</div>`
      : info.type === 'armor' ? '<div class="bm-nums">Absorve metade do dano no tronco' + (id === 'vestHelmet' ? ' e protege a cabeça' : '') + '. Mantido no próximo round se você sobreviver.</div>'
      : info.type === 'kit' ? '<div class="bm-nums">Desarme em 5 s (sem kit: 10 s).</div>'
      : info.type === 'optic' ? `<div class="bm-nums">${info.def.scope ? 'Luneta: botão direito 8x, de novo 16x' : `Mirando (botão direito): aproxima ${Math.round(1 / (1 - info.def.zoom) * 10) / 10}x`} · vai na arma principal e fica com ela${this.game.player.inventory[1] ? ` (${esc(this.game.player.inventory[1].def.name)})` : ''}</div>`
      : info.type === 'ammotype' ? `<div class="bm-nums">Vale para a arma principal e a pistola e enche a reserva${info.def.dmg !== 1 ? ` · dano ${info.def.dmg > 1 ? '+' : ''}${Math.round((info.def.dmg - 1) * 100)}%` : ''}</div>`
      : ['tknife', 'ammo', 'knifeskin'].includes(info.type) ? '' : stats(info.def);
    $('bm-info').innerHTML = `<h4>${esc(info.name)}</h4><p>${esc(info.def?.desc || '')}</p>${extra}`;
    this.preview(id);
  }

  // prévia 3D girando (renderer próprio, criado sob demanda)
  preview(id) {
    const cv = $('bm-preview');
    if (!this.r) {
      try { this.r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch { return; }
      this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping;
      this.ps = new THREE.Scene(); this.ps.environment = this.game.scene.environment;
      this.ps.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.6)); const d = new THREE.DirectionalLight(0xfff0dd, 2.5); d.position.set(1, 2, 2); this.ps.add(d);
      this.pc = new THREE.PerspectiveCamera(30, 320 / 170, 0.01, 10); this.pc.position.set(0, 0.06, 1.9);
      const spin = () => { if (!this.isOpen) { this.spinning = false; return; } if (this.obj) this.obj.rotation.y += 0.012; this.r.render(this.ps, this.pc); requestAnimationFrame(spin); };
      this.startSpin = () => { if (!this.spinning) { this.spinning = true; requestAnimationFrame(spin); } };
    }
    if (this.obj) this.ps.remove(this.obj);
    this.obj = previewObject(id); this.ps.add(this.obj); this.startSpin();
  }
}

// objeto 3D da prévia (arma, granada, mira, munição, equipamento), centralizado e em escala
export function previewObject(id) {
  {
    const info = itemInfo(id); let obj;
    if (info.type === 'weapon') { obj = buildWeaponModel(id).group; }
    else if (info.type === 'optic') { obj = buildOpticModel(info.def.id); }
    else if (info.type === 'ammotype' || id === 'ammo') { obj = buildAmmoModel(info.def?.tracer ?? (info.def?.id === 'ap' ? 0x2b2b2b : info.def?.id === 'hp' ? 0xb07040 : null)); }
    else if (info.type === 'grenade') { obj = buildGrenadeModel(id); obj.scale.setScalar(5); }
    else if (info.type === 'knifeskin') { obj = buildWeaponModel('knife', { skin: info.def.id }).group; }
    else if (info.type === 'tknife') { obj = buildWeaponModel('knife').group; }
    else { obj = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.15), new THREE.MeshStandardMaterial({ color: id === 'kit' ? 0x2a4a2a : 0x4b4636, roughness: 0.8 })); }
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const pivot = new THREE.Group(); obj.position.sub(c); pivot.add(obj); pivot.scale.setScalar(1.1 / Math.max(s.x, s.y, s.z)); pivot.rotation.set(0.15, 0.9, 0);
    return pivot;
  }
}

class BuyMenuTail {

  // atalhos: 1..6 categoria; depois 1..n item (estilo menu rápido)
  key(n) {
    if (this.pendingCat === undefined) { if (n >= 1 && n <= BUY_MENU.length) { this.cat = n - 1; this.pendingCat = this.cat; this.render(); } return; }
    const items = [...this.el.querySelectorAll('[data-item]')]; const b = items[n - 1];
    this.pendingCat = undefined; if (b) this.game.playerBuy(b.dataset.item);
  }

  flash(msg, ok) { const m = $('bm-msg'); m.textContent = msg; m.className = 'bm-msg ' + (ok ? 'ok' : 'bad'); clearTimeout(this.mt); this.mt = setTimeout(() => { m.textContent = ''; }, 1600); }
}
