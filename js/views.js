import { db } from './supabase.js';
import { app, esc, toast, must } from './ui.js';
import { inviteLink } from './lib.js';
import { VERSIONS } from './versions.js';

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

export async function home(user, isCurrent) {
  const rpgs = await must(db.from('rpgs').select('id,name,owner_id').order('created_at'));
  if (!isCurrent()) return;
  // Numa atualização em tempo real, não apaga o que está sendo digitado.
  const old = app().querySelector('#new');
  const draft = old && { name: old.name.value, description: old.description.value, focus: document.activeElement?.name };
  app().innerHTML = `<h1>Seus mundos</h1>
    ${rpgs.length ? `<div class="shelf">${rpgs.map((r) => `<a class="book" href="#/rpg/${r.id}">
        <strong>${esc(r.name)}</strong><span>${r.owner_id === user.id ? 'Você é o dono' : 'Você é jogador'}</span></a>`).join('')}</div>`
      : '<p>Você ainda não está em nenhum mundo. Crie o primeiro abaixo ou abra um link de convite.</p>'}
    <form id="new" class="panel narrow"><h2>Criar um RPG</h2>
      <label>Nome<input name="name" required maxlength="80"></label>
      <label>Descrição (opcional)<textarea name="description" maxlength="500" rows="3"></textarea></label>
      <button>Criar RPG</button></form>`;
  const form = app().querySelector('#new');
  if (draft) {
    form.elements.name.value = draft.name;
    form.description.value = draft.description;
    if (draft.focus) form.elements[draft.focus]?.focus();
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) return toast('Dê um nome ao RPG.');
    const button = form.querySelector('button');
    button.disabled = true;
    const { data, error } = await db.from('rpgs').insert({ name, description: form.description.value.trim() }).select('id').single();
    if (error) { button.disabled = false; return toast('Não foi possível criar o RPG. Tente de novo.'); }
    location.hash = `#/rpg/${data.id}`;
  };
}

export async function rpg(user, id, isCurrent) {
  const found = await must(db.from('rpgs').select('id,name,description,owner_id').eq('id', id).maybeSingle());
  if (!isCurrent()) return;
  if (!found) { toast('Você não tem acesso a esse RPG.'); location.hash = '#/'; return; }
  const owner = found.owner_id === user.id;
  const members = await must(db.from('rpg_members').select('user_id, profiles(name)').eq('rpg_id', id).order('joined_at'));
  const invite = owner ? await must(db.from('rpg_invites').select('code').eq('rpg_id', id).single()) : null;
  if (!isCurrent()) return;
  app().innerHTML = `<h1>${esc(found.name)}</h1><p class="muted">${esc(found.description)}</p>
    ${owner ? `<section class="panel"><h2>Convite</h2><p>Quem abrir este link e entrar vira jogador deste RPG.</p>
      <div class="row"><input id="link" readonly value="${esc(inviteLink(location, invite.code))}">
      <button id="copy">Copiar link</button><button id="rotate" class="ghost">Trocar link</button></div></section>` : ''}
    <section class="panel"><h2>Participantes</h2><ul class="people">${members.map((m) => `<li>
      <span>${esc(m.profiles?.name)}</span><em class="muted">${m.user_id === found.owner_id ? 'Dono' : 'Jogador'}</em>
      ${owner && m.user_id !== user.id ? `<button class="danger" data-remove="${m.user_id}">Remover</button>` : ''}</li>`).join('')}</ul></section>
    <section class="panel"><h2>Conteúdo do mundo</h2><p class="muted">Personagens, raças, clãs e habilidades chegam na próxima etapa.</p></section>
    <button id="end" class="danger">${owner ? 'Apagar RPG' : 'Sair do RPG'}</button>`;

  const on = (sel, fn) => app().querySelectorAll(sel).forEach((el) => {
    el.onclick = () => fn(el).catch(() => toast('Não foi possível concluir. Tente de novo.'));
  });
  const refresh = () => rpg(user, id, isCurrent);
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
