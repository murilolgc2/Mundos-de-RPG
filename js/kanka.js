// Lê a exportação do Kanka e separa o que tem lugar no site do que fica de fora. Sem tela e sem banco.

// Pasta da exportação → aba do site. O resto é listado como deixado de fora.
import { ORIGIN_KINDS } from './lib.js';

export const KINDS = { characters: 'npcs', families: 'clas', organisations: 'afiliacoes', races: 'racas', creatures: 'bestiario', items: 'armas', journals: 'historias', abilities: 'habilidades', events: 'eventos', quests: 'missoes', locations: 'localizacao', maps: 'mapas', timelines: 'linhas' };
const OTHERS = { notes: 'Notas', calendars: 'Calendários', tags: 'Etiquetas', 
  conversations: 'Conversas', dice_rolls: 'Rolagens de dados', attribute_templates: 'Modelos de atributos', bookmarks: 'Atalhos', whiteboards: 'Quadros brancos' };
const METADATA = /(^|\/)(info|campaign)\.json$|(^|\/)(settings|gallery)\//;

// ---------- ZIP (a exportação do Kanka vem compactada) ----------
export function readZip(buffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Este arquivo .zip está incompleto ou não é um .zip.');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (count === 0xffff || at === 0xffffffff) throw new Error('Este .zip é grande demais. Extraia e envie os arquivos .json.');
  const files = new Map();
  for (let i = 0; i < count; i++) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const skip = view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    at += 46 + nameLength + skip;
    if (name.endsWith('/')) continue;
    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const bytes = new Uint8Array(buffer, start, size);
      if (method === 0) return bytes;
      if (method !== 8) throw new Error(`Compactação desconhecida em ${name}.`);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    });
  }
  return files;
}

// ---------- texto ----------
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e) => {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all;
  const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});
// O HTML do Kanka vira o texto simples do site ("## Título" e **destaque**).
export const htmlToText = (html) => decodeEntities(String(html ?? '')
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
  .replace(/\r?\n/g, ' ')
  .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, (_, t) => `\n## ${t.replace(/<[^>]*>/g, '')}\n`)
  .replace(/<(strong|b)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (_, _t, _a, t) => (t.replace(/<[^>]*>/g, '').trim() ? `**${t.replace(/<[^>]*>/g, '')}**` : ''))
  .replace(/<li[^>]*>/gi, '\n• ')
  .replace(/<\/(p|div|ul|ol|li|tr|blockquote)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, ''))
  .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();

// [character:12] ou [character:12|apelido] → menção do site, ou o nome quando o alvo não veio.
export const mentions = (text, idOf, nameOf) => String(text ?? '').replace(/\[[a-z_-]+:(\d+)((?:\|[^\]]*)?)\]/gi, (_, id, rest) => {
  const alias = rest.split('|').slice(1).find((p) => p && !/^(anchor|field):/.test(p));
  return idOf(Number(id)) ? `{#${idOf(Number(id))}}` : alias ?? nameOf(Number(id)) ?? '';
});

// ---------- plano de importação ----------
function guess(data) {
  if (data.eras || (data.elements && 'calendar_id' in data)) return 'timelines';
  if (data.markers || ('grid' in data && 'location_id' in data)) return 'maps';
  if (data.characterRaces || data.characterFamilies || data.organisationMemberships) return 'characters';
  if (data.pivotMembers) return 'families';
  if (data.members) return 'organisations';
  if (data.itemCreators || 'price' in data || 'weight' in data) return 'items';
  if ('charges' in data) return 'abilities';
  if ('author_id' in data && 'date' in data) return 'journals';
  return null;
}

