// Janelas da ficha: vínculos, equipamentos, transformação, acesso de jogador e árvore da raça.
import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { clanIds, petIds, affiliations, clanType, itemType, ITEM_TYPES, originLabel, professionIds, POWERS, isPrimordial } from './lib.js';
import { saveEntry } from './vitals.js';
import { leaderProblem, elementRule, formCount, raceForms, visibleForms, MAX_FORMS, formRange, rangeText, heightProblem } from './rules.js';
import { creationEdges } from './family.js';
import { upload, removeImages } from './images.js';
import { thumb } from './crop.js';

const ACTIONS = '<div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div>';
const check = (name, value, checked, label) => `<label class="check"><input type="checkbox" name="${name}" value="${value}" ${checked ? 'checked' : ''}> ${label}</label>`;
const chosenOf = (form, name) => [...form.querySelectorAll(`[name="${name}"]:checked`)].map((c) => c.value);
const clean = (sheet) => Object.fromEntries(Object.entries(sheet).filter(([, v]) => v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && !v.length)));

// Vários clãs, famílias e afiliações. O que o usuário não enxerga continua ligado.
export function editLinks(root, entry, entries, manager, done) {
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const clans = entries.filter((e) => e.kind === 'clas');
  const groups = entries.filter((e) => e.kind === 'afiliacoes');
  // Os herdados dos pais não são marcados nem gravados aqui.
  const born = entry.born ?? [];
  const mine = clanIds({ ...entry, born: [] });
  const joined = affiliations(entry);
  const unseenClans = mine.filter((id) => !byId[id]);
  const unseenAfils = joined.filter((a) => !byId[a.id]);
  // A raça diz quais e quantos elementos se escolhe; o mestre ou adm pode dar outros por fora.
  const magics = entries.filter((e) => e.kind === 'magia' && !isPrimordial(e));
  const elements = entry.sheet?.elementos ?? [];
  const unseenElements = elements.filter((id) => !magics.some((m) => m.id === id));
  const rule = elementRule(entry, byId);
  const given = new Set((entry.sheet?.elementos_extras ?? []).filter((id) => elements.includes(id)));
  const allowed = magics.filter((m) => !rule?.options || rule.options.includes(m.id) || (elements.includes(m.id) && !given.has(m.id)));
  const own = allowed.filter((m) => !given.has(m.id));
  const granted = magics.filter((m) => given.has(m.id));
  const limit = rule?.max != null ? `A raça permite ${rule.max} ${rule.max === 1 ? 'elemento inicial' : 'elementos iniciais'}.` : '';
  const none = '<p class="muted">Cadastre os elementos em Habilidades aprendidas, na aba Arcanos.</p>';
  const choice = `<fieldset><legend>Elementos</legend>${limit ? `<p class="muted">${limit}</p>` : ''}${own.map((m) => check('elemento', m.id, elements.includes(m.id), esc(m.name))).join('') || (magics.length ? '<p class="muted">Nenhum disponível para esta raça.</p>' : none)}</fieldset>`;
  const extra = !rule ? ''
    : manager ? `<fieldset><legend>Elementos extras, dados pelo mestre ou adm</legend>${magics.map((m) => check('extra', m.id, given.has(m.id), esc(m.name))).join('') || none}</fieldset>`
      : granted.length ? `<p><strong>Dados pelo mestre:</strong> ${granted.map((m) => esc(m.name)).join(', ')}</p>` : '';
  const trades = entries.filter((e) => e.kind === 'profissoes');
  const myTrades = professionIds(entry, entries);
  const unseenTrades = myTrades.filter((id) => !trades.some((t) => t.id === id));
  const beasts = entries.filter((e) => e.kind === 'bestiario');
  const myPets = petIds(entry);
  const unseenPets = myPets.filter((id) => !beasts.some((b) => b.id === id));
  const dialog = openDialog(root, `<form><h2>Famílias, clãs, pets e vínculos</h2>
    ${born.length ? `<p class="muted">Por nascimento: ${born.map((id) => esc(byId[id]?.name ?? 'Ficha oculta')).join(', ')}.</p>` : ''}
    <fieldset><legend>Clãs e famílias</legend>${clans.filter((c) => !born.includes(c.id)).map((c) => check('clan', c.id, mine.includes(c.id), `${esc(c.name)} <small class="muted">${clanType(c) === 'familia' ? 'Família' : 'Clã'}</small>`)).join('') || `<p class="muted">${born.length ? 'Nenhum outro.' : 'Nada cadastrado ainda.'}</p>`}</fieldset>
    <label>Clã que aparece antes do nome<select name="nome_cla"></select></label>
    <label>Família que aparece depois do nome<select name="nome_familia"></select></label>
    <fieldset><legend>Pets</legend>${beasts.map((b) => check('pet', b.id, myPets.includes(b.id), esc(b.name))).join('') || '<p class="muted">Cadastre os pets no Bestiário.</p>'}</fieldset>
    <fieldset><legend>Afiliações</legend>${groups.map((g) => { const a = joined.find((x) => x.id === g.id); return `<div class="affiliation">${check('afil', g.id, !!a, esc(g.name))}
      <input aria-label="Cargo em ${esc(g.name)}" placeholder="Cargo" maxlength="80" name="cargo_${g.id}" value="${esc(a?.cargo)}"></div>`; }).join('') || '<p class="muted">Nada cadastrado ainda.</p>'}</fieldset>
    ${choice}${extra}
    <fieldset><legend>Profissões</legend>${trades.map((t) => check('profissao', t.id, myTrades.includes(t.id), esc(t.name))).join('') || '<p class="muted">Cadastre as profissões em Habilidades aprendidas.</p>'}</fieldset>
    ${ACTIONS}</form>`, async (el) => {
    const picked = [...chosenOf(el, 'clan'), ...unseenClans];
    const nomeCla = el.elements.nome_cla.value;
    const nomeFamilia = el.elements.nome_familia.value;
    // O primeiro da lista é o principal: é nele que valem chefia e sucessão.
    const main = [nomeCla, nomeFamilia].find((id) => picked.includes(id)) || picked[0] || null;
    const afils = [...chosenOf(el, 'afil').map((id) => ({ id, cargo: el.elements[`cargo_${id}`].value.trim() })), ...unseenAfils];
    const problem = main !== entry.clan_id && main ? leaderProblem(entry.sheet, byId[main]) : '';
    if (problem) { toast(problem); return false; }
    const picks = chosenOf(el, 'elemento');
    // Sem regra de raça não há extras; para o jogador, os que o mestre deu continuam como estão.
    const extras = !rule ? [] : manager ? chosenOf(el, 'extra') : [...given];
    const added = picks.filter((id) => !elements.includes(id));
    const initial = picks.filter((id) => !extras.includes(id)).length;
    if (!manager && rule?.max != null && added.length && initial > rule.max) { toast(limit); return false; }
    const pets = [...chosenOf(el, 'pet'), ...unseenPets];
    const sheet = clean({ ...entry.sheet, pet_id: pets[0], pets: pets.slice(1), clas: picked.filter((id) => id !== main), nome_cla: nomeCla, nome_familia: nomeFamilia,
      afil_id: afils[0]?.id, afil_cargo: afils[0]?.cargo, afils: afils.slice(1),
      elementos: [...new Set([...picks, ...extras, ...unseenElements])], elementos_extras: extras, profissoes: [...chosenOf(el, 'profissao'), ...unseenTrades] });
    // A lista passa a valer no lugar da escolha única da ficha.
    delete sheet.prof_id;
    if (!main) delete sheet.lideranca;
    if (!await saveEntry(entry, { sheet, clan_id: main })) return false;
    done();
    return true;
  });
  const form = dialog.querySelector('form');
  const chosen = { nome_cla: entry.sheet?.nome_cla ?? '', nome_familia: entry.sheet?.nome_familia ?? '' };
  const paint = () => {
    const picked = [...chosenOf(form, 'clan'), ...born].map((id) => byId[id]).filter(Boolean);
    for (const [field, type] of [['nome_cla', 'cla'], ['nome_familia', 'familia']]) {
      const list = picked.filter((c) => clanType(c) === type);
      const value = list.some((c) => c.id === chosen[field]) ? chosen[field] : list[0]?.id ?? '';
      form.elements[field].innerHTML = list.map((c) => `<option value="${c.id}" ${c.id === value ? 'selected' : ''}>${esc(c.name)}</option>`).join('') || '<option value="">Nenhum</option>';
    }
  };
  form.addEventListener('change', (e) => { if (e.target.name in chosen) chosen[e.target.name] = e.target.value; else paint(); });
  paint();
}

