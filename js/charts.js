// Letras e números de um idioma: enviar a imagem, conferir o que foi achado e guardar.
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { saveEntry } from './vitals.js';
import { PEOPLE } from './rules.js';
import { IMAGE_TEMPLATES, identify, knownTongues, sizeOf, mergeSigns, matchingTall, colorOf, PUNCTUATION, LETTERS, DIGITS, NUMBERS } from './alphabets.js';
import { detect, fill, retype, inkOf, blobs, arrange } from './detect.js';
import { ORDERS } from './order.js';
import { shape, match, byLabels, byCaptions } from './labels.js';
import { trace } from './trace.js';

// Imagens conhecidas de sílabas e palavras: cada sinal já traz o seu nome, em qualquer campo.
const SYLLABIC = /^(\p{L}{1,20}|[1-9]\d{0,4})$/u;
const HEIGHT = 200;
const MAX_WIDTH = 1600;
// fits diz o que cada campo aceita; free é o campo em que não há ordem a seguir.
const LETTER = { sequence: LETTERS, size: 1, fits: /^\p{L}$/u, ask: 'Use uma letra de A a Z.' };
const MODES = {
  letras: { ...LETTER, atlas: 'atlas', title: 'Letras' },
  maiusculas: { ...LETTER, atlas: 'atlas_mai', title: 'Letras maiúsculas', hint: 'Usadas onde o texto tem maiúscula. Sem elas, vale a letra comum.' },
  numeros: { sequence: NUMBERS, atlas: 'atlas_num', title: 'Números', size: 5, fits: /^(0|[1-9]\d{0,4})$/, ask: 'Use um número de 0 a 99999.' },
  unioes: { free: true, atlas: 'atlas_uni', title: 'Uniões de letras', size: 12, fits: /^\p{L}{2,12}$/u, ask: 'Use de 2 a 12 letras, sem espaço.', hint: 'Um sinal para duas ou mais letras: sílabas, palavras ou letras juntas.' },
  fora: { free: true, atlas: 'atlas_fora', title: 'Palavras de fora', size: 12, fits: /^\p{L}{1,12}$/u, ask: 'Use de 1 a 12 letras, sem espaço.', hint: 'Sinais só para o que vem de outro idioma, como o katakana no japonês. No texto, ponha a palavra entre *asteriscos*.' },
};

export function alphabetHtml(entry, ctx) {
  const s = entry.sheet ?? {};
  const numbers = ctx.byId[s.numeros_id];
  const speakers = ctx.entries.filter((e) => PEOPLE.includes(e.kind) && knownTongues(e, ctx.byId).includes(entry.id));
  const races = ctx.entries.filter((e) => e.kind === 'racas' && e.sheet?.idioma_id === entry.id);
  const ready = s.atlas || s.atlas_mai || s.atlas_num || s.atlas_uni || s.atlas_fora;
  const keys = (a) => Object.keys(a?.at ?? {});
  const extra = [
    ['Maiúsculas', keys(s.atlas_mai).sort().join(' ').toUpperCase(), (t) => t],
    ['Uniões', keys(s.atlas_uni).join(' '), (t) => t, true],
    ['Palavras de fora (escreva entre asteriscos)', keys(s.atlas_fora).join(' '), (t) => `*${t}*`, true],
  ].filter(([, text]) => text).map(([title, text, wrap, many]) => `<p><strong><em>${title}:</em></strong></p>${many && ctx.editable
    // Cada sinal de várias letras abre o som e as palavras dele.
    ? `<p class="signs">${text.split(' ').map((k) => (k.length > 1 ? `<button type="button" class="sign-btn" data-words="${esc(k)}" aria-label="Som e palavras de ${esc(k)}"><span class="specimen">=${esc(entry.name)}: ${wrap(esc(k))}=</span></button>` : `<span class="specimen">=${esc(entry.name)}: ${wrap(esc(k))}=</span>`)).join(' ')}</p>`
    : `<p class="specimen">=${esc(entry.name)}: ${wrap(esc(text))}=</p>`}`).join('');
  return `<h2>Sinais</h2>
    ${numbers ? `<p><strong><em>Números:</em></strong> ${ctx.link(numbers)}</p>` : ''}
    ${ready ? `<p>Escreva <code class="no-tongue">=${esc(entry.name)}: sua frase=</code> em qualquer texto, título ou nome.</p><p class="specimen">=${esc(entry.name)}: ${s.atlas ? `${keys(s.atlas).sort().join(' ')} ` : ''}${s.atlas_num || numbers ? [...DIGITS, ...(Object.keys((numbers?.sheet?.atlas_num ?? s.atlas_num)?.at ?? {}).some((k) => k.length > 1) ? ['10', '100', '1000', '10000', '12345'] : [])].join(' ') : ''}=</p>${extra}`
    : '<p class="muted">Envie uma imagem de letras, números ou sílabas para começar a escrever.</p>'}
    ${ctx.editable ? `<p><button class="ghost" data-alphabet>Enviar sinais</button> <button class="ghost" data-speech>Fala e escrita</button>${s.atlas_uni || s.atlas_fora ? ' <button class="ghost" data-words="">Sons e palavras</button>' : ''}${ready || numbers ? ' <button class="ghost" data-sizes>Ajustar tamanho</button>' : ''}</p>` : ''}
    ${races.length ? `<p><strong><em>Raças que falam:</em></strong> ${races.map(ctx.link).join(', ')}</p>` : ''}
    ${speakers.length ? `<p><strong><em>Quem conhece:</em></strong> ${speakers.map(ctx.link).join(', ')}</p>` : ''}`;
}