const ROLE_WORDS = [
  [/^ex[- ]?(husband|marido|esposo)$/, 'ex_esposo'], [/^ex[- ]?(wife|esposa|mulher)$/, 'ex_esposa'],
  [/^(husband|marido|esposo)$/, 'esposo'], [/^(wife|esposa)$/, 'esposa'], [/^(lover|amante)$/, 'amante'],
  [/^(father|pai)( adotivo| adoptive)?$|^(adoptive|adopted) father$/, 'pai'], [/^(mother|mãe|mae)( adotiva)?$|^(adoptive|adopted) mother$/, 'mae'],
  [/^(son|filho)( adotivo)?$|^(adoptive|adopted) son$/, 'filho'], [/^(daughter|filha)( adotiva)?$|^(adoptive|adopted) daughter$/, 'filha'],
  [/^(grandfather|avô|vô)$/, 'avo'], [/^(grandmother|avó|vó)$/, 'avo_f'], [/^(great[- ]grandfather|bisavô)$/, 'bisavo'], [/^(great[- ]grandmother|bisavó)$/, 'bisavo_f'],
  [/^(great[- ]great[- ]grandfather|tataravô)$/, 'tataravo'], [/^(great[- ]great[- ]grandmother|tataravó)$/, 'tataravo_f'], [/^(uncle|tio)$/, 'tio'], [/^(aunt|tia)$/, 'tia'], [/^(cousin|primo)$/, 'primo'], [/^prima$/, 'prima'], [/^(brother|irmão|irmao)$/, 'irmao'], [/^(sister|irmã|irma)$/, 'irma'],
  [/^(creator|criador|criadora)$/, 'criador'], [/^(creation|criação|criacao)$/, 'criacao'],
];
export const familyRole = (text) => {
  const value = String(text ?? '').trim().toLowerCase();
  const role = ROLE_WORDS.find(([re]) => re.test(value))?.[1];
  return role ? { role, adopted: /adot|adopt/.test(value) } : null;
};

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const sex = (v) => (/^(m|male|masculino|homem|man)$/.test(fold(v)) ? 'm' : /^(f|female|feminino|mulher|woman)$/.test(fold(v)) ? 'f'
  : /^hermafrodit|^hermaphrodit/.test(fold(v)) ? 'h' : /^assexual|^asexual/.test(fold(v)) ? 'a' : '');
const itemType = (type) => (/armadura|armor|armour|escudo|shield|elmo|helm/.test(fold(type)) ? 'armadura'
  : /artefato|artifact|reliquia|relic|amuleto|amulet|anel|ring/.test(fold(type)) ? 'artefato' : 'arma');
const abilityType = (type) => (fold(type).startsWith('supor') ? 'Auxiliar' : ['Passivo', 'Auxiliar', 'Controle', 'Ataque', 'Transformação'].find((t) => fold(type).startsWith(fold(t).slice(0, 5))) ?? 'Passivo');

// ---------- datas e linha do tempo ----------
const BEFORE = /(^|[^a-z])(antes|before|pre|a\.? ?c\.?|b\.?c\.?(e\.?)?)([^a-z]|$)/;
const AFTER = /(^|[^a-z])(depois|apos|after|pos|d\.? ?c\.?|a\.?d\.?|c\.?e\.?)([^a-z]|$)/;
export const side = (text) => (BEFORE.test(fold(text)) ? 'antes' : AFTER.test(fold(text)) ? 'depois' : null);
// "120", "-35", "3/120", "12/03/120", "120-03-12", "Ano 40 AC". O que não for data devolve null.
export function parseDate(text) {
  let value = fold(text).replace(/^(ano|year)\s+/, '');
  const mark = /\s*(a\.? ?c\.?|d\.? ?c\.?|b\.?c\.?(e\.?)?|a\.?d\.?|c\.?e\.?)$/.exec(value);
  if (mark) value = value.slice(0, mark.index);
  const iso = /^(-?\d{1,7})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const slash = /^(?:(?:(\d{1,2})[/.])?(\d{1,2})[/.])?(-?\d{1,7})$/.exec(value);
  if (!iso && !slash) return null;
  const [dia, mes, ano] = iso ? [+iso[3], +iso[2], +iso[1]] : [+slash[1] || 0, +slash[2] || 0, +slash[3]];
  if (mes > 12) return null;
  const before = ano < 0 || (mark && side(mark[1]) === 'antes');
  return { ...(mes && dia ? { dia } : {}), ...(mes ? { mes } : {}), ano: before ? -Math.abs(ano) : ano };
}
const signed = (date, where) => (date && where === 'antes' ? { ...date, ano: -Math.abs(date.ano) } : date);
// "Antes da Grande Guerra" → "Grande Guerra".
const happening = (name) => /^(?:antes|depois|ap[oó]s|before|after)\s+(?:d[aeo]s?\s+|the\s+)?(.{2,})$/i.exec(String(name ?? '').trim())?.[1];

