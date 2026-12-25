import { db } from './supabase.js';
import { app, esc, toast, must } from './ui.js';
import { inviteLink, SECTIONS, findSection } from './lib.js';
import { VERSIONS } from './versions.js';
import { content } from './content.js';
import { dashboard } from './dashboard.js';
import { removeImages } from './images.js';

export function login() {
  app().innerHTML = `<section class="login">
    <img src="icon.svg" alt="">
    <h1>Livro dos Mundos</h1>
    <p>Criem juntos os personagens, raças, mapas e histórias da sua mesa.</p>
    <button id="google">Entrar com Google</button>
  </section>`;
  app().querySelector('#google').onclick = async () => {
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) toast('Não foi possível abrir o login do Google. Tente de novo.');
  };
}

const cover = (id) => `c${[...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 4}`;

export async function home(user, isCurrent) {
  const rpgs = await must(db.from('rpgs').select('id,name,description,owner_id,dashboard').order('created_at'));
  if (!isCurrent()) return;
  // Atualização em tempo real não pode fechar a janela de criação nem apagar o que foi digitado.
  if (app().querySelector('dialog[open]')) return;
  app().innerHTML = `<div class="head"><h1>Seus mundos</h1><button id="open-new" class="quiet">+ Novo RPG</button></div>
    ${rpgs.length ? `<div class="shelf">${rpgs.map((r) => `<a class="world ${cover(r.id)}" href="#/rpg/${r.id}">
        <strong>${esc(r.name)}</strong><span>${r.owner_id === user.id ? 'Você é o dono' : 'Você é jogador'}</span></a>`).join('')}</div>`
      : '<p class="muted">Você ainda não participa de nenhum mundo. Abra um link de convite ou use “Novo RPG”.</p>'}
    <dialog id="new-dialog"><form id="new"><h2>Criar um RPG</h2>
      <label>Nome<input name="name" required maxlength="80"></label>
      <label>Descrição (opcional)<textarea name="description" maxlength="500" rows="3"></textarea></label>
      <div class="row end"><button type="button" class="ghost" id="cancel">Cancelar</button><button id="create">Criar RPG</button></div></form></dialog>`;
  const dialog = app().querySelector('#new-dialog');
  const form = app().querySelector('#new');
  app().querySelector('#open-new').onclick = () => dialog.showModal();
  app().querySelector('#cancel').onclick = () => dialog.close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) return toast('Dê um nome ao RPG.');
    const button = form.querySelector('#create');
    button.disabled = true;
    const { data, error } = await db.from('rpgs').insert({ name, description: form.elements.description.value.trim() }).select('id').single();
    if (error) { button.disabled = false; return toast('Não foi possível criar o RPG. Tente de novo.'); }
    dialog.close();
    location.hash = `#/rpg/${data.id}`;
  };
}

function sidebar(rpgs, found, section, userName) {
  const link = (slug, label, icon) => `<a href="#/rpg/${found.id}${slug === 'painel' ? '' : `/${slug}`}" ${slug === section ? 'aria-current="page"' : ''}><i aria-hidden="true">${icon}</i>${label}</a>`;
  return `<aside class="side">
    <details class="switch"><summary class="${cover(found.id)}"><strong>${esc(found.name)}</strong><span>Trocar de mundo ▾</span></summary>
      <div>${rpgs.map((r) => `<a href="#/rpg/${r.id}">${esc(r.name)}</a>`).join('')}<a href="#/">Ver todos os mundos</a></div></details>
    <button class="menu ghost" aria-expanded="false">☰ Menu</button>
    <nav>${link('painel', 'Painel', '⌂')}
      ${SECTIONS.map((g) => `<h3>${g.group}</h3>${g.items.map((i) => link(...i)).join('')}`).join('')}
      <h3>Mesa</h3>${link('participantes', 'Participantes', '👥')}
      <p class="muted">${esc(userName)}</p></nav></aside>`;
}

