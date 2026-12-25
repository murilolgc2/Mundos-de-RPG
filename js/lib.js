export const SECTIONS = [
  { group: 'Mundo', items: [['personagens', 'Personagens', '♟'], ['npcs', 'NPCs', '☺'], ['racas', 'Raças', '❖'], ['clas', 'Clãs', '⚜'], ['bestiario', 'Bestiário', '🐾'], ['mapa', 'Mapa', '🗺']] },
  { group: 'Poderes', items: [['magia', 'Magia', '✦'], ['armas', 'Armas', '⚔'], ['artes-marciais', 'Artes marciais', '✊'], ['combate-armado', 'Combate armado', '🛡'], ['habilidades', 'Habilidades', '★']] },
  { group: 'Tempo', items: [['linha-do-tempo', 'Linha do tempo', '⏳']] },
];
export const findSection = (slug) => SECTIONS.flatMap((g) => g.items).find((i) => i[0] === slug);

export function parseRoute(hash) {
  const [, a, b, c, d] = (hash || '').split('/');
  if (a === 'novidades') return { view: 'news' };
  if (a === 'rpg' && b) {
    const section = c === 'participantes' || findSection(c) ? c : 'painel';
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
  const sources = ['todos', ...SECTIONS.flatMap((g) => g.items.map((i) => i[0])).filter((s) => s !== 'mapa' && s !== 'linha-do-tempo')];
  const list = (Array.isArray(saved) ? saved : []).filter((d) => d && sources.includes(d.source)).slice(0, 12)
    .map((d) => ({ title: String(d.title ?? '').slice(0, 40), source: d.source, theme: THEMES.some((t) => t[0] === d.theme) ? d.theme : 'noite' }));
  return list.length ? list : DEFAULT_DISPLAYS;
}

// Texto com títulos ("## Título") e destaques ("**Nome:**"), como nas páginas de livro de RPG.
export function rich(text) {
  return String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const bold = (s) => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong><em>$1</em></strong>');
    return line.startsWith('## ') ? `<h2>${bold(line.slice(3))}</h2>` : `<p>${bold(line)}</p>`;
  }).join('');
}
