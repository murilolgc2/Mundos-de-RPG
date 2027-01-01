// Desenha na tela o que foi marcado com =Idioma: frase= e prepara as letras dos modelos de imagem.
import { parse, fold, glyphKey, accentOf, readable, numerals, sizeOf, fit, pieces, foreign, COMUM, RUNES } from './alphabets.js';
import { PEOPLE } from './rules.js';

let world = null; // { byName, knows, all }
const HEIGHT = 40;

// Chamado ao abrir um mundo, com os idiomas, os personagens e as raças dele.
export function setTongues({ entries, user, all }) {
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const list = entries.filter((e) => e.kind === 'idiomas');
  world = { all, byId, byName: new Map(list.map((l) => [fold(l.name), l])), knows: readable(user, entries.filter((e) => PEOPLE.includes(e.kind)), byId) };
  let style = document.getElementById('tongues');
  if (!style) { style = document.head.appendChild(document.createElement('style')); style.id = 'tongues'; }
  style.textContent = list.flatMap((l) => [['l', l.sheet?.atlas], ['n', l.sheet?.atlas_num]].filter(([, a]) => /^data:image\/png;base64,[\w+/=]+$/.test(a?.src ?? '') && /^[\w-]+$/.test(l.id))
    .map(([part, a]) => `.g-${part}-${l.id}{-webkit-mask-image:url(${a.src});mask-image:url(${a.src})}`)).join('');
}
export const clearTongues = () => { world = null; };

const SVG = 'http://www.w3.org/2000/svg';
function vector([w, h, d], scale) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${Number(w)} ${Number(h)}`);
  svg.setAttribute('class', 'g');
  // 1000 unidades é a altura do sinal mais alto do alfabeto.
  svg.style.cssText = `width:${(w * scale * 1.6 / 1000).toFixed(3)}em;height:${(h * scale * 1.6 / 1000).toFixed(3)}em`;
  const path = svg.appendChild(document.createElementNS(SVG, 'path'));
  path.setAttribute('d', d);
  path.setAttribute('fill-rule', 'evenodd');
  return svg;
}

// Os sinais de um idioma no lugar das letras da frase. Letra sem desenho vira runa.
function glyphs(phrase, lang) {
  const out = document.createDocumentFragment();
  const sheet = lang?.sheet ?? {};
  // Os números podem ser os próprios ou os de um sistema numérico à parte.
  const other = world.byId[sheet.numeros_id];
  const [numbers, owner] = other?.sheet?.atlas_num ? [other.sheet.atlas_num, other.id] : [sheet.atlas_num, lang?.id];
  const onlyNumbers = !sheet.atlas && !sheet.atlas_mai && !sheet.atlas_uni && !sheet.atlas_fora && !!sheet.atlas_num;
  const multi = (a) => Object.keys(a?.at ?? {}).filter((k) => k.length > 1);
  // Só serve o conjunto que tem a própria letra: o que não foi registrado é ignorado.
  const holds = (a, char) => !!a && (char.toLowerCase() in a.at || (char.length === 1 && char.normalize('NFD')[0].toLowerCase() in a.at));
  // Os números emprestados usam o tamanho deste idioma; sem ele, o do sistema de origem.
  const size = { l: sizeOf(sheet.tam), n: sizeOf(sheet.tam_num ?? other?.sheet?.tam_num) };
  const rune = (char) => RUNES[glyphKey(char, (c) => c in RUNES)] ?? '᛫';
  for (const part of foreign(phrase)) {
  // As palavras de fora têm sinais próprios; sem eles, valem os do idioma.
  const apart = part.out ? sheet.atlas_fora : null;
  const unions = multi(apart ?? sheet.atlas_uni);
  for (const word of part.text.split(/(\s+)/)) {
    if (!word.trim()) { out.append(word); continue; }
    const box = document.createElement('span');
    box.className = 'word';
    // Um número seguido é lido inteiro, para usar os sinais de 10, 100, 1000 e 10000.
    for (const token of pieces(word, unions)) {
    const built = /^\d/.test(token) && numbers?.at ? numerals(token, (k) => k in numbers.at) : null;
    // Número que o sistema não sabe escrever fica como está.
    if (!built && /^\d.+/.test(token) && numbers?.at) { box.append(token); continue; }
    // Uma união de letras é um sinal só.
    for (const char of built ?? (unions.includes(token.toLowerCase()) ? [token] : token)) {
      const digit = /^\d+$/.test(char);
      if (!digit && !/\p{L}/u.test(char)) { box.append(char); continue; }
      const low = char.toLowerCase();
      const capital = char !== low && holds(sheet.atlas_mai, char) ? sheet.atlas_mai : null;
      const atlas = digit ? numbers : char.length > 1 ? apart ?? sheet.atlas_uni : holds(apart, char) ? apart : capital ?? sheet.atlas;
      // A imagem pode ter um sinal próprio para a letra acentuada; senão, o acento é desenhado.
      const own = atlas && low in atlas.at ? low : null;
      const key = own ?? (atlas && glyphKey(char, (c) => c in atlas.at));
      const accent = own || digit ? null : accentOf(char);
      // A variável permite ver o tamanho mudar enquanto é ajustado.
      const resize = (el) => { const part = digit ? 'n' : 'l'; el.style.fontSize = `calc(var(--tam-${part}, ${size[part]}) * 1em)`; return el; };
      const put = (sign) => {
        if (!accent) return box.append(resize(sign));
        const wrap = document.createElement('span');
        wrap.className = `accented${accent.below ? ' below' : ''}`;
        wrap.dataset.mark = accent.mark;
        wrap.append(sign);
        box.append(resize(wrap));
      };
      // Num sistema só de números, as palavras em volta continuam comuns.
      if (!key) { if (digit || onlyNumbers) box.append(char); else put(Object.assign(document.createElement('span'), { textContent: rune(char) })); continue; }
      // Sinais redesenhados são vetores; os antigos, pedaços de imagem.
      if (atlas.at[key].length === 3) { put(vector(atlas.at[key], fit(atlas.at[key][1], Object.values(atlas.at).map((a) => a[1])))); continue; }
      const [x, w] = atlas.at[key];
      const sign = document.createElement('i');
      sign.className = `g g-${digit ? 'n' : 'l'}-${digit ? owner : lang.id}`;
      const em = (px) => `${(px / atlas.h * 1.6).toFixed(3)}em`;
      sign.style.cssText = `width:${em(w)};-webkit-mask-position:-${em(x)} 0;mask-position:-${em(x)} 0;-webkit-mask-size:${em(atlas.w)} 1.6em;mask-size:${em(atlas.w)} 1.6em`;
      put(sign);
    }
    }
    out.append(box);
  }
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
  const plain = foreign(part.phrase).map((p) => p.text).join('');
  const span = document.createElement('span');
  span.className = `tongue${read ? ' read' : ''}`;
  if (read) { span.tabIndex = 0; span.dataset.read = plain; span.setAttribute('aria-label', `${lang.name}: ${plain}`); }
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
    node.data = parts.map((p) => (typeof p === 'string' ? p : world.all || world.knows.has(world.byName.get(fold(p.lang))?.id) ? foreign(p.phrase).map((f) => f.text).join('') : `(${p.lang})`)).join('');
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
