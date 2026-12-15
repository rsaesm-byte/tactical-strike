// InputManager — teclado/mouse (com pointer lock e fallback por arrasto) e controles de toque.
// Teclas remapeáveis; o mapeamento é salvo junto das configurações.

export const DEFAULT_BINDINGS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  jump: 'Space', crouch: 'ControlLeft', walk: 'ShiftLeft', reload: 'KeyR',
  use: 'KeyE', drop: 'KeyG', buy: 'KeyB', inspect: 'KeyF',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', last: 'KeyQ',
  score: 'Tab', pause: 'Escape',
};

export class Input {
  constructor(canvas, bindings = DEFAULT_BINDINGS) {
    this.canvas = canvas; this.bindings = { ...DEFAULT_BINDINGS, ...bindings };
    this.down = new Set(); this.pressed = new Set();
    this.mouse = { dx: 0, dy: 0, left: false, right: false, leftPressed: false, rightPressed: false, wheel: 0 };
    this.locked = false; this.dragLook = false; this.enabled = false;
    this.touch = { active: false, move: { x: 0, y: 0 }, lookDx: 0, lookDy: 0, fire: false, firePressed: false };
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Control')) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => { this.down.clear(); this.mouse.left = this.mouse.right = false; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; this.onLockChange?.(this.locked); });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked && !this.dragLook) this.requestLock();
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; }
      if (e.button === 2) { this.mouse.right = true; this.mouse.rightPressed = true; }
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked || (this.dragLook && (e.buttons & 1 || e.buttons & 2 || true))) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.enabled) this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  }

  requestLock() {
    if (this.isTouch) return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && p.catch) p.catch(() => { this.dragLook = true; }); // iframe sem permissão: usa movimento livre do mouse
    } catch { this.dragLook = true; }
  }

  is(action) { return this.down.has(this.bindings[action]) || (action === 'crouch' && this.down.has('ControlRight')) || (action === 'walk' && this.down.has('ShiftRight')); }
  was(action) { return this.pressed.has(this.bindings[action]); }

  axes() {
    let x = 0, y = 0;
    if (this.is('forward')) y += 1; if (this.is('back')) y -= 1;
    if (this.is('right')) x += 1; if (this.is('left')) x -= 1;
    if (this.touch.active) { x += this.touch.move.x; y += this.touch.move.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  endFrame() {
    this.pressed.clear(); this.mouse.dx = this.mouse.dy = 0; this.mouse.leftPressed = this.mouse.rightPressed = false; this.mouse.wheel = 0;
    this.touch.lookDx = this.touch.lookDy = 0; this.touch.firePressed = false;
  }

  // ---------- Toque (celular) ----------
  bindTouchUI(root, handlers) {
    const stick = root.querySelector('#t-stick'), knob = root.querySelector('#t-knob');
    let stickId = null, lookId = null, lx = 0, ly = 0, sx = 0, sy = 0;
    const R = 55;
    stick.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; stickId = t.identifier; const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; this.touch.active = true; e.preventDefault();
    }, { passive: false });
    const lookZone = root.querySelector('#t-look');
    lookZone.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY; e.preventDefault(); }, { passive: false });
    root.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          let dx = t.clientX - sx, dy = t.clientY - sy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
          knob.style.transform = `translate(${dx}px, ${dy}px)`; this.touch.move.x = dx / R; this.touch.move.y = -dy / R;
        } else if (t.identifier === lookId || (t.target.dataset && t.target.dataset.look === '1')) {
          if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
          this.touch.lookDx += t.clientX - lx; this.touch.lookDy += t.clientY - ly; lx = t.clientX; ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) { stickId = null; knob.style.transform = ''; this.touch.move.x = this.touch.move.y = 0; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
    // botões: o de disparo também permite mirar arrastando o dedo
    root.querySelectorAll('[data-act]').forEach((b) => {
      const act = b.dataset.act;
      b.addEventListener('touchstart', (e) => {
        e.preventDefault(); e.stopPropagation(); b.classList.add('on');
        const t = e.changedTouches[0];
        if (act === 'fire') { this.touch.fire = true; this.touch.firePressed = true; lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
        else handlers[act]?.();
      }, { passive: false });
      b.addEventListener('touchend', (e) => { e.preventDefault(); b.classList.remove('on'); if (act === 'fire') this.touch.fire = false; if (act === 'crouch') handlers.crouchUp?.(); if (act === 'use') handlers.useUp?.(); });
    });
  }
}