// Habilidades que passam a ter esta ficha como origem. Quem as tinha continua com elas.
export function chooseOrigin(root, entry, groups, entries, done) {
  openDialog(root, `<form><h2>Trazer habilidades para ${esc(entry.name)}</h2><p class="muted">As marcadas passam a ter esta origem. Raças, personagens e itens que as tinham continuam com elas.</p>
    ${groups.map((g) => `<fieldset><legend>${g.entry ? `${originLabel(g.entry.kind, g.entry)}: ${esc(g.entry.name)}` : 'Sem origem'}</legend>${g.list.map((a) => check('h', a.id, false, esc(a.name))).join('')}</fieldset>`).join('') || '<p>Não há outras habilidades para trazer.</p>'}
    ${ACTIONS}</form>`, async (el) => {
    const picked = new Set(chosenOf(el, 'h'));
    for (const g of groups) {
      const moved = g.list.filter((a) => picked.has(a.id)).map((a) => a.id);
      if (!moved.length) continue;
      const old = g.entry;
      if (old && !POWERS[old.kind]) {
        const habilidades = [...new Set([...(old.sheet?.habilidades ?? []), ...moved])];
        if (!await saveEntry(old, { sheet: { ...old.sheet, habilidades } })) return false;
      }
      // Num elemento, viram feitiços com ele de base; quem já nasce em outro elemento passa para este.
      const changes = { entry_id: entry.id, parent_id: null, ...(entry.kind === 'magia' ? { category: 'magia', element_id: entry.id } : {}) };
      const { data, error } = await db.from('abilities').update(changes).in('id', moved).select('id');
      if (error || data.length !== moved.length) { toast('Não foi possível trazer todas.'); return false; }
    }
    done();
    return true;
  });
}