// Todas as linhas do tempo do Kanka viram uma só: primeiro o que é "antes", depois o resto.
function merge(timelines, byEntity, names, skip) {
  const rank = { antes: 0, null: 1, depois: 2 };
  const groups = timelines.map((t) => ({ ...t, where: side(t.data.name) })).sort((a, b) => rank[a.where] - rank[b.where]);
  const sequence = [];
  const events = [];
  let mark = '';
  for (const { data, where } of groups) {
    mark ||= happening(data.name) ?? '';
    const eras = [...(data.eras ?? [])].sort((a, b) => (Number(a.start_year) || 0) - (Number(b.start_year) || 0));
    for (const era of eras) mark ||= happening(era.name) ?? '';
    const eraAt = (e) => { const i = eras.findIndex((x) => x.id === e.era_id); return i < 0 ? eras.length : i; };
    const elements = [...(data.elements ?? [])].sort((a, b) => eraAt(a) - eraAt(b) || (a.position ?? 0) - (b.position ?? 0));
    for (const element of elements) {
      const era = eras[eraAt(element)];
      const half = side(`${era?.name ?? ''} / ${era?.abbreviation ?? ''}`) ?? where;
      const linked = element.entity_id ? byEntity(element.entity_id) : null;
      let item = linked?.folder === 'events' ? linked : null;
      const date = signed(parseDate(element.date), half) ?? item?.sheet.data ?? null;
      if (!item) {
        const name = String(element.name || names.get(element.entity_id) || '').trim();
        if (!name) { skip('Itens de linha do tempo sem nome'); continue; }
        // A ficha citada vira menção, para o evento aparecer também nela.
        const text = [htmlToText(element.entry), linked ? `[entity:${element.entity_id}]` : ''].filter(Boolean).join('\n\n');
        item = { key: `t${data.id}-${element.id}`, folder: 'events', kind: 'eventos', data: element, entity: {}, entityId: null, name: name.slice(0, 80), text,
          hidden: !!data.entity?.is_private || (element.visibility_id != null && Number(element.visibility_id) !== 1), sheet: {}, links: {}, images: [] };
        events.push(item);
      }
      if (element.date && !date) item.text += `\n\nData no Kanka: ${element.date}`;
      if (date) item.sheet.data = date;
      if (!sequence.some((s) => s.item === item)) sequence.push({ item, where: half });
    }
  }
  // Sem data: fica depois do anterior da mesma parte; o primeiro, antes do próximo com data ou junto do marco.
  sequence.forEach(({ item, where }, i) => {
    if (item.sheet.data) return;
    const same = (s) => (s.where ?? 'depois') === (where ?? 'depois');
    const previous = sequence.slice(0, i).reverse().find(same);
    const next = sequence.slice(i + 1).find((s) => same(s) && s.item.sheet.data);
    item.links.when = previous ? { quando: 'depois', key: previous.item.key } : next ? { quando: 'antes', key: next.item.key } : { quando: where ?? 'depois', key: null };
  });
  const before = sequence.some((s) => s.where === 'antes' || s.item.sheet.data?.ano < 0);
  return { events, calendar: before ? { marco: mark } : null };
}

// No Kanka a latitude cresce de baixo para cima e a longitude da esquerda para a direita, em pixels do mapa.
export function pinPosition(latitude, longitude, width, height) {
  const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)) * 1000) / 1000;
  return { x: clamp((Number(longitude) / width) * 100), y: clamp((1 - Number(latitude) / height) * 100) };
}