// Abre a imagem (reduzida se for grande demais) e devolve os pontos dela.
async function open(file) {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Não consegui abrir essa imagem.'); });
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return { canvas, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}
// Claro e escuro médios em 64 blocos, para reconhecer uma imagem já conhecida.
function blocksOf({ canvas }) {
  const ctx = canvas.getContext('2d');
  const out = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = Math.floor(i * canvas.width / 8);
    const y = Math.floor(j * canvas.height / 8);
    const d = ctx.getImageData(x, y, Math.floor((i + 1) * canvas.width / 8) - x, Math.floor((j + 1) * canvas.height / 8) - y).data;
    let sum = 0;
    for (let p = 0; p < d.length; p += 4) sum += (d[p] + d[p + 1] + d[p + 2]) / 3;
    out.push(sum / (d.length / 4));
  }
  return out;
}

// Letras e números comuns desenhados pelo próprio navegador, para reconhecer as legendas.
let print;
export function printed() {
  if (print) return print;
  const canvas = Object.assign(document.createElement('canvas'), { width: 80, height: 80 });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  print = [];
  for (const family of ['Arial', 'Helvetica', 'Verdana', 'Times New Roman', 'Georgia', 'Garamond', 'Palatino Linotype', 'Cambria', 'Segoe UI', 'DejaVu Serif', 'P052', 'EB Garamond', 'sans-serif', 'serif']) {
    for (const weight of [400, 700]) {
      for (const char of `${LETTERS}${LETTERS.toUpperCase()}${DIGITS}`) {
        ctx.clearRect(0, 0, 80, 80);
        ctx.font = `${weight} 48px "${family}"`;
        if (family.includes('serif')) ctx.font = `${weight} 48px ${family}`;
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(char, 16, 58);
        const d = ctx.getImageData(0, 0, 80, 80).data;
        const mask = new Float32Array(6400);
        let [x0, y0, x1, y1] = [80, 80, 0, 0];
        for (let i = 0; i < 6400; i++) {
          mask[i] = d[i * 4 + 3] / 255;
          if (mask[i] > 0.4) { x0 = Math.min(x0, i % 80); y0 = Math.min(y0, Math.floor(i / 80)); x1 = Math.max(x1, (i % 80) + 1); y1 = Math.max(y1, Math.floor(i / 80) + 1); }
        }
        if (x1 > x0) print.push({ char, ...shape(mask, 80, [x0, y0, x1, y1]) });
      }
    }
  }
  return print;
}
// Os sinais de uma imagem nova, achados pelas legendas em letra comum. Sem legenda, null.
export function captioned({ canvas }, sequence, free = false) {
  // Legendas costumam ser miúdas: a leitura é feita numa cópia ampliada.
  const grow = Math.max(1, 1600 / canvas.width);
  const big = Object.assign(document.createElement('canvas'), { width: Math.round(canvas.width * grow), height: Math.round(canvas.height * grow) });
  const ctx = big.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, big.width, big.height);
  const { mask } = inkOf(ctx.getImageData(0, 0, big.width, big.height).data, big.width, big.height);
  const items = blobs(mask, big.width, big.height).map((box) => ({ box, ...match(shape(mask, big.width, box), printed()) }));
  const join = (boxes) => arrange(boxes).flat();
  const found = free ? byCaptions(items, join) : byLabels(items, sequence, join);
  if (!found) return null;
  const back = (i) => ({ ...i, box: i.box.map((v) => v / grow) });
  return { side: found.side, symbols: found.symbols.map(back), rest: found.rest.map(back) };
}

