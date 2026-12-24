import { db } from './supabase.js';
import { parseRoute } from './lib.js';
import { toast, app } from './ui.js';
import * as views from './views.js';
import { VERSIONS } from './versions.js';

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
};
let user = null;
let turn = 0;

function header() {
  const latest = VERSIONS[0].version;
  const unseen = store.get('seenVersion') !== latest;
  const top = document.getElementById('top');
  top.innerHTML = user ? `<a class="brand" href="#/">Livro dos Mundos</a>
    <a href="#/novidades">Novidades${unseen ? ` (nova ${latest})` : ''}</a><button id="out">Sair</button>` : '';
  if (user) top.querySelector('#out').onclick = () => db.auth.signOut();
}

async function render() {
  const mine = ++turn;
  const isCurrent = () => mine === turn;
  let route = parseRoute(location.hash);
  if (!user) {
    // Guarda o convite: o login do Google volta sem o final do endereço.
    if (route.view === 'invite') store.set('invite', route.code);
    header(); views.login(); return;
  }
  const pending = store.get('invite');
  if (pending) {
    store.set('invite', null);
    if (route.view !== 'invite') { location.hash = `#/convite/${pending}`; return; }
  }
  if (route.view === 'news') store.set('seenVersion', VERSIONS[0].version);
  header();
  document.body.classList.toggle('in-world', route.view === 'rpg');
  try {
    if (route.view === 'news') views.news();
    else if (route.view === 'rpg') await views.rpg(user, route.id, route.section, isCurrent);
    else if (route.view === 'invite') await views.invite(route.code, isCurrent);
    else await views.home(user, isCurrent);
  } catch {
    if (isCurrent()) app().innerHTML = '<p>Não foi possível carregar. Verifique a internet e recarregue a página.</p>';
  }
}

let channel;
function listen() {
  if (channel) db.removeChannel(channel);
  channel = null;
  if (!user) return;
  const changed = () => { if (['home', 'rpg'].includes(parseRoute(location.hash).view)) render(); };
  channel = db.channel('grupo')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rpgs' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rpg_members' }, changed)
    .subscribe();
}

window.addEventListener('hashchange', render);
window.addEventListener('focus', () => { if (user && parseRoute(location.hash).view === 'rpg') render(); });
db.auth.onAuthStateChange((_event, session) => {
  const next = session?.user ?? null;
  if (next?.id === user?.id && turn) return;
  user = next;
  // Fora do callback: chamar o Supabase aqui dentro pode travar.
  setTimeout(() => { listen(); render(); }, 0);
});
if (location.search.includes('error=')) toast('O login foi cancelado ou falhou. Tente de novo.');
