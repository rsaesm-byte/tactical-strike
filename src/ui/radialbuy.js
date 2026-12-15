// Loja em roda 3D para celular: anel externo = categorias, anel interno = itens da categoria,
// centro = prévia 3D girando do item + dinheiro. Um toque compra. Fecha pelo X grande, tocando fora da roda,
// pelo botão PRONTO no centro ou sozinha depois de comprar uma arma (opção nas configurações).
import * as THREE from 'three';
import { BUY_MENU } from '../core/config.js';
import { itemInfo, cannotBuy, effectivePrice } from '../combat/economy.js';
import { previewObject } from './buymenu.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = { pistols: '🔫', smgs: '⚡', shotguns: '💥', rifles: '🎯', snipers: '🔭', heavy: '⛓', optics: '◎', ammo: '🧨', specials: '🏹', gear: '🛡', knives: '🔪' };
const SHORT = { smgs: 'SMGs', heavy: 'Pesadas', specials: 'Especiais', gear: 'Equipam.' };
const ITEM_SHORT = { vest: 'Colete', vestHelmet: 'Colete+Capac.', tknife: 'Arremesso', kit: 'Kit desarme', he: 'Granada HE', ammo: 'Mais balas', 'optic:pdot': 'Dot pistola', 'optic:iron': 'Ferro', 'optic:scope8': 'Luneta 8x', 'optic:acog': 'Luneta 4x' };
const R0 = 98, R1 = 196, R2 = 206, R3 = 292; // centro | anel de itens | anel de categorias

