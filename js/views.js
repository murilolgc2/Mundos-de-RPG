import { setTongues } from './tongue.js';
import { db } from './supabase.js';
import { app, esc, toast, must } from './ui.js';
import { inviteLink, SECTIONS, HIDDEN, LEARNED, findSection } from './lib.js';
import { permissions } from './rules.js';
import { VERSIONS } from './versions.js';
import { content } from './content.js';
import { dashboard } from './dashboard.js';
import { timeline } from './timeline.js';
import { importer } from './importer.js';
import { exporter } from './copy.js';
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
  const rpgs = await must(db.from('rpgs').select('id,name,description,owner_id,dashboard,calendar').order('created_at'));
  if (!isCurrent()) return;
  // Atualização em tempo real não pode fechar a janela de criação nem apagar o que foi digitado.
  if (app().querySelector('dialog[open]')) return;
  app().innerHTML = `<div class="head"><h1>Seus mundos</h1><button id="open-new" class="quiet">+ Novo RPG</button></div>
    ${rpgs.length ? `<div class="shelf">${rpgs.map((r) => `<a class="world ${cover(r.id)}" href="#/rpg/${r.id}">
        <strong>${esc(r.name)}</strong><span>${r.owner_id === user.id ? 'Você é o mestre' : 'Você participa'}</span></a>`).join('')}</div>`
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

const ROLE_NAMES = { jogador: 'Jogador', auxiliar: 'Auxiliar', adm: 'Adm' };
// “habilidades” cobre as que não têm ficha de origem (genéticas, por exemplo).
const AUX_SECTIONS = [...SECTIONS.flatMap((g) => g.items).filter(([s]) => !['linha-do-tempo', 'aprendidas', 'geneticas'].includes(s)), ...HIDDEN];

// Uma pessoa na lista: só o mestre escolhe cargo, abas do Auxiliar e visão do Adm.
function person(m, found, can, user) {
  const master = m.user_id === found.owner_id;
  const role = m.role ?? 'jogador';
  const options = (list, chosen) => list.map(([v, t]) => `<option value="${v}" ${v === chosen ? 'selected' : ''}>${t}</option>`).join('');
  const removable = m.user_id !== user.id && !master && (can.owner || (can.manager && role !== 'adm'));
  const controls = can.owner && !master ? `<div class="roles">
      <label>Cargo<select data-role>${options(Object.entries(ROLE_NAMES), role)}</select></label>
      ${role === 'adm' ? `<label>Visão<select data-view>${options([['jogador', 'De jogador'], ['mestre', 'De mestre (vê o oculto)']], m.gm_view ? 'mestre' : 'jogador')}</select></label>` : ''}
      ${role === 'auxiliar' ? `<fieldset><legend>O Auxiliar pode criar e editar</legend>${AUX_SECTIONS.map(([s, t]) => `<label class="check"><input type="checkbox" data-section value="${s}" ${(m.sections ?? []).includes(s) ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset>` : ''}</div>` : '';
  return `<li data-member="${m.user_id}"><span>${esc(m.profiles?.name)}</span><em class="muted">${master ? 'Mestre' : ROLE_NAMES[role]}</em>
    ${removable ? `<button class="danger" data-remove="${m.user_id}">Remover</button>` : ''}${controls}</li>`;
}

function sidebar(rpgs, found, section, userName, manager) {
  const link = (slug, label, icon) => `<a href="#/rpg/${found.id}${slug === 'painel' ? '' : `/${slug}`}" ${slug === section || (slug === 'aprendidas' && LEARNED.includes(section)) ? 'aria-current="page"' : ''}><i aria-hidden="true">${icon}</i>${label}</a>`;
  return `<aside class="side">
    <details class="switch"><summary class="${cover(found.id)}"><strong>${esc(found.name)}</strong><span>Trocar de mundo ▾</span></summary>
      <div>${rpgs.map((r) => `<a href="#/rpg/${r.id}">${esc(r.name)}</a>`).join('')}<a href="#/">Ver todos os mundos</a></div></details>
    <button class="menu ghost" aria-expanded="false">☰ Menu</button>
    <nav>${link('painel', 'Painel', '⌂')}
      ${SECTIONS.map((g) => `<h3>${g.group}</h3>${g.items.map((i) => link(...i)).join('')}`).join('')}
      <h3>Mesa</h3>${link('participantes', 'Participantes', '👥')}${manager ? link('importar', 'Importar', '⤓') + link('exportar', 'Exportar', '⤒') : ''}
      <p class="muted">${esc(userName)}</p></nav></aside>`;
}

export async function rpg(user, route, isCurrent, refresh) {
  const { id, section, item } = route;
  const rpgs = await must(db.from('rpgs').select('id,name,description,owner_id,dashboard,calendar').order('created_at'));
  if (!isCurrent()) return;
  const found = rpgs.find((r) => r.id === id);
  if (!found) { toast('Você não tem acesso a esse RPG.'); location.hash = '#/'; return; }
  const members = await must(db.from('rpg_members').select('user_id, role, sections, gm_view, profiles(name)').eq('rpg_id', id).order('joined_at'));
  const access = await must(db.from('entry_access').select('entry_id,user_id').eq('rpg_id', id));
  const can = permissions(user.id, found, members.find((m) => m.user_id === user.id), new Set(access.filter((a) => a.user_id === user.id).map((a) => a.entry_id)));
  const people = members.map((m) => ({ ...m, name: m.profiles?.name ?? 'Jogador', owner: m.user_id === found.owner_id }));
  const invite = can.manager && section === 'participantes' ? await must(db.from('rpg_invites').select('code').eq('rpg_id', id).single()) : null;
  if (!isCurrent()) return;

  const speech = await must(db.from('entries').select('id,kind,name,race_id,sheet').eq('rpg_id', id).in('kind', ['idiomas', 'personagens', 'npcs', 'racas']));
  if (!isCurrent()) return;
  setTongues({ entries: speech, user: user.id, all: can.seesHidden });

  let body;
  let page;
  if (section === 'participantes') {
    body = `<h1>Participantes</h1>
    ${can.manager ? `<section class="panel"><h2>Convite</h2><p>Quem abrir este link e entrar vira jogador deste RPG.</p>
      <div class="row"><input id="link" readonly aria-label="Link de convite" value="${esc(inviteLink(location, invite.code))}">
      <button id="copy">Copiar link</button><button id="rotate" class="ghost">Trocar link</button></div></section>` : ''}
    <section class="panel"><ul class="people">${members.map((m) => person(m, found, can, user)).join('')}</ul></section>
    <button id="end" class="danger">${can.owner ? 'Apagar RPG' : 'Sair do RPG'}</button>`;
  } else if (section === 'importar' && can.manager) {
    page = importer({ found, can });
    body = page.html;
  } else if (section === 'exportar' && can.manager) {
    page = await exporter({ found, can, user });
    if (!isCurrent()) return;
    body = page.html;
  } else if (['importar', 'exportar'].includes(section)) {
    body = `<h1>${findSection(section)?.[1] ?? 'Só para o mestre'}</h1><section class="panel empty"><p>Só o mestre e o adm usam esta área.</p>
      <a href="#/rpg/${id}">Voltar ao painel</a></section>`;
  } else {
    page = await (section === 'painel' ? dashboard : section === 'linha-do-tempo' ? timeline : content)({ found, section, item, can, members: people, access, user: user.id });
    if (!isCurrent()) return;
    body = page.html;
  }
  const me = members.find((m) => m.user_id === user.id)?.profiles?.name ?? '';
  app().innerHTML = `<div class="world-layout">${sidebar(rpgs, found, section, me, can.manager)}<div class="content">${body}</div></div>`;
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
  app().querySelectorAll('[data-member]').forEach((row) => {
    const role = row.querySelector('[data-role]');
    const save = async () => {
      const changes = { role: role.value, sections: [...row.querySelectorAll('[data-section]:checked')].map((c) => c.value),
        gm_view: row.querySelector('[data-view]')?.value === 'mestre' };
      const { data, error } = await db.from('rpg_members').update(changes).eq('rpg_id', id).eq('user_id', row.dataset.member).select('user_id');
      toast(error || !data.length ? 'Não foi possível salvar o cargo.' : 'Cargo salvo');
      await refresh();
    };
    row.querySelectorAll('select, input').forEach((el) => { el.onchange = save; });
  });
  on('#end', async () => {
    if (!confirm(can.owner ? `Apagar "${found.name}" para todos? Não dá para desfazer.` : 'Sair deste RPG?')) return;
    if (can.owner) {
      const rows = await Promise.all(['entries', 'abilities'].map((t) => must(db.from(t).select('image_path').eq('rpg_id', id))));
      await removeImages(rows.flat().map((r) => r.image_path));
    }
    await must(can.owner ? db.from('rpgs').delete().eq('id', id)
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
