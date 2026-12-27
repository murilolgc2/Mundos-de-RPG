// Nome com o clã na frente e a família depois, cada um na cor predominante do próprio ícone.
import { escapeHtml as esc, nameParts, dominantColor } from './lib.js';

// wrap decide o que envolve o nome do clã (link, na ficha; só o texto, dentro de outro link).
export function fullName(entry, byId, url, href) {
  const { clan, family } = nameParts(entry, byId);
  const part = (c) => {
    if (!c) return '';
    const color = url(c.image_path) ? ` data-color="${esc(url(c.image_path))}"` : '';
    if (c.locked) return `<span class="affix locked" data-locked tabindex="0">${esc(c.name)}</span>`;
    return href ? `<a class="affix" href="${href(c)}"${color}>${esc(c.name)}</a>` : `<span class="affix"${color}>${esc(c.name)}</span>`;
  };
  return [part(clan), esc(entry.name), part(family)].filter(Boolean).join(' ');
}

const colors = new Map();
function colorOf(src) {
  if (!colors.has(src)) colors.set(src, new Promise((done) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const context = canvas.getContext('2d');
        context.drawImage(img, 0, 0, 32, 32);
        done(dominantColor(context.getImageData(0, 0, 32, 32).data));
      } catch { done(''); }
    };
    img.onerror = () => done('');
    // Parâmetro a mais para não reaproveitar a cópia que o navegador guardou sem permissão de leitura.
    img.src = src.startsWith('data:') ? src : `${src}${src.includes('?') ? '&' : '?'}cor=1`;
  }));
  return colors.get(src);
}
export function paintNames(root) {
  root.querySelectorAll('[data-color]').forEach((el) => {
    colorOf(el.dataset.color).then((color) => { if (color) el.style.setProperty('--affix', color); });
  });
}
