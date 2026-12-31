// Desenha na tela o que foi marcado com =Idioma: frase= e prepara as letras dos modelos de imagem.
import { parse, fold, glyphKey, templateOf, readable, COMUM, IMAGE_TEMPLATES, UNICODE } from './alphabets.js';
import { PEOPLE } from './rules.js';

let world = null; // { byName, knows, all }
const HEIGHT = 40;

// Chamado ao abrir um mundo, com os idiomas, os personagens e as raças dele.
export function setTongues({ entries, user, all }) {
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const list = entries.filter((e) => e.kind === 'idiomas');
  world = { all, byName: new Map(list.map((l) => [fold(l.name), l])), knows: readable(user, entries.filter((e) => PEOPLE.includes(e.kind)), byId) };
  let style = document.getElementById('tongues');
  if (!style) { style = document.head.appendChild(document.createElement('style')); style.id = 'tongues'; }
  style.textContent = list.flatMap((l) => [['l', l.sheet?.atlas], ['n', l.sheet?.atlas_num]].filter(([, a]) => /^data:image\/png;base64,[\w+/=]+$/.test(a?.src ?? '') && /^[\w-]+$/.test(l.id))
    .map(([part, a]) => `.g-${part}-${l.id}{-webkit-mask-image:url(${a.src});mask-image:url(${a.src})}`)).join('');
}
export const clearTongues = () => { world = null; };

// As letras de um idioma no lugar das da frase. Sem o desenho certo, usa runas.
function glyphs(phrase, lang) {
  const out = document.createDocumentFragment();
  const sheet = lang?.sheet ?? {};
  for (const word of phrase.split(/(\s+)/)) {
    if (!word.trim()) { out.append(word); continue; }
    const box = document.createElement('span');
    box.className = 'word';
    for (const char of word) {
      const digit = /\d/.test(char);
      const letter = /\p{L}/u.test(char);
      if (!digit && !letter) { box.append(char); continue; }
      const template = digit ? templateOf(sheet.numeros) : templateOf(sheet.alfabeto) ?? UNICODE.nordico;
      if (template?.map) {
        const key = glyphKey(char, (c) => c in template.map);
        box.append(key ? template.map[key] : letter ? UNICODE.nordico.map[glyphKey(char, (c) => c in UNICODE.nordico.map)] ?? '᛫' : char);
        continue;
      }
      const atlas = digit ? sheet.atlas_num : sheet.atlas;
      const key = atlas && glyphKey(char, (c) => c in atlas.at);
      if (!key) { box.append(digit ? char : UNICODE.nordico.map[glyphKey(char, (c) => c in UNICODE.nordico.map)] ?? '᛫'); continue; }
      const [x, w] = atlas.at[key];
      const sign = document.createElement('i');
      sign.className = `g g-${digit ? 'n' : 'l'}-${lang.id}`;
      const em = (px) => `${(px / atlas.h * 1.6).toFixed(3)}em`;
      sign.style.cssText = `width:${em(w)};-webkit-mask-position:-${em(x)} 0;mask-position:-${em(x)} 0;-webkit-mask-size:${em(atlas.w)} 1.6em;mask-size:${em(atlas.w)} 1.6em`;
      box.append(sign);
    }
    out.append(box);
  }
  return out;
}

function draw(part) {
  if (fold(part.lang) === fold(COMUM)) return document.createTextNode(part.phrase);
  const lang = world.byName.get(fold(part.lang));
  // Nome que não existe: o mestre vê como escreveu, para achar o erro; os outros só veem sinais.
  // A classe no-tongue impede que este texto seja lido de novo, sem parar.
  if (!lang && world.all) return Object.assign(document.createElement('span'), { className: 'no-tongue', textContent: part.raw });
  const read = !!lang && (world.all || world.knows.has(lang.id));
  const span = document.createElement('span');
  span.className = `tongue${read ? ' read' : ''}`;
  if (read) { span.tabIndex = 0; span.dataset.read = part.phrase; span.setAttribute('aria-label', `${lang.name}: ${part.phrase}`); }
  else { span.title = 'Idioma desconhecido'; span.setAttribute('aria-label', 'Texto num idioma desconhecido'); }
  span.append(glyphs(part.phrase, lang));
  return span;
}