// Equipamentos: os quadros antigos (vindos da ficha ou do Kanka) e a lista livre.
const SLOTS = ['arma_id', 'armadura_id', 'armadura2_id', 'artefato_id', 'artefato2_id'];
export const equipment = (entry) => [...new Set([...SLOTS.map((k) => entry.sheet?.[k]), ...(entry.sheet?.equip ?? [])].filter(Boolean))];
export function editEquipment(root, entry, entries, done) {
  const items = entries.filter((e) => e.kind === 'armas');
  const mine = equipment(entry);
  const unseen = mine.filter((id) => !items.some((i) => i.id === id));
  openDialog(root, `<form><h2>Equipamentos de ${esc(entry.name)}</h2>
    ${ITEM_TYPES.map(([type, label]) => { const list = items.filter((i) => itemType(i) === type); return list.length ? `<fieldset><legend>${label}</legend>${list.map((i) => check('item', i.id, mine.includes(i.id), esc(i.name))).join('')}</fieldset>` : ''; }).join('') || '<p class="muted">Nada cadastrado na aba Equipamentos ainda.</p>'}
    <label>Outros itens (um por linha)<textarea name="mochila" rows="5" maxlength="4000">${esc(entry.sheet?.mochila)}</textarea></label>
    ${ACTIONS}</form>`, async (el) => {
    const sheet = { ...entry.sheet, equip: [...chosenOf(el, 'item'), ...unseen], mochila: el.elements.mochila.value.trim() };
    for (const key of SLOTS) delete sheet[key];
    if (!await saveEntry(entry, { sheet: clean(sheet) })) return false;
    done();
    return true;
  });
}

