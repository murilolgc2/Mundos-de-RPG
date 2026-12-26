import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { findSection, rich, groupAbilities, originLabel, TYPED } from './lib.js';
import { sheetHtml, editSheet, chooseAbilities } from './sheet.js';
import { genealogy } from './tree.js';
import { SEXES, PEOPLE, SYSTEMS, leadership, systemLabel, leaderProblem } from './rules.js';
import { vitalsHtml, editVitals, saveError } from './vitals.js';
import { upload, removeImages, urls } from './images.js';

export const TYPES = ['Passivo', 'Suporte', 'Controle', 'Ataque'];
let typeFilter = '';
let originFilter = null;
const kindFilter = {};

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
  const [entries, abilities, relations] = await Promise.all([
    must(db.from('entries').select('*').eq('rpg_id', found.id).order('name')),
    must(db.from('abilities').select('*').eq('rpg_id', found.id).order('name')),
    must(db.from('relations').select('*').eq('rpg_id', found.id)),
  ]);
  const url = await urls([...entries, ...abilities].map((r) => r.image_path));
  const base = `#/rpg/${found.id}/${section}`;
  const label = findSection(section)[1];
  const entry = item && entries.find((e) => e.id === item && e.kind === section);
  const own = entry ? abilities.filter((a) => a.entry_id === entry.id) : [];
  const canEditAbility = (a) => mine(a) || entries.some((e) => e.id === a.entry_id && mine(e));
  const link = (e) => `<a href="#/rpg/${found.id}/${e.kind}/${e.id}">${esc(e.name)}</a>`;

  const grouped = (list, empty) => list.length ? groupAbilities(list, entries).map((g) =>
    `<h3 class="origin">${g.label}${g.entry ? `: ${link(g.entry)}` : ''}</h3>${abilityList(g.list, url, canEditAbility)}`).join('') : `<p class="muted">${empty}</p>`;
  const races = entry && section === 'personagens' ? [entry.race_id, entry.sheet?.raca2_id].filter(Boolean) : [];
  const picked = new Set(entry?.sheet?.habilidades ?? []);
  const automatic = (a) => a.entry_id === entry.id || races.includes(a.entry_id);

  const typed = TYPED[section];
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const titles = leadership(entries.filter((e) => PEOPLE.includes(e.kind)), relations.filter((r) => byId[r.person_id] && byId[r.relative_id]), byId);
  const filter = kindFilter[section] ?? '';
  let tree;
  let html;
  if (section === 'habilidades') {
    const kinds = [...new Set(abilities.map((a) => entries.find((e) => e.id === a.entry_id)?.kind ?? ''))];
    if (!kinds.includes(originFilter)) originFilter = null;
    const shown = abilities.filter((a) => (!typeFilter || a.type === typeFilter)
      && (originFilter === null || (entries.find((e) => e.id === a.entry_id)?.kind ?? '') === originFilter));
    html = `<div class="head"><h1>Habilidades</h1><button data-new-ability>+ Nova habilidade</button></div>
      <div class="row filters">${['', ...TYPES].map((t) => `<button class="ghost" data-filter="${t}" aria-pressed="${t === typeFilter}">${t || 'Todas'}</button>`).join('')}</div>
      <label class="filters">Origem<select data-origin><option value="*">Todas</option>${kinds.map((k) => `<option value="${k}" ${k === originFilter ? 'selected' : ''}>${originLabel(k)}</option>`).join('')}</select></label>
      ${grouped(shown, 'Nenhuma habilidade ainda.')}`;
  } else if (item) {
    if (!entry) html = `<h1>Ficha não encontrada</h1><a href="${base}">Voltar para ${label}</a>`;
    else {
      const race = entries.find((e) => e.id === entry.race_id);
      const clan = entries.find((e) => e.id === entry.clan_id);
      const members = entries.filter((e) => e.race_id === entry.id || e.clan_id === entry.id);
      const player = section === 'personagens';
      const art = url(entry.image_path) ? `<img src="${esc(url(entry.image_path))}" alt="${esc(entry.name)}">` : picture('', entry.name);
      const info = `${typed ? `<p><strong><em>Tipo:</em></strong> ${originLabel(section, entry)}</p>` : ''}${section === 'clas' ? `<p><strong><em>Sucessão:</em></strong> ${systemLabel(entry)}</p>` : ''}${race ? `<p><strong><em>Raça:</em></strong> ${link(race)}</p>` : ''}${clan ? `<p><strong><em>${originLabel('clas', clan)}:</em></strong> ${link(clan)}</p>` : ''}`;
      const buttons = mine(entry) ? `<div class="row">${player ? '<button data-choose>Escolher habilidades</button>' : ''}<button data-new-ability>+ Adicionar</button></div>` : '';
      const traits = `<div class="head"><h2>${section === 'racas' ? 'Habilidades de raça' : 'Habilidades'}</h2>${buttons}</div>
        ${player ? grouped(abilities.filter((a) => automatic(a) || picked.has(a.id)), 'Nenhuma habilidade ainda.') : abilityList(own, url, canEditAbility)}`;
      const group = ['racas', 'clas'].includes(section) ? `<h2>Membros</h2>${members.length ? `<p>${members.map((m) => `${link(m)}${titles[m.id] ? ` (${titles[m.id]})` : ''}`).join(', ')}</p>` : '<p>Ninguém ainda.</p>'}` : '';
      if (PEOPLE.includes(section) || section === 'clas') {
        tree = genealogy({ page: entry.id, entries, rows: relations, url, href: (e) => `#/rpg/${found.id}/${e.kind}/${e.id}`,
          members: section === 'clas' ? members.map((m) => m.id) : [entry.id], editable: section !== 'clas' && mine(entry) });
      }
      html = `<div class="head"><a href="${base}">‹ ${label}</a>
          ${mine(entry) ? `<div class="row">${player ? '<button data-sheet-edit>Editar ficha</button>' : ''}${section === 'npcs' ? '<button data-vitals>Idade, sexo e liderança</button>' : ''}<button data-edit>${player ? 'Nome, foto e história' : 'Editar'}</button><button class="danger" data-delete>Apagar</button></div>` : ''}</div>
        ${entry.hidden ? '<p><span class="tag">Oculta para os jogadores</span></p>' : ''}
        ${player ? `${sheetHtml(entry, art, Object.fromEntries(entries.map((e) => [e.id, e])), (e) => `#/rpg/${found.id}/${e.kind}/${e.id}`, titles[entry.id])}
          <article class="paper"><h2>História</h2>${rich(entry.description) || '<p>Sem história ainda.</p>'}${traits}</article>`
        : `<article class="paper book"><figure>${art}</figure><h1>${esc(entry.name)}</h1>${section === 'npcs' ? vitalsHtml(entry, byId, titles[entry.id]) : ''}${section === 'racas' ? raceInfo(entry) : ''}
          <div class="lead">${rich(entry.description) || '<p>Sem descrição ainda.</p>'}</div>${info}${traits}${group}</article>`}${tree?.html() ?? ''}`;
    }
  } else {
    const list = entries.filter((e) => e.kind === section && (!typed || !filter || typed[2](e) === filter));
    const chips = typed ? `<div class="row filters">${[['', 'Todos'], ...typed[1]].map(([v, t]) => `<button class="ghost" data-kind="${v}" aria-pressed="${v === filter}">${t}</button>`).join('')}</div>` : '';
    html = `<div class="head"><h1>${label}</h1><button data-new>+ Criar</button></div>${chips}
      ${list.length ? `<div class="cards gallery">${list.map((e) => `<a class="card" href="${base}/${e.id}">
        <div class="art">${picture(url(e.image_path), e.name)}</div><span>${esc(e.name)}${e.hidden ? ' 🔒' : ''}</span>${typed ? `<small>${originLabel(section, e)}</small>` : ''}</a>`).join('')}</div>`
      : `<section class="panel empty"><p>Nada em ${label} ainda. Use “Criar” para fazer a primeira ficha.</p></section>`}`;
  }

  function bind(root, refresh) {
    const click = (sel, fn) => root.querySelectorAll(sel).forEach((el) => { el.onclick = () => fn(el); });
    const editEntry = (row) => form(root, refresh, {
      table: 'entries', row, title: row ? 'Editar ficha' : `Criar em ${label}`, clanOf: (id) => byId[id],
      defaults: { rpg_id: found.id, kind: section, ...(typed ? { [typed[0]]: filter || typed[1][0][0] } : {}) }, owner,
      selects: PEOPLE.includes(section) ? [['race_id', 'Raça', 'racas'], ['clan_id', 'Clã ou família', 'clas']]
        .map(([key, text, kind]) => [key, text, [['', 'Nenhum'], ...entries.filter((e) => e.kind === kind).map((e) => [e.id, e.name])]])
        : typed ? [[typed[0], 'Tipo', typed[1]], ...(section === 'clas' ? [['succession', 'Sucessão', SYSTEMS]] : [])] : [],
      done: (id) => { if (!row) location.hash = `${base}/${id}`; else refresh(); },
    });
    // Na aba Habilidades dá para escolher a origem entre as fichas que o usuário pode editar.
    const origins = (row) => [['', 'Sem origem'], ...entries.filter((e) => mine(e) || e.id === row?.entry_id).map((e) => [e.id, `${originLabel(e.kind, e)}: ${e.name}`])];
    const editAbility = (row) => form(root, refresh, {
      table: 'abilities', row, title: row ? 'Editar habilidade' : 'Nova habilidade', deletable: !!row,
      defaults: { rpg_id: found.id, entry_id: entry?.id ?? null }, owner,
      selects: [['type', 'Tipo', TYPES.map((t) => [t, t])], ...(section === 'habilidades' ? [['entry_id', 'Origem', origins(row)]] : [])], done: refresh,
    });
    click('[data-vitals]', () => editVitals(root, entry, byId, refresh));
    click('[data-sheet-edit]', () => editSheet(root, entry, entries, refresh));
    click('[data-choose]', () => chooseAbilities(root, entry, groupAbilities(abilities.filter((a) => !automatic(a)), entries), refresh));
    const origin = root.querySelector('[data-origin]');
    if (origin) origin.onchange = () => { originFilter = origin.value === '*' ? null : origin.value; refresh(); };
    click('[data-new]', () => editEntry(null));
    click('[data-edit]', () => editEntry(entry));
    click('[data-new-ability]', () => editAbility(null));
    click('[data-ability]', (el) => editAbility(abilities.find((a) => a.id === el.dataset.ability)));
    click('[data-kind]', (el) => { kindFilter[section] = el.dataset.kind; refresh(); });
    tree?.bind(root, refresh);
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

// Dioica é o nome científico para a raça que tem os sexos masculino e feminino.
const SEX_GROUPS = [['m,f', 'Dioica (Masculino e Feminino)'], ['h', 'Hermafrodita'], ['a', 'Assexual']];
// O que a raça define para personagens e NPCs.
function raceInfo(race) {
  const data = race.sheet ?? {};
  const age = data.imortal === '1' ? 'imortal por idade ∞' : data.idade_max ? `até ${esc(data.idade_max)} anos` : 'sem limite definido';
  const sexes = SEX_GROUPS.filter(([v]) => v.split(',').some((s) => (data.sexos ?? []).includes(s))).map((g) => g[1]).join(', ');
  return `<p><strong><em>Idade:</em></strong> ${age}</p><p><strong><em>Sexos:</em></strong> ${sexes || 'todos'}</p>`;
}
const raceFields = (data = {}) => `<fieldset><legend>Regras da raça</legend>
  <label>Idade máxima (em anos)<input name="idade_max" type="number" min="1" step="1" value="${esc(data.idade_max)}"></label>
  <label class="check"><input type="checkbox" name="imortal" ${data.imortal === '1' ? 'checked' : ''}> Imortal por idade (∞)</label>
  <p><strong>Sexos desta raça</strong> <small class="muted">Nenhum marcado libera todos.</small></p>
  ${SEX_GROUPS.map(([v, t]) => `<label class="check"><input type="checkbox" name="sexos" value="${v}" ${v.split(',').some((s) => (data.sexos ?? []).includes(s)) ? 'checked' : ''}> ${t}</label>`).join('')}</fieldset>`;

// Janela única para criar e editar fichas e habilidades.
function form(root, refresh, { table, row, title, defaults, owner, selects, deletable, done, clanOf }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'wide';
  dialog.innerHTML = `<form><h2>${esc(title)}</h2>
    <label>Nome<input name="name" required maxlength="80" value="${esc(row?.name)}"></label>
    ${selects.map(([key, text, options]) => `<label>${text}<select name="${key}">${options.map(([v, t]) =>
      `<option value="${esc(v)}" ${v === (row?.[key] ?? defaults[key] ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}
    ${table === 'entries' && defaults.kind === 'racas' ? raceFields(row?.sheet) : ''}
    <label>Descrição${table === 'entries' ? ' <small class="muted">Comece uma linha com ## para criar um título; use **texto** para destacar.</small>' : ''}<textarea name="description" rows="6" maxlength="${table === 'entries' ? 20000 : 5000}">${esc(row?.description)}</textarea></label>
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
    if (table === 'entries' && defaults.kind === 'racas') {
      values.sheet = { ...row?.sheet, idade_max: el.elements.idade_max.value, imortal: el.elements.imortal.checked ? '1' : '',
        sexos: [...el.querySelectorAll('[name=sexos]:checked')].flatMap((c) => c.value.split(',')) };
    }
    const problem = 'clan_id' in values && values.clan_id !== row?.clan_id ? leaderProblem(row?.sheet, clanOf(values.clan_id)) : '';
    if (problem) return toast(problem);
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
      if (error) throw new Error(error.code === '23505' ? saveError(error) : 'Não foi possível salvar. Tente de novo.');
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