export async function rpg(user, route, isCurrent, refresh) {
  const { id, section, item } = route;
  const rpgs = await must(db.from('rpgs').select('id,name,description,owner_id,dashboard').order('created_at'));
  if (!isCurrent()) return;
  const found = rpgs.find((r) => r.id === id);
  if (!found) { toast('Você não tem acesso a esse RPG.'); location.hash = '#/'; return; }
  const owner = found.owner_id === user.id;
  const members = await must(db.from('rpg_members').select('user_id, profiles(name)').eq('rpg_id', id).order('joined_at'));
  const invite = owner && section === 'participantes' ? await must(db.from('rpg_invites').select('code').eq('rpg_id', id).single()) : null;
  if (!isCurrent()) return;

  let body;
  let page;
  if (section === 'participantes') {
    body = `<h1>Participantes</h1>
    ${owner ? `<section class="panel"><h2>Convite</h2><p>Quem abrir este link e entrar vira jogador deste RPG.</p>
      <div class="row"><input id="link" readonly aria-label="Link de convite" value="${esc(inviteLink(location, invite.code))}">
      <button id="copy">Copiar link</button><button id="rotate" class="ghost">Trocar link</button></div></section>` : ''}
    <section class="panel"><ul class="people">${members.map((m) => `<li>
      <span>${esc(m.profiles?.name)}</span><em class="muted">${m.user_id === found.owner_id ? 'Dono' : 'Jogador'}</em>
      ${owner && m.user_id !== user.id ? `<button class="danger" data-remove="${m.user_id}">Remover</button>` : ''}</li>`).join('')}</ul></section>
    <button id="end" class="danger">${owner ? 'Apagar RPG' : 'Sair do RPG'}</button>`;
  } else if (['mapa', 'linha-do-tempo'].includes(section)) {
    body = `<h1>${findSection(section)[1]}</h1><section class="panel empty"><p>Esta área ainda está em construção.</p>
      <a href="#/rpg/${id}">Voltar ao painel</a></section>`;
  } else {
    page = await (section === 'painel' ? dashboard : content)({ found, section, item, user });
    if (!isCurrent()) return;
    body = page.html;
  }
  const me = members.find((m) => m.user_id === user.id)?.profiles?.name ?? '';
  app().innerHTML = `<div class="world-layout">${sidebar(rpgs, found, section, me)}<div class="content">${body}</div></div>`;
  page?.bind(app().querySelector('.content'), refresh);

  const menu = app().querySelector('.menu');
  menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
  const on = (sel, fn) => app().querySelectorAll(sel).forEach((el) => {
    el.onclick = () => fn(el).catch(() => toast('Não foi possível concluir. Tente de novo.'));
  });
  on('#copy', async () => {
    const input = app().querySelector('#link');
    try { await navigator.clipboard.writeText(input.value); toast('Link copiado'); }
    catch { input.select(); toast('Selecionei o link; copie com Ctrl+C.'); }
  });
  on('#rotate', async () => {
    if (!confirm('Trocar o link? O antigo deixa de funcionar.')) return;
    await must(db.rpc('rotate_invite', { p_rpg: id })); toast('Link trocado'); await refresh();
  });
  on('[data-remove]', async (el) => {
    if (!confirm('Remover essa pessoa do RPG? Troque também o link, para ela não voltar.')) return;
    await must(db.from('rpg_members').delete().eq('rpg_id', id).eq('user_id', el.dataset.remove));
    toast('Participante removido'); await refresh();
  });
  on('#end', async () => {
    if (!confirm(owner ? `Apagar "${found.name}" para todos? Não dá para desfazer.` : 'Sair deste RPG?')) return;
    if (owner) {
      const rows = await Promise.all(['entries', 'abilities'].map((t) => must(db.from(t).select('image_path').eq('rpg_id', id))));
      await removeImages(rows.flat().map((r) => r.image_path));
    }
    await must(owner ? db.from('rpgs').delete().eq('id', id)
      : db.from('rpg_members').delete().eq('rpg_id', id).eq('user_id', user.id));
    location.hash = '#/';
  });
}

export async function invite(code, isCurrent) {
  const { data, error } = await db.rpc('join_rpg', { p_code: code });
  if (!isCurrent()) return;
  if (!error) { toast('Você entrou no RPG'); location.replace(`#/rpg/${data}`); return; }
  app().innerHTML = `<section class="panel narrow"><h2>${error.message.includes('convite_invalido') ? 'Este convite não vale mais' : 'Não foi possível entrar'}</h2>
    <p>Peça ao dono do RPG um link novo e abra-o de novo.</p><a href="#/">Ver seus mundos</a></section>`;
}

export function news() {
  app().innerHTML = `<h1>Novidades</h1>${VERSIONS.map((v) => `<article class="panel narrow">
    <h2>${esc(v.version)}: ${esc(v.title)}</h2><p class="muted">${v.date.split('-').reverse().join('/')}</p>
    <ul>${v.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></article>`).join('')}`;
}