// Os sinais de uma imagem, em linhas, cada um com o que o site acha que é.
function read(image, mode, single = false) {
  const { free } = MODES[mode];
  const sequence = free ? LETTERS : MODES[mode].sequence;
  const { canvas, data } = image;
  // Um sinal só: vale tudo o que estiver desenhado na imagem.
  if (single) return alone(image);
  const key = identify(canvas.width, canvas.height, blocksOf(image));
  const known = mode === 'unioes' && !IMAGE_TEMPLATES[key]?.syllabary ? null : IMAGE_TEMPLATES[key];
  if (known) {
    const scale = canvas.width / known.size[0];
    const names = known.syllabary ? Object.keys(known.letters).filter((c) => /^\d/.test(c) === (mode === 'numeros')) : [...sequence].filter((c) => known.letters[c]);
    const items = names.map((c) => {
      const [x, y, w, h] = known.letters[c];
      return { char: c, box: [x * scale, y * scale, (x + w) * scale, (y + h) * scale] };
    });
    if (items.length) {
      // Uma luz diferente para cada imagem: o que passa de "from" começa a ser traço.
      const [from, span] = known.dark ? [90, 90] : [165, 75];
      const ink = (d, i) => {
        // No demoníaco as legendas são azuis; nos sigilos o traço é ciano.
        if (key === 'demonico' && d[i + 2] - d[i] > 30) return 0;
        const light = key === 'sigilos' ? d[i + 1] : (d[i] + d[i + 1] + d[i + 2]) / 3;
        return (known.dark ? light - from : from - light) / span;
      };
      return { known: true, free: !!known.syllabary, syllabary: known.syllabary, words: known.words, also: known.also, ink, lines: [{ use: true, items }] };
    }
    throw new Error(mode !== 'numeros' ? 'Essa imagem só tem números: envie no campo dos números.' : 'Essa imagem não tem números.');
  }
  const found = detect(data, canvas.width, canvas.height);
  if (!found.lines.length) throw new Error('Não achei sinais nessa imagem.');
  const read = captioned(image, sequence, free);
  const ink = (d, i) => {
    const light = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
    return 0.5 + (found.dark ? light - found.cut : found.cut - light) / 60;
  };
  if (read) {
    // O texto comum fica de fora: só os símbolos entram na prévia.
    const items = read.symbols.map((i) => ({ char: i.char, box: i.box }));
    return { known: true, free, labelled: true, ink, lines: [{ use: true, items }], rest: read.rest.map((i) => ({ char: '', box: i.box })) };
  }
  const lines = found.lines.map((line) => {
    // A mesma altura na linha toda mantém a base das letras.
    const top = Math.min(...line.items.map((b) => b[1]));
    const bottom = Math.max(...line.items.map((b) => b[3]));
    return { use: line.use, items: line.items.map((b) => ({ char: '', box: [b[0], top, b[2], bottom] })) };
  });
  // Sem ordem a seguir, uma linha de um sinal só também vale.
  if (free && !lines.some((l) => l.use)) lines.forEach((l) => { l.use = true; });
  return { known: false, free, ink, lines };
}
function alone({ canvas, data }) {
  const { mask, dark, cut } = inkOf(data, canvas.width, canvas.height);
  let [x0, y0, x1, y1] = [canvas.width, canvas.height, 0, 0];
  mask.forEach((on, i) => {
    if (!on) return;
    const [x, y] = [i % canvas.width, Math.floor(i / canvas.width)];
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  });
  if (x1 <= x0) throw new Error('Não achei sinais nessa imagem.');
  const ink = (d, i) => {
    const light = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
    return 0.5 + (dark ? light - cut : cut - light) / 60;
  };
  return { known: true, free: true, single: true, ink, lines: [{ use: true, items: [{ char: '', box: [x0, y0, x1, y1] }] }] };
}
// Dá a cada sinal das linhas marcadas a letra seguinte, na ordem de leitura.
function number(result, sequence) {
  const used = result.lines.filter((l) => l.use).flatMap((l) => l.items);
  const letters = fill(used.length, sequence);
  result.lines.forEach((l) => l.items.forEach((item) => { item.char = ''; }));
  used.forEach((item, i) => { item.char = letters[i]; });
}

