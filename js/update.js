// O navegador pode continuar com os arquivos antigos (no celular, principalmente).
// Aqui o site vê se já publicaram outra versão e oferece baixar tudo de novo.
import { VERSIONS } from './versions.js';

export const FILES = ['./', 'index.html', 'css/app.css', ...'alphabets bundle charts config content copy crop dashboard dates detect dialog extras family images importer kanka labels lib main map mention money names powers remap rules sheet stories supabase timeline tongue trace tree ui update versions views vitals wallet world'.split(' ').map((n) => `js/${n}.js`)];

export const latestIn = (source) => /version: '([\d.]+)'/.exec(source)?.[1] ?? null;

async function check() {
  if (document.getElementById('update')) return;
  const response = await fetch('js/versions.js', { cache: 'no-store' }).catch(() => null);
  const latest = response?.ok ? latestIn(await response.text()) : null;
  if (!latest || latest === VERSIONS[0].version) return;
  const button = Object.assign(document.createElement('button'), { id: 'update', type: 'button', textContent: `Versão ${latest} disponível. Atualizar` });
  button.onclick = async () => {
    button.disabled = true;
    // “reload” troca a cópia guardada de cada arquivo antes de recarregar a página.
    await Promise.all(FILES.map((file) => fetch(file, { cache: 'reload' }).catch(() => null)));
    location.reload();
  };
  document.body.append(button);
}

export function watchUpdates() {
  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 5 * 60 * 1000);
}
