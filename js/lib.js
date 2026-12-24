export const SECTIONS = [
  { group: 'Mundo', items: [['personagens', 'Personagens', '♟'], ['npcs', 'NPCs', '☺'], ['racas', 'Raças', '❖'], ['clas', 'Clãs', '⚜'], ['bestiario', 'Bestiário', '🐾'], ['mapa', 'Mapa', '🗺']] },
  { group: 'Poderes', items: [['magia', 'Magia', '✦'], ['armas', 'Armas', '⚔'], ['artes-marciais', 'Artes marciais', '✊'], ['combate-armado', 'Combate armado', '🛡'], ['habilidades', 'Habilidades', '★']] },
  { group: 'Tempo', items: [['linha-do-tempo', 'Linha do tempo', '⏳']] },
];
export const findSection = (slug) => SECTIONS.flatMap((g) => g.items).find((i) => i[0] === slug);

export function parseRoute(hash) {
  const [, a, b, c] = (hash || '').split('/');
  if (a === 'novidades') return { view: 'news' };
  if (a === 'rpg' && b) {
    const section = c === 'participantes' || findSection(c) ? c : 'painel';
    return { view: 'rpg', id: b, section };
  }
  if (a === 'convite' && b) return { view: 'invite', code: b };
  return { view: 'home' };
}
export const inviteLink = (loc, code) => `${loc.origin}${loc.pathname}#/convite/${code}`;
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);