function paint(node) {
  const parent = node.parentElement;
  if (!world || !parent || !node.data.includes('=') || parent.closest('script,style,textarea,[contenteditable],.no-tongue')) return;
  const parts = parse(node.data);
  if (parts.every((p) => typeof p === 'string')) return;
  // Numa lista de escolha só cabe texto.
  if (parent.closest('option') || parent.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
    node.data = parts.map((p) => (typeof p === 'string' ? p : world.all || world.knows.has(world.byName.get(fold(p.lang))?.id) ? p.phrase : `(${p.lang})`)).join('');
    return;
  }
  node.replaceWith(...parts.map((p) => (typeof p === 'string' ? p : draw(p))));
}
function walk(root) {
  if (root.nodeType === 3) return paint(root);
  if (root.nodeType !== 1) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) found.push(walker.currentNode);
  found.forEach(paint);
}
export function watchTongues() {
  new MutationObserver((changes) => changes.forEach((c) => c.addedNodes.forEach((n) => { if (n.isConnected) walk(n); })))
    .observe(document.body, { childList: true, subtree: true });
}

// Compara a imagem com a do modelo pelo claro e escuro de 64 blocos.
function difference(image, { size: [w, h], mark }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  let total = 0;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = Math.floor(i * w / 8);
    const y = Math.floor(j * h / 8);
    const d = ctx.getImageData(x, y, Math.floor((i + 1) * w / 8) - x, Math.floor((j + 1) * h / 8) - y).data;
    let sum = 0;
    for (let p = 0; p < d.length; p += 4) sum += (d[p] + d[p + 1] + d[p + 2]) / 3;
    total += Math.abs(sum / (d.length / 4) - parseInt(mark.slice((j * 8 + i) * 2, (j * 8 + i) * 2 + 2), 16));
  }
  return total / 64;
}

// Recorta as letras da imagem do modelo e devolve uma tira só, branca sobre transparente.
export async function cutAtlas(file, key) {
  const template = IMAGE_TEMPLATES[key];
  const image = await createImageBitmap(file).catch(() => { throw new Error('Não consegui abrir essa imagem.'); });
  const [tw, th] = template.size;
  if (Math.abs(image.width / image.height - tw / th) > 0.03 * (tw / th) || difference(image, template) > 7) throw new Error(`Essa não parece ser a imagem do modelo ${template.label}. Envie a imagem inteira, sem cortar.`);
  const scale = image.width / tw;
  const tallest = Math.max(...Object.values(template.letters).map((b) => b[3]));
  const list = Object.entries(template.letters).map(([c, [x, y, w, h]]) => ({ c, x, y, w, h, out: Math.max(4, Math.round(w * HEIGHT / tallest)) }));
  const canvas = document.createElement('canvas');
  canvas.width = list.reduce((n, l) => n + l.out + 2, 0);
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = template.dark ? '#000' : '#fff';
  ctx.fillRect(0, 0, canvas.width, HEIGHT);
  const at = {};
  let left = 0;
  for (const l of list) {
    const height = l.h * HEIGHT / tallest;
    ctx.drawImage(image, l.x * scale, l.y * scale, l.w * scale, l.h * scale, left, (HEIGHT - height) / 2, l.out, height);
    at[l.c] = [left, l.out];
    left += l.out + 2;
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, HEIGHT);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    // Sigilos são ciano: o verde diz melhor o que é traço.
    const light = key === 'sigilos' ? d[i + 1] : (d[i] + d[i + 1] + d[i + 2]) / 3;
    // No demoníaco as legendas são azuis e não entram no sinal.
    const label = key === 'demonico' && d[i + 2] - d[i] > 30;
    const ink = label ? 0 : template.dark ? (light - 90) / 90 : (165 - light) / 75;
    // Poucos tons deixam o arquivo pequeno.
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = Math.round(Math.min(1, Math.max(0, ink)) * 4) * 63.75;
  }
  ctx.putImageData(pixels, 0, 0);
  return { src: canvas.toDataURL('image/png'), w: canvas.width, h: HEIGHT, at };
}
