// Miniatura: um quadrado igual em todo lugar, com o foco e o zoom escolhidos junto da foto.
import { bare } from './alphabets.js';
import { escapeHtml as esc } from './lib.js';

const within = (v, min, max, fallback) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Number(v))) : fallback);
export const readCrop = (c) => ({ x: within(c?.x, 0, 100, 50), y: within(c?.y, 0, 100, 50), z: within(c?.z, 1, 4, 1) });
// Só números conferidos entram no style.
export const cropStyle = (c) => { const { x, y, z } = readCrop(c); return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%;transform:scale(${z})`; };
export const frame = (url, crop) => `<span class="frame"><img src="${esc(url)}" alt="" loading="lazy" style="${cropStyle(crop)}"></span>`;
export const thumb = (url, name, crop) => url ? frame(url, crop) : `<span class="initial" aria-hidden="true">${esc([...bare(name)][0] ?? '?')}</span>`;

export const cropFields = () => `<fieldset class="crop" data-crop hidden><legend>Miniatura</legend>
  <div class="crop-view" data-crop-view title="Arraste para escolher o foco"><span class="frame"><img alt="Prévia da miniatura"></span></div>
  <div><label>Zoom<input type="range" name="crop_z" min="1" max="4" step="0.05"></label>
  <label>Foco: esquerda ↔ direita<input type="range" name="crop_x" min="0" max="100" step="1"></label>
  <label>Foco: cima ↔ baixo<input type="range" name="crop_y" min="0" max="100" step="1"></label></div></fieldset>`;

// Liga a prévia à imagem atual ou à recém-escolhida. Devolve o recorte a salvar.
export function bindCrop(form, currentUrl, current) {
  const box = form.querySelector('[data-crop]');
  const view = box.querySelector('[data-crop-view]');
  const img = view.querySelector('img');
  const inputs = ['x', 'y', 'z'].map((k) => [k, form.elements[`crop_${k}`]]);
  const value = () => readCrop(Object.fromEntries(inputs.map(([k, el]) => [k, el.value])));
  const set = (crop) => { for (const [k, el] of inputs) el.value = readCrop(crop)[k]; img.style.cssText = cropStyle(crop); };
  const show = (src) => { box.hidden = !src; if (src) img.src = src; };
  set(current);
  show(currentUrl);
  for (const [, el] of inputs) el.addEventListener('input', () => set(value()));
  let local;
  form.elements.image.addEventListener('change', () => {
    if (local) URL.revokeObjectURL(local);
    const file = form.elements.image.files[0];
    local = file && URL.createObjectURL(file);
    set(file ? {} : current);
    show(local || currentUrl);
  });
  // Arrastar a imagem move o foco no sentido contrário, como quem puxa a foto.
  let last;
  view.addEventListener('pointerdown', (e) => { e.preventDefault(); last = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointerup', () => { last = null; });
  view.addEventListener('pointermove', (e) => {
    if (!last) return;
    const { x, y, z } = value();
    const size = view.clientWidth * z;
    set({ x: x - ((e.clientX - last[0]) / size) * 100, y: y - ((e.clientY - last[1]) / size) * 100, z });
    last = [e.clientX, e.clientY];
  });
  return value;
}
