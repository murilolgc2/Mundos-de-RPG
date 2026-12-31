export const SECTIONS = [
  { group: 'Mundo', items: [['personagens', 'Personagens', '♟'], ['npcs', 'NPCs', '☺'], ['racas', 'Raças', '❖'], ['clas', 'Clãs e Famílias', '⚜'], ['reinos', 'Reinos', '👑'], ['afiliacoes', 'Afiliações', '🤝'], ['bestiario', 'Bestiário', '🐾'], ['localizacao', 'Localizações', '🗺'], ['economia', 'Economia', '🪙'], ['idiomas', 'Idiomas', '🔤']] },
  { group: 'Poderes', items: [['aprendidas', 'Habilidades aprendidas', '★'], ['geneticas', 'Habilidade Genética', '🧬'], ['dadivas', 'Bênçãos', '✧'], ['maldicoes', 'Maldições', '☠'], ['armas', 'Equipamentos', '⚔']] },
  { group: 'Tempo', items: [['historias', 'História', '📖'], ['eventos', 'Eventos', '🎇'], ['missoes', 'Missões', '🎯'], ['linha-do-tempo', 'Linha do tempo', '⏳']] },
];
// Fichas que não têm aba própria no menu: ficam dentro de “Habilidades aprendidas”.
export const HIDDEN = [['magia', 'Arcanos', '✦'], ['artes-marciais', 'Artes marciais', '✊'], ['profissoes', 'Profissões', '⚒'], ['habilidades', 'Habilidades', '★']];
export const LEARNED = ['magia', 'artes-marciais', 'profissoes'];
export const findSection = (slug) => [...SECTIONS.flatMap((g) => g.items), ...HIDDEN].find((i) => i[0] === slug);
// Escolher a aba das aprendidas leva junto os elementos, as artes e as profissões.
export const expandTabs = (tabs) => (tabs.includes('aprendidas') ? [...new Set([...tabs, ...LEARNED])] : tabs);
// Em que aba aparece uma habilidade que não tem ficha de origem.
export const tabOf = (a) => ({ genetica: 'geneticas', dadivas: 'dadivas', maldicoes: 'maldicoes' })[a.category] ?? 'aprendidas';

export function parseRoute(hash) {
  const [, a, b, c, d] = (hash || '').split('/');
  if (a === 'novidades') return { view: 'news' };
  if (a === 'rpg' && b) {
    // Endereços de abas que deixaram de existir.
    const slug = ['habilidades', 'combate-armado'].includes(c) ? 'aprendidas' : c;
    const section = ['participantes', 'importar', 'exportar'].includes(slug) || findSection(slug) ? slug : 'painel';
    return { view: 'rpg', id: b, section, ...(d && section !== 'painel' ? { item: d } : {}) };
  }
  if (a === 'convite' && b) return { view: 'invite', code: b };
  return { view: 'home' };
}
export const inviteLink = (loc, code) => `${loc.origin}${loc.pathname}#/convite/${code}`;
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

export const THEMES = [['noite', 'Noite'], ['floresta', 'Floresta'], ['vinho', 'Vinho'], ['ouro', 'Ouro'], ['abismo', 'Abismo']];
const DEFAULT_DISPLAYS = [
  { title: 'Personagens', source: 'personagens', theme: 'noite' },
  { title: 'Raças', source: 'racas', theme: 'floresta' },
  { title: 'Bestiário', source: 'bestiario', theme: 'vinho' },
  { title: 'Descobertas', source: 'todos', theme: 'ouro' },
];
// O que vem do banco é conferido antes de virar tela.
export function readDisplays(saved) {
  const sources = ['todos', ...[...SECTIONS.flatMap((g) => g.items), ...HIDDEN].map((i) => i[0]).filter((s) => s !== 'linha-do-tempo')];
  const list = (Array.isArray(saved) ? saved : []).filter((d) => d && sources.includes(d.source)).slice(0, 12)
    .map((d) => ({ title: String(d.title ?? '').slice(0, 40), source: d.source, theme: THEMES.some((t) => t[0] === d.theme) ? d.theme : 'noite' }));
  return list.length ? list : DEFAULT_DISPLAYS;
}