// Quanta tinta há em cada ponto de um sinal, numa versão ampliada e com uma pequena folga.
function inkOfSign(image, result, [x0, y0, x1, y1]) {
  const grow = HEIGHT / (y1 - y0);
  const pad = 4;
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round((x1 - x0) * grow)) + pad * 2, height: HEIGHT + pad * 2 });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image.canvas, x0, y0, x1 - x0, y1 - y0, pad, pad, canvas.width - pad * 2, HEIGHT);
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const ink = new Float32Array(canvas.width * canvas.height);
  for (let y = pad; y < canvas.height - pad; y++) for (let x = pad; x < canvas.width - pad; x++) {
    const i = y * canvas.width + x;
    ink[i] = Math.min(1, Math.max(0, result.ink(d, i * 4)));
  }
  return { ink, width: canvas.width, height: canvas.height };
}
// Redesenha um sinal: [largura, caminho], numa altura de 100 para o mais alto.
function draw(image, result, box, tallest) {
  const sign = inkOfSign(image, result, box);
  const share = (box[3] - box[1]) / tallest;
  const units = Math.round(1000 * share * sign.height / HEIGHT);
  return { d: trace(sign.ink, sign.width, sign.height, units), w: Math.round(sign.width * units / sign.height), h: units };
}
function drawingsOf(image, result, old, fits) {
  // Se a mesma letra aparece duas vezes (maiúsculas em cima, minúsculas embaixo), vale a última.
  const chosen = new Map(result.lines.filter((l) => l.use).flatMap((l) => l.items).filter((i) => i.char && (!fits || fits.test(i.char))).map((i) => [i.char, i.box]));
  if (!chosen.size) return null;
  // A medida é um sinal alto comum: um só sinal enorme não pode encolher todos os outros.
  const heights = [...chosen.values()].map((b) => b[3] - b[1]).sort((a, b) => a - b);
  // Juntando a sinais já salvos, os repetidos dizem a medida, para os novos saírem do mesmo tamanho.
  const tallest = matchingTall([...chosen], old) ?? heights[Math.floor((heights.length - 1) * 0.8)];
  const at = {};
  for (const [char, box] of chosen) {
    const { d, w, h } = draw(image, result, box, tallest);
    if (d) at[char] = [w, h, d];
  }
  return Object.keys(at).length ? { at } : null;
}

