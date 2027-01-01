import { walletHtml, editWallet } from './wallet.js';
import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { findSection, rich, groupAbilities, originLabel, TYPED, ABILITY_CATEGORIES, ABILITY_TYPES, TAGS, holds, abilityTree, professionIds, tabOf, HIDDEN, ORIGIN_KINDS, POWERS, GRADES, isPrimordial, clanIds, petIds, clanType, placeTree, placePath, PLACE_TYPES, affiliations, excerpt, summary, GOVERNMENTS, officesFor, officesHeld, originPlace } from './lib.js';
import { fullName, paintNames } from './names.js';
import { editLinks, equipment, editEquipment, editForms, editAccess, raceTree, chooseOrigin } from './extras.js';
import { sheetHtml, editSheet, chooseAbilities } from './sheet.js';
import { genealogy, editFamily } from './tree.js';
import { MUTATIONS, MUTATION_SLOTS, racesOf, mutationKind, mutationBoost, boostText, curses, SEXES, PEOPLE, SYSTEMS, leadership, systemLabel, leaderProblem, raceAbilities, bornInto, groupState, elementRule, canTransform, formCount, canUseForms, visibleForms, raceForms, MAX_FORMS, STATS, LEVELS, MAX_BONUS, levelText, heightRange, formRange, rangeText, raceStats, formBonus, raceBonus, bonusText, mayInherit } from './rules.js';
import { openDialog, tidy } from './dialog.js';
import { learnedHtml } from './powers.js';
import { vitalsHtml, editVitals, saveError, saveEntry } from './vitals.js';
import { upload, removeImages, urls } from './images.js';
import { buildTargets, attach, encode, decode, plain, linkify } from './mention.js';
import { storiesHtml, editStory } from './stories.js';
import { mapHtml, bindMap } from './map.js';
import { readCalendar, readWhen, relText, dateText, order } from './dates.js';
import { dateFields } from './stories.js';
import { thumb, cropFields, bindCrop } from './crop.js';
import { worldHtml, bindWorld } from './world.js';
import { tongueKind } from './alphabets.js';

const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = (type) => fold(type).replace(/[^a-z]/g, '');
let branch = 'arcanos';
let typeFilter = '';
const kindFilter = {};
const searches = {};
const shownForm = new Map(); // em que forma cada um está sendo visto (0 é a normal)

const NO_TRAITS = ['historias', 'eventos', 'missoes', 'localizacao', 'reinos', 'economia', 'idiomas']; // abas sem bloco de habilidades
const category = (a) => ABILITY_CATEGORIES.find((c) => c[0] === a.category)?.[1];
const tagName = (a) => TAGS.find((t) => t[0] === a.tag)?.[1];
const elementName = (a, targets) => a.element_id && targets.find((t) => t.id === a.element_id)?.name;
const heirText = (a, targets) => {
  const race = a.heir_race_id && targets.find((t) => t.id === a.heir_race_id)?.name;
  const who = [a.heir_only && 'líder e descendentes diretos', a.heir_race_id && `raça ${esc(race ?? 'oculta')}`].filter(Boolean).join(' ou ');
  return who ? `<p class="muted">Herança: só ${who}.</p>` : '';
};
const abilityList = (list, url, canEdit, targets, names = {}, note = () => '') => list.length ? `<ul class="abilities">${abilityTree(list).map((a) => a.locked
  ? `<li><div class="thumb"><span class="initial unknown">?</span></div><div><strong class="locked" data-locked tabindex="0">${esc(a.name)}</strong></div></li>`
  : `<li style="margin-left:${Math.min(a.depth, 4) * 22}px">
  <div class="thumb">${thumb(url(a.image_path), a.name, a.crop)}</div>
  <div><strong>${esc(a.name)}</strong> <span class="tag ${slug(a.type)}">${a.type}</span>${tagName(a) ? ` <span class="tag">${tagName(a)}</span>` : ''}${category(a) ? ` <span class="tag">${category(a)}</span>` : ''}${elementName(a, targets) ? ` <span class="tag">${esc(elementName(a, targets))}</span>` : ''}${names[a.parent_id] ? ` <span class="tag">de ${esc(names[a.parent_id])}</span>` : ''}${a.hidden ? ' <span class="tag">Oculta</span>' : ''}
  <p>${linkify(esc(a.description), targets)}</p>${a.type === 'Transformação' && bonusText(a.bonus) ? `<p class="muted">Transformado: ${bonusText(a.bonus)}</p>` : ''}${heirText(a, targets)}${note(a)}</div>
  ${canEdit(a) ? `<div class="row">${holds(a) ? `<button class="ghost" data-child="${a.id}">+ Dentro</button>` : ''}<button class="ghost" data-ability="${a.id}">Editar</button></div>` : ''}</li>`).join('')}</ul>`
  : '<p class="muted">Nenhuma habilidade ainda.</p>';