// Texto com títulos ("## Título") e destaques ("**Nome:**"), como nas páginas de livro de RPG.
// Imagem no meio do texto: <img:mundo/arquivo>.
const INLINE = /<img:([\w-]+\/[\w-]+\.(?:webp|png|gif|jpe?g))>/g;
export const inlinePaths = (text) => [...new Set([...String(text ?? '').matchAll(INLINE)].map((m) => m[1]))];
export const stripImages = (text) => String(text ?? '').replace(INLINE, '');
// Troca os caminhos das imagens do texto, quando ele vai para outro mundo.
export const moveImages = (text, moved) => String(text ?? '').replace(INLINE, (all, path) => moved.has(path) ? `<img:${moved.get(path)}>` : all);
// Título: "# Título #" (ou a linha começando com "## ").
const heading = (line) => line.match(/^#{1,2}\s*(.*?[^#\s])\s*#{1,2}$/)?.[1] ?? line.match(/^##\s+(.+)$/)?.[1];
export function rich(text) {
  return String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const bold = (s) => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong><em>$1</em></strong>');
    const title = heading(line);
    return title ? `<h2>${bold(title)}</h2>` : `<p>${bold(line)}</p>`;
  }).join('');
}

// Quadros em volta do personagem: chave, rótulo, lado preferido e nome do segundo campo.
export const SHEET_CARDS = [
  ['raca', 'Raça', 'L'], ['prof', 'Profissão', 'L'], ['classe', 'Classe', 'L'], ['afil', 'Afiliação', 'L', 'cargo', 'Cargo'], ['arma', 'Arma', 'L'], ['pet', 'Pet', 'L'],
  ['raca2', 'Raça (híbrido)', 'R'], ['bencao', 'Bênção', 'R'], ['maldicao', 'Maldição', 'R'], ['origem', 'Origem', 'R'], ['cla', 'Clã', 'R'], ['armadura', 'Armadura', 'R'], ['armadura2', 'Armadura 2', 'R'], ['artefato', 'Artefato', 'R'], ['artefato2', 'Artefato 2', 'R'],
];
// Primeira estrofe: do começo até a primeira linha em branco ou o próximo título.
export const excerpt = (text) => {
  const stanza = [];
  for (const line of stripImages(text).split('\n').map((l) => l.trim())) {
    if (line && !heading(line)) stanza.push(line.replace(/\*\*/g, ''));
    else if (stanza.length) break;
  }
  return stanza.join('\n');
};
// Texto longo termina numa vírgula ou num ponto; na vírgula, seguem as reticências.
export function summary(text, max = 180) {
  const full = String(text ?? '').trim();
  if (full.length <= max) return full;
  const stops = [...full.matchAll(/[.,](?=\s|$)/g)].map((m) => m.index);
  const at = stops.filter((i) => i < max).pop() ?? stops[0];
  if (at === undefined || at >= max * 2) return `${full.slice(0, max).replace(/\s+\S*$/, '')}....`;
  return full[at] === '.' ? full.slice(0, at + 1) : `${full.slice(0, at)}....`;
}
export const ITEM_TYPES = [['arma', 'Arma'], ['armadura', 'Armadura'], ['artefato', 'Artefato'], ['item', 'Item']];
export const itemType = (entry) => entry.item_type || 'arma';
export const CLAN_TYPES = [['cla', 'Clã'], ['familia', 'Família']];
export const clanType = (entry) => entry.clan_type || 'cla';
export const PLACE_TYPES = [['continente', 'Continente'], ['pais', 'País'], ['regiao', 'Região'], ['reino', 'Reino'], ['acampamento', 'Acampamento'], ['vilarejo', 'Vilarejo']];
// Os superiores de um local, do maior para o mais próximo. Superior oculto ou apagado não conta.
export function placePath(place, places) {
  const seen = new Set([place.id]);
  const path = [];
  let at = places.find((p) => p.id === place.sheet?.dentro_id);
  while (at && !seen.has(at.id)) {
    seen.add(at.id);
    path.unshift(at);
    at = places.find((p) => p.id === at.sheet?.dentro_id);
  }
  return path;
}
// Locais em árvore: [{ place, children }].
export function placeTree(places) {
  const seen = new Set();
  const build = (place) => {
    seen.add(place.id);
    return { place, children: places.filter((p) => p.sheet?.dentro_id === place.id && !seen.has(p.id)).map(build) };
  };
  const roots = places.filter((p) => !places.some((o) => o.id === p.sheet?.dentro_id)).map(build);
  // Quem sobrou está numa volta: o primeiro dela vira o topo.
  for (const p of places) if (!seen.has(p.id)) roots.push(build(p));
  return roots;
}
// Sistemas de governo de um reino e os cargos de cada um: [chave, masculino, feminino, vários].
export const GOVERNMENTS = [['monarquia', 'Monarquia'], ['republica', 'República'], ['parlamentarismo', 'Parlamentarismo'], ['imperialismo', 'Imperialismo']];
const OFFICES = {
  monarquia: [['monarca', 'Rei', 'Rainha'], ['consorte', 'Rei consorte', 'Rainha consorte'], ['herdeiro', 'Príncipe herdeiro', 'Princesa herdeira'], ['principe', 'Príncipe', 'Princesa', true],
    ['regente', 'Regente', 'Regente'], ['chanceler', 'Conselheiro-mor', 'Conselheira-mor'], ['conselheiro', 'Conselheiro do reino', 'Conselheira do reino', true], ['duque', 'Duque', 'Duquesa', true],
    ['marques', 'Marquês', 'Marquesa', true], ['conde', 'Conde', 'Condessa', true], ['visconde', 'Visconde', 'Viscondessa', true], ['barao', 'Barão', 'Baronesa', true], ['general', 'General', 'General', true]],
  republica: [['presidente', 'Presidente', 'Presidenta'], ['vice', 'Vice-presidente', 'Vice-presidenta'], ['ministro', 'Ministro', 'Ministra', true], ['senador', 'Senador', 'Senadora', true],
    ['deputado', 'Deputado', 'Deputada', true], ['juiz', 'Juiz da Suprema Corte', 'Juíza da Suprema Corte', true], ['governador', 'Governador', 'Governadora', true]],
  parlamentarismo: [['chefe_estado', 'Chefe de Estado', 'Chefe de Estado'], ['premier', 'Primeiro-ministro', 'Primeira-ministra'], ['vice_premier', 'Vice-primeiro-ministro', 'Vice-primeira-ministra'],
    ['ministro', 'Ministro', 'Ministra', true], ['presidente_parlamento', 'Presidente do Parlamento', 'Presidenta do Parlamento'], ['parlamentar', 'Parlamentar', 'Parlamentar', true], ['oposicao', 'Líder da oposição', 'Líder da oposição']],
  imperialismo: [['imperador', 'Imperador', 'Imperatriz'], ['consorte', 'Imperador consorte', 'Imperatriz consorte'], ['herdeiro', 'Príncipe herdeiro imperial', 'Princesa herdeira imperial'], ['regente', 'Regente', 'Regente'],
    ['vice_rei', 'Vice-rei', 'Vice-rainha', true], ['governador', 'Governador de província', 'Governadora de província', true], ['senador', 'Senador imperial', 'Senadora imperial', true], ['general', 'General', 'General', true]],
};
export const officesFor = (system) => OFFICES[system] ?? [];
// Os cargos que a pessoa ocupa, só os que existem no sistema atual de cada reino.
export const officesHeld = (person, kingdoms) => kingdoms.flatMap((kingdom) => officesFor(kingdom.sheet?.sistema)
  .filter(([key]) => kingdom.sheet?.cargos?.[key]?.includes(person.id))
  .map(([, m, f]) => ({ kingdom, label: person.sheet?.sexo === 'f' ? f : m })));
