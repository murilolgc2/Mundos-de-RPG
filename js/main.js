import { db } from './supabase.js';
import { parseRoute } from './lib.js';
import { toast, app } from './ui.js';
import * as views from './views.js';
import { stop } from './dashboard.js';
import { VERSIONS } from './versions.js';
import { watchMentions } from './mention.js';
import { watchTongues, clearTongues } from './tongue.js';
import { watchUpdates } from './update.js';
watchMentions();
watchTongues();
watchUpdates();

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

let stale = false;
const busy = () => !!document.querySelector('dialog[open]');
// soft: atualização automática, que não pode fechar uma janela aberta.
async function render(soft = false) {
  if (soft && busy()) { stale = true; return; }
  stale = false;
  const mine = ++turn;
  const isCurrent = () => {
    if (mine !== turn) return false;
    if (soft && busy()) { stale = true; return false; }
    return true;
  };
  stop();
  if (parseRoute(location.hash).view !== 'rpg') clearTongues();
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
    else if (route.view === 'rpg') await views.rpg(user, route, isCurrent, () => render());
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
  let wait;
  const changed = () => { clearTimeout(wait); wait = setTimeout(() => { const at = parseRoute(location.hash); if (['home', 'rpg'].includes(at.view) && !['importar', 'exportar'].includes(at.section)) render(true); }, 300); };
  channel = db.channel('grupo')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rpgs' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rpg_members' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'abilities' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'relations' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pins' }, changed)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'entry_access' }, changed)
    .subscribe();
}

// Clicar fora da janela cancela. O clique precisa começar e terminar fora, para não fechar ao selecionar texto.
const outside = (e) => {
  if (!e.target.matches?.('dialog[open]')) return false;
  const box = e.target.getBoundingClientRect();
  return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
};
let pressedOutside = false;
document.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
document.addEventListener('click', (e) => { if (pressedOutside && outside(e)) e.target.close(); });
window.addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); render(); });
document.addEventListener('close', () => { if (stale) setTimeout(() => render(true), 0); }, true);
window.addEventListener('focus', () => { const at = parseRoute(location.hash); if (user && at.view === 'rpg' && !['importar', 'exportar'].includes(at.section)) render(true); });
db.auth.onAuthStateChange((_event, session) => {
  const next = session?.user ?? null;
  if (next?.id === user?.id && turn) return;
  user = next;
  // Fora do callback: chamar o Supabase aqui dentro pode travar.
  setTimeout(() => { listen(); render(); }, 0);
});
if (location.search.includes('error=')) toast('O login foi cancelado ou falhou. Tente de novo.');