const sign = (id, item, on, size) => `<div class="cut-sign"><label><canvas width="48" height="48" data-sign="${id}"></canvas><input maxlength="${size}" data-char="${id}" aria-label="Que sinal é este" value="${esc(item.char)}" ${on ? '' : 'disabled'}></label><div data-have></div></div>`;
// A prévia: cada sinal achado com um campo para dizer o que ele é.
function preview(box, image, result, mode, current) {
  const { size, fits: accepts, ask } = result.syllabary && mode !== 'numeros' ? { size: 20, fits: SYLLABIC, ask: 'Use só letras, sem espaço.' } : MODES[mode];
  const sequence = MODES[mode].sequence ?? LETTERS;
  const total = result.lines.filter((l) => l.use).reduce((n, l) => n + l.items.length, 0);
  const how = result.single ? 'Escreva as letras que este sinal representa.'
    : result.labelled ? 'Li as legendas em letra comum e deixei só os símbolos. Confira.'
    : result.known ? 'Reconheci esta imagem.' : result.free ? 'Não achei legendas: escreva sob cada sinal as letras dele. Deixe vazio o que não for sinal.'
    : 'Não achei legendas: coloquei na ordem de leitura. Confira; ao corrigir um sinal, os seguintes acompanham. Deixe vazio o que não for sinal.';
  const extra = result.syllabary && ['letras', 'unioes', 'maiusculas'].includes(mode) ? ' Os de uma letra vão para Letras e os demais para Uniões.' : '';
  box.innerHTML = `<p class="muted">${how}${extra} Sinais usados: ${total}.</p>
    <p data-have-total></p>
    ${result.lines.map((line, n) => `<fieldset class="cut-line${line.use ? '' : ' off'}">${result.known ? '' : `<label class="check"><input type="checkbox" data-line="${n}" ${line.use ? 'checked' : ''}> Usar esta linha</label>`}
      <div class="cut-signs">${line.items.map((item, i) => sign(`${n}.${i}`, item, line.use, size)).join('')}</div></fieldset>`).join('')}
    ${result.rest?.length ? `<details><summary>Faltou algum símbolo? (${result.rest.length} partes ignoradas)</summary><div class="cut-signs">${result.rest.map((item, i) => sign(`r.${i}`, item, true, size)).join('')}</div></details>` : ''}`;
  const item = (id) => { const [n, i] = id.split('.'); return n === 'r' ? result.rest[i] : result.lines[n].items[i]; };
  box.querySelectorAll('[data-sign]').forEach((c) => {
    const sign = item(c.dataset.sign).box;
    const { d, w, h } = draw(image, result, sign, sign[3] - sign[1]);
    const scale = 44 / Math.max(w, h);
    const ctx = c.getContext('2d');
    ctx.translate((48 - w * scale) / 2, (48 - h * scale) / 2);
    ctx.scale(scale, scale);
    ctx.fill(new Path2D(d), 'evenodd');
  });
  const mark = () => {
    const old = current();
    let fresh = 0;
    let had = 0;
    box.querySelectorAll('[data-char]').forEach((input) => {
      const sign = item(input.dataset.char);
      const place = input.closest('.cut-sign').querySelector('[data-have]');
      place.textContent = '';
      if (!old || !sign.char || input.disabled) return;
      if (!(sign.char in old.at)) { fresh++; place.innerHTML = '<span class="have new">novo</span>'; return; }
      had++;
      place.innerHTML = '<span class="have">já tem</span>';
      const atual = old.at[sign.char];
      if (atual.length === 3) {
        const c = place.appendChild(Object.assign(document.createElement('canvas'), { width: 48, height: 48, title: 'Sinal atual' }));
        const ctx = c.getContext('2d');
        const scale = 44 / Math.max(atual[0], atual[1]);
        ctx.translate((48 - atual[0] * scale) / 2, (48 - atual[1] * scale) / 2);
        ctx.scale(scale, scale);
        ctx.fill(new Path2D(atual[2]), 'evenodd');
      }
      const swap = place.appendChild(document.createElement('label'));
      swap.className = 'check';
      swap.innerHTML = `<input type="checkbox" aria-label="Trocar o ${esc(sign.char)} atual pelo novo"> trocar`;
      swap.firstChild.checked = !!sign.replace;
      swap.firstChild.onchange = () => { sign.replace = swap.firstChild.checked; };
    });
    box.querySelector('[data-have-total]').textContent = old ? `Novos: ${fresh}. Já existem: ${had}. Nos que já existem fica o atual, a não ser que você marque “trocar”.` : '';
  };
  box.mark = mark;
  box.querySelectorAll('[data-line]').forEach((c) => { c.onchange = () => { result.lines[Number(c.dataset.line)].use = c.checked; if (!result.free) number(result, sequence); preview(box, image, result, mode, current); }; });
  box.querySelectorAll('[data-char]').forEach((input) => {
    input.onchange = () => {
      const value = input.value.trim().toLowerCase();
      // Uma imagem pode trazer sinais próprios para letras acentuadas.
      if (value && !accepts.test(value)) { toast(ask); input.value = item(input.dataset.char).char; return; }
      if (result.known || result.free) {
        const chosen = item(input.dataset.char);
        chosen.char = value;
        if (input.dataset.char.startsWith('r.') && value && !result.lines[0].items.includes(chosen)) result.lines[0].items.push(chosen);
        return;
      }
      const used = result.lines.filter((l) => l.use).flatMap((l) => l.items);
      const next = retype(used.map((i) => i.char), used.indexOf(item(input.dataset.char)), value, sequence);
      used.forEach((i, n) => { i.char = next[n]; });
      box.querySelectorAll('[data-char]').forEach((el) => { el.value = item(el.dataset.char).char; });
    };
  });
  box.querySelectorAll('[data-char]').forEach((input) => input.addEventListener('change', mark));
  mark();
}

