// Habilidades aprendidas: a runa dos elementos, os blocos das artes marciais e as profissões.
import { escapeHtml as esc, tabOf, elementTree, isPrimordial } from './lib.js';

const BRANCHES = [['arcanos', 'Arcanos'], ['magia', 'Feitiços'], ['artes-marciais', 'Físicas'], ['profissoes', 'Profissão'], ['classificar', 'A classificar']];
const ICONS = [[/fogo|chama|lava|magma/i, '🔥'], [/[áa]gua|mar|oceano/i, '💧'], [/vento|\bar\b|tempestade/i, '🌪'], [/terra|pedra|areia|rocha/i, '⛰'], [/raio|trov|el[ée]tric/i, '⚡'],
  [/gelo|neve|frio/i, '❄'], [/luz|sol|sagrad/i, '☀'], [/trevas|sombra|escurid/i, '🌑'], [/natureza|planta|madeira/i, '🌿'], [/sangue/i, '🩸'], [/tempo/i, '⏳'],
  [/espa[çc]o|cosmo|gravidade/i, '🪐'], [/metal|ferro/i, '⚙'], [/veneno|[áa]cido/i, '☠'], [/som/i, '🎵'], [/mente|sonho|ilus/i, '👁'], [/vida|cura/i, '✚'], [/morte|alma|esp[íi]rito/i, '👻']];
const icon = (name) => ICONS.find(([re]) => re.test(name))?.[1] ?? '✦';
const at = (cx, cy, radius, degrees) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
};
const n1 = (v) => Math.round(v * 10) / 10;

// A runa como um sistema solar: os elementos na órbita base e o que está dentro deles como luas.
export function runeHtml(tree, href, url, core, canCreate) {
  const ball = (node, x, y, r, depth, angle) => {
    const image = node.row.image_path && url(node.row.image_path);
    const clip = `rune-${esc(node.id)}`;
    const face = image ? `<clipPath id="${clip}"><circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r - 2)}"/></clipPath><image href="${esc(image)}" x="${n1(x - r)}" y="${n1(y - r)}" width="${n1(2 * r)}" height="${n1(2 * r)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clip})"/>`
      : `<text class="icon" x="${n1(x)}" y="${n1(y)}" font-size="${n1(r * 1.05)}">${icon(node.name)}</text>`;
    const label = depth < 2 ? `<text class="label${depth ? ' small' : ''}" x="${n1(x)}" y="${n1(y + r + (depth ? 11 : 17))}">${esc(node.name.length > 14 ? `${node.name.slice(0, 13)}…` : node.name)}</text>` : '';
    const body = `<title>${esc(node.name)}${node.row.sheet?.grau ? ` (grau ${esc(node.row.sheet.grau)})` : ''}</title><circle class="ball" cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"/>${face}${label}`;
    return `<a href="${esc(href(node.entry))}" aria-label="${esc(node.name)}">${body}</a>`;
  };
  // room é o raio livre em volta de quem gira: cada nível de luas fica dentro do anterior.
  const system = (node, x, y, r, room, depth, angle) => {
    const count = node.moons.length;
    if (!count) return ball(node, x, y, r, depth, angle);
    const orbit = depth ? r + Math.max(room, 12) : room;
    const size = Math.max(5, Math.min(r * 0.55, (Math.PI * orbit) / (count * 1.3)));
    const moons = node.moons.map((moon, i) => {
      const turn = angle + (i * 360) / count;
      const [mx, my] = at(x, y, orbit, turn);
      return system(moon, mx, my, size, size * 1.1, depth + 1, turn);
    }).join('');
    return `<circle class="orbit moon" cx="${n1(x)}" cy="${n1(y)}" r="${n1(orbit)}"/>${ball(node, x, y, r, depth, angle)}${moons}`;
  };
  const base = 215;
  const room = tree.length > 1 ? Math.max(40, Math.min(88, base * Math.sin(Math.PI / tree.length) - 12)) : 95;
  const size = Math.min(31, Math.max(17, room - 30));
  const planets = tree.map((node, i) => {
    const turn = (i * 360) / tree.length;
    const [x, y] = at(360, 360, base, turn);
    return system(node, x, y, size, room, 0, turn);
  }).join('');
  const stars = Array.from({ length: 24 }, (_, i) => { const [x, y] = at(360, 360, i % 2 ? 130 : 300 + (i % 4) * 8, i * 15 + 7); return `<circle class="star" cx="${n1(x)}" cy="${n1(y)}" r="${i % 3 ? 1.5 : 3}"/>`; }).join('');
  const image = core?.image_path && url(core.image_path);
  const face = `<circle class="ball" cx="360" cy="360" r="48"/>${image
    ? `<clipPath id="rune-core"><circle cx="360" cy="360" r="46"/></clipPath><image href="${esc(image)}" x="312" y="312" width="96" height="96" preserveAspectRatio="xMidYMid slice" clip-path="url(#rune-core)"/>`
    : '<text class="icon sun" x="360" y="360" font-size="40">✺</text>'}<text class="label" x="360" y="425">${esc(core?.name ?? (canCreate ? 'Criar Primordial' : 'Primordial'))}</text>`;
  const center = core ? `<a href="${esc(href(core))}" aria-label="${esc(core.name)}">${face}</a>`
    : canCreate ? `<g data-primordial tabindex="0" role="button" aria-label="Criar o elemento Primordial">${face}</g>` : face;
  return `<svg class="rune" viewBox="0 0 720 720" role="group" aria-label="Runa arcana">
    <circle class="sky" cx="360" cy="360" r="358"/><circle class="ticks" cx="360" cy="360" r="348"/>
    <circle class="orbit" cx="360" cy="360" r="342"/><circle class="orbit" cx="360" cy="360" r="354"/>
    <circle class="orbit" cx="360" cy="360" r="${base}"/><circle class="orbit faint" cx="360" cy="360" r="100"/>${stars}
    ${center}${planets}</svg>`;
}