// files: [{ path, data }]. options: { characters: 'npcs' | 'personagens', loose: pasta escolhida para arquivos soltos }
export function plan(files, { characters = 'npcs', loose = '' } = {}) {
  const skipped = {};
  const skip = (label, n = 1) => { if (n > 0) skipped[label] = (skipped[label] ?? 0) + n; };
  const byFolder = Object.fromEntries(Object.keys(KINDS).map((k) => [k, []]));
  for (const { path, data } of files) {
    if (METADATA.test(path)) continue;
    const parts = path.split('/');
    const folder = parts.length > 1 ? parts[parts.length - 2] : '';
    if (OTHERS[folder]) { skip(OTHERS[folder]); continue; }
    const type = KINDS[folder] ? folder : data && (guess(data) ?? loose);
    if (!byFolder[type] || !data?.name) { skip(folder ? `Módulo “${folder}”` : 'Arquivos que não reconheci'); continue; }
    byFolder[type].push(data);
  }

  const items = [];
  const names = new Map(); // id da entidade no Kanka → nome
  const ofModel = {}; // "pasta:id" → chave do item
  for (const [folder, list] of Object.entries(byFolder)) {
    list.forEach((data, i) => {
      const entity = data.entity ?? {};
      const key = entity.id ? `e${entity.id}` : `${folder}${data.id ?? i}`;
      ofModel[`${folder}:${data.id}`] = key;
      const name = String(data.name).trim();
      if (entity.id) names.set(entity.id, name);
      const kind = folder === 'characters' && (characters === 'personagens' || /jogador|player|^pc$/.test(fold(entity.type))) ? 'personagens' : KINDS[folder];
      items.push({ key, folder, kind, data, entity, entityId: entity.id ?? null, name: name.slice(0, 80), text: htmlToText(entity.entry ?? data.entry),
        hidden: !!(entity.is_private ?? data.is_private), sheet: {}, links: {},
        images: [entity.image_path, entity.image_uuid && `gallery/${entity.image_uuid}.`].filter(Boolean) });
      if (name.length > 80) skip('Nomes cortados em 80 letras');
    });
  }
  const byKey = new Map(items.map((i) => [i.key, i]));
  const model = (folder, id) => byKey.get(ofModel[`${folder}:${id}`]);
  const byEntity = (id) => byKey.get(`e${id}`);
  const relations = [];

  for (const item of items) {
    const { data, entity, sheet, links } = item;
    skip('Postagens extras dentro de fichas', entity.posts?.length ?? 0);
    skip('Atributos de fichas', entity.entityAttributes?.length ?? 0);
    skip('Locais ligados a fichas', entity.entityLocations?.length ?? 0);
    if (item.folder !== 'events') skip('Lembretes de calendário', entity.reminders?.length ?? 0);
    skip('Arquivos e links anexados', entity.assets?.length ?? 0);

    if (item.folder === 'characters') {
      for (const t of data.characterTraits ?? []) item.text += `\n\n## ${t.name}\n${htmlToText(t.entry)}`;
      const list = (rows, key, folder) => (rows ?? []).map((r) => model(folder, r[key])?.key).filter(Boolean);
      const races = list(data.characterRaces, 'race_id', 'races');
      const clans = list(data.characterFamilies, 'family_id', 'families');
      const orgs = (data.organisationMemberships ?? []).filter((m) => model('organisations', m.organisation_id));
      [links.race, links.race2] = races;
      [links.clan] = clans;
      if (clans.length > 1) links.clans = clans.slice(1);
      if (orgs.length) { links.afil = model('organisations', orgs[0].organisation_id).key; if (orgs[0].role) sheet.afil_cargo = String(orgs[0].role).slice(0, 80); }
      if (orgs.length > 1) links.afils = orgs.slice(1).map((m) => ({ key: model('organisations', m.organisation_id).key, cargo: String(m.role ?? '').slice(0, 80) }));
      skip('Raças além da segunda', races.length - 2);
      if (data.title) sheet.titulo = String(data.title).slice(0, 80);
      const age = String(data.age ?? '').trim();
      if (/^\d{1,7}$/.test(age)) sheet.idade = age; else if (age) skip('Idades que não são um número');
      if (data.sex) { if (sex(data.sex)) sheet.sexo = sex(data.sex); else skip('Sexos sem opção no site'); }
      // Números fixos do Kanka: 1 vivo, 2 desaparecido, 3 morto.
      const state = data.is_dead ? 'morto' : { 1: 'vivo', 2: 'desconhecido', 3: 'morto' }[entity.status_id];
      if (state) sheet.estado = state;
    }
    if (item.folder === 'races') {
      const parent = (entity.parent_id && byEntity(entity.parent_id)) || (data.race_id && model('races', data.race_id));
      if (parent?.folder === 'races' && parent !== item) links.origin = parent.key;
    } else if (item.folder === 'locations') {
      const outer = (entity.parent_id && byEntity(entity.parent_id)) || (data.location_id && model('locations', data.location_id));
      if (outer?.folder === 'locations' && outer !== item) links.inside = outer.key;
    } else if (entity.parent_id) skip('Hierarquias (item dentro de outro)');
    if (item.folder === 'events') {
      const reminder = (entity.reminders ?? []).find((r) => r.year != null);
      const date = reminder ? { ...(reminder.month >= 1 && reminder.month <= 12 ? { mes: reminder.month, ...(reminder.day ? { dia: reminder.day } : {}) } : {}), ano: Number(reminder.year) } : parseDate(data.date);
      if (date) sheet.data = date; else if (data.date) item.text += `\n\nData no Kanka: ${data.date}`;
    }
    if (item.folder === 'items') item.itemType = itemType(entity.type);
    if (item.folder === 'families') item.clanType = 'familia';
    if (item.folder === 'abilities') item.abilityType = abilityType(entity.type);
  }

  // Inventário: os equipamentos importados vão para os quadros da ficha; o que sobra, para a mochila.
  const owners = new Map(); // habilidade → quem a tem
  for (const item of items) {
    const bag = [];
    for (const row of item.entity.inventories ?? []) {
      const gear = model('items', row.item_id);
      if (!['npcs', 'personagens'].includes(item.kind) || !gear) { skip('Itens de inventário sem correspondência'); continue; }
      const slot = { arma: ['arma'], armadura: ['armadura', 'armadura2'], artefato: ['artefato', 'artefato2'] }[gear.itemType].find((s) => !item.links[s]);
      if (slot) item.links[slot] = gear.key; else bag.push(gear.name);
    }
    if (bag.length) item.sheet.mochila = bag.join('\n').slice(0, 4000);
    for (const row of item.entity.abilities ?? []) {
      const ability = model('abilities', row.ability_id);
      if (ability) owners.set(ability, [...(owners.get(ability) ?? []), item]);
    }
    for (const r of item.entity.relationships ?? []) {
      const other = byEntity(r.target_id);
      const family = familyRole(r.relation);
      const kinds = ['criador', 'criacao'].includes(family?.role) ? ['npcs', 'personagens', 'racas', 'bestiario'] : ['npcs', 'personagens'];
      const people = [item, other].every((p) => kinds.includes(p?.kind));
      if (family && people && other !== item) relations.push({ from: item.key, to: other.key, ...family });
      else skip('Ligações que não são parentesco ou apontam para fora');
    }
  }
  // Uma habilidade de um só dono fica nele; a de vários é marcada na ficha de cada personagem.
  for (const [ability, list] of owners) {
    const source = list.length === 1 && ORIGIN_KINDS.includes(list[0].kind);
    if (source) ability.links.owner = list[0].key;
    else for (const person of list) {
      // Criatura, afiliação e outros não são origem: a habilidade fica marcada na ficha deles.
      if (person.kind === 'personagens' || !ORIGIN_KINDS.includes(person.kind)) (person.links.abilities ??= []).push(ability.key);
      else skip('Habilidades repetidas em fichas que não são de personagem');
    }
  }
  // Cada mapa vai para o seu local. Sem local, com um segundo mapa ou privado num local visível, vira um local próprio.
  const kept = items.filter((item) => {
    if (item.folder !== 'maps') return true;
    const { data } = item;
    const markers = data.is_real ? [] : (data.markers ?? []).filter((m) => m.latitude != null && m.longitude != null);
    skip('Pins de mapas do mundo real', data.is_real ? (data.markers ?? []).length : 0);
    skip('Camadas e grupos de mapa', (data.layers?.length ?? 0) + (data.groups?.length ?? 0));
    const chart = { images: item.images, width: Number(data.width) || 0, height: Number(data.height) || 0,
      pins: markers.map((m) => {
        const to = m.entity_id ? byEntity(m.entity_id) : null;
        if (m.entity_id && !to) skip('Ligações de pins que apontam para fora');
        const text = [String(m.name ?? '').trim() || names.get(m.entity_id), htmlToText(m.entry)].filter(Boolean).join('\n');
        return { latitude: Number(m.latitude), longitude: Number(m.longitude), text, hidden: m.visibility_id != null && Number(m.visibility_id) !== 1, to: to?.key };
      }) };
    const place = data.location_id ? model('locations', data.location_id) : null;
    if (place && !place.map && (!item.hidden || place.hidden)) { place.map = chart; return false; }
    Object.assign(item, { kind: 'localizacao', map: chart });
    if (place) item.links.inside = place.key;
    return true;
  });
  const { events, calendar } = merge(kept.filter((i) => i.folder === 'timelines'), byEntity, names, skip);
  return { items: [...kept.filter((i) => i.folder !== 'timelines'), ...events], relations, skipped, names, calendar };
}
