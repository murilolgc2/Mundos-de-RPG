export function parseRoute(hash) {
  const [, a, b] = (hash || '').split('/');
  if (a === 'novidades') return { view: 'news' };
  if (a === 'rpg' && b) return { view: 'rpg', id: b };
  if (a === 'convite' && b) return { view: 'invite', code: b };
  return { view: 'home' };
}
export const inviteLink = (loc, code) => `${loc.origin}${loc.pathname}#/convite/${code}`;
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAP[c]);