// A origem do personagem: o local escolhido ou o cadastrado com o mesmo nome do que foi escrito.
export function originPlace(entry, byId) {
  if (entry.sheet?.origem_id) return entry.sheet.origem_id;
  const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const written = fold(entry.sheet?.origem_nome);
  return written ? Object.values(byId).find((e) => e.kind === 'localizacao' && fold(e.name) === written)?.id : undefined;
}
// Seções em que cada ficha tem um tipo: coluna (nos locais, um campo da ficha), opções e valor atual.
export const TYPED = { armas: ['item_type', ITEM_TYPES, itemType], clas: ['clan_type', CLAN_TYPES, clanType],
  localizacao: ['local_tipo', PLACE_TYPES, (e) => e.sheet?.local_tipo ?? ''],
  reinos: ['sistema', GOVERNMENTS, (e) => e.sheet?.sistema ?? ''] };
// born são os clãs herdados dos pais: calculados na tela, nunca gravados.
// Uma pessoa pode ter vários clãs e famílias (o primeiro é a coluna clan_id) e várias afiliações.
export const clanIds = (entry) => [...new Set([entry.clan_id, ...(entry.sheet?.clas ?? []), ...(entry.born ?? [])].filter(Boolean))];
// Vários pets: o primeiro fica em pet_id, os demais na lista.
export const petIds = (entry) => [...new Set([entry.sheet?.pet_id, ...(entry.sheet?.pets ?? [])].filter(Boolean))];
export const affiliations = (entry) => [{ id: entry.sheet?.afil_id, cargo: entry.sheet?.afil_cargo }, ...(entry.sheet?.afils ?? [])]
  .filter((a, i, all) => a.id && all.findIndex((b) => b.id === a.id) === i);