export async function content(ctx) {
  const { found, section, item, can, members, access, user } = ctx;
  const [entries, abilities, relations, stories, hidden, pins] = await Promise.all([
    must(db.from('entries').select('*').eq('rpg_id', found.id).order('name')),
    must(db.from('abilities').select('*').eq('rpg_id', found.id).order('name')),
    must(db.from('relations').select('*').eq('rpg_id', found.id)),
    must(db.from('stories').select('*').eq('rpg_id', found.id)),
    must(db.rpc('hidden_names', { p_rpg: found.id })),
    must(db.from('pins').select('*').eq('rpg_id', found.id)),
  ]);
  // Ocultos que estão em alguma ficha: só o nome, sem link, foto ou texto.
  const stubs = (hidden ?? []).map((h) => ({ ...h, locked: true, sheet: {} }));
  // Filhos entram sozinhos no clã ou família dos pais.
  bornInto(entries.filter((e) => PEOPLE.includes(e.kind)), relations);
  const people = entries.filter((e) => PEOPLE.includes(e.kind));
  const stateTag = (e) => ['clas', 'afiliacoes'].includes(e.kind) ? groupState(e, people) : '';
  const url = await urls([...entries, ...abilities].flatMap((r) => [r.image_path, r.alt_image_path, r.map_path, ...(r.form_images ?? [])]));
  const base = `#/rpg/${found.id}/${section}`;
  const targets = buildTargets(entries, abilities, found.id, url);
  const calendar = readCalendar(found.calendar);
  const prose = (text) => linkify(rich(text), targets);
  const label = findSection(section)[1];
  // Elementos, artes e profissões voltam para a aba das aprendidas.
  const hiddenTab = HIDDEN.some((h) => h[0] === section);
  const backTo = hiddenTab ? `#/rpg/${found.id}/aprendidas` : base;
  const names = Object.fromEntries(abilities.map((a) => [a.id, a.name]));
  const entry = item && entries.find((e) => e.id === item && e.kind === section);
  const byId = Object.fromEntries([...stubs.filter((s) => s.kind !== 'habilidade'), ...entries].map((e) => [e.id, e]));
  const person = !!entry && PEOPLE.includes(section);
  const picked = new Set(entry?.sheet?.habilidades ?? []);
  // As transformações da ficha aberta dizem a altura das formas.
  let transforms = [];
  const own = entry ? abilities.filter((a) => a.entry_id === entry.id) : [];
  const canEditAbility = (a) => {
    const owner = entries.find((e) => e.id === a.entry_id);
    return a.entry_id ? !!owner && can.edit(owner) : can.create('habilidades');
  };
  const href = (e) => `#/rpg/${found.id}/${e.kind}/${e.id}`;
  const link = (e) => e.locked ? `<span class="locked" data-locked tabindex="0">${esc(e.name)}</span>` : `<a href="${href(e)}">${esc(e.name)}</a>`;
  const grouped = (list, empty) => list.length ? groupAbilities(list, entries).map((g) =>
    `<h3 class="origin">${g.label}${g.entry ? ` › ${link(g.entry)}` : ''}</h3>${abilityList(g.list, url, canEditAbility, targets, names)}`).join('') : `<p class="muted">${empty}</p>`;
  const raceIds = person ? racesOf(entry).filter(Boolean) : [];
  const fromRace = new Set(raceIds.flatMap((id) => raceAbilities(id, byId, abilities).map((a) => a.id)));
  const trades = new Set(person ? professionIds(entry, entries) : []);
  const automatic = (a) => a.entry_id === entry.id || fromRace.has(a.id) || trades.has(a.entry_id);
  // A herança da família só vale para quem a regra permite.
  const inherits = (a) => !person || mayInherit(entry, a, entries.filter((e) => PEOPLE.includes(e.kind)), relations, byId);

  const typed = TYPED[section];
  const titles = leadership(entries.filter((e) => PEOPLE.includes(e.kind)), relations.filter((r) => byId[r.person_id] && byId[r.relative_id]), byId);
  const filter = kindFilter[section] ?? '';
  let tree;
  const worldCtx = { entries, byId, link, members, manager: can.manager, editable: !!entry && can.edit(entry) };
  const kingdomHtml = (kingdom) => {
    const { local_id, familia_id, cargos = {}, sistema } = kingdom.sheet ?? {};
    const family = byId[familia_id];
    const royals = family ? entries.filter((e) => PEOPLE.includes(e.kind) && clanIds(e).includes(family.id) && titles[e.id]) : [];
    const who = (id) => byId[id] ? link(byId[id]) : '';
    const rows = officesFor(sistema).map(([key, m, f, many]) => {
      const list = (cargos[key] ?? []).filter((id) => byId[id]);
      const label = list.length === 1 && byId[list[0]].sheet?.sexo === 'f' ? f : m;
      return many && !list.length ? '' : `<p><strong><em>${label}:</em></strong> ${list.map(who).join(', ') || '<span class="muted">vago</span>'}</p>`;
    }).join('');
    return `${byId[local_id] ? `<p><strong><em>Localização:</em></strong> ${link(byId[local_id])}</p>` : ''}${family ? `<p><strong><em>Família real:</em></strong> ${link(family)}${
      royals.length ? ` — ${royals.map((r) => `${link(r)} (${titles[r.id]})`).join(', ')}` : ''}</p>` : ''}${rows ? `<h2>Cargos</h2>${rows}` : ''}`;
  };
  // De onde a raça veio e o que saiu dela.
  const lineage = (race) => {
    const origin = byId[race.sheet?.origem_id];
    const also = (race.sheet?.tambem ?? []).map((id) => byId[id]).filter(Boolean);
    const from = !origin ? '' : race.sheet.origem_tipo === 'evolucao'
      ? `<p><strong><em>Evolução de:</em></strong> ${link(origin)} (superior)</p>${also.length ? `<p><strong><em>Também evoluem para esta:</em></strong> ${also.map(link).join(', ')}</p>` : ''}${race.sheet.como_evoluir ? `<p><strong><em>Como evoluir:</em></strong> ${esc(race.sheet.como_evoluir)}</p>` : ''}`
      : `<p><strong><em>${race.sheet.origem_tipo === 'inferior' ? 'Versão inferior de' : 'Sub-raça de'}:</em></strong> ${link(origin)}</p>`;
    const onward = entries.filter((e) => e.kind === 'racas' && e.sheet?.tambem?.includes(race.id));
    const reach = onward.length ? `<p><strong><em>Também pode evoluir para:</em></strong> ${onward.map(link).join(', ')}</p>` : '';
    const children = entries.filter((e) => e.kind === 'racas' && e.sheet?.origem_id === race.id);
    // O mestre decide, uma a uma, o que os jogadores enxergam. O banco não entrega a raça oculta a eles.
    const visibility = (c) => can.seesHidden ? `<span class="visibility"><span class="tag">${c.hidden ? 'Oculta dos jogadores' : 'Visível aos jogadores'}</span><button class="ghost" data-visibility="${c.id}">${c.hidden ? 'Mostrar' : 'Ocultar'}</button></span>` : '';
    const block = (type, title) => {
      const list = children.filter((c) => c.sheet.origem_tipo === type);
      return list.length ? `<h2>${title}</h2><ul>${list.map((c) => `<li>${link(c)}${c.sheet.como_evoluir && type === 'evolucao' ? `: ${esc(c.sheet.como_evoluir)}` : ''}${visibility(c)}</li>`).join('')}</ul>` : '';
    };
    const inherited = origin ? raceAbilities(race.id, byId, abilities).filter((a) => a.entry_id !== race.id) : [];
    const heritage = inherited.length ? `<h2>Herdadas de ${esc(origin.name)}</h2>${grouped(inherited, '')}` : '';
    return `${from}${reach}${block('evolucao', 'Evoluções')}${block('subdivisao', 'Sub-raças')}${block('inferior', 'Versão inferior')}${heritage}`;
  };
  const derive = (race) => [['evolucao', '+ Evolução'],
    ...(mutationKind(race.id, byId) ? [] : [['subdivisao', '+ Sub-raça']]),
    // Só a raça principal tem versão inferior, e uma só.
    ...(race.sheet?.origem_tipo || entries.some((e) => e.sheet?.origem_id === race.id && e.sheet.origem_tipo === 'inferior') ? [] : [['inferior', '+ Versão inferior']])]
    .map(([type, text]) => `<button class="ghost" data-derive="${type}">${text}</button>`).join('');
  const raceButtons = (race) => `${can.create('racas') ? derive(race) : ''}${byId[race.sheet?.origem_id] && can.edit(race) ? '<button class="ghost" data-inherit>Escolher herdadas</button>' : ''}`;

  const search = `<input type="search" class="search" data-search placeholder="Pesquisar em ${esc(label)}" aria-label="Pesquisar em ${esc(label)}" value="${esc(searches[section])}">`;
  const sources = entries.filter((e) => ORIGIN_KINDS.includes(e.kind) && can.edit(e));
  const power = POWERS[section];
  const elements = (row) => (row.sheet?.elementos ?? []).map((id) => byId[id] ? link(byId[id]) : names[id] ? esc(names[id]) : '').filter(Boolean).join(', ');
  // Magias, estilos e afins: a principal primeiro, depois as partes dela.
  const rankPower = (e) => `${byId[e.sheet?.origem_id]?.name ?? e.name}\u0000${byId[e.sheet?.origem_id] ? e.name : ''}`;
  const powerLabel = (e) => !power?.sub ? power?.top ?? '' : e.sheet?.origem_id ? `${power.sub}${byId[e.sheet.origem_id] ? ` de ${byId[e.sheet.origem_id].name}` : ''}` : power.top;

  let html;
  if (section === 'aprendidas') {
    html = learnedHtml({ branch, entries, abilities, base: `#/rpg/${found.id}`, url, can, search,
      list: (items) => abilityList(items, url, canEditAbility, targets, names), grouped, link });
  } else if (section === 'geneticas') {
    const blood = (a) => a.category === 'genetica' || ['racas', 'clas'].includes(entries.find((e) => e.id === a.entry_id)?.kind);
    const shown = abilities.filter((a) => blood(a) && (!typeFilter || a.type === typeFilter));
    const linked = (a) => {
      const who = entries.filter((e) => (e.sheet?.habilidades ?? []).includes(a.id));
      return who.length ? `<p><small>Ligada a: ${who.map(link).join(', ')}</small></p>` : '';
    };
    const groups = groupAbilities(shown, entries);
    html = `<div class="head"><h1>Habilidade Genética</h1>${can.create('habilidades') ? '<button data-new-ability="genetica">+ Nova habilidade genética</button>' : ''}</div>
      <div class="row filters">${['', ...ABILITY_TYPES].map((t) => `<button class="ghost" data-filter="${t}" aria-pressed="${t === typeFilter}">${t || 'Todas'}</button>`).join('')}</div>
      ${search}
      ${groups.map((g) => `<h3 class="origin">${g.label}${g.entry ? ` › ${link(g.entry)}` : ''}</h3>${abilityList(g.list, url, canEditAbility, targets, names, linked)}`).join('') || '<p class="muted">Nenhuma habilidade genética ainda.</p>'}`;
  } else if (item) {
    if (!entry) html = `<h1>Ficha não encontrada</h1><a href="${base}">Voltar para ${label}</a>`;
    else {
      const player = section === 'personagens';
      const editable = can.edit(entry);
      transforms = person ? abilities.filter((a) => a.type === 'Transformação' && (automatic(a) || picked.has(a.id)) && inherits(a)) : [];
      const own = transforms.filter((a) => !fromRace.has(a.id));
      const gifts = own.length;
      const count = person ? formCount(entry, byId, gifts) : 1;
      const shown = person ? visibleForms(entry, byId, count, can.seesHidden) : [0];
      const form = shown.includes(shownForm.get(entry.id)) ? shownForm.get(entry.id) : 0;
      const released = (entry.sheet?.formas_liberadas ?? []).map(Number);
      const bonus = person ? formBonus(entry, byId, form, transforms.filter((a) => fromRace.has(a.id)), own) : {};
      const formTitle = (i) => i === 1 ? entry.sheet?.transf_titulo : i > 1 ? entry.sheet?.formas_titulos?.[i - 2] : '';
      const formImage = (i) => i === 1 ? entry.alt_image_path : i > 1 ? entry.form_images?.[i - 2] : null;
      const image = url(formImage(form)) || url(entry.image_path);
      const heading = formTitle(form) || entry.sheet?.titulo;
      const reveal = can.seesHidden && can.manager && editable && form ? `<button data-release-form="${form}">${released.includes(form) ? 'Ocultar dos jogadores' : 'Mostrar aos jogadores'}</button>` : '';
      const forms = shown.length > 1 ? `<div class="row filters forms" role="group" aria-label="Formas">${shown.map((i) =>
        `<button class="ghost" data-show-form="${i}" aria-pressed="${i === form}">${esc(i ? formTitle(i) || `Forma ${i + 1}` : 'Forma normal')}${can.seesHidden && i && !released.includes(i) ? ' 🔒' : ''}</button>`).join('')}${reveal}</div>` : '';
      const art = image ? `<img src="${esc(image)}" alt="${esc(entry.name)}">` : thumb('', entry.name);
      const name = person ? fullName(entry, byId, url, href) : esc(entry.name);
      const clans = clanIds(entry).map((id) => byId[id]).filter(Boolean);
      const groups = affiliations(entry).filter((a) => byId[a.id]);
      const races = raceIds.map((id) => byId[id]).filter(Boolean).map((race) => {
        const parent = race.sheet?.origem_tipo === 'subdivisao' && byId[race.sheet.origem_id];
        return `<p><strong><em>Raça:</em></strong> ${link(parent || race)}</p>${parent ? `<p class="subrace">${link(race)}${race.description ? `: ${esc(summary(excerpt(plain(race.description, targets))))}` : ''}</p>` : ''}`;
      }).join('');
      const marks = person ? MUTATIONS.map(([key, text]) => byId[entry.sheet?.[`${key}_id`]] ? `<p><strong><em>${text}:</em></strong> ${link(byId[entry.sheet[`${key}_id`]])}</p>` : '').join('') : '';
      const info = `${typed ? `<p><strong><em>${section === 'localizacao' ? 'Divisão' : section === 'reinos' ? 'Sistema' : 'Tipo'}:</em></strong> ${originLabel(section, entry)}</p>` : ''}${section === 'clas' ? `<p><strong><em>Sucessão:</em></strong> ${systemLabel(entry)}</p>${byId[entry.sheet?.raca_superior] ? `<p><strong><em>Raça superior:</em></strong> ${link(byId[entry.sheet.raca_superior])}</p>` : ''}${byId[entry.sheet?.linhagem_real] ? `<p><strong><em>Linhagem real:</em></strong> descendentes de ${link(byId[entry.sheet.linhagem_real])}</p>` : ''}` : ''}${section === 'npcs' ? `${races}${marks}
        ${clans.map((c) => `<p><strong><em>${clanType(c) === 'familia' ? 'Família' : 'Clã'}:</em></strong> ${link(c)}</p>`).join('')}
        ${groups.map((a) => `<p><strong><em>Afiliação:</em></strong> ${link(byId[a.id])}${a.cargo ? ` (${esc(a.cargo)})` : ''}</p>`).join('')}
        ${[...trades].map((id) => byId[id]).filter(Boolean).map((p) => `<p><strong><em>Profissão:</em></strong> ${link(p)}</p>`).join('')}
        ${petIds(entry).map((id) => byId[id]).filter(Boolean).map((p) => `<p><strong><em>Pet:</em></strong> ${link(p)}</p>`).join('')}` : ''}`;
      // Elementos em destaque: ícone grande e nome.
      const seals = (ids, title, note = '') => {
        const items = (ids ?? []).map((id) => byId[id] ? `<li><a href="${href(byId[id])}"><span class="pic">${thumb(url(byId[id].image_path), byId[id].name, byId[id].crop)}</span>${esc(byId[id].name)}</a></li>`
          : names[id] ? `<li><span class="locked"><span class="pic">${thumb('', names[id])}</span>${esc(names[id])}</span></li>` : '').join('');
        return items || note ? `<section class="seals"><h2>${title}</h2>${note}${items ? `<ul>${items}</ul>` : ''}</section>` : '';
      };
      const curseBox = () => {
        const list = person ? curses(entry.sheet?.maldicao_id, byId) : section === 'racas' ? curses(entry.id, byId) : [];
        return list.length ? `<section class="curse"><h2>Passiva negativa da maldição</h2>${list.map((c) => `<p><strong>${esc(c.name)}</strong>${c.text ? `: ${esc(c.text)}` : ''}</p>`).join('')}</section>` : '';
      };
      const rule = section === 'racas' && !mutationKind(entry.id, byId) ? elementRule({ race_id: entry.id }, byId) : null;
      const highlights = `${person ? seals(entry.sheet?.elementos, 'Elementos') : rule ? seals(rule.options, 'Elementos da raça', `<p>${rule.max === null ? 'Sem limite de elementos iniciais.' : `Até ${rule.max} ${rule.max === 1 ? 'elemento inicial' : 'elementos iniciais'}.`}${rule.options ? '' : ' Qualquer elemento.'}</p>`) : ''}${curseBox()}`;
      const choose = editable && !NO_TRAITS.includes(section) && section !== 'profissoes' ? (power ? '<button data-choose-origin>Selecionar habilidades</button>' : '<button data-choose>Selecionar habilidade ou magia</button>') : '';
      const create = ORIGIN_KINDS.includes(section) ? `<button data-new-ability>+ Criar ${isPrimordial(entry) ? 'técnica primordial' : power?.one ?? 'habilidade'}</button>` : '';
      const buttons = editable ? `<div class="row">${choose}${create}</div>` : '';
      const listed = person ? abilities.filter((a) => (automatic(a) || picked.has(a.id)) && inherits(a)) : abilities.filter((a) => a.entry_id === entry.id || a.element_id === entry.id || picked.has(a.id));
      const lockedPowers = stubs.filter((s) => s.kind === 'habilidade' && picked.has(s.id));
      const core = section === 'magia' && entries.find(isPrimordial);
      const shared = core && core.id !== entry.id ? abilities.filter((a) => a.element_id === core.id) : [];
      const traits = NO_TRAITS.includes(section) ? '' : `<div class="head"><h2>${section === 'racas' ? 'Habilidades de raça' : 'Habilidades'}</h2>${buttons}</div>
        ${person ? grouped(listed, lockedPowers.length ? '' : 'Nenhuma habilidade ainda.') : abilityList(listed, url, canEditAbility, targets, names)}${lockedPowers.length ? abilityList(lockedPowers, url, canEditAbility, targets) : ''}${shared.length ? `<h2>Técnicas primordiais</h2><p class="muted">Usáveis em todos os elementos.</p>${abilityList(shared, url, canEditAbility, targets, names)}` : ''}`;
      const gear = section === 'npcs' ? equipment(entry).map((id) => byId[id]).filter(Boolean) : [];
      const bag = section === 'npcs' ? String(entry.sheet?.mochila ?? '').split('\n').map((l) => l.trim()).filter(Boolean) : [];
      const kit = gear.length || bag.length ? `<h2>Equipamentos</h2><ul>${gear.map((g) => `<li>${link(g)} <small>${originLabel('armas', g)}</small></li>`).join('')}${bag.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
      const upper = power && byId[entry.sheet?.origem_id];
      const deep = section === 'magia';
      const parts = power?.sub && (deep || !entry.sheet?.origem_id) ? entries.filter((e) => e.kind === section && e.sheet?.origem_id === entry.id) : [];
      const grade = section === 'magia' && entry.sheet?.grau ? `<p><strong><em>Grau de complexidade:</em></strong> ${esc(entry.sheet.grau)}</p>` : '';
      const family = !power ? '' : isPrimordial(entry) ? `${grade}<p class="muted">O que está aqui pode ser usado em todos os elementos.</p>` : `${grade}<p><strong><em>${entry.sheet?.origem_id ? `${power.sub} de` : power.top}</em></strong>${upper ? `: ${link(upper)}` : ''}</p>
        ${power.sub && (deep || !entry.sheet?.origem_id) ? `<div class="head"><h2>${power.subs}</h2>${can.create(section) ? `<button class="ghost" data-part>+ ${power.sub}</button>` : ''}</div>${parts.length ? `<ul>${parts.map((p) => `<li>${link(p)}</li>`).join('')}</ul>` : '<p class="muted">Nada ainda.</p>'}` : ''}`;
      const belongs = section === 'racas' ? entries.filter((e) => PEOPLE.includes(e.kind) && racesOf(e).includes(entry.id))
        : section === 'clas' ? entries.filter((e) => clanIds(e).includes(entry.id)) : [];
      const group = ['racas', 'clas'].includes(section) ? `<h2>Membros</h2>${belongs.length ? `<p>${belongs.map((m) => `${link(m)}${titles[m.id] ? ` (${titles[m.id]})` : ''}`).join(', ')}</p>` : '<p>Ninguém ainda.</p>'}` : '';
      const chapters = ['personagens', 'historias'].includes(section) ? storiesHtml({ entry, stories, calendar, targets, editable }) : '';
      // Os eventos que citam este personagem (com {) aparecem logo abaixo das histórias dele.
      const cited = player ? entries.filter((e) => e.kind === 'eventos' && e.description.includes(`{#${entry.id}}`)) : [];
      const events = player ? `<h2>Eventos</h2>${cited.length ? `<ul>${cited.map((e) => `<li>${link(e)}</li>`).join('')}</ul>` : '<p class="muted">Nenhum evento cita este personagem. Digite { no texto de um evento para citar.</p>'}` : '';
      // Membros de uma afiliação são quem a escolheu na própria ficha.
      const affiliates = section !== 'afiliacoes' ? '' : `<h2>Membros</h2><p>${entries.flatMap((e) => affiliations(e).filter((a) => a.id === entry.id)
        .map((a) => `${link(e)}${a.cargo ? ` (${esc(a.cargo)})` : ''}`)).join(', ') || 'Ninguém ainda.'}</p>`;
      const kingdoms = entries.filter((e) => e.kind === 'reinos');
      const held = person ? officesHeld(entry, kingdoms) : [];
      const offices = held.length ? `<h2>Cargos nos reinos</h2><p>${held.map((o) => `${o.label} de ${link(o.kingdom)}`).join('<br>')}</p>` : '';
      const realm = section !== 'reinos' ? '' : kingdomHtml(entry);
      // Onde o local fica, o que há dentro dele e o mapa.
      const place = section === 'localizacao';
      const outer = place && byId[entry.sheet?.dentro_id];
      const inner = place ? entries.filter((e) => e.kind === 'localizacao' && e.sheet?.dentro_id === entry.id) : [];
      const where = !place ? '' : `${outer ? `<p><strong><em>Fica em:</em></strong> ${link(outer)}</p>` : ''}${inner.length ? `<h2>Lugares aqui dentro</h2><ul>${inner.map((e) => `<li>${link(e)}${e.sheet?.local_tipo ? ` <small class="muted">${originLabel('localizacao', e)}</small>` : ''}${e.map_path ? ' 🗺' : ''}</li>`).join('')}</ul>` : ''}${can.create(section) ? '<p><button class="ghost" data-new-inside>+ Local aqui dentro</button></p>' : ''}${entries.some((e) => e.kind === 'reinos' && e.sheet?.local_id === entry.id) ? `<p><strong><em>Reinos aqui:</em></strong> ${entries.filter((e) => e.kind === 'reinos' && e.sheet?.local_id === entry.id).map(link).join(', ')}</p>` : ''}`;
      const chart = place ? mapHtml({ entry, pins, byId, url, href, members, user, editable }) : '';
      const { data: from, fim, rel } = entry.sheet ?? {};
      const end = fim ? ` a ${dateText(fim, calendar)}` : '';
      const moment = section !== 'eventos' ? '' : `<p><strong><em>Quando:</em></strong> ${from ? esc(dateText(from, calendar) + end) : rel ? esc(relText(rel, byId)) : 'sem data (fica fora da linha do tempo)'}</p>`;
      // Na ficha, os quadros mostram o texto sem os códigos das menções.
      const clean = Object.fromEntries(Object.values(byId).map((e) => [e.id, { ...e, description: plain(e.description, targets) }]));
      if (PEOPLE.includes(section) || section === 'clas') {
        tree = genealogy({ page: entry.id, entries, rows: relations, url, href,
          members: section === 'clas' ? belongs.filter((m) => PEOPLE.includes(m.kind)).map((m) => m.id) : [entry.id], only: section === 'clas', editable: section !== 'clas' && editable });
      }
      const kin = ['racas', 'bestiario'].includes(section) ? raceTree(entry, entries, relations, url, href) : '';
      const top = [
        section === 'racas' ? raceButtons(entry) : '',
        editMenu([
          ['Ficha', [
            editable ? `<button data-edit>${player ? 'Nome, foto e história' : person ? 'Nome, foto e texto' : 'Editar'}</button>` : '',
            editable && player ? '<button data-sheet-edit>Dados da ficha</button>' : '',
            editable && section === 'npcs' ? '<button data-vitals>Dados e status</button>' : '',
            editable && section === 'reinos' ? '<button data-offices>Cargos</button>' : '',
          ]],
          ['Vínculos', [
            editable && person ? '<button data-links>Famílias, pets e vínculos</button>' : '',
            editable && section === 'npcs' ? '<button data-equipment>Equipamentos</button>' : '',
            ['racas', 'bestiario'].includes(section) && editable ? '<button data-creator>Criador / Criação</button>' : '',
          ]],
          ['Aparência', [person && editable && canUseForms(entry, byId) && (can.seesHidden || shown.length > 1) ? '<button data-edit-forms>Formas</button>' : '']],
          ['Mesa', [can.manager && editable ? '<button data-access>Dar acesso</button>' : '']],
        ]),
        can.remove(entry) ? '<button class="danger" data-delete>Apagar</button>' : '',
      ].join('');
      html = `<div class="head"><a href="${backTo}">‹ ${hiddenTab ? 'Habilidades aprendidas' : label}</a><div class="row end">${top}</div></div>${forms}
        ${entry.hidden ? '<p><span class="tag">Oculta para os jogadores</span></p>' : ''}
        ${stateTag(entry) ? `<p><span class="tag">${stateTag(entry)}</span></p>` : ''}
        ${player ? `${sheetHtml(entry, art, clean, link, titles[entry.id], { name, heading, form, bonus, band: highlights ? `<div class="paper">${highlights}</div>` : '',
          purse: walletHtml(entry, entries, can.edit(entry)), player: members.find((m) => m.user_id === entry.sheet?.jogador_id)?.name })}
          <article class="paper">${worldHtml(entry, worldCtx)}${prose(entry.description) ? `<h2>Resumo</h2>${prose(entry.description)}` : ''}${offices}${chapters}${events}${traits}</article>`
        : `<article class="paper book"><figure>${art}</figure><h1>${name}</h1>${heading && person ? `<p><em>${esc(heading)}</em></p>` : ''}${section === 'npcs' ? vitalsHtml(entry, byId, titles[entry.id], form, bonus) : ''}${highlights}${section === 'racas' ? raceInfo(entry, byId) : ''}
          <div class="lead">${prose(entry.description) || '<p>Sem descrição ainda.</p>'}</div>${family}${moment}${info}${realm}${worldHtml(entry, worldCtx)}${offices}${where}${chart}${section === 'racas' ? lineage(entry) : ''}${kin}${kit}${chapters}${traits}${group}${affiliates}</article>`}${tree?.html() ?? ''}`;
    }
  } else {
    const list = entries.filter((e) => e.kind === section && (!typed || !filter || typed[2](e) === filter));
    if (power) list.sort((a, b) => rankPower(a).localeCompare(rankPower(b)));
    // Evoluções e subdivisões ficam dentro da raça principal; a lista só as mostra na pesquisa.
    const nested = (e) => section === 'racas' && entries.some((p) => p.id === e.sheet?.origem_id);
    const gallery = (items) => `<div class="cards gallery">${items.map((e) => `<a class="card" href="${base}/${e.id}" ${nested(e) ? 'data-nested hidden' : ''}>
        <div class="art">${thumb(url(e.image_path), e.name, e.crop)}</div><span>${PEOPLE.includes(section) ? fullName(e, byId, url) : esc(e.name)}${e.hidden ? ' 🔒' : ''}</span>${stateTag(e) ? `<small class="tag">${stateTag(e)}</small>` : ''}${typed ? `<small>${originLabel(section, e)}</small>` : ''}${power ? `<small>${esc(powerLabel(e))}</small>` : ''}${e.map_path ? '<small>🗺 tem mapa</small>' : ''}${e.kind === 'idiomas' ? `<small>${tongueKind(e)}</small>` : ''}</a>`).join('')}</div>`;
    // Locais: o superior vira a divisória do que está dentro dele. Os soltos ficam pela divisão.
    const places = section === 'localizacao' ? entries.filter((e) => e.kind === 'localizacao') : [];
    const byDivision = (items) => [...(typed?.[1] ?? []), ['', 'Sem divisão']].map(([v, t]) => {
      const mine = items.filter((e) => typed[2](e) === v);
      return mine.length ? `<section data-group><h2>${t}</h2>${gallery(mine)}</section>` : '';
    }).join('');
    const divider = (title, body) => `<section data-group class="place"><h2>${title}</h2>${body}</section>`;
    const branch_ = ({ place, children }) => {
      const leaves = children.filter((c) => !c.children.length).map((c) => c.place);
      return divider(`${link(place)} <small class="muted">${originLabel(section, place)}</small>`,
        `${leaves.length ? gallery(leaves) : ''}${children.filter((c) => c.children.length).map(branch_).join('')}`);
    };
    const nestedPlaces = () => {
      const roots = placeTree(places);
      return roots.filter((n) => n.children.length).map(branch_).join('') + byDivision(roots.filter((n) => !n.children.length).map((n) => n.place));
    };
    // Filtrando uma divisão, cada superior encabeça os seus.
    const bySuperior = (items) => {
      const groups = new Map();
      for (const e of items) {
        const path = placePath(e, places);
        const key = path.at(-1)?.id ?? '';
        if (!groups.has(key)) groups.set(key, { path, list: [] });
        groups.get(key).list.push(e);
      }
      return [...groups.values()].sort((a, b) => !a.path.length - !b.path.length)
        .map((g) => divider(g.path.map(link).join(' › ') || 'Sem lugar superior', gallery(g.list))).join('');
    };
    const chips = typed ? `<div class="row filters">${[['', 'Todos'], ...typed[1]].map(([v, t]) => `<button class="ghost" data-kind="${v}" aria-pressed="${v === filter}">${t}</button>`).join('')}</div>` : '';
    const loose = ['dadivas', 'maldicoes'].includes(section) ? abilities.filter((a) => a.category === section) : null;
    html = `<div class="head"><h1>${label}</h1>${can.create(section) ? '<button data-new>+ Criar</button>' : ''}</div>${search}${chips}
      ${list.length ? (section === 'localizacao' ? (filter ? bySuperior(list) : nestedPlaces()) : gallery(list))
      : `<section class="panel empty"><p>Nada em ${label} ainda.${can.create(section) ? ' Use “Criar” para fazer a primeira ficha.' : ''}</p></section>`}
      ${loose?.length ? `<h2>Habilidades desta categoria</h2><p class="muted">Para criar uma nova, abra a ${power.top.toLowerCase()} ou uma parte dela.</p>${grouped(loose, '')}` : ''}`;
  }

  function bind(root, refresh) {
    const inline = [...root.querySelectorAll('img[data-path]')];
    urls(inline.map((img) => img.dataset.path)).then((src) => inline.forEach((img) => { img.src = src(img.dataset.path); }));
    // Imagem deitada vira faixa no alto da página.
    root.querySelectorAll('.book>figure img').forEach((img) => {
      const shape = () => img.closest('.book').classList.toggle('wide', img.naturalWidth > img.naturalHeight * 1.15);
      img.addEventListener('load', shape);
      if (img.complete) shape();
    });
    const click = (sel, fn) => root.querySelectorAll(sel).forEach((el) => { el.onclick = () => fn(el); });
    const editEntry = (row) => form(root, refresh, {
      table: 'entries', row, image: row && url(row.image_path), title: row ? 'Editar ficha' : section === 'historias' ? 'Criar livro' : `Criar em ${label}`, clanOf: (id) => byId[id], targets,
      defaults: { rpg_id: found.id, kind: section, ...(section === 'localizacao' ? { sheet: { local_tipo: filter } } : section === 'reinos' ? { sheet: { sistema: filter || 'monarquia' } } : typed ? { [typed[0]]: filter || typed[1][0][0] } : {}) }, owner: can.seesHidden,
      races: entries.filter((e) => e.kind === 'racas'), people: entries.filter((e) => PEOPLE.includes(e.kind)), elements: entries.filter((e) => e.kind === 'magia' && !isPrimordial(e)), calendar, events: entries.filter((e) => e.kind === 'eventos'), places: entries.filter((e) => e.kind === 'localizacao'), families: entries.filter((e) => e.kind === 'clas'),
      powers: isPrimordial(row) ? null : entries.filter((e) => e.kind === section && !isPrimordial(e)),
      // Raça metamorfa pede uma segunda imagem já na criação.
      morphs: PEOPLE.includes(section) ? (raceId, second) => (can.seesHidden || !row || (row.sheet?.formas_liberadas ?? []).map(Number).includes(1)) && canTransform({ race_id: raceId, sheet: { ...row?.sheet, raca2_id: second ?? row?.sheet?.raca2_id } }, byId) : null,
      altImage: row && url(row.alt_image_path),
      selects: PEOPLE.includes(section) ? [['race_id', 'Raça', 'racas'], ...(section === 'npcs' ? [['raca2_id', 'Segunda raça (híbrido)', 'racas'], ['bencao_id', 'Bênção (mutação)', 'racas'], ['maldicao_id', 'Maldição (mutação)', 'racas']] : []), ...(row ? [] : [['clan_id', 'Clã ou família', 'clas']])]
        .map(([key, text, kind]) => {
          // Nos personagens a segunda raça fica na ficha; aqui ela só sai da lista da primeira.
          const current = SHEET_KEYS.includes(key) ? row?.sheet?.[key] : row?.[key];
          const mutation = MUTATION_SLOTS.includes(key) ? key.slice(0, -3) : null;
          const options = entries.filter((e) => e.kind === kind && (kind !== 'racas' || mutationKind(e.id, byId) === mutation) && !(key === 'race_id' && section !== 'npcs' && e.id === row?.sheet?.raca2_id)).map((e) => [e.id, e.name]);
          // Uma raça oculta já escolhida continua na lista, para não se perder ao salvar.
          if (current && !options.some((o) => o[0] === current)) options.push([current, byId[current]?.name ?? 'Ficha oculta']);
          return [key, text, [['', 'Nenhum'], ...options]];
        })
        : section === 'localizacao' ? [[typed[0], 'Divisão', [['', 'Sem divisão'], ...typed[1]]]]
        : section === 'reinos' ? [['sistema', 'Sistema de governo', typed[1]]]
        : typed ? [[typed[0], 'Tipo', typed[1]], ...(section === 'clas' ? [['succession', 'Sucessão', SYSTEMS]] : [])] : [],
      done: (id) => { if (!row) location.hash = `${base}/${id}`; else refresh(); },
    });
    // A origem sai das fichas que a pessoa pode editar; a genética não precisa de uma.
    const origins = (row) => [['', 'Sem ficha de origem'], ...entries.filter((e) => (ORIGIN_KINDS.includes(e.kind) && can.edit(e)) || e.id === row?.entry_id)
      .map((e) => [e.id, `${originLabel(e.kind, e)} › ${e.name}`])];
    const editAbility = (row, preset = {}) => {
      const fixed = preset.entry_id ?? (row ? null : entry?.id) ?? null;
      const defaults = { rpg_id: found.id, type: 'Passivo', ...preset, entry_id: fixed, category: preset.category ?? (POWERS[section] ? section : '') };
      const inside = (a, id, seen = new Set()) => !!a && !seen.has(a.id) && seen.add(a.id) && (a.id === id || inside(abilities.find((p) => p.id === a.parent_id), id, seen));
      // O que dá para escolher muda com a origem e a categoria.
      const parents = abilities.filter((a) => holds(a) && !(row && inside(a, row.id)));
      const linkable = entries.filter((e) => ['racas', ...PEOPLE].includes(e.kind) && can.edit(e));
      form(root, refresh, {
        heirs: { groups: new Set(entries.filter((e) => e.kind === 'clas').map((e) => e.id)), races: entries.filter((e) => e.kind === 'racas') },
        table: 'abilities', row, image: row && url(row.image_path), title: row ? 'Editar habilidade' : 'Nova habilidade', deletable: !!row, targets, defaults, owner: can.seesHidden,
        selects: [['type', 'Tipo', ABILITY_TYPES.map((t) => [t, t])], ['entry_id', 'Origem', origins(row)], ['category', 'Categoria', [['', 'Nenhuma'], ...ABILITY_CATEGORIES]],
          ['element_id', 'Elemento base', [['', 'Escolha o elemento'], ...entries.filter((e) => e.kind === 'magia').map((e) => [e.id, e.name]),
            ...(row?.element_id && !entries.some((e) => e.id === row.element_id) ? [[row.element_id, byId[row.element_id]?.name ?? 'Elemento oculto']] : [])]],
          ['tag', 'Etiqueta', [['', 'Nenhuma'], ...TAGS.map(([v, t]) => [v, t])]], ['parent_id', 'Dentro de', [['', 'Direto na origem'], ...parents.map((a) => [a.id, a.name])]]],
        links: { list: linkable, checked: new Set(linkable.filter((e) => row && (e.sheet?.habilidades ?? []).includes(row.id)).map((e) => e.id)) },
        arrange: (el) => {
          const paint = () => {
            const origin = entries.find((e) => e.id === el.elements.entry_id.value);
            const forced = origin && POWERS[origin.kind] ? origin.kind : '';
            if (forced) el.elements.category.value = forced;
            el.elements.category.disabled = !!forced;
            const kind = el.elements.category.value;
            // Habilidade de profissão usa qualquer etiqueta.
            for (const o of el.elements.tag.options) o.hidden = o.disabled = !!o.value && kind !== 'profissoes' && TAGS.find((t) => t[0] === o.value)[2] !== kind;
            // O elemento base só vale para feitiços; quando a origem já é um elemento, é ela.
            const element = el.elements.element_id;
            element.closest('label').hidden = kind !== 'magia';
            element.disabled = forced === 'magia';
            if (forced === 'magia') element.value = origin.id;
            const tagged = ['artes-marciais', 'profissoes'].includes(kind);
            el.elements.tag.closest('label').hidden = !tagged;
            if (!tagged || el.elements.tag.selectedOptions[0]?.disabled) el.elements.tag.value = '';
            for (const o of el.elements.parent_id.options) {
              const parent = abilities.find((a) => a.id === o.value);
              o.hidden = o.disabled = !!parent && (parent.entry_id ?? '') !== el.elements.entry_id.value;
            }
            if (el.elements.parent_id.selectedOptions[0]?.disabled) el.elements.parent_id.value = '';
            el.elements.parent_id.closest('label').hidden = !tagged;
            const links = el.querySelector('[data-links-field]');
            if (links) links.hidden = kind !== 'genetica';
          };
          el.elements.entry_id.addEventListener('change', paint);
          el.elements.category.addEventListener('change', paint);
          el.elements.tag.addEventListener('change', paint);
          paint();
        },
        check: (values) => {
          if (values.category !== 'magia') values.element_id = null;
          else if (!values.element_id) return 'Escolha o elemento base do feitiço.';
          if (!values.entry_id && values.category === 'magia') values.entry_id = values.element_id;
          const race = entries.find((e) => e.id === values.entry_id && e.kind === 'racas');
          if (values.type === 'Transformação' && race && raceForms({ race_id: race.id }, byId) < 2) return 'Esta raça não se transforma. Marque “Metamorfa ou transformadora” na raça antes.';
          return !row && !values.entry_id && values.category !== 'genetica' ? 'Escolha a origem da habilidade (só a genética dispensa).' : '';
        },
        saved: async (id, el) => {
          if (el.elements.category.value !== 'genetica') return;
          const chosen = new Set([...el.querySelectorAll('[name=link]:checked')].map((c) => c.value));
          for (const e of linkable) {
            const mine = e.sheet?.habilidades ?? [];
            if (chosen.has(e.id) === mine.includes(id)) continue;
            await saveEntry(e, { sheet: { ...e.sheet, habilidades: chosen.has(e.id) ? [...mine, id] : mine.filter((x) => x !== id) } });
          }
        },
        done: refresh,
      });
    };
    const write = (story, category) => editStory(root, { story, entry, category, calendar, targets, canHide: can.seesHidden, done: refresh });
    click('[data-new-story]', (el) => write(null, el.dataset.newStory));
    click('[data-story]', (el) => write(stories.find((s) => s.id === el.dataset.story)));
    if (entry?.kind === 'localizacao') bindMap(root, { entry, pins, entries, canHide: can.seesHidden, done: refresh });
    if (entry) bindWorld(root, entry, worldCtx, refresh);
    click('[data-vitals]', () => editVitals(root, entry, byId, refresh, calendar));
    click('[data-sheet-edit]', () => editSheet(root, entry, entries, refresh, calendar, { members, manager: can.manager }));
    click('[data-wallet]', () => editWallet(root, entry, entries, refresh));
    click('[data-offices]', () => editOffices(root, entry, entries.filter((e) => PEOPLE.includes(e.kind)), refresh));
    click('[data-choose]', () => chooseAbilities(root, entry, groupAbilities(abilities.filter((a) => person ? !automatic(a) && inherits(a) : a.entry_id !== entry.id), entries), refresh));
    click('[data-choose-origin]', () => {
      // Um elemento só recebe feitiços e o que ainda não é de outra ficha de poder.
      const fits = (a) => section !== 'magia' || a.category === 'magia' || !POWERS[entries.find((e) => e.id === a.entry_id)?.kind];
      chooseOrigin(root, entry, groupAbilities(abilities.filter((a) => a.entry_id !== entry.id && a.element_id !== entry.id && fits(a) && canEditAbility(a)), entries), entries, refresh);
    });
    click('[data-part]', () => form(root, refresh, { table: 'entries', row: null, targets, title: `${power.sub} de ${entry.name}`,
      defaults: { rpg_id: found.id, kind: section, sheet: { origem_id: entry.id, origem_tipo: 'subdivisao' } }, owner: can.seesHidden, selects: [],
      done: (id) => { location.hash = `${base}/${id}`; } }));
    click('[data-links]', () => editLinks(root, entry, entries, can.manager, refresh));
    click('[data-equipment]', () => editEquipment(root, entry, entries, refresh));
    click('[data-edit-forms]', () => editForms(root, entry, byId, can.seesHidden && (can.manager || section === 'npcs'), refresh, transforms, can.seesHidden));
    click('[data-release-form]', async (el) => {
      const i = Number(el.dataset.releaseForm);
      const now = (entry.sheet?.formas_liberadas ?? []).map(Number);
      const formas_liberadas = now.includes(i) ? now.filter((n) => n !== i) : [...now, i];
      if (await saveEntry(entry, { sheet: { ...entry.sheet, formas_liberadas } })) refresh();
    });
    click('[data-show-form]', (el) => { shownForm.set(entry.id, Number(el.dataset.showForm)); refresh(); });
    click('[data-access]', () => editAccess(root, entry, members, access, (promoted) => { if (promoted) location.hash = `#/rpg/${found.id}/personagens/${entry.id}`; else refresh(); }));
    click('[data-creator]', () => editFamily(root, entry, entries, relations, refresh));
    const box = root.querySelector('[data-search]');
    if (box) {
      const apply = () => {
        const term = fold(box.value);
        searches[section] = box.value;
        // Achar o superior pelo nome mostra o que está dentro dele.
        const said = (el) => fold([el.textContent, ...[...el.querySelectorAll('[data-read]')].map((t) => t.dataset.read)].join(' '));
        const under = (el) => [...root.querySelectorAll('.place')].some((g) => g.contains(el) && fold(g.querySelector('h2').textContent).includes(term));
        root.querySelectorAll('.cards .card, ul.abilities > li').forEach((el) => { el.hidden = term ? !said(el).includes(term) && !under(el) : 'nested' in el.dataset; });
        root.querySelectorAll('[data-group]').forEach((group) => { group.hidden = !group.querySelector('.card:not([hidden])'); });
      };
      box.oninput = apply;
      apply();
    }
    paintNames(root);
    click('[data-new]', () => editEntry(null));
    click('[data-new-inside]', () => form(root, refresh, { table: 'entries', row: null, targets, title: `Novo local dentro de ${entry.name}`, places: entries.filter((e) => e.kind === 'localizacao'),
      defaults: { rpg_id: found.id, kind: 'localizacao', sheet: { dentro_id: entry.id } }, owner: can.seesHidden,
      selects: [['local_tipo', 'Divisão', [['', 'Sem divisão'], ...PLACE_TYPES]]], done: (id) => { location.hash = `${base}/${id}`; } }));
    // Nova raça a partir desta: já começa com as mesmas regras de idade e sexo.
    click('[data-derive]', (el) => {
      const { idade_max, imortal, sexos, transforma, formas } = entry.sheet ?? {};
      form(root, refresh, { table: 'entries', row: null, targets, title: `${{ evolucao: 'Evolução', subdivisao: 'Sub-raça', inferior: 'Versão inferior' }[el.dataset.derive]} de ${entry.name}`,
        defaults: { rpg_id: found.id, kind: 'racas', sheet: { idade_max, imortal, sexos, transforma, formas, origem_id: entry.id, origem_tipo: el.dataset.derive } },
        owner: can.seesHidden, askVisible: can.seesHidden, selects: [], races: entries.filter((e) => e.kind === 'racas'), done: (id) => { location.hash = `${base}/${id}`; } });
    });
    click('[data-visibility]', async (el) => {
      const child = byId[el.dataset.visibility];
      if (await saveEntry(child, { hidden: !child.hidden })) refresh();
    });
    click('[data-inherit]', () => {
      const from = raceAbilities(entry.sheet.origem_id, byId, abilities);
      const chosen = new Set(entry.sheet.herdadas ?? []);
      openDialog(root, `<form><h2>Habilidades herdadas</h2><p class="muted">Marque as da raça anterior que continuam. As novas você cria em “+ Adicionar”.</p>
        ${from.length ? from.map((a) => `<label class="check"><input type="checkbox" name="h" value="${a.id}" ${chosen.has(a.id) ? 'checked' : ''}> ${esc(a.name)} <span class="tag ${a.type.toLowerCase()}">${a.type}</span></label>`).join('') : '<p>A raça anterior ainda não tem habilidades.</p>'}
        <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
        const sheet = { ...entry.sheet, herdadas: new FormData(el).getAll('h') };
        if (!await saveEntry(entry, { sheet })) return false;
        refresh();
        return true;
      });
    });
    click('[data-edit]', () => editEntry(entry));
    click('[data-new-ability]', (el) => editAbility(null, { ...(el.dataset.newAbility ? { category: el.dataset.newAbility } : {}), ...(el.dataset.origin ? { entry_id: el.dataset.origin, category: entries.find((e) => e.id === el.dataset.origin).kind } : {}) }));
    click('[data-child]', (el) => { const parent = abilities.find((a) => a.id === el.dataset.child); editAbility(null, { entry_id: parent.entry_id, category: parent.category, parent_id: parent.id, tag: 'tecnica' }); });
    click('[data-new-sub]', (el) => form(root, refresh, { table: 'entries', row: null, targets, title: `Novo elemento dentro de ${byId[el.dataset.newSub].name}`,
      defaults: { rpg_id: found.id, kind: 'magia', sheet: { origem_id: el.dataset.newSub, origem_tipo: 'subdivisao' } }, owner: can.seesHidden, selects: [], done: refresh }));
    root.querySelectorAll('[data-primordial]').forEach((el) => {
      const create = () => form(root, refresh, { table: 'entries', row: null, targets, title: 'Elemento Primordial',
        defaults: { rpg_id: found.id, kind: 'magia', name: 'Primordial', sheet: { primordial: '1' } }, owner: can.seesHidden, selects: [], done: refresh });
      el.onclick = create;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); create(); } };
    });
    click('[data-branch]', (el) => { branch = el.dataset.branch; refresh(); });
    click('[data-new-power]', (el) => form(root, refresh, { table: 'entries', row: null, targets, title: el.dataset.newPower === 'magia' ? 'Novo elemento' : `Novo: ${findSection(el.dataset.newPower)[1]}`,
      defaults: { rpg_id: found.id, kind: el.dataset.newPower }, owner: can.seesHidden, selects: [], done: (id) => { location.hash = `#/rpg/${found.id}/${el.dataset.newPower}/${id}`; } }));
    click('[data-ability]', (el) => editAbility(abilities.find((a) => a.id === el.dataset.ability)));
    click('[data-kind]', (el) => { kindFilter[section] = el.dataset.kind; refresh(); });
    tree?.bind(root, refresh);
    click('[data-filter]', (el) => { typeFilter = el.dataset.filter; refresh(); });
    click('[data-delete]', async () => {
      if (!confirm(`Apagar "${entry.name}" e as habilidades dela?`)) return;
      const { data, error } = await db.from('entries').delete().eq('id', entry.id).select('id');
      if (error || !data.length) return toast('Não foi possível apagar.');
      await removeImages([entry.image_path, entry.alt_image_path, entry.map_path, ...(entry.form_images ?? []), ...own.map((a) => a.image_path)]);
      location.hash = backTo;
    });
  }
  return { html, bind };
}

// Dioica é o nome científico para a raça que tem os sexos masculino e feminino.
const SEX_GROUPS = [['m,f', 'Dioica (Masculino e Feminino)'], ['h', 'Hermafrodita'], ['a', 'Assexual']];
// O que a raça define para personagens e NPCs.
function raceInfo(race, byId) {
  // Bênção e maldição não são um povo: mostram só o que acrescentam.
  const mutation = mutationKind(race.id, byId);
  if (mutation) {
    const gain = boostText(mutationBoost(race.id, byId));
    return `<p><span class="tag mutation ${mutation}">Mutação: ${mutation === 'bencao' ? 'bênção' : 'maldição'}</span></p><p><strong><em>Status que acrescenta:</em></strong> ${gain || 'nenhum'}</p>`;
  }
  const data = race.sheet ?? {};
  const age = data.imortal === '1' ? 'imortal por idade ∞' : data.idade_max ? `até ${esc(data.idade_max)} anos` : 'sem limite definido';
  const sexes = SEX_GROUPS.filter(([v]) => v.split(',').some((s) => (data.sexos ?? []).includes(s))).map((g) => g[1]).join(', ');
  const height = rangeText(heightRange({ race_id: race.id }, byId));
  const morphed = data.transforma === '1' ? rangeText(formRange({ race_id: race.id }, byId, [])) : '';
  const stats = raceStats(race.id, byId);
  const status = Object.values(stats).some((v) => v !== null) ? `<table class="status"><thead><tr><th>Status</th><th>Base</th></tr></thead><tbody>${
    STATS.map(([key, label]) => `<tr><th>${label}</th><td>${levelText(stats[key])}</td></tr>`).join('')}</tbody></table>` : '';
  const plus = bonusText(raceBonus({ race_id: race.id }, byId));
  return `${plus ? `<p><strong><em>Bônus transformado:</em></strong> ${plus}</p>` : ''}${height ? `<p><strong><em>Altura:</em></strong> ${height}</p>` : ''}${morphed ? `<p><strong><em>Altura transformada:</em></strong> ${morphed}</p>` : ''}${status}<p><strong><em>Idade:</em></strong> ${age}</p><p><strong><em>Sexos:</em></strong> ${sexes || 'todos'}</p>${data.transforma === '1' ? `<p><strong><em>Formas:</em></strong> ${Number(data.formas) || 2}</p>` : ''}`;
}
// Uma raça não pode vir dela mesma nem de quem veio dela.
const descends = (race, id, byId, seen = new Set()) => !!race && !seen.has(race.id) && seen.add(race.id)
  && (race.id === id || descends(byId[race.sheet?.origem_id], id, byId, seen));
const RACE_KINDS = [['', 'Raça principal'], ['evolucao', 'Evolução (superior)'], ['subdivisao', 'Sub-raça'], ['inferior', 'Versão inferior'], ['bencao', 'Bênção (mutação)'], ['maldicao', 'Maldição (mutação)']];
const originFields = (data, races, selfId) => {
  const byId = Object.fromEntries(races.map((r) => [r.id, r]));
  const list = races.filter((r) => !selfId || !descends(r, selfId, byId));
  const subraces = list.filter((r) => r.sheet?.origem_tipo === 'subdivisao' && r.id !== selfId);
  return `<fieldset><legend>Origem da raça</legend>
    <label>Esta raça é<select name="origem_tipo">${RACE_KINDS.map(([v, t]) => `<option value="${v}" ${v === (data.origem_tipo ?? '') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label data-from>De qual raça<select name="origem_id"><option value="">Nenhuma</option>${list.map((r) => `<option value="${r.id}" data-main="${r.sheet?.origem_tipo ? '' : '1'}" data-mutation="${mutationKind(r.id, byId) ?? ''}" ${r.id === data.origem_id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
    <fieldset data-also hidden><legend>Sub-raças que também podem evoluir para esta</legend>${subraces.map((r) => `<label class="check" data-parent="${r.sheet.origem_id}"><input type="checkbox" name="tambem" value="${r.id}" ${(data.tambem ?? []).includes(r.id) ? 'checked' : ''}> ${esc(r.name)}</label>`).join('')}</fieldset>
    <label data-how>Como evoluir<textarea name="como_evoluir" rows="3" maxlength="1000">${esc(data.como_evoluir)}</textarea></label></fieldset>
  <fieldset data-mutation-stats hidden><legend>Status que a mutação dá</legend>${STATS.map(([key, label]) => `<label>${label}<select name="mut_${key}">${MUTATION_VALUES.map(([v, t]) => `<option value="${v}" ${v === (data[`mut_${key}`] ?? '') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}</fieldset>
  <fieldset data-passive hidden><legend>Passiva negativa da maldição</legend><p class="muted" data-passive-note></p>
    <label>Nome<input name="passiva_nome" maxlength="80" value="${esc(data.passiva_nome)}"></label>
    <label>O que causa<textarea name="passiva_desc" rows="3" maxlength="1000">${esc(data.passiva_desc)}</textarea></label></fieldset>`;
};
const MUTATION_VALUES = [['', 'Nada'], ...LEVELS.slice(1).map((_, i) => [`+${i + 1}`, `+${i + 1}`]), ...[2, 3, 4, 5].map((n) => [`x${n}`, `×${n} (multiplica)`])];
// Cada tipo de raça mostra só os campos que valem para ela.
function bindRaceKind(el) {
  const pick = () => {
    const kind = el.elements.origem_tipo.value;
    const own = kind === 'bencao' || kind === 'maldicao';
    for (const o of el.elements.origem_id.options) {
      if (!o.value) continue;
      o.hidden = o.disabled = (kind === 'subdivisao' && !!o.dataset.mutation) || (kind === 'inferior' && !o.dataset.main);
    }
    if (el.elements.origem_id.selectedOptions[0]?.disabled) el.elements.origem_id.value = '';
    const from = el.elements.origem_id.selectedOptions[0];
    const inherited = kind === 'evolucao' ? from?.dataset.mutation ?? '' : '';
    const mutation = own ? kind : inherited;
    el.querySelector('[data-from]').hidden = !kind || own;
    el.querySelector('[data-how]').hidden = kind !== 'evolucao';
    let subraces = 0;
    el.querySelectorAll('[data-parent]').forEach((label) => {
      const fits = label.dataset.parent === el.elements.origem_id.value;
      label.hidden = !fits;
      if (fits) subraces++;
    });
    el.querySelector('[data-also]').hidden = kind !== 'evolucao' || !subraces;
    el.querySelector('[data-mutation-stats]').hidden = !mutation;
    el.querySelector('[data-passive]').hidden = mutation !== 'maldicao';
    el.querySelector('[data-passive-note]').textContent = own ? 'Obrigatória.' : 'Opcional: soma às passivas da maldição original.';
    el.querySelector('[data-status-own]').hidden = !!kind;
    el.querySelector('[data-status-plus]').hidden = !!mutation || !['evolucao', 'inferior'].includes(kind);
    el.querySelector('[data-status-plus] legend').textContent = kind === 'inferior' ? 'Status que a versão inferior tira da original' : 'Status que a evolução soma à original';
    el.querySelectorAll('[data-status-plus] option[value]').forEach((o) => { if (o.value) o.textContent = `${kind === 'inferior' ? '−' : '+'}${o.value}`; });
    el.querySelector('[data-status-same]').hidden = kind !== 'subdivisao';
  };
  el.elements.origem_tipo.addEventListener('change', pick);
  el.elements.origem_id.addEventListener('change', pick);
  pick();
}
const raceFields = (data = {}, races = [], selfId, elements = []) => `${originFields(data, races, selfId)}<fieldset><legend>Regras da raça</legend>
  <label>Idade máxima (em anos)<input name="idade_max" type="number" min="1" step="1" value="${esc(data.idade_max)}"></label>
  <label class="check"><input type="checkbox" name="transforma" ${data.transforma === '1' ? 'checked' : ''}> Metamorfa ou transformadora (tem outras formas)</label>
  <div data-morph-rules>
  <label>Número de formas, contando a normal<input name="formas" type="number" min="2" max="${MAX_FORMS}" step="1" value="${esc(data.formas)}" placeholder="2"></label>
  <label>Altura mínima transformada (cm)<input name="forma_altura_min" type="number" min="1" step="1" value="${esc(data.forma_altura_min)}"></label>
  <label>Altura máxima transformada (cm)<input name="forma_altura_max" type="number" min="1" step="1" value="${esc(data.forma_altura_max)}"></label>
  <fieldset><legend>Status a mais quando transformada</legend>${STATS.map(([key, label]) => bonusSelect(`bn_${key}`, label, data[`bn_${key}`])).join('')}</fieldset>
  </div>
  <label>Altura mínima (cm)<input name="altura_min" type="number" min="1" step="1" value="${esc(data.altura_min)}"></label>
  <label>Altura máxima (cm)<input name="altura_max" type="number" min="1" step="1" value="${esc(data.altura_max)}"></label>
  <p class="muted" data-status-same hidden>A sub-raça tem os mesmos status da raça original.</p>
  <fieldset data-status-plus hidden><legend>Status que a evolução soma à original</legend>${STATS.map(([key, label]) => `<label>${label}<select name="ev_${key}">${['', ...LEVELS.slice(1)].map((_, i) => `<option value="${i || ''}" ${String(i || '') === String(data[`ev_${key}`] ?? '') ? 'selected' : ''}>${i ? `+${i}` : 'Sem aumento'}</option>`).join('')}</select></label>`).join('')}</fieldset>
  <fieldset data-status-own><legend>Status base</legend>${STATS.map(([key, label]) => `<label>${label}<select name="st_${key}"><option value="">Não definido</option>${LEVELS.map((_, i) => `<option value="${i}" ${String(i) === String(data[`st_${key}`] ?? '') ? 'selected' : ''}>${levelText(i)}</option>`).join('')}</select></label>`).join('')}</fieldset>
  <label class="check"><input type="checkbox" name="imortal" ${data.imortal === '1' ? 'checked' : ''}> Imortal por idade (∞)</label>
  <p><strong>Sexos desta raça</strong> <small class="muted">Nenhum marcado libera todos.</small></p>
  ${SEX_GROUPS.map(([v, t]) => `<label class="check"><input type="checkbox" name="sexos" value="${v}" ${v.split(',').some((s) => (data.sexos ?? []).includes(s)) ? 'checked' : ''}> ${t}</label>`).join('')}
  ${elementFields(data, elements)}</fieldset>`;

const RACE_NUMBERS = ['altura_min', 'altura_max', 'forma_altura_min', 'forma_altura_max', ...STATS.map(([k]) => `st_${k}`), ...STATS.map(([k]) => `bn_${k}`), ...STATS.map(([k]) => `ev_${k}`)];
const bonusSelect = (name, label, current) => `<label>${label}<select name="${name}"><option value="">Sem bônus</option>${LEVELS.slice(1, MAX_BONUS + 1).map((_, i) => `<option value="${i + 1}" ${String(i + 1) === String(Math.min(Number(current), MAX_BONUS) || '') ? 'selected' : ''}>+${i + 1}</option>`).join('')}</select></label>`;
// Mínimo e máximo de altura precisam ser inteiros e estar na ordem.
const backwards = (el, low, high) => {
  const [a, b] = [el.elements[low], el.elements[high]];
  if ([a, b].some((i) => i.validity.badInput || (i.value && !(Number.isInteger(Number(i.value)) && Number(i.value) > 0)))) return 'A altura é em centímetros, sem vírgula (ex.: 175).';
  return a.value && b.value && Number(a.value) > Number(b.value) ? 'A altura mínima passa da máxima.' : '';
};
const gradeField = (current) => `<label>Grau de complexidade<select name="grau"><option value="">Sem grau</option>${GRADES.map((g) => `<option value="${g}" ${g === String(current ?? '') ? 'selected' : ''}>${g}</option>`).join('')}</select></label>`;
// Quantos e quais elementos quem é desta raça pode escolher.
const elementFields = (data, elements) => `<p><strong>Elementos desta raça</strong> <small class="muted">Sem número e sem marcação, a escolha é livre. O mestre ou adm pode dar outros na ficha.</small></p>
  <label>Quantos elementos iniciais<input name="elementos_max" type="number" min="0" max="${Math.max(elements.length, 10)}" step="1" value="${esc(data.elementos_max)}" placeholder="Sem limite"></label>
  <fieldset><legend>Quais pode escolher (nenhum marcado libera todos)</legend>${elements.map((e) => `<label class="check"><input type="checkbox" name="elemento" value="${e.id}" ${(data.elementos_opcoes ?? []).includes(e.id) ? 'checked' : ''}> ${esc(e.name)}</label>`).join('') || '<p class="muted">Cadastre os elementos na aba Arcanos.</p>'}</fieldset>`;

// Quem já tem partes não pode virar parte de outra.
const powerField = (row, list, power) => {
  // Elementos ficam um dentro do outro sem limite; nas demais, só há um nível.
  const deep = power.sub === 'Subelemento';
  if (!deep && row && list.some((e) => e.sheet?.origem_id === row.id)) return '';
  const current = row?.sheet?.origem_id;
  const below = (e, seen = new Set()) => !!e && !seen.has(e.id) && seen.add(e.id) && (e.id === row?.id || below(list.find((p) => p.id === e.sheet?.origem_id), seen));
  const tops = list.filter((e) => (row ? !below(e) : true) && (deep || !e.sheet?.origem_id));
  const lost = current && !tops.some((e) => e.id === current) ? `<option value="${current}" selected>Ficha oculta</option>` : '';
  return `<label>Faz parte de<select name="parte_de"><option value="">Nenhuma: é ${power.top.toLowerCase()}</option>${tops.map((e) => `<option value="${e.id}" ${e.id === current ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}${lost}</select></label>`;
};

const stateField = (row, kind) => `<label>Situação<select name="situacao">${[['', 'Ativa (extingue sozinha sem membros vivos)'], ['extinta', 'Extinta'], ['desfeita', 'Desfeita']]
  .map(([v, t]) => `<option value="${v}" ${v === (row?.sheet?.situacao ?? '') ? 'selected' : ''}>${kind === 'afiliacoes' && !v ? 'Ativa' : t}</option>`).join('')}</select></label>`;

// Quem pode entrar na lista de sucessão deste clã ou família.
function successionFields(row, races = [], people = []) {
  const field = (name, label, empty, list, current) => `<label>${label}<select name="${name}"><option value="">${empty}</option>${
    list.map((e) => `<option value="${e.id}" ${e.id === current ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}${
    current && !list.some((e) => e.id === current) ? `<option value="${current}" selected>Ficha oculta</option>` : ''}</select></label>`;
  return `<fieldset><legend>Regras da sucessão</legend>
    ${field('raca_superior', 'Raça superior (só ela entra na sucessão)', 'Nenhuma', races, row?.sheet?.raca_superior)}
    ${field('linhagem_real', 'Linhagem real (só descendentes diretos de)', 'Nenhuma', people, row?.sheet?.linhagem_real)}</fieldset>`;
}

// Um local não pode ficar dentro dele mesmo nem de um lugar que está dentro dele.
const inside = (place, id, byId, seen = new Set()) => !!place && !seen.has(place.id) && seen.add(place.id)
  && (place.id === id || inside(byId[place.sheet?.dentro_id], id, byId, seen));
const placeField = (row, places = [], preset) => {
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const current = row?.sheet?.dentro_id ?? preset;
  // Os maiores primeiro, cada um com a sua divisão.
  const rank = (p) => { const i = PLACE_TYPES.findIndex((t) => t[0] === p.sheet?.local_tipo); return i < 0 ? PLACE_TYPES.length : i; };
  const list = places.filter((p) => !row || !inside(p, row.id, byId)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const lost = current && !list.some((p) => p.id === current) ? `<option value="${current}" selected>Local oculto</option>` : '';
  return `<label>Fica dentro de<select name="dentro_id"><option value="">Nenhum lugar</option>${list.map((p) => `<option value="${p.id}" ${p.id === current ? 'selected' : ''}>${esc(p.name)}${p.sheet?.local_tipo ? ` (${originLabel('localizacao', p)})` : ''}</option>`).join('')}${lost}</select></label>`;
};

// Quando o evento aconteceu: uma data, um período ou antes/depois de outro acontecimento.
function whenFields(row, events = [], calendar) {
  const { data, fim, rel } = row?.sheet ?? {};
  const others = events.filter((e) => e.id !== row?.id);
  return `${dateFields('data', 'Ano do evento', data, calendar)}
    ${dateFields('fim', 'Fim (se durou um tempo)', fim, calendar)}
    <label class="check"><input type="checkbox" name="menor" ${row?.sheet?.menor === '1' ? 'checked' : ''}> Evento menor (marca discreta na linha do tempo)</label>
    <fieldset><legend>Sem data certa</legend>
    <label>Aconteceu<select name="quando">${[['', '—'], ['antes', 'Antes de'], ['depois', 'Depois de']].map(([v, t]) => `<option value="${v}" ${v === (rel?.quando ?? '') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>De qual acontecimento<select name="ref"><option value="marco">Do marco do calendário</option>${others.map((e) => `<option value="${e.id}" ${e.id === rel?.ref ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label></fieldset>`;
}
// Devolve os campos da ficha ou o aviso do que está errado.
function readEvent(el, calendar) {
  const value = (name) => el.elements[name]?.value ?? '';
  const take = (p) => readWhen(value(`${p}_ano`), value(`${p}_era`), calendar.divisor);
  const filled = (p) => value(`${p}_ano`).trim();
  const data = filled('data') ? take('data') : null;
  const fim = filled('fim') ? take('fim') : null;
  if ((filled('data') && !data) || (filled('fim') && !fim)) return 'Na data, preencha um ano válido.';
  if (fim && (!data || order(fim.ano) < order(data.ano))) return 'O fim precisa de um início e não pode vir antes dele.';
  const quando = value('quando');
  return { data, fim, rel: !data && quando ? { quando, ref: value('ref') } : null, menor: el.elements.menor.checked ? '1' : '' };
}

// Campos das listas que ficam dentro da ficha, e não em coluna própria.
// Onde o reino fica e quem é a família real.
const kingdomFields = (row, places = [], people, families = []) => {
  const pick = (name, label, list, current) => `<label>${label}<select name="${name}"><option value="">Nenhum</option>${list.map((e) => `<option value="${e.id}" ${e.id === current ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}${
    current && !list.some((e) => e.id === current) ? `<option value="${current}" selected>Ficha oculta</option>` : ''}</select></label>`;
  return `${pick('local_id', 'Localização', places, row?.sheet?.local_id)}${pick('familia_id', 'Família real', families, row?.sheet?.familia_id)}`;
};
// A janela dos cargos: um campo por pessoa; os cargos de vários ganham quantos campos precisar.
function editOffices(root, kingdom, people, done) {
  const offices = officesFor(kingdom.sheet?.sistema);
  const held = kingdom.sheet?.cargos ?? {};
  const options = (current) => `<option value="">Vago</option>${[...people].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${p.id}" ${p.id === current ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}${
    current && !people.some((p) => p.id === current) ? `<option value="${current}" selected>Ficha oculta</option>` : ''}`;
  const field = (key, label, current) => `<label>${label}<select name="${key}">${options(current)}</select></label>`;
  const dialog = openDialog(root, `<form><h2>Cargos de ${esc(kingdom.name)}</h2>
    ${offices.length ? offices.map(([key, m, f, many]) => `<fieldset data-office="${key}"><legend>${m === f ? m : `${m} / ${f}`}</legend>
      ${(many ? [...(held[key] ?? []), ''] : [held[key]?.[0] ?? '']).map((id) => field(key, 'Quem ocupa', id)).join('')}
      ${many ? `<button type="button" class="ghost" data-more="${key}">+ Mais um</button>` : ''}</fieldset>`).join('') : '<p>Escolha primeiro o sistema de governo em “Editar”.</p>'}
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const data = new FormData(el);
    // Os cargos de outros sistemas ficam guardados, para o caso de o reino voltar a eles.
    const cargos = { ...held, ...Object.fromEntries(offices.map(([key]) => [key, [...new Set(data.getAll(key).filter(Boolean))]])) };
    if (!await saveEntry(kingdom, { sheet: { ...kingdom.sheet, cargos } })) return false;
    done();
    return true;
  });
  dialog.querySelectorAll('[data-more]').forEach((button) => { button.onclick = () => button.insertAdjacentHTML('beforebegin', field(button.dataset.more, 'Quem ocupa', '')); });
}
// Os botões de edição juntos, separados por assunto, dentro de um só “Editar”.
const editMenu = (groups) => {
  const filled = groups.map(([title, buttons]) => [title, buttons.filter(Boolean)]).filter(([, b]) => b.length);
  if (filled.reduce((n, [, b]) => n + b.length, 0) < 2) return filled.flatMap(([, b]) => b).join('');
  return `<details class="edit-menu"><summary>Editar ▾</summary><div>${filled.map(([title, b]) => `<p>${title}</p>${b.join('')}`).join('')}</div></details>`;
};
document.addEventListener('click', (e) => {
  for (const menu of document.querySelectorAll('.edit-menu[open]')) if (!menu.contains(e.target) || e.target.closest('button')) menu.open = false;
});
const SHEET_KEYS = ['raca2_id', 'bencao_id', 'maldicao_id', 'local_tipo', 'sistema'];
// Janela única para criar e editar fichas e habilidades.
function form(root, refresh, { table, row, title, defaults, owner, selects, deletable, image, askVisible, done, clanOf, races, places, events, powers, morphs, altImage, links, arrange, check, saved, calendar, targets, elements, people, heirs, families }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'wide';
  dialog.innerHTML = `<form><h2>${esc(title)}</h2>
    <label>Nome<input name="name" required maxlength="80" value="${esc(row?.name ?? defaults.name)}"></label>
    ${selects.map(([key, text, options]) => `<label>${text}<select name="${key}">${options.map(([v, t]) =>
      `<option value="${esc(v)}" ${v === ((SHEET_KEYS.includes(key) ? (row?.sheet ?? defaults.sheet)?.[key] : row?.[key]) ?? defaults[key] ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}
    ${table === 'entries' && defaults.kind === 'npcs' ? `<label>Título<input name="titulo" maxlength="80" value="${esc(row?.sheet?.titulo)}"></label>` : ''}
    ${table === 'entries' && defaults.kind === 'racas' ? raceFields(row?.sheet ?? defaults.sheet, races, row?.id, elements) : ''}
    ${table === 'entries' && defaults.kind === 'localizacao' ? placeField(row, places, defaults.sheet?.dentro_id) : ''}
    ${table === 'entries' && defaults.kind === 'reinos' ? kingdomFields(row, places, people, families) : ''}
    ${table === 'entries' && defaults.kind === 'clas' ? successionFields(row, races, people) : ''}
    ${table === 'entries' && ['clas', 'afiliacoes'].includes(defaults.kind) ? stateField(row, defaults.kind) : ''}
    ${table === 'entries' && defaults.kind === 'magia' ? gradeField(row?.sheet?.grau) : ''}
    ${table === 'entries' && powers && POWERS[defaults.kind]?.sub ? powerField(row, powers, POWERS[defaults.kind]) : ''}
    ${table === 'entries' && defaults.kind === 'eventos' ? whenFields(row, events, calendar) : ''}
    <label>Descrição <small class="muted">Digite { para mencionar.</small>${table === 'entries' ? ' <small class="muted">Use # Título # numa linha para criar um título, **texto** para destacar e &lt;&gt; para pôr uma imagem.</small>' : ''}<textarea name="description" rows="6" maxlength="${table === 'entries' ? 20000 : 5000}">${esc(decode(row?.description, targets))}</textarea></label>
    <label>${row?.image_path ? 'Trocar imagem ou GIF' : 'Imagem ou GIF'}<input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
    ${cropFields()}
    ${table === 'abilities' ? `<fieldset data-height hidden><legend>Altura transformada (vazio não limita)</legend>
      <label>Mínima (cm)<input name="altura_min" type="number" min="1" step="1" value="${esc(row?.altura_min)}"></label>
      <label>Máxima (cm)<input name="altura_max" type="number" min="1" step="1" value="${esc(row?.altura_max)}"></label></fieldset>
      <fieldset data-bonus hidden><legend>Status a mais quando transformado</legend>${STATS.map(([key, label]) => bonusSelect(`bn_${key}`, label, row?.bonus?.[key])).join('')}</fieldset>` : ''}
    ${heirs ? `<fieldset data-heir hidden><legend>Herança da realeza</legend>
      <label class="check"><input type="checkbox" name="heir_only" ${row?.heir_only ? 'checked' : ''}> Só o líder e os descendentes diretos dele</label>
      <label>Ou de uma certa raça<select name="heir_race_id"><option value="">Nenhuma</option>${heirs.races.map((r) => `<option value="${r.id}" ${r.id === row?.heir_race_id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}${
        row?.heir_race_id && !heirs.races.some((r) => r.id === row.heir_race_id) ? `<option value="${row.heir_race_id}" selected>Raça oculta</option>` : ''}</select></label>
      <p class="muted">Sem marcar nada, qualquer um pode ter.</p></fieldset>` : ''}
    ${links ? `<fieldset data-links-field hidden><legend>Raças e personagens que têm esta habilidade</legend>${links.list.map((e) => `<label class="check"><input type="checkbox" name="link" value="${e.id}" ${links.checked.has(e.id) ? 'checked' : ''}> ${esc(e.name)} <small class="muted">${originLabel(e.kind, e)}</small></label>`).join('') || '<p class="muted">Nada para ligar ainda.</p>'}</fieldset>` : ''}
    ${morphs ? `<label data-morph hidden>${row?.alt_image_path ? 'Trocar a imagem transformada' : 'Imagem transformada (raça metamorfa)'}<input name="alt_image" type="file" accept="image/png,image/jpeg,image/webp,image/gif">${altImage ? `<img class="alt-preview" src="${esc(altImage)}" alt="">` : ''}</label>` : ''}
    ${askVisible ? `<label>Visível para os jogadores?<select name="visivel" required><option value="">Escolha</option><option value="sim">Sim, os jogadores veem</option><option value="nao">Não, só o mestre</option></select></label>` : ''}
    ${owner && !askVisible ? `<label class="check"><input name="hidden" type="checkbox" ${row?.hidden ? 'checked' : ''}> Esconder dos jogadores</label>` : ''}
    <div class="row end actions">${deletable ? '<button type="button" class="danger" data-remove>Apagar</button>' : ''}
      <button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`;
  root.append(dialog);
  dialog.showModal();
  attach(dialog.querySelector('[name=description]'), targets, (file) => upload(defaults.rpg_id ?? row.rpg_id, file));
  dialog.addEventListener('close', () => dialog.remove());
  const el = dialog.querySelector('form');
  const crop = bindCrop(el, image, row?.crop);
  arrange?.(el);
  if (el.querySelector('[data-status-own]')) bindRaceKind(el);
  const morphRules = el.querySelector('[data-morph-rules]');
  if (morphRules) {
    const sync = () => { morphRules.hidden = !el.elements.transforma.checked; };
    el.elements.transforma.addEventListener('change', sync);
    sync();
  }
  const heights = el.querySelector('[data-height]');
  if (heights) {
    const shown = () => { heights.hidden = el.querySelector('[data-bonus]').hidden = el.elements.type.value !== 'Transformação'; };
    el.elements.type.addEventListener('change', shown);
    shown();
  }
  const heir = el.querySelector('[data-heir]');
  if (heir) {
    const shown = () => { heir.hidden = !heirs.groups.has(el.elements.entry_id.value); };
    el.elements.entry_id.addEventListener('change', shown);
    shown();
  }
  tidy(dialog);
  const morph = el.querySelector('[data-morph]');
  if (morph) {
    const check = () => { morph.hidden = !morphs(el.elements.race_id?.value || row?.race_id, el.elements.raca2_id?.value); };
    el.elements.race_id?.addEventListener('change', check);
    el.elements.raca2_id?.addEventListener('change', check);
    check();
  }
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
    const values = { name: el.elements.name.value.trim(), description: encode(el.elements.description.value.trim(), targets) };
    if (!values.name) return toast('Dê um nome.');
    for (const [key] of selects) values[key] = el.elements[key].value || null;
    if (owner && !askVisible) values.hidden = el.elements.hidden.checked;
    if (askVisible) {
      if (!el.elements.visivel.value) return toast('Escolha se os jogadores vão ver.');
      values.hidden = el.elements.visivel.value === 'nao';
    }
    values.crop = crop();
    if (table === 'entries' && defaults.kind === 'racas') {
      const kind = el.elements.origem_tipo.value;
      const own = kind === 'bencao' || kind === 'maldicao';
      const from = own ? '' : el.elements.origem_id.value;
      if (kind && !own && !from) return toast('Escolha de qual raça esta vem.');
      const passive = el.elements.passiva_nome.value.trim();
      const effect = el.elements.passiva_desc.value.trim();
      if (kind === 'maldicao' && (!passive || !effect)) return toast('Toda maldição precisa de uma passiva negativa: preencha o nome e o que ela causa.');
      for (const [low, high] of [['altura_min', 'altura_max'], ['forma_altura_min', 'forma_altura_max']]) {
        const bad = backwards(el, low, high);
        if (bad) return toast(bad);
      }
      values.sheet = { ...(row?.sheet ?? defaults.sheet), origem_tipo: kind, origem_id: kind ? from : '',
        tambem: kind === 'evolucao' ? [...el.querySelectorAll('[data-parent]:not([hidden]) [name=tambem]:checked')].map((c) => c.value) : [],
        passiva_nome: el.querySelector('[data-passive]').hidden ? '' : passive, passiva_desc: el.querySelector('[data-passive]').hidden ? '' : effect,
        ...Object.fromEntries(STATS.map(([k]) => [`mut_${k}`, el.querySelector('[data-mutation-stats]').hidden ? '' : el.elements[`mut_${k}`].value])),
        como_evoluir: kind === 'evolucao' ? el.elements.como_evoluir.value.trim() : '',
        transforma: el.elements.transforma.checked ? '1' : '', formas: el.elements.formas.value, idade_max: el.elements.idade_max.value, imortal: el.elements.imortal.checked ? '1' : '',
        sexos: [...el.querySelectorAll('[name=sexos]:checked')].flatMap((c) => c.value.split(',')),
        elementos_max: el.elements.elementos_max.value,
        ...Object.fromEntries(RACE_NUMBERS.map((k) => [k, el.elements[k].value])),
        // Elemento oculto de quem edita continua marcado.
        elementos_opcoes: [...[...el.querySelectorAll('[name=elemento]:checked')].map((c) => c.value), ...(row?.sheet?.elementos_opcoes ?? []).filter((id) => !elements.some((e) => e.id === id))] };
    }
    if (table === 'entries' && defaults.kind === 'clas') values.sheet = { ...(row?.sheet ?? {}), raca_superior: el.elements.raca_superior.value, linhagem_real: el.elements.linhagem_real.value };
    if (table === 'entries' && el.elements.situacao) values.sheet = { ...(values.sheet ?? row?.sheet ?? {}), situacao: el.elements.situacao.value };
    if (table === 'entries' && defaults.kind === 'localizacao') values.sheet = { ...(row?.sheet ?? {}), dentro_id: el.elements.dentro_id.value };
    if (table === 'entries' && defaults.kind === 'eventos') {
      const when = readEvent(el, calendar);
      if (typeof when === 'string') return toast(when);
      values.sheet = { ...(row?.sheet ?? {}), ...when };
    }
    if (table === 'abilities') {
      const shown = values.type === 'Transformação';
      const bad = shown && backwards(el, 'altura_min', 'altura_max');
      if (bad) return toast(bad);
      for (const k of ['altura_min', 'altura_max']) values[k] = shown && el.elements[k].value ? Number(el.elements[k].value) : null;
      values.bonus = Object.fromEntries(STATS.map(([k]) => [k, shown ? Number(el.elements[`bn_${k}`].value) : 0]).filter(([, v]) => v));
    }
    if (heirs) {
      const family = heirs.groups.has(el.elements.entry_id.value);
      values.heir_only = family && el.elements.heir_only.checked;
      values.heir_race_id = (family && el.elements.heir_race_id.value) || null;
    }
    const invalid = check?.(values, el);
    if (invalid) return toast(invalid);
    if (table === 'entries' && el.elements.parte_de) values.sheet = { ...(row?.sheet ?? {}), origem_id: el.elements.parte_de.value, origem_tipo: el.elements.parte_de.value ? 'subdivisao' : '' };
    if (table === 'entries' && el.elements.grau) values.sheet = { ...(values.sheet ?? row?.sheet ?? defaults.sheet), grau: el.elements.grau.value };
    if (table === 'entries' && el.elements.titulo) values.sheet = { ...(values.sheet ?? row?.sheet ?? {}), titulo: el.elements.titulo.value.trim() };
    // A segunda raça não é coluna: vai para dentro da ficha.
    for (const slot of MUTATION_SLOTS) {
      if (!(slot in values)) continue;
      values.sheet = { ...(values.sheet ?? row?.sheet ?? {}) };
      if (values[slot]) values.sheet[slot] = values[slot];
      else delete values.sheet[slot];
      delete values[slot];
    }
    if ('raca2_id' in values) {
      const { raca2_id: second, ...columns } = values;
      if (second && second === columns.race_id) return toast('Escolha uma segunda raça diferente da primeira.');
      delete values.raca2_id;
      values.sheet = { ...(values.sheet ?? row?.sheet ?? {}) };
      if (second) values.sheet.raca2_id = second;
      else delete values.sheet.raca2_id;
    }
    if ('local_tipo' in values) {
      values.sheet = { ...(values.sheet ?? row?.sheet ?? {}), local_tipo: values.local_tipo ?? '' };
      delete values.local_tipo;
    }
    if ('sistema' in values) {
      values.sheet = { ...(values.sheet ?? row?.sheet ?? {}), sistema: values.sistema, local_id: el.elements.local_id.value, familia_id: el.elements.familia_id.value };
      delete values.sistema;
    }
    if ('category' in values) values.category = values.category || null;
    const problem = 'clan_id' in values && values.clan_id !== row?.clan_id ? leaderProblem(row?.sheet, clanOf(values.clan_id)) : '';
    if (problem) return toast(problem);
    const save = el.querySelector('[data-save]');
    save.disabled = true;
    let sent;
    let sentAlt;
    try {
      const file = el.elements.image.files[0];
      if (file) values.image_path = sent = await upload(defaults.rpg_id, file);
      const other = morph && !morph.hidden && el.elements.alt_image.files[0];
      if (other) values.alt_image_path = sentAlt = await upload(defaults.rpg_id, other);
      // updated_at impede sobrescrever o que outra pessoa salvou enquanto a janela estava aberta.
      const query = row ? db.from(table).update(values).eq('id', row.id).eq('updated_at', row.updated_at)
        : db.from(table).insert({ ...defaults, ...values });
      const { data, error } = await query.select('id');
      if (error) throw new Error(error.code === '23505' ? saveError(error) : 'Não foi possível salvar. Tente de novo.');
      if (!data.length) throw new Error('Outra pessoa alterou isto. Copie seu texto, feche e abra de novo.');
      if (sent && row?.image_path) await removeImages([row.image_path]);
      if (sentAlt && row?.alt_image_path) await removeImages([row.alt_image_path]);
      await saved?.(data[0].id, el);
      dialog.close();
      done(data[0].id);
    } catch (err) {
      await removeImages([sent, sentAlt]);
      save.disabled = false;
      toast(err.message);
    }
  };
}
