// Atualizador: compara a versão local com version.json publicado e força o navegador a baixar
// de novo todos os arquivos do jogo (ignora o cache), depois recarrega a página.
export const VERSION = '0.13.0';

const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

export async function checkForUpdate() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return { ok: false };
    const info = await r.json();
    return { ok: true, latest: info.version, files: info.files || [], newer: cmp(info.version, VERSION) > 0 };
  } catch { return { ok: false }; }
}

// Baixa cada arquivo com cache: 'reload' (substitui a cópia em cache) e recarrega.
export async function applyUpdate(onProgress) {
  const info = await checkForUpdate();
  const files = info.ok ? info.files : [];
  let done = 0;
  await Promise.all(['index.html', 'version.json', ...files].map(async (f) => {
    try { await fetch(f, { cache: 'reload' }); } catch { /* arquivo indisponível: segue */ }
    onProgress?.(++done, files.length + 2);
  }));
  try { if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k); } catch { /* sem Cache Storage */ }
  const url = new URL(location.href); url.searchParams.set('v', info.latest || Date.now());
  location.replace(url.toString());
}