export function editAlphabet(root, entry, entries, done) {
  const s = entry.sheet ?? {};
  const systems = entries.filter((e) => e.kind === 'idiomas' && e.id !== entry.id && e.sheet?.atlas_num);
  const found = {};
  const busy = {};
  const field = (mode) => `<fieldset><legend>${MODES[mode].title}</legend>
    ${MODES[mode].hint ? `<p class="muted no-tongue">${MODES[mode].hint}</p>` : ''}
    <label>Imagem ${s[MODES[mode].atlas] ? '(os sinais dela se juntam aos atuais)' : ''}<input type="file" data-file="${mode}" accept="image/png,image/jpeg,image/webp"></label>
    <label class="check"><input type="checkbox" data-single="${mode}"> A imagem é um sinal só</label>
    ${s[MODES[mode].atlas] ? `<label class="check"><input type="checkbox" name="apagar_${mode}"> Apagar os sinais atuais</label>` : ''}
    <div data-preview="${mode}"></div></fieldset>`;
  const dialog = openDialog(root, `<form><h2>Sinais de <span class="no-tongue">${esc(entry.name)}</span></h2>
    <p class="muted">Envie só o que este idioma tem. Nenhum campo é obrigatório, e o que ficar vazio é ignorado.</p>
    ${Object.keys(MODES).map(field).join('')}
    ${systems.length ? `<label>Ou usar os números de<select name="numeros_id"><option value="">Nenhum outro</option>${systems.map((e) => `<option value="${e.id}" ${e.id === s.numeros_id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>` : ''}
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    await Promise.all(Object.values(busy));
    const next = { ...s };
    // Apagar vem antes de tudo: dois campos podem guardar no mesmo conjunto.
    for (const [mode, { atlas }] of Object.entries(MODES)) if (el.elements[`apagar_${mode}`]?.checked) delete next[atlas];
    for (const [mode, { atlas, title }] of Object.entries(MODES)) {
      if (!found[mode]) continue;
      const { image, result } = found[mode];
      const replace = new Set(result.lines.flatMap((l) => l.items).filter((i) => i.replace).map((i) => i.char));
      const fits = result.syllabary && mode !== 'numeros' ? SYLLABIC : MODES[mode].fits;
      // Sílabas: as de uma letra são letras, as outras são uniões. Palavras vão todas para uniões.
      const split = result.syllabary && ['letras', 'unioes', 'maiusculas'].includes(mode);
      const old = split ? { at: { ...next.atlas?.at, ...next.atlas_uni?.at } } : next[atlas];
      const cut = drawingsOf(image, result, Object.keys(old?.at ?? {}).length ? old : undefined, fits);
      if (!cut) { toast(`Diga ao menos um sinal em ${title.toLowerCase()}.`); return false; }
      const add = (to, at) => { if (Object.keys(at).length) next[to] = mergeSigns(next[to], { at }, replace); };
      if (!split) add(atlas, cut.at);
      else {
        const single = (k) => !result.words && k.length === 1;
        add('atlas', Object.fromEntries(Object.entries(cut.at).filter(([k]) => single(k))));
        add('atlas_uni', Object.fromEntries(Object.entries(cut.at).filter(([k]) => !single(k))));
      }
      // Sinais de palavra só valem para a palavra inteira, nunca no meio de outra.
      const to = split ? 'atlas_uni' : atlas;
      // Outros jeitos de dizer o mesmo sinal, que a imagem já traz.
      for (const [key, list] of Object.entries(result.also ?? {})) if (key in cut.at) next.palavras = { ...next.palavras, [key]: [...new Set([...(next.palavras?.[key] ?? []), ...list])] };
      if (result.words && next[to]) next[to] = { ...next[to], inteiras: [...new Set([...(next[to].inteiras ?? []), ...Object.keys(cut.at)])] };
    }
    next.numeros_id = el.elements.numeros_id?.value ?? '';
    // Imagem conhecida que traz letras e números já entrega os dois.
    const source = found.letras ?? [found.unioes, found.maiusculas].find((f) => f?.result.syllabary);
    if (source?.result.known && !found.numeros && !next.numeros_id) {
      try { next.atlas_num = mergeSigns(next.atlas_num, drawingsOf(source.image, read(source.image, 'numeros'), next.atlas_num)); } catch { /* essa imagem não tem números */ }
    }
    delete next.alfabeto;
    delete next.numeros;
    if (!await saveEntry(entry, { sheet: next })) return false;
    done();
    return true;
  });
  dialog.querySelectorAll('[name^=apagar_]').forEach((c) => { c.onchange = () => dialog.querySelector(`[data-preview=${c.name.slice(7)}]`).mark?.(); });
  dialog.querySelectorAll('[data-single]').forEach((c) => { c.onchange = () => dialog.querySelector(`[data-file=${c.dataset.single}]`).onchange(); });
  dialog.querySelectorAll('[data-file]').forEach((input) => {
    input.onchange = () => {
      const mode = input.dataset.file;
      const box = dialog.querySelector(`[data-preview=${mode}]`);
      delete found[mode];
      box.textContent = '';
      const file = input.files[0];
      if (!file) return;
      busy[mode] = open(file).then((image) => {
        const result = read(image, mode, !!dialog.querySelector(`[data-single=${mode}]`)?.checked);
        if (!result.known && !result.free) number(result, MODES[mode].sequence);
        found[mode] = { image, result };
        // Marcado para apagar, não há atual com que comparar.
        preview(box, image, result, mode, () => {
          const gone = dialog.querySelector(`[name=apagar_${mode}]`)?.checked;
          if (!result.syllabary || mode === 'numeros' || mode === 'fora') return gone ? null : s[MODES[mode].atlas];
          const at = { ...(gone && mode === 'letras' ? {} : s.atlas?.at), ...(gone && mode === 'unioes' ? {} : s.atlas_uni?.at) };
          return Object.keys(at).length ? { at } : null;
        });
      }).catch((err) => { input.value = ''; toast(err.message); });
    };
  });
}

