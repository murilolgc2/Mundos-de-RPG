// Habilidades aprendidas: a runa dos elementos, os blocos das artes marciais e as profissões.
import { escapeHtml as esc, tabOf } from './lib.js';

const BRANCHES = [['magia', 'Mágicas'], ['artes-marciais', 'Físicas'], ['profissoes', 'Profissão'], ['classificar', 'A classificar']];
const point = (radius, degrees) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${(200 + radius * Math.cos(a)).toFixed(1)} ${(200 + radius * Math.sin(a)).toFixed(1)}`;
};

// Um círculo dividido em partes iguais, uma por elemento.
export function runeHtml(elements, href) {
  const span = 360 / Math.max(elements.length, 1);
  const parts = elements.map((e, i) => {
    const from = i * span;
    const to = from + Math.min(span, 359.9);
    const large = to - from > 180 ? 1 : 0;
    const [x, y] = point(128, from + span / 2).split(' ');
    return `<a href="${esc(href(e))}" aria-label="${esc(e.name)}"><path fill="hsl(${Math.round(from)} 45% 72%)" d="M${point(190, from)}A190 190 0 ${large} 1 ${point(190, to)}L${point(66, to)}A66 66 0 ${large} 0 ${point(66, from)}Z"/>
      <text x="${x}" y="${y}">${esc(e.name.length > 14 ? `${e.name.slice(0, 13)}…` : e.name)}</text></a>`;
  });
  return `<svg class="rune" viewBox="0 0 400 400" role="group" aria-label="Runa arcana">${parts.join('')}<circle cx="200" cy="200" r="56" fill="#f6ecd4"/><text x="200" y="200">Runa</text></svg>`;
}

export function learnedHtml({ branch, entries, abilities, base, url, can, search, list, grouped, link }) {
  const href = (e) => `${base}/${e.kind}/${e.id}`;
  const chips = `<div class="row filters">${BRANCHES.map(([v, t]) => `<button class="ghost" data-branch="${v}" aria-pressed="${v === branch}">${t}</button>`).join('')}</div>`;
  const head = (button) => `<div class="head"><h1>Habilidades aprendidas</h1>${button}</div>${chips}${search}`;

  if (branch === 'classificar') {
    // O que ainda não tem elemento, arte ou profissão, nem vem de raça ou clã.
    const owner = (a) => entries.find((e) => e.id === a.entry_id)?.kind;
    const loose = abilities.filter((a) => tabOf(a) === 'aprendidas' && !['magia', 'artes-marciais', 'profissoes', 'racas', 'clas', 'dadivas', 'maldicoes'].includes(owner(a)));
    return `${head('')}<p class="muted">Edite uma habilidade para escolher a origem, ou use “Selecionar habilidades” na ficha de um elemento, arte ou profissão.</p>${grouped(loose, 'Nada a classificar.')}`;
  }

  const kind = branch;
  const tops = entries.filter((e) => e.kind === kind);
  const [button, word] = { magia: ['+ Elemento', 'elemento'], 'artes-marciais': ['+ Arte marcial', 'arte marcial'], profissoes: ['+ Profissão', 'profissão'] }[kind];
  const blocks = tops.map((e) => {
    const own = abilities.filter((a) => a.entry_id === e.id);
    return `<section class="paper"><div class="head"><h2>${link(e)}</h2>${can.edit(e) ? `<button class="ghost" data-new-ability data-origin="${e.id}">+ ${kind === 'magia' ? 'Magia' : 'Habilidade'}</button>` : ''}</div>${list(own)}</section>`;
  }).join('');
  return `${head(can.create(kind) ? `<button data-new-power="${kind}">${button}</button>` : '')}
    ${kind === 'magia' && tops.length ? runeHtml(tops, href) : ''}
    <div class="blocks">${blocks || `<p class="muted">Nada ainda. Crie o primeiro: ${word}.</p>`}</div>`;
}
