// Aba "Minhas vozes": para cada momento do jogo, gravar no microfone, enviar arquivo, ouvir e apagar.
import { VOICE_EVENTS, recordVoice } from '../audio/voicepack.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountVoicesUI(root, voices) {
  if (!root) return;
  let recording = null;
  const render = () => {
    root.innerHTML = VOICE_EVENTS.map((ev) => {
      const list = voices.list(ev.id);
      return `<div class="vc-row" data-ev="${ev.id}">
        <div class="vc-head"><span class="vc-ic">${ev.icon}</span><b>${esc(ev.name)}</b><small>${list.length ? list.length + ' áudio' + (list.length > 1 ? 's' : '') : 'sem áudio'}</small></div>
        <div class="vc-btns">
          <button class="vc-rec" data-ev="${ev.id}">${recording?.ev === ev.id ? '■ Parar (' + recording.s.toFixed(1) + 's)' : '● Gravar'}</button>
          <label class="vc-up">📁 Enviar<input type="file" accept="audio/*" data-ev="${ev.id}" hidden></label>
          <button class="vc-test" data-ev="${ev.id}" ${list.length ? '' : 'disabled'}>▶ Testar</button>
        </div>
        <div class="vc-clips">${list.map((c, i) => `<span class="vc-clip"><button class="vc-play" data-id="${c.id}">▶ ${esc(c.name || 'Áudio ' + (i + 1))}</button><button class="vc-del" data-id="${c.id}" title="Apagar">🗑</button></span>`).join('')}</div>
      </div>`;
    }).join('') + '<div class="vc-msg"></div>';
    root.querySelectorAll('.vc-rec').forEach((b) => b.onclick = () => toggleRec(b.dataset.ev));
    root.querySelectorAll('input[type=file]').forEach((inp) => inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try { await voices.add(inp.dataset.ev, f, f.name.replace(/\.[^.]+$/, '').slice(0, 24)); msg('Áudio salvo!', true); } catch (e) { msg(e.message, false); }
      render();
    });
    root.querySelectorAll('.vc-test').forEach((b) => b.onclick = () => voices.play(b.dataset.ev, { force: true }));
    root.querySelectorAll('.vc-play').forEach((b) => b.onclick = () => { const c = voices.clips.find((x) => x.id === +b.dataset.id); if (c) voices.preview(c); });
    root.querySelectorAll('.vc-del').forEach((b) => b.onclick = async () => { await voices.remove(+b.dataset.id); render(); });
  };
  const msg = (t, ok) => { const m = root.querySelector('.vc-msg'); if (m) { m.textContent = t; m.className = 'vc-msg ' + (ok ? 'ok' : 'bad'); } };
  async function toggleRec(ev) {
    if (recording) { recording.r.stop(); return; }
    try {
      const r = await recordVoice((s) => { if (recording) { recording.s = s; const b = root.querySelector(`.vc-rec[data-ev="${ev}"]`); if (b) b.textContent = `■ Parar (${s.toFixed(1)}s)`; } });
      recording = { ev, r, s: 0 }; render();
      const blob = await r.done; recording = null;
      if (blob.size < 800) { msg('Não captei som. Tente de novo.', false); render(); return; }
      await voices.add(ev, blob, 'Gravação ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      msg('Gravado! Toque em ▶ para ouvir.', true); render();
    } catch (e) { recording = null; render(); msg(e.name === 'NotAllowedError' ? 'Permita o microfone no navegador para gravar.' : 'Não consegui gravar: ' + (e.message || e), false); }
  }
  voices.ready.then(render); render();
}