// Clã que vai antes do nome e família que vai depois: a escolhida ou, sem escolha, a primeira.
export function nameParts(entry, byId) {
  const list = clanIds(entry).map((id) => byId[id]).filter(Boolean);
  const pick = (type, chosen) => list.find((c) => clanType(c) === type && c.id === chosen) ?? list.find((c) => clanType(c) === type);
  return { clan: pick('cla', entry.sheet?.nome_cla), family: pick('familia', entry.sheet?.nome_familia) };
}

export function sheetCards(entry, byId) {
  const data = entry.sheet ?? {};
  const links = { bencao: data.bencao_id, maldicao: data.maldicao_id, origem: originPlace(entry, byId), prof: data.prof_id, raca: entry.race_id, raca2: data.raca2_id, cla: entry.clan_id, arma: data.arma_id, pet: data.pet_id, afil: data.afil_id,
    armadura: data.armadura_id, armadura2: data.armadura2_id, artefato: data.artefato_id, artefato2: data.artefato2_id };
  const get = (key) => String(data[key] ?? '').trim();
  const clanLabel = (link) => clanType(link) === 'familia' ? 'Família' : 'Clã';
  const cards = SHEET_CARDS.map(([key, label, side, second = 'desc']) => {
    let link = byId[links[key]];
    // Quem tem cadastro próprio vem só de lá; os demais são o que foi escrito na ficha.
    // A afiliação tem cadastro, mas o cargo é da ficha; o que foi digitado antes continua valendo.
    const typed = !(key in links) || (key === 'afil' && !data.afil_id) || (key === 'prof' && !data.prof_id) || (key === 'origem' && !links.origem);
    let name = typed ? get(`${key}_nome`) : link?.name ?? '';
    const role = key === 'afil' && !typed && get('afil_cargo');
    // Na origem, o que foi escrito sobre o personagem vale mais que o resumo do local.
    const own = key === 'origem' && get('origem_desc');
    const text = role ? `Cargo: ${role}` : own ? summary(excerpt(own)) : summary(excerpt(typed ? get(`${key}_${second}`) : link?.description));
    // Sub-raça: o quadro leva o nome da raça principal, com a sub-raça como subtítulo.
    let sub;
    const parent = key.startsWith('raca') && link?.sheet?.origem_tipo === 'subdivisao' && byId[link.sheet.origem_id];
    if (parent) { sub = link; link = parent; name = parent.name; }
    return { key, label: key === 'cla' && link ? clanLabel(link) : label, side, name, text, ...(link ? { link } : {}), ...(sub ? { sub } : {}) };
  });
  const after = (key, more) => { if (more.length) cards.splice(cards.findIndex((c) => c.key === key) + 1, 0, ...more); };
  after('cla', clanIds(entry).filter((id) => id !== entry.clan_id && byId[id]).map((id) => byId[id])
    .map((link) => ({ key: 'cla', label: clanLabel(link), side: 'R', name: link.name, text: summary(excerpt(link.description)), link })));
  after('pet', petIds(entry).filter((id) => id !== data.pet_id && byId[id]).map((id) => byId[id])
    .map((link) => ({ key: 'pet', label: 'Pet', side: 'L', name: link.name, text: summary(excerpt(link.description)), link })));
  after('afil', affiliations(entry).filter((a) => a.id !== data.afil_id && byId[a.id])
    .map((a) => ({ key: 'afil', label: 'Afiliação', side: 'L', name: byId[a.id].name, text: a.cargo ? `Cargo: ${a.cargo}` : summary(excerpt(byId[a.id].description)), link: byId[a.id] })));
  return cards.filter((c) => c.name || c.text);
}