// setor de coroa circular (ângulos em graus, 0 = topo, sentido horário)
function sector(r0, r1, a0, a1) {
  const p = (r, a) => { const t = (a - 90) * Math.PI / 180; return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`; };
  const big = a1 - a0 > 180 ? 1 : 0;
  return `M${p(r1, a0)} A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 ${big} 0 ${p(r0, a0)}Z`;
}
const polar = (r, a) => { const t = (a - 90) * Math.PI / 180; return [r * Math.cos(t), r * Math.sin(t)]; };

export class RadialBuyMenu {
  constructor(game) {
    this.game = game; this.cat = 3; this.isOpen = false; this.sel = null;
    let el = $('radial-buy'); if (!el) { el = document.createElement('div'); el.id = 'radial-buy'; document.body.appendChild(el); }
    this.el = el;
    el.innerHTML = `
      <div class="rb-dim"></div>
      <button class="rb-close" aria-label="Fechar loja">✕</button>
      <button class="rb-rebuy">↻ Recompra</button>
      <div class="rb-time"></div>
      <div class="rb-stage"><div class="rb-wheel">
        <svg class="rb-depth" viewBox="-300 -300 600 600"><circle r="294" /><circle r="200" class="in" /></svg>
        <svg class="rb-svg" viewBox="-300 -300 600 600">
          <defs>
            <radialGradient id="rbCat" cx="0" cy="0" r="300" gradientUnits="userSpaceOnUse"><stop offset="0.66" stop-color="#1e2a35"/><stop offset="1" stop-color="#0b1117"/></radialGradient>
            <radialGradient id="rbCatOn" cx="0" cy="0" r="300" gradientUnits="userSpaceOnUse"><stop offset="0.66" stop-color="#e0a82e"/><stop offset="1" stop-color="#8a5a0c"/></radialGradient>
            <radialGradient id="rbItem" cx="0" cy="0" r="200" gradientUnits="userSpaceOnUse"><stop offset="0.45" stop-color="#22313d"/><stop offset="1" stop-color="#121b23"/></radialGradient>
            <radialGradient id="rbItemOn" cx="0" cy="0" r="200" gradientUnits="userSpaceOnUse"><stop offset="0.45" stop-color="#2f9e57"/><stop offset="1" stop-color="#155c30"/></radialGradient>
            <filter id="rbGlow"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <g class="rb-cats"></g><g class="rb-items"></g>
        </svg>
        <div class="rb-center"><canvas width="240" height="240"></canvas><div class="rb-name"></div><div class="rb-money"></div><button class="rb-done">PRONTO ✓</button><div class="rb-msg"></div></div>
      </div></div>`;
    this.svgCats = el.querySelector('.rb-cats'); this.svgItems = el.querySelector('.rb-items');
    const close = () => game.closeBuyMenu();
    el.querySelector('.rb-close').onclick = close; el.querySelector('.rb-done').onclick = close; el.querySelector('.rb-dim').onclick = close;
    el.querySelector('.rb-rebuy').onclick = () => { game.rebuy(); this.render(); };
    // arrastar para baixo também fecha
    let y0 = null; el.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 140) close(); y0 = null; }, { passive: true });
  }

  open() { this.sig = null; this.isOpen = true; this.el.classList.add('show'); this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop'); this.render(); this.startSpin(); }
  close() { this.isOpen = false; this.el.classList.remove('show'); }

  items() {
    const p = this.game.player, c = BUY_MENU[this.cat];
    const items = c.items.filter((id) => id !== 'kit' || p.team === 'def');
    if (c.id === 'gear' && p.team === 'def' && !items.includes('kit')) items.splice(2, 0, 'kit');
    return items;
  }

  render() {
    if (!this.isOpen) return;
    const p = this.game.player, n = BUY_MENU.length, step = 360 / n;
    this.el.querySelector('.rb-money').textContent = `$ ${p.money}`;
    // só reconstrói a roda se algo mudou (evita trocar o elemento embaixo do dedo)
    const sig = [this.cat, this.sel, p.money, p.team, ...this.items().map((id) => cannotBuy(p, id) + effectivePrice(p, id))].join('|');
    if (sig === this.sig) return; this.sig = sig;
    // anel de categorias
    this.svgCats.innerHTML = BUY_MENU.map((c, i) => {
      const a0 = i * step + 1, a1 = (i + 1) * step - 1, [tx, ty] = polar((R2 + R3) / 2, (a0 + a1) / 2), on = i === this.cat;
      return `<g class="rb-seg cat${on ? ' on' : ''}" data-cat="${i}"><path d="${sector(R2, R3, a0, a1)}" fill="url(#${on ? 'rbCatOn' : 'rbCat'})" ${on ? 'filter="url(#rbGlow)"' : ''}/>
        <text x="${tx}" y="${ty - 6}" class="ic">${ICON[c.id] || '•'}</text><text x="${tx}" y="${ty + 17}" class="lb">${esc(SHORT[c.id] || c.name.split(' ')[0])}</text></g>`;
    }).join('');
    // anel de itens da categoria escolhida
    const items = this.items(), m = items.length, st = 360 / m;
    this.svgItems.innerHTML = items.map((id, i) => {
      const info = itemInfo(id), why = cannotBuy(p, id), price = effectivePrice(p, id);
      const owned = ['Já possui', 'Já instalada', 'Já carregada', 'Equipada', 'Limite deste tipo', 'Limite de granadas'].includes(why);
      const a0 = i * st + 1.2, a1 = (i + 1) * st - 1.2, mid = (a0 + a1) / 2, [tx, ty] = polar((R0 + R1) / 2 + 4, mid);
      const name = ITEM_SHORT[id] || info.name.replace(/^Munição /, '').split(' ').slice(0, m > 6 ? 1 : 2).join(' ');
      const cls = `rb-seg item${why ? (owned ? ' owned' : ' off') : ''}${id === this.sel ? ' sel' : ''}`;
      return `<g class="${cls}" data-item="${id}"><path d="${sector(R0, R1, a0, a1)}" fill="url(#${owned ? 'rbItemOn' : 'rbItem'})"/>
        <text x="${tx}" y="${ty - 4}" class="nm">${esc(name)}</text><text x="${tx}" y="${ty + 17}" class="pr">${owned ? '✓' : price ? '$' + price : 'grátis'}</text></g>`;
    }).join('');
    this.svgCats.querySelectorAll('[data-cat]').forEach((g) => g.onpointerdown = (e) => { e.stopPropagation(); this.cat = +g.dataset.cat; this.sel = null; this.game.audio.ui?.('click'); this.render(); this.preview(this.items()[0]); });
    this.svgItems.querySelectorAll('[data-item]').forEach((g) => g.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); this.buy(g.dataset.item); });
    this.el.querySelector('.rb-money').textContent = `$ ${p.money}`;
    const left = Math.max(0, Math.ceil(this.game.buyTimeLeft));
    this.el.querySelector('.rb-time').textContent = this.game.cfg.economy === 'infinite' ? 'Economia infinita' : `${left}s para comprar`;
    if (!this.sel) this.preview(items[0], false);
  }

  buy(id) {
    const p = this.game.player, money0 = p.money, info = itemInfo(id);
    this.sel = id; this.preview(id);
    this.game.playerBuy(id);
    this.render();
    // comprou arma (principal/pistola/especial)? fecha sozinha para voltar ao jogo rápido
    if (p.money < money0 && info.type === 'weapon' && this.game.settings.data.buyAutoClose !== false) { clearTimeout(this.ct); this.ct = setTimeout(() => this.isOpen && this.game.closeBuyMenu(), 420); }
  }

  preview(id, select = true) {
    if (!id) return; const info = itemInfo(id); if (!info) return;
    this.el.querySelector('.rb-name').textContent = info.name;
    if (!this.r) {
      try { this.r = new THREE.WebGLRenderer({ canvas: this.el.querySelector('.rb-center canvas'), alpha: true, antialias: true }); } catch { return; }
      this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping;
      this.ps = new THREE.Scene(); this.ps.environment = this.game.scene.environment;
      this.ps.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 3.2)); const d = new THREE.DirectionalLight(0xfff0dd, 4.2); d.position.set(1, 2, 2); this.ps.add(d);
      const rim = new THREE.DirectionalLight(0x9fd0ff, 3.0); rim.position.set(-2, 1, -1); this.ps.add(rim);
      this.pc = new THREE.PerspectiveCamera(32, 1, 0.01, 10); this.pc.position.set(0, 0.15, 2.0); this.pc.lookAt(0, 0, 0);
    }
    if (this.obj) this.ps.remove(this.obj);
    this.obj = previewObject(id); this.obj.scale.multiplyScalar(1.05); this.ps.add(this.obj);
    if (select) { this.obj.userData.pop = 1; }
  }
  startSpin() {
    if (this.spinning) return; this.spinning = true;
    const spin = () => { if (!this.isOpen) { this.spinning = false; return; }
      if (this.obj && this.r) { this.obj.rotation.y += 0.018; const pp = this.obj.userData.pop || 0; if (pp > 0) { this.obj.userData.pop = Math.max(0, pp - 0.06); this.obj.position.y = Math.sin(pp * Math.PI) * 0.08; } this.r.render(this.ps, this.pc); }
      const t = this.el.querySelector('.rb-time'); if (t && this.game.cfg.economy !== 'infinite') t.textContent = `${Math.max(0, Math.ceil(this.game.buyTimeLeft))}s para comprar`;
      requestAnimationFrame(spin); };
    requestAnimationFrame(spin);
  }

  key(n) { if (n >= 1 && n <= BUY_MENU.length) { this.cat = n - 1; this.render(); } }

  flash(msg, ok) {
    const m = this.el.querySelector('.rb-msg'); m.textContent = msg; m.className = 'rb-msg ' + (ok ? 'ok' : 'bad');
    const w = this.el.querySelector('.rb-wheel'); w.classList.remove('buzz', 'yay'); void w.offsetWidth; w.classList.add(ok ? 'yay' : 'buzz');
    if (navigator.vibrate) try { navigator.vibrate(ok ? 18 : [30, 40, 30]); } catch { /* opcional */ }
    clearTimeout(this.mt); this.mt = setTimeout(() => { m.textContent = ''; }, 1500);
  }
}
