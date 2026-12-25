import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { findSection } from './lib.js';
import { upload, removeImages, urls } from './images.js';

export const TYPES = ['Passivo', 'Suporte', 'Controle', 'Ataque'];
const PEOPLE = ['personagens', 'npcs'];
let typeFilter = '';

const picture = (url, name) => url ? `<img src="${esc(url)}" alt="" loading="lazy">` : `<span class="initial" aria-hidden="true">${esc([...name][0])}</span>`;

const abilityList = (list, url, canEdit) => list.length ? `<ul class="abilities">${list.map((a) => `<li>
  <div class="thumb">${picture(url(a.image_path), a.name)}</div>
  <div><strong>${esc(a.name)}</strong> <span class="tag ${a.type.toLowerCase()}">${a.type}</span>${a.hidden ? ' <span class="tag">Oculta</span>' : ''}
  <p>${esc(a.description)}</p></div>
  ${canEdit(a) ? `<button class="ghost" data-ability="${a.id}">Editar</button>` : ''}</li>`).join('')}</ul>`
  : '<p class="muted">Nenhuma habilidade ainda.</p>';

export async function content(ctx) {
  const { found, section, item, user } = ctx;
  const owner = found.owner_id === user.id;
  const mine = (row) => owner || row.created_by === user.id;
  const [entries, abilities] = await Promise.all([
    must(db.from('entries').select('*').eq('rpg_id', found.id).order('name')),
    must(db.from('abilities').select('*').eq('rpg_id', found.id).order('name')),
  ]);
  const url = await urls([...entries, ...abilities].map((r) => r.image_path));
  const base = `#/rpg/${found.id}/${section}`;
  const label = findSection(section)[1];
  const entry = item && entries.find((e) => e.id === item && e.kind === section);
  const own = entry ? abilities.filter((a) => a.entry_id === entry.id) : [];
  const canEditAbility = (a) => mine(a) || entries.some((e) => e.id === a.entry_id && mine(e));
  const link = (e) => `<a href="#/rpg/${found.id}/${e.kind}/${e.id}">${esc(e.name)}</a>`;

  let html;
  if (section === 'habilidades') {
    const shown = abilities.filter((a) => !typeFilter || a.type === typeFilter);
    html = `<div class="head"><h1>Habilidades</h1><button data-new-ability>+ Nova habilidade</button></div>
      <div class="row filters">${['', ...TYPES].map((t) => `<button class="ghost" data-filter="${t}" aria-pressed="${t === typeFilter}">${t || 'Todas'}</button>`).join('')}</div>
      ${abilityList(shown, url, canEditAbility)}`;
  } else if (item) {
    if (!entry) html = `<h1>Ficha não encontrada</h1><a href="${base}">Voltar para ${label}</a>`;
    else {
      const race = entries.find((e) => e.id === entry.race_id);
      const clan = entries.find((e) => e.id === entry.clan_id);
      const members = entries.filter((e) => e.race_id === entry.id || e.clan_id === entry.id);
      html = `<p><a href="${base}">${label}</a></p>
        <div class="sheet-head"><div class="portrait">${picture(url(entry.image_path), entry.name)}</div>
        <div><h1>${esc(entry.name)}</h1>
          ${race ? `<p>Raça: ${link(race)}</p>` : ''}${clan ? `<p>Clã: ${link(clan)}</p>` : ''}
          ${entry.hidden ? '<p><span class="tag">Oculta para os jogadores</span></p>' : ''}
          ${mine(entry) ? '<div class="row"><button data-edit>Editar</button><button class="danger" data-delete>Apagar</button></div>' : ''}</div></div>
        <section class="panel"><p class="text">${esc(entry.description) || '<span class="muted">Sem descrição.</span>'}</p></section>
        ${['racas', 'clas'].includes(section) ? `<section class="panel"><h2>Membros</h2>${members.length ? `<p>${members.map(link).join(', ')}</p>` : '<p class="muted">Ninguém ainda.</p>'}</section>` : ''}
        <section class="panel"><div class="head"><h2>Habilidades</h2>${mine(entry) ? '<button data-new-ability>+ Adicionar</button>' : ''}</div>
        ${abilityList(own, url, canEditAbility)}</section>`;
    }
  } else {
    const list = entries.filter((e) => e.kind === section);
    html = `<div class="head"><h1>${label}</h1><button data-new>+ Criar</button></div>
      ${list.length ? `<div class="cards gallery">${list.map((e) => `<a class="card" href="${base}/${e.id}">
        <div class="art">${picture(url(e.image_path), e.name)}</div><span>${esc(e.name)}${e.hidden ? ' 🔒' : ''}</span></a>`).join('')}</div>`
      : `<section class="panel empty"><p>Nada em ${label} ainda. Use “Criar” para fazer a primeira ficha.</p></section>`}`;
  }

  function bind(root, refresh) {
    const click = (sel, fn) => root.querySelectorAll(sel).forEach((el) => { el.onclick = () => fn(el); });
    const editEntry = (row) => form(root, refresh, {
      table: 'entries', row, title: row ? 'Editar ficha' : `Criar em ${label}`,
      defaults: { rpg_id: found.id, kind: section }, owner,
      selects: PEOPLE.includes(section) ? [['race_id', 'Raça', 'racas'], ['clan_id', 'Clã', 'clas']]
        .map(([key, text, kind]) => [key, text, [['', 'Nenhum'], ...entries.filter((e) => e.kind === kind).map((e) => [e.id, e.name])]]) : [],
      done: (id) => { if (!row) location.hash = `${base}/${id}`; else refresh(); },
    });
    const editAbility = (row) => form(root, refresh, {
      table: 'abilities', row, title: row ? 'Editar habilidade' : 'Nova habilidade', deletable: !!row,
      defaults: { rpg_id: found.id, entry_id: entry?.id ?? null }, owner,
      selects: [['type', 'Tipo', TYPES.map((t) => [t, t])]], done: refresh,
    });
    click('[data-new]', () => editEntry(null));
    click('[data-edit]', () => editEntry(entry));
    click('[data-new-ability]', () => editAbility(null));
    click('[data-ability]', (el) => editAbility(abilities.find((a) => a.id === el.dataset.ability)));
    click('[data-filter]', (el) => { typeFilter = el.dataset.filter; refresh(); });
    click('[data-delete]', async () => {
      if (!confirm(`Apagar "${entry.name}" e as habilidades dela?`)) return;
      const { data, error } = await db.from('entries').delete().eq('id', entry.id).select('id');
      if (error || !data.length) return toast('Não foi possível apagar.');
      await removeImages([entry.image_path, ...own.map((a) => a.image_path)]);
      location.hash = base;
    });
  }
  return { html, bind };
}