// Cor predominante de um ícone (pixels RGBA). Cores vivas pesam mais que branco, preto e cinza.
export function dominantColor(pixels) {
  const buckets = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    if (a < 128) continue;
    const key = `${r >> 6}${g >> 6}${b >> 6}`;
    const weight = 0.05 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    const sum = buckets.get(key) ?? [0, 0, 0, 0, 0];
    buckets.set(key, [sum[0] + weight, sum[1] + r * weight, sum[2] + g * weight, sum[3] + b * weight, 0]);
  }
  const best = [...buckets.values()].sort((a, b) => b[0] - a[0])[0];
  return best ? `rgb(${best.slice(1, 4).map((v) => Math.round(v / best[0])).join(', ')})` : '';
}
// Respeita o lado preferido e passa quadros para o outro até a diferença ser de no máximo um.
export function balance(cards) {
  const left = cards.filter((c) => c.side === 'L');
  const right = cards.filter((c) => c.side === 'R');
  while (left.length - right.length > 1) right.push(left.pop());
  while (right.length - left.length > 1) left.push(right.pop());
  return [left, right];
}

const ORIGINS = [['racas', 'Raça'], ['clas', 'Clã'], ['magia', 'Elemento'], ['artes-marciais', 'Treino'], ['profissoes', 'Profissão'], ['dadivas', 'Bênção'], ['maldicoes', 'Maldição'],
  ['reinos', 'Reino'], ['armas', 'Equipamento'], ['combate-armado', 'Combate armado'], ['bestiario', 'Criatura'], ['personagens', 'Personagem'], ['npcs', 'NPC'], ['afiliacoes', 'Afiliação'], ['historias', 'Livro'], ['eventos', 'Evento'], ['missoes', 'Missão'], ['localizacao', 'Localização']];
