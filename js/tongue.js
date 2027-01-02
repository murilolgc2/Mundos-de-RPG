// Desenha na tela o que foi marcado com =Idioma: frase= e prepara as letras dos modelos de imagem.
import { parse, fold, glyphKey, accentOf, readable, numerals, sizeOf, fit, pieces, foreign, aliasesOf, colorOf, COMUM, RUNES } from './alphabets.js';
import { PEOPLE } from './rules.js';
import { reorder, unmark } from './order.js';

let world = null; // { byName, knows, all }
const said = new WeakMap(); // o que o balão mostra de cada trecho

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
export function vector([w, h, d], scale = 1) {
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

// Os sinais de um idioma no lugar das letras da frase. O que não tem sinal fica como está.
// heard junta, palavra por palavra, o som dos sinais de mais de uma letra que apareceram.
function glyphs(phrase, lang, heard) {
  const out = document.createDocumentFragment();
  const sheet = lang?.sheet ?? {};
  // Os números podem ser os próprios ou os de um sistema numérico à parte.
  const other = world.byId[sheet.numeros_id];
  const [numbers, owner] = other?.sheet?.atlas_num ? [other.sheet.atlas_num, other.id] : [sheet.atlas_num, lang?.id];
  const multi = (a) => Object.keys(a?.at ?? {}).filter((k) => k.length > 1);
  // Só serve o conjunto que tem a própria letra: o que não foi registrado é ignorado.
  const holds = (a, char) => !!a && (char.toLowerCase() in a.at || (char.length === 1 && char.normalize('NFD')[0].toLowerCase() in a.at));
  // Os números emprestados usam o tamanho deste idioma; sem ele, o do sistema de origem.
  const size = { l: sizeOf(sheet.tam), n: sizeOf(sheet.tam_num ?? other?.sheet?.tam_num) };
  const rune = (char) => RUNES[glyphKey(char, (c) => c in RUNES)] ?? '᛫';
  // Desenha um trecho; punct é falso quando já é o desenho de uma pontuação.
  const write = (text, apart, target, punct) => {
  const set = apart ?? sheet.atlas_uni;
  const whole = aliasesOf(sheet.palavras, set);
  const unions = multi(set).filter((k) => !set.inteiras?.includes(k));
  let box = null;
  const open = () => box ?? (box = target.appendChild(Object.assign(document.createElement('span'), { className: 'word' })));
  // Um número seguido é lido inteiro, para usar os sinais de 10, 100, 1000 e 10000.
  for (const token of pieces(text, unions, whole)) {
    if (/^\s+$/.test(token)) { target.append(token); box = null; continue; }
    const swap = punct && sheet.pontuacao?.[token];
    if (swap) {
      const drawn = document.createDocumentFragment();
      write(swap, apart, drawn, false);
      open().append(drawn);
      continue;
    }
    const built = /^\d/.test(token) && numbers?.at ? numerals(token, (k) => k in numbers.at) : null;
    // Número que o sistema não sabe escrever fica como está.
    if (!built && /^\d.+/.test(token) && numbers?.at) { open().append(token); continue; }
    // Uma união de letras (ou a palavra de um sinal) é um sinal só.
    const joined = whole.get(token.toLowerCase().replace(/\s+/g, ' ')) ?? (unions.includes(token.toLowerCase()) ? token : null);
    const sound = punct && joined?.length > 1 ? sheet.som?.[joined.toLowerCase()] : null;
    if (sound) {
      const word = open();
      if (!heard?.has(word)) heard?.set(word, []);
      heard?.get(word).push(sound);
    }
    for (const char of built ?? (joined ? [joined] : token)) {
      const word = open();
      const digit = /^\d+$/.test(char);
      if (!digit && !/\p{L}/u.test(char)) { word.append(char); continue; }
      const low = char.toLowerCase();
      const capital = char !== low && holds(sheet.atlas_mai, char) ? sheet.atlas_mai : null;
      const atlas = digit ? numbers : joined ? set : holds(apart, char) ? apart : capital ?? sheet.atlas;
      // A imagem pode ter um sinal próprio para a letra acentuada; senão, o acento é desenhado.
      const base = low.normalize('NFD')[0];
      const own = atlas && low in atlas.at ? low : null;
      const key = own ?? (atlas && base in atlas.at ? base : null);
      const accent = own || digit ? null : accentOf(char);
      // A variável permite ver o tamanho mudar enquanto é ajustado.
      const resize = (el) => { const part = digit ? 'n' : 'l'; el.style.fontSize = `calc(var(--tam-${part}, ${size[part]}) * 1em)`; return el; };
      const put = (sign) => {
        if (!accent) return word.append(resize(sign));
        const wrap = document.createElement('span');
        wrap.className = `accented${accent.below ? ' below' : ''}`;
        wrap.dataset.mark = accent.mark;
        wrap.append(sign);
        word.append(resize(wrap));
      };
      // Sem sinal, a letra fica comum. Só um idioma que não existe vira runa, para nada vazar.
      if (!key) { word.append(digit || lang ? char : rune(char)); continue; }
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
  };
  // As palavras de fora têm sinais próprios; sem eles, valem os do idioma.
  for (const part of foreign(phrase)) write(part.text, part.out ? sheet.atlas_fora : null, out, true);
  return out;
}

// A frase como os outros a veem: os sinais na ordem do idioma e o som dos sinais de várias letras.
function spoken(phrase, lang) {
  const sheet = lang?.sheet ?? {};
  const keep = Object.values(sheet.palavras ?? {}).flat();
  const heard = new Map();
  const signs = glyphs(reorder(phrase, sheet.ordem, keep), lang, heard);
  const sound = [...heard.values()].map((list) => list.join('-')).join(' ');
  return { signs, sound: sound && sound[0].toUpperCase() + sound.slice(1) };
}

// raw: nas amostras da aba do idioma os sinais aparecem para todos, na ordem escrita.
function draw(part, raw) {
  if (fold(part.lang) === fold(COMUM)) return document.createTextNode(part.phrase);
  const lang = world.byName.get(fold(part.lang));
  // Nome que não existe: o mestre vê como escreveu, para achar o erro; os outros só veem sinais.
  // A classe no-tongue impede que este texto seja lido de novo, sem parar.
  if (!lang && world.all) return Object.assign(document.createElement('span'), { className: 'no-tongue', textContent: part.raw });
  const read = !raw && !!lang && (world.all || world.knows.has(lang.id));
  const plain = unmark(foreign(part.phrase).map((p) => p.text).join(''));
  const span = document.createElement('span');
  span.className = `tongue${read ? ' read no-tongue' : ''}`;
  if (raw) { span.append(glyphs(part.phrase, lang)); return span; }
  const { signs, sound } = spoken(part.phrase, lang);
  if (read) {
    // Quem fala lê a frase, na cor do idioma.
    span.textContent = plain;
    span.style.color = colorOf(lang.sheet?.cor);
  } else span.append(signs);
  said.set(span, { sound, lang, phrase: part.phrase, other: read, plain });
  span.tabIndex = 0;
  span.dataset.fala = '';
  span.setAttribute('aria-label', read ? `${lang.name}: ${plain}` : sound ? `Idioma desconhecido. Som: ${sound}` : 'Idioma desconhecido');
  return span;
}

// O balão: o som da frase e, para quem fala, como os outros a veem.
let bubble = null;
function hide() { bubble?.remove(); bubble = null; }
function show(span) {
  const info = world && said.get(span);
  if (!info || bubble?.from === span) return;
  hide();
  bubble = Object.assign(document.createElement('div'), { id: 'fala', className: 'no-tongue', from: span });
  bubble.setAttribute('role', 'tooltip');
  const line = (text) => bubble.appendChild(Object.assign(document.createElement('p'), { textContent: text }));
  // Quem não fala lê só o som; sem sinais de várias letras com som, nem isso.
  if (!info.other) line(info.sound || 'Idioma desconhecido');
  else {
    line(info.sound ? `Som: ${info.sound}` : 'Esta frase não tem sinais com som.');
    line('Os outros veem:');
    const seen = bubble.appendChild(Object.assign(document.createElement('div'), { className: 'tongue' }));
    seen.append(spoken(info.phrase, info.lang).signs);
  }
  // Numa janela aberta, o balão precisa estar dentro dela para aparecer.
  (span.closest('dialog') ?? document.body).append(bubble);
  const at = span.getBoundingClientRect();
  const box = bubble.getBoundingClientRect();
  bubble.style.left = `${Math.max(8, Math.min(at.left + at.width / 2 - box.width / 2, innerWidth - box.width - 8))}px`;
  bubble.style.top = `${at.top - box.height - 8 < 8 ? at.bottom + 8 : at.top - box.height - 8}px`;
}
// Quem fala troca entre a frase legível (na cor do idioma) e os sinais (sem cor) com dois toques.
let last = { span: null, at: 0 };
function flip(span) {
  const info = world && said.get(span);
  if (!info?.other) return;
  const signs = span.classList.toggle('signs-view');
  span.classList.toggle('read', !signs);
  span.style.color = signs ? '' : colorOf(info.lang.sheet?.cor);
  if (signs) span.replaceChildren(spoken(info.phrase, info.lang).signs);
  else span.textContent = info.plain;
  hide();
}
function listen() {
  const of = (e) => e.target.closest?.('[data-fala]');
  for (const type of ['pointerover', 'focusin', 'click']) document.addEventListener(type, (e) => { const span = of(e); if (span) show(span); });
  for (const type of ['pointerout', 'focusout']) document.addEventListener(type, (e) => { const span = of(e); if (span && span === bubble?.from && !span.contains(e.relatedTarget) && e.pointerType !== 'touch') hide(); });
  document.addEventListener('pointerdown', (e) => { if (bubble && of(e) !== bubble.from) hide(); });
  // Contado aqui porque no celular o “clique duplo” do navegador nem sempre acontece.
  document.addEventListener('click', (e) => {
    const span = of(e);
    const now = e.timeStamp;
    if (span && span === last.span && now - last.at < 450) { flip(span); last = { span: null, at: 0 }; } else last = { span, at: now };
  });
  addEventListener('scroll', hide, true);
  addEventListener('hashchange', hide);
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
  const raw = !!parent.closest('.specimen');
  node.replaceWith(...parts.map((p) => (typeof p === 'string' ? p : draw(p, raw))));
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
  listen();
  new MutationObserver((changes) => changes.forEach((c) => c.addedNodes.forEach((n) => { if (n.isConnected) walk(n); })))
    .observe(document.body, { childList: true, subtree: true });
}