// Janela única para criar e editar fichas e habilidades.
function form(root, refresh, { table, row, title, defaults, owner, selects, deletable, done }) {
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<form><h2>${esc(title)}</h2>
    <label>Nome<input name="name" required maxlength="80" value="${esc(row?.name)}"></label>
    ${selects.map(([key, text, options]) => `<label>${text}<select name="${key}">${options.map(([v, t]) =>
      `<option value="${v}" ${v === (row?.[key] ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}
    <label>Descrição<textarea name="description" rows="6" maxlength="${table === 'entries' ? 20000 : 5000}">${esc(row?.description)}</textarea></label>
    <label>${row?.image_path ? 'Trocar imagem ou GIF' : 'Imagem ou GIF'}<input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
    ${owner ? `<label class="check"><input name="hidden" type="checkbox" ${row?.hidden ? 'checked' : ''}> Esconder dos jogadores</label>` : ''}
    <div class="row end">${deletable ? '<button type="button" class="danger" data-remove>Apagar</button>' : ''}
      <button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`;
  root.append(dialog);
  dialog.showModal();
  dialog.addEventListener('close', () => dialog.remove());
  const el = dialog.querySelector('form');
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
  const remove = dialog.querySelector('[data-remove]');
  if (remove) remove.onclick = async () => {
    if (!confirm(`Apagar "${row.name}"?`)) return;
    const { data, error } = await db.from(table).delete().eq('id', row.id).select('id');
    if (error || !data.length) return toast('Não foi possível apagar.');
    await removeImages([row.image_path]);
    dialog.close();
    refresh();
  };
  el.onsubmit = async (e) => {
    e.preventDefault();
    const values = { name: el.elements.name.value.trim(), description: el.elements.description.value.trim() };
    if (!values.name) return toast('Dê um nome.');
    for (const [key] of selects) values[key] = el.elements[key].value || null;
    if (owner) values.hidden = el.elements.hidden.checked;
    const save = el.querySelector('[data-save]');
    save.disabled = true;
    let sent;
    try {
      const file = el.elements.image.files[0];
      if (file) values.image_path = sent = await upload(defaults.rpg_id, file);
      // updated_at impede sobrescrever o que outra pessoa salvou enquanto a janela estava aberta.
      const query = row ? db.from(table).update(values).eq('id', row.id).eq('updated_at', row.updated_at)
        : db.from(table).insert({ ...defaults, ...values });
      const { data, error } = await query.select('id');
      if (error) throw new Error('Não foi possível salvar. Tente de novo.');
      if (!data.length) throw new Error('Outra pessoa alterou isto. Copie seu texto, feche e abra de novo.');
      if (sent && row?.image_path) await removeImages([row.image_path]);
      dialog.close();
      done(data[0].id);
    } catch (err) {
      await removeImages([sent]);
      save.disabled = false;
      toast(err.message);
    }
  };
}