export const ABILITY_TYPES = ['Passivo', 'Auxiliar', 'Controle', 'Ataque', 'Transformação'];
// O que a habilidade é: aprendida (mágica, física ou de profissão), genética, bênção ou maldição.
export const ABILITY_CATEGORIES = [['magia', 'Feitiço'], ['artes-marciais', 'Aprendida física'], ['profissoes', 'De profissão'], ['genetica', 'Genética'], ['dadivas', 'Bênção'], ['maldicoes', 'Maldição']];
// Etiqueta, e de que categoria ela é. Estilo de luta pode ter técnicas dentro.
export const TAGS = [['tecnica', 'Técnica', 'artes-marciais'], ['estilo', 'Estilo de luta', 'artes-marciais']];
export const holds = (a) => a.tag === 'estilo';
// Só estas fichas podem ser origem de uma habilidade.
export const ORIGIN_KINDS = ['racas', 'magia', 'artes-marciais', 'profissoes', 'dadivas', 'maldicoes', 'clas', 'personagens', 'npcs', 'armas'];
// Fichas de poder. O que nasce nelas ganha a categoria sozinho; bênçãos e maldições têm uma superior.
export const POWERS = {
  magia: { top: 'Elemento', sub: 'Subelemento', subs: 'Elementos dentro dele', one: 'feitiço' },
  'artes-marciais': { top: 'Arte marcial', one: 'habilidade' },
  profissoes: { top: 'Profissão', one: 'habilidade' },
  dadivas: { top: 'Bênção superior', sub: 'Bênção', subs: 'Bênçãos dela', one: 'bênção' },
  maldicoes: { top: 'Maldição superior', sub: 'Maldição', subs: 'Maldições dela', one: 'maldição' },
};
// Graus de complexidade de um elemento.
export const GRADES = Array.from({ length: 10 }, (_, i) => String(i + 1));
// O Primordial fica no centro da runa: não entra nas órbitas e o que nasce dele serve a todos.
export const isPrimordial = (e) => e?.kind === 'magia' && e.sheet?.primordial === '1';
// Elementos na runa: um pode estar dentro de outro.
export function elementTree(entries) {
  const elements = entries.filter((e) => e.kind === 'magia' && !isPrimordial(e));
  const ids = new Set(elements.map((e) => e.id));
  const nodes = elements.map((e) => ({ id: e.id, name: e.name, entry: e, row: e, up: ids.has(e.sheet?.origem_id) ? e.sheet.origem_id : null }));
  const seen = new Set();
  const build = (node) => { seen.add(node.id); return { ...node, moons: nodes.filter((n) => n.up === node.id && !seen.has(n.id)).map(build) }; };
  return nodes.filter((n) => !n.up).map(build);
}
// Cada habilidade logo abaixo daquela em que está, com a profundidade.
export function abilityTree(list) {
  const ids = new Set(list.map((a) => a.id));
  const out = [];
  const seen = new Set();
  const add = (a, depth) => {
    if (seen.has(a.id)) return;
    seen.add(a.id);
    out.push({ ...a, depth });
    for (const child of list.filter((c) => c.parent_id === a.id)) add(child, depth + 1);
  };
  for (const a of list) if (!ids.has(a.parent_id)) add(a, 0);
  for (const a of list) add(a, 0);
  return out;
}
// Profissões que a pessoa tem: as escolhidas e a escrita na ficha com o mesmo nome de uma cadastrada.
export function professionIds(entry, entries) {
  const written = String(entry.sheet?.prof_nome ?? '').trim().toLowerCase();
  const named = !entry.sheet?.prof_id && written ? entries.find((e) => e.kind === 'profissoes' && e.name.toLowerCase() === written)?.id : null;
  return [...new Set([entry.sheet?.prof_id, ...(entry.sheet?.profissoes ?? []), named].filter(Boolean))];
}
export const originLabel = (kind, entry) => {
  const typed = entry && TYPED[kind];
  return (typed ? typed[1].find((t) => t[0] === typed[2](entry)) : ORIGINS.find((o) => o[0] === kind))?.[1] ?? (typed && kind === 'localizacao' ? 'Sem divisão' : typed && kind === 'reinos' ? 'Sem sistema' : 'Sem origem');
};
export function groupAbilities(abilities, entries) {
  const groups = new Map();
  for (const ability of abilities) {
    const entry = entries.find((e) => e.id === ability.entry_id);
    const key = entry?.id ?? (ability.category === 'genetica' ? 'genetica' : '');
    if (!groups.has(key)) groups.set(key, { kind: entry?.kind, label: key === 'genetica' ? 'Genética' : originLabel(entry?.kind, entry), entry, list: [] });
    groups.get(key).list.push(ability);
  }
  const rank = (g) => { const i = ORIGINS.findIndex((o) => o[0] === g.kind); return i < 0 ? ORIGINS.length : i; };
  return [...groups.values()].sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label) || (a.entry?.name ?? '').localeCompare(b.entry?.name ?? ''));
}