// As formas além da normal. A segunda fica nos campos antigos; da terceira em diante, em listas.
export function editForms(root, entry, byId, canCount, done, powers = [], sees = false) {
  const sheet = entry.sheet ?? {};
  const extra = entry.form_images ?? [];
  const titles = sheet.formas_titulos ?? [];
  const standard = raceForms(entry, byId);
  const range = formRange(entry, byId, powers);
  const heights = sheet.formas_altura ?? [];
  const about = sheet.formas_desc ?? [];
  const forms = Array.from({ length: MAX_FORMS - 1 }, (_, i) => {
    const path = i ? extra[i - 1] : entry.alt_image_path;
    return `<fieldset data-form-fields="${i + 2}"><legend>Forma ${i + 2}</legend>
      <label>Título<input name="titulo${i}" maxlength="80" value="${esc(i ? titles[i - 1] : sheet.transf_titulo)}"></label>
      <label>Altura em cm<input name="altura${i}" type="number" min="1" step="1" value="${esc(heights[i])}"><small class="muted">${rangeText(range) ? `Permitido: ${rangeText(range)}.` : 'Sem limite definido na raça ou na habilidade.'}</small></label>
      <label>Descrição da forma<textarea name="desc${i}" rows="3" maxlength="500">${esc(about[i])}</textarea></label>
      <label>${path ? 'Trocar a imagem' : 'Imagem'}<input name="image${i}" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label></fieldset>`;
  }).join('');
  const dialog = openDialog(root, `<form novalidate><h2>Formas de ${esc(entry.name)}</h2>
    ${canCount ? `<label>Número de formas, contando a normal<input name="num" type="number" min="1" max="${MAX_FORMS}" placeholder="Da raça: ${standard}" value="${esc(sheet.num_formas)}"><small class="muted">Deixe vazio para seguir a raça.</small></label>`
    : `<p>Número de formas: <strong>${formCount(entry, byId)}</strong> <small class="muted">Só o mestre ou adm muda.</small></p>`}
    ${forms}${ACTIONS}</form>`, async (el) => {
    const num = canCount ? el.elements.num.value.trim() : sheet.num_formas ?? '';
    if (num && !(Number(num) >= 1 && Number(num) <= MAX_FORMS && Number.isInteger(Number(num)))) { toast(`O número de formas vai de 1 a ${MAX_FORMS}.`); return false; }
    const shown = [...el.querySelectorAll('[data-form-fields]')].map((f, i) => !f.hidden && i).filter((i) => i !== false);
    for (const i of shown) {
      const input = el.elements[`altura${i}`];
      const problem = input.validity.badInput ? 'A altura é em centímetros, sem vírgula (ex.: 175).' : heightProblem(input.value, range);
      if (problem) { toast(`Forma ${i + 2}: ${problem}`); return false; }
    }
    const sent = [];
    const replaced = [];
    const images = [entry.alt_image_path ?? null, ...Array.from({ length: MAX_FORMS - 2 }, (_, i) => extra[i] ?? null)];
    try {
      for (const [i, old] of images.entries()) {
        const file = el.elements[`image${i}`].files[0];
        if (!file) continue;
        images[i] = await upload(entry.rpg_id, file);
        sent.push(images[i]);
        replaced.push(old);
      }
    } catch (err) { await removeImages(sent); toast(err.message); return false; }
    const trim = (list) => list.slice(0, list.findLastIndex(Boolean) + 1);
    const each = (name) => trim(images.map((_, i) => el.elements[`${name}${i}`].value.trim()));
    const next = clean({ ...sheet, formas_altura: each('altura'), formas_desc: each('desc'), num_formas: num, transf_titulo: el.elements.titulo0.value.trim(),
      formas_titulos: trim(images.slice(1).map((_, i) => el.elements[`titulo${i + 1}`].value.trim())) });
    const others = trim(images.slice(1));
    if (!await saveEntry(entry, { sheet: next, alt_image_path: images[0], form_images: others.length ? others : null })) { await removeImages(sent); return false; }
    await removeImages(replaced);
    done();
    return true;
  });
  // Só aparecem os quadros das formas que existem.
  const form = dialog.querySelector('form');
  const show = () => {
    const count = canCount ? Number(form.elements.num.value) || standard : formCount(entry, byId);
    form.querySelectorAll('[data-form-fields]').forEach((f) => { const i = Number(f.dataset.formFields) - 1;
      // Quem não é mestre só mexe nas formas que ele liberou.
      f.hidden = sees ? i >= count : !visibleForms(entry, byId, count, false).includes(i); });
  };
  form.elements.num?.addEventListener('input', show);
  show();
}