// Tamanho das letras e dos números de um idioma, com prévia.
export function editSizes(root, entry, entries, done) {
  const s = entry.sheet ?? {};
  const other = entries.find((e) => e.id === s.numeros_id);
  const parts = [
    (s.atlas || s.atlas_mai || s.atlas_uni || s.atlas_fora) && { part: 'l', key: 'tam', title: 'Letras', value: s.tam, sample: s.atlas || s.atlas_mai ? 'Abcdefgh' : Object.keys((s.atlas_uni ?? s.atlas_fora).at).slice(0, 5).join(' ') },
    (s.atlas_num || other?.sheet?.atlas_num) && { part: 'n', key: 'tam_num', title: 'Números', value: s.tam_num ?? other?.sheet?.tam_num, sample: '0 1 2 3 4 5' },
  ].filter(Boolean);
  const dialog = openDialog(root, `<form><h2>Tamanho de <span class="no-tongue">${esc(entry.name)}</span></h2>
    ${parts.map((p) => `<label>${p.title} <output data-out="${p.part}">${Math.round(sizeOf(p.value) * 100)}%</output><input type="range" name="${p.key}" data-part="${p.part}" min="50" max="250" step="5" value="${Math.round(sizeOf(p.value) * 100)}"></label>`).join('')}
    <p class="muted">Como fica no meio de um texto:</p>
    <p class="specimen" data-sample>Texto comum 123 =${esc(entry.name)}: ${parts.map((p) => p.sample).join(' ')}= texto comum.</p>
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const next = { ...s };
    for (const p of parts) next[p.key] = Number(el.elements[p.key].value);
    if (!await saveEntry(entry, { sheet: next })) return false;
    done();
    return true;
  });
  const sample = dialog.querySelector('[data-sample]');
  dialog.querySelectorAll('[data-part]').forEach((input) => {
    input.oninput = () => {
      sample.style.setProperty(`--tam-${input.dataset.part}`, input.value / 100);
      dialog.querySelector(`[data-out=${input.dataset.part}]`).textContent = `${input.value}%`;
    };
  });
}

const actions = '<div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div>';
async function keep(entry, sheet, done) {
  if (!await saveEntry(entry, { sheet })) return false;
  done();
  return true;
}

// Como o idioma aparece: a cor, a ordem das palavras e o que se escreve no lugar da pontuação.
export function editSpeech(root, entry, done) {
  const s = entry.sheet ?? {};
  openDialog(root, `<form><h2>Fala e escrita de <span class="no-tongue">${esc(entry.name)}</span></h2>
    <label>Cor das frases para quem fala o idioma<input type="color" name="cor" value="${colorOf(s.cor)}"></label>
    <label>Ordem das palavras<select name="ordem">${Object.entries(ORDERS).map(([k, v]) => `<option value="${k}" ${k === (s.ordem ?? '') ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <p class="muted no-tongue">Escreva as frases na ordem do português: quem não fala o idioma vê os sinais na ordem escolhida. O site procura o verbo sozinho; se errar, marque-o assim: o dragão [guarda] o ouro.</p>
    <fieldset><legend>Trocar a pontuação</legend>
      <p class="muted no-tongue">Escreva as letras ou sílabas deste idioma que entram no lugar de cada marca; aparecem os sinais delas. Vazio deixa como está.</p>
      <div class="marks">${PUNCTUATION.map((m, i) => `<label><span class="no-tongue">${esc(m)}</span><input name="p${i}" maxlength="20" autocomplete="off" aria-label="No lugar de ${esc(m)}" value="${esc(s.pontuacao?.[m] ?? '')}"></label>`).join('')}</div></fieldset>
    ${actions}</form>`, (el) => {
    const pontuacao = Object.fromEntries(PUNCTUATION.map((m, i) => [m, el.elements[`p${i}`].value.trim()]).filter(([, v]) => v));
    return keep(entry, { ...s, cor: el.elements.cor.value, ordem: el.elements.ordem.value, pontuacao }, done);
  });
}

// O som e as palavras de cada sinal de várias letras. Com only, só a janela daquele sinal.
export function editWords(root, entry, done, only) {
  const s = entry.sheet ?? {};
  const uni = Object.keys(s.atlas_uni?.at ?? {});
  const signs = [...uni.map((k) => [k, k]), ...Object.keys(s.atlas_fora?.at ?? {}).filter((k) => !uni.includes(k)).map((k) => [k, `*${k}*`])]
    .filter(([k]) => (only ? k === only : k.length > 1));
  openDialog(root, `<form><h2>Sons e palavras de <span class="no-tongue">${esc(entry.name)}</span></h2>
    <p class="muted no-tongue">O som é o que quem não fala o idioma lê ao passar o mouse na frase. As palavras ou frases, uma por linha, viram este sinal quando aparecem inteiras.</p>
    ${signs.map(([key, shown], i) => `<div class="word-row"><p><span class="specimen">=${esc(entry.name)}: ${esc(shown)}=</span> <span class="no-tongue muted">${esc(key)}</span></p>
      <label>Som<input name="s${i}" maxlength="40" autocomplete="off" aria-label="Som do sinal ${esc(key)}" value="${esc(s.som?.[key] ?? '')}"></label>
      <label>Palavras<textarea name="w${i}" rows="2" aria-label="Palavras do sinal ${esc(key)}">${esc((s.palavras?.[key] ?? []).join('\n'))}</textarea></label></div>`).join('')}
    ${actions}</form>`, (el) => {
    const som = { ...s.som };
    const palavras = { ...s.palavras };
    signs.forEach(([key], i) => {
      const sound = el.elements[`s${i}`].value.trim();
      const list = el.elements[`w${i}`].value.split('\n').map((w) => w.trim()).filter(Boolean);
      if (sound) som[key] = sound; else delete som[key];
      if (list.length) palavras[key] = list; else delete palavras[key];
    });
    return keep(entry, { ...s, som, palavras }, done);
  });
}