export function learnedHtml({ branch, entries, abilities, base, url, can, search, list, grouped, link }) {
  const href = (e) => `${base}/${e.kind}/${e.id}`;
  const chips = `<div class="row filters">${BRANCHES.map(([v, t]) => `<button class="ghost" data-branch="${v}" aria-pressed="${v === branch}">${t}</button>`).join('')}</div>`;
  const head = (button) => `<div class="head"><h1>Habilidades aprendidas</h1>${button}</div>${chips}${search}`;
  const core = entries.find(isPrimordial);
  const elements = entries.filter((e) => e.kind === 'magia' && !isPrimordial(e));
  const known = core ? [core, ...elements] : elements;
  const isElement = (id) => known.some((e) => e.id === id);
  const spells = abilities.filter((a) => a.category === 'magia' && tabOf(a) === 'aprendidas');

  if (branch === 'classificar') {
    // Feitiços sem elemento base e o que ainda não tem arte ou profissão, nem vem de raça ou clã.
    const owner = (a) => entries.find((e) => e.id === a.entry_id)?.kind;
    const loose = abilities.filter((a) => tabOf(a) === 'aprendidas' && (a.category === 'magia' ? !a.element_id
      : !['magia', 'artes-marciais', 'profissoes', 'racas', 'clas', 'dadivas', 'maldicoes'].includes(owner(a))));
    return `${head('')}<p class="muted">Edite um feitiço para escolher o elemento base. As demais habilidades precisam de uma origem.</p>${grouped(loose, 'Nada a classificar.')}`;
  }

  // Cada elemento vem logo depois daquele em que está.
  const tree = elementTree(entries);
  const flat = (nodes) => nodes.flatMap((n) => [n.entry, ...flat(n.moons)]);
  const ordered = [...new Set([...flat(tree), ...elements])];
  const upper = (e) => elements.find((t) => t.id === e.sheet?.origem_id);
  const newElement = can.create('magia') ? '<button data-new-power="magia">+ Elemento</button>' : '';

  if (branch === 'arcanos') {
    const cards = ordered.map((e) => `<section class="paper element" data-block="${e.id}">
      <h2>${link(e)}</h2>
      <p>${e.sheet?.grau ? `<span class="tag">Grau ${esc(e.sheet.grau)}</span> ` : ''}${upper(e) ? `<span class="muted">Dentro de ${link(upper(e))}</span>` : ''}</p>
      <p class="muted">Feitiços: ${spells.filter((a) => a.element_id === e.id).length}</p>
      ${can.create('magia') ? `<button class="ghost" data-new-sub="${e.id}">+ Subelemento</button>` : ''}</section>`).join('');
    const first = core ? `<section class="paper element" data-block="${core.id}"><h2>${link(core)}</h2>
      <p class="muted">Técnicas primordiais, usáveis em todos os elementos: ${spells.filter((a) => a.element_id === core.id).length}</p></section>` : '';
    return `${head(newElement)}${runeHtml(tree, href, url, core, can.create('magia'))}
      <div class="blocks">${first}${cards || '<p class="muted">Nada ainda. Crie o primeiro elemento.</p>'}</div>`;
  }

  if (branch === 'magia') {
    const block = (title, own, button = '', id = '') => `<section class="paper" data-block="${id}"><div class="head"><h2>${title}</h2><div class="row">${button}</div></div>${list(own)}</section>`;
    const blocks = ordered.map((e) => block(link(e), spells.filter((a) => a.element_id === e.id),
      can.edit(e) ? `<button class="ghost" data-new-ability data-origin="${e.id}">+ Feitiço</button>` : '', e.id)).join('');
    const first = core ? block(`${link(core)} <small class="muted">usáveis em todos os elementos</small>`, spells.filter((a) => a.element_id === core.id),
      can.edit(core) ? `<button class="ghost" data-new-ability data-origin="${core.id}">+ Técnica primordial</button>` : '', core.id) : '';
    const unseen = spells.filter((a) => a.element_id && !isElement(a.element_id));
    return `${head('')}<div class="blocks">${first}${blocks}${unseen.length ? block('Outros elementos', unseen) : ''}${first || blocks || unseen.length ? '' : '<p class="muted">Crie um elemento na aba Arcanos para começar.</p>'}</div>`;
  }

  const [button, word] = { 'artes-marciais': ['+ Arte marcial', 'arte marcial'], profissoes: ['+ Profissão', 'profissão'] }[branch];
  const blocks = entries.filter((e) => e.kind === branch).map((e) => `<section class="paper" data-block="${e.id}"><div class="head"><h2>${link(e)}</h2><div class="row">${
    can.edit(e) ? `<button class="ghost" data-new-ability data-origin="${e.id}">+ Habilidade</button>` : ''}</div></div>${list(abilities.filter((a) => a.entry_id === e.id))}</section>`).join('');
  return `${head(can.create(branch) ? `<button data-new-power="${branch}">${button}</button>` : '')}
    <div class="blocks">${blocks || `<p class="muted">Nada ainda. Crie o primeiro: ${word}.</p>`}</div>`;
}