export function editAccess(root, entry, members, access, done) {
  const players = members.filter((m) => m.role !== 'adm' && !m.owner);
  const granted = access.filter((a) => a.entry_id === entry.id).map((a) => a.user_id);
  openDialog(root, `<form><h2>Acesso a ${esc(entry.name)}</h2><p class="muted">Quem for marcado vê e edita esta ficha, mesmo que ela esteja oculta. Não pode apagar.</p>
    ${players.map((m) => check('user', m.user_id, granted.includes(m.user_id), esc(m.name))).join('') || '<p>Ainda não há jogadores neste RPG.</p>'}
    ${entry.kind === 'npcs' ? check('promote', '1', false, 'Mudar de NPC para Personagem') : ''}
    ${ACTIONS}</form>`, async (el) => {
    const next = chosenOf(el, 'user');
    const add = next.filter((id) => !granted.includes(id));
    const drop = granted.filter((id) => !next.includes(id));
    for (const user_id of add) {
      const { error } = await db.from('entry_access').insert({ entry_id: entry.id, user_id, rpg_id: entry.rpg_id });
      if (error) { toast('Não foi possível dar o acesso.'); return false; }
    }
    for (const user_id of drop) {
      const { error } = await db.from('entry_access').delete().eq('entry_id', entry.id).eq('user_id', user_id);
      if (error) { toast('Não foi possível tirar o acesso.'); return false; }
    }
    const promote = chosenOf(el, 'promote').length > 0;
    if (promote && !await saveEntry(entry, { kind: 'personagens' })) return false;
    done(promote);
    return true;
  });
}

// Árvore de uma raça ou criatura: quem criou, de onde veio e o que saiu dela.
const RACE_BRANCHES = [['evolucao', 'Evoluções'], ['subdivisao', 'Sub-raças'], ['inferior', 'Versão inferior']];
export function raceTree(page, entries, rows, url, href) {
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const made = creationEdges(rows).filter((e) => byId[e.parent] && byId[e.child]);
  let root = page;
  const climbed = new Set();
  while (!climbed.has(root.id) && byId[root.sheet?.origem_id]) { climbed.add(root.id); root = byId[root.sheet.origem_id]; }
  const seen = new Set();
  const node = (e, tag) => `<a class="leaf${e.id === page.id ? ' focus' : ''}" href="${href(e)}"><span class="pic">${thumb(url(e.image_path), e.name, e.crop)}</span><span><strong>${esc(e.name)}</strong>${tag ? `<small>${tag}</small>` : ''}</span></a>`;
  const branch = (e, tag) => {
    if (seen.has(e.id)) return '';
    seen.add(e.id);
    // Cada tipo fica no seu próprio bloco, com título e cor.
    const block = (type, title, items) => items ? `<div class="branch b-${type}"><p>${title}</p><ul>${items}</ul></div>` : '';
    const derived = RACE_BRANCHES.map(([type, title]) => block(type, title, entries.filter((c) => c.sheet?.origem_id === e.id && c.kind === 'racas' && c.sheet.origem_tipo === type).map((c) => branch(c, '')).join(''))).join('');
    const creations = block('criacao', 'Criações', made.filter((m) => m.parent === e.id).map((m) => branch(byId[m.child], '')).join(''));
    const onward = entries.filter((c) => c.sheet?.tambem?.includes(e.id));
    const also = onward.length ? `<p class="also">Também pode evoluir para ${onward.map((c) => `<a href="${href(c)}">${esc(c.name)}</a>`).join(', ')}</p>` : '';
    return `<li>${node(e, tag)}${also}${derived}${creations}</li>`;
  };
  const creators = made.filter((m) => m.child === root.id).map((m) => byId[m.parent]);
  const trunk = branch(root, '');
  if (seen.size < 2 && !creators.length) return '';
  const whole = creators.length ? creators.map((c, i) => `<li>${node(c, 'Criador')}${i ? '' : `<ul>${trunk}</ul>`}</li>`).join('') : trunk;
  return `<h2>Árvore genealógica</h2><ul class="lineage">${whole}</ul>`;
}
