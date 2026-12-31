// Letras e números de um idioma: enviar a imagem, conferir o que foi achado e guardar.
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { saveEntry } from './vitals.js';
import { PEOPLE } from './rules.js';
import { IMAGE_TEMPLATES, identify, knownTongues, LETTERS, DIGITS } from './alphabets.js';
import { detect, fill, retype } from './detect.js';

const HEIGHT = 40;
const MAX_WIDTH = 1600;
const MODES = { letras: { sequence: LETTERS, atlas: 'atlas', title: 'Letras' }, numeros: { sequence: DIGITS, atlas: 'atlas_num', title: 'Números' } };

export function alphabetHtml(entry, ctx) {
  const s = entry.sheet ?? {};
  const numbers = ctx.byId[s.numeros_id];
  const speakers = ctx.entries.filter((e) => PEOPLE.includes(e.kind) && knownTongues(e, ctx.byId).includes(entry.id));
  const races = ctx.entries.filter((e) => e.kind === 'racas' && e.sheet?.idioma_id === entry.id);
  const ready = s.atlas || s.atlas_num;
  return `<h2>Sinais</h2>
    ${numbers ? `<p><strong><em>Números:</em></strong> ${ctx.link(numbers)}</p>` : ''}
    ${ready ? `<p>Escreva <code class="no-tongue">=${esc(entry.name)}: sua frase=</code> em qualquer texto, título ou nome.</p><p class="specimen">=${esc(entry.name)}: ${s.atlas ? `${LETTERS.slice(0, 13)} ${LETTERS.slice(13)} ` : ''}${s.atlas_num || numbers ? DIGITS : ''}=</p>`
    : '<p class="muted">Envie a imagem das letras ou dos números para começar a escrever.</p>'}
    ${ctx.editable ? '<p><button class="ghost" data-alphabet>Enviar letras ou números</button></p>' : ''}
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

// Os sinais de uma imagem, em linhas, cada um com o que o site acha que é.
function read(image, mode) {
  const { sequence } = MODES[mode];
  const { canvas, data } = image;
  const key = identify(canvas.width, canvas.height, blocksOf(image));
  const known = IMAGE_TEMPLATES[key];
  if (known) {
    const scale = canvas.width / known.size[0];
    const items = [...sequence].filter((c) => known.letters[c]).map((c) => {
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
      return { known: true, ink, lines: [{ use: true, items }] };
    }
    throw new Error(mode === 'letras' ? 'Essa imagem só tem números: envie no campo dos números.' : 'Essa imagem não tem números.');
  }
  const found = detect(data, canvas.width, canvas.height);
  if (!found.lines.length) throw new Error('Não achei sinais nessa imagem.');
  const lines = found.lines.map((line) => {
    // A mesma altura na linha toda mantém a base das letras.
    const top = Math.min(...line.items.map((b) => b[1]));
    const bottom = Math.max(...line.items.map((b) => b[3]));
    return { use: line.use, items: line.items.map((b) => ({ char: '', box: [b[0], top, b[2], bottom] })) };
  });
  const ink = (d, i) => {
    const light = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
    return 0.5 + (found.dark ? light - found.cut : found.cut - light) / 60;
  };
  return { known: false, ink, lines };
}
// Dá a cada sinal das linhas marcadas a letra seguinte, na ordem de leitura.
function number(result, sequence) {
  const used = result.lines.filter((l) => l.use).flatMap((l) => l.items);
  const letters = fill(used.length, sequence);
  result.lines.forEach((l) => l.items.forEach((item) => { item.char = ''; }));
  used.forEach((item, i) => { item.char = letters[i]; });
}

// Recorta os sinais escolhidos numa tira só, branca sobre transparente.
function atlasOf(image, result) {
  const chosen = new Map(result.lines.filter((l) => l.use).flatMap((l) => l.items).filter((i) => i.char).map((i) => [i.char, i.box]));
  if (!chosen.size) return null;
  const list = [...chosen].map(([c, [x0, y0, x1, y1]]) => ({ c, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }));
  const tallest = Math.max(...list.map((l) => l.h));
  for (const l of list) l.out = Math.min(80, Math.max(4, Math.round(l.w * HEIGHT / tallest)));
  const canvas = Object.assign(document.createElement('canvas'), { width: list.reduce((n, l) => n + l.out + 2, 0), height: HEIGHT });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const at = {};
  let left = 0;
  for (const l of list) {
    const height = l.h * HEIGHT / tallest;
    const top = (HEIGHT - height) / 2;
    // Cada sinal é recortado à parte, para o fundo em volta não virar traço.
    const piece = Object.assign(document.createElement('canvas'), { width: l.out, height: Math.max(1, Math.round(height)) });
    const cut = piece.getContext('2d', { willReadFrequently: true });
    cut.drawImage(image.canvas, l.x, l.y, l.w, l.h, 0, 0, piece.width, piece.height);
    const pixels = cut.getImageData(0, 0, piece.width, piece.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      // Poucos tons deixam o arquivo pequeno.
      const ink = Math.round(Math.min(1, Math.max(0, result.ink(d, i))) * 4) * 63.75;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = ink;
    }
    ctx.putImageData(pixels, left, Math.round(top));
    at[l.c] = [left, l.out];
    left += l.out + 2;
  }
  return { src: canvas.toDataURL('image/png'), w: canvas.width, h: HEIGHT, at };
}

// A prévia: cada sinal achado com um campo para dizer o que ele é.
function preview(box, image, result, mode) {
  const { sequence } = MODES[mode];
  const total = result.lines.filter((l) => l.use).reduce((n, l) => n + l.items.length, 0);
  box.innerHTML = `<p class="muted">${result.known ? 'Reconheci esta imagem.' : 'Imagem nova: coloquei na ordem de leitura. Confira; ao corrigir um sinal, os seguintes acompanham. Deixe vazio o que não for sinal.'} Sinais usados: ${total}.</p>
    ${result.lines.map((line, n) => `<fieldset class="cut-line${line.use ? '' : ' off'}">${result.known ? '' : `<label class="check"><input type="checkbox" data-line="${n}" ${line.use ? 'checked' : ''}> Usar esta linha</label>`}
      <div class="cut-signs">${line.items.map((item, i) => `<label><canvas width="48" height="48" data-sign="${n}.${i}"></canvas><input maxlength="1" data-char="${n}.${i}" aria-label="Que sinal é este" value="${esc(item.char)}" ${line.use ? '' : 'disabled'}></label>`).join('')}</div></fieldset>`).join('')}`;
  const item = (id) => { const [n, i] = id.split('.').map(Number); return result.lines[n].items[i]; };
  box.querySelectorAll('[data-sign]').forEach((c) => {
    const [x0, y0, x1, y1] = item(c.dataset.sign).box;
    const scale = 44 / Math.max(x1 - x0, y1 - y0);
    const [w, h] = [(x1 - x0) * scale, (y1 - y0) * scale];
    const ctx = c.getContext('2d');
    ctx.drawImage(image.canvas, x0, y0, x1 - x0, y1 - y0, (48 - w) / 2, (48 - h) / 2, w, h);
  });
  box.querySelectorAll('[data-line]').forEach((c) => { c.onchange = () => { result.lines[Number(c.dataset.line)].use = c.checked; number(result, sequence); preview(box, image, result, mode); }; });
  box.querySelectorAll('[data-char]').forEach((input) => {
    input.onchange = () => {
      const value = input.value.trim().toLowerCase();
      // Uma imagem pode trazer sinais próprios para letras acentuadas.
      const fits = sequence.includes(value) || (mode === 'letras' && /^\p{L}$/u.test(value));
      if (value && !fits) { toast(mode === 'letras' ? 'Use uma letra de A a Z.' : 'Use um número de 0 a 9.'); input.value = item(input.dataset.char).char; return; }
      if (result.known) { item(input.dataset.char).char = value; return; }
      const used = result.lines.filter((l) => l.use).flatMap((l) => l.items);
      const next = retype(used.map((i) => i.char), used.indexOf(item(input.dataset.char)), value, sequence);
      used.forEach((i, n) => { i.char = next[n]; });
      box.querySelectorAll('[data-char]').forEach((el) => { el.value = item(el.dataset.char).char; });
    };
  });
}

export function editAlphabet(root, entry, entries, done) {
  const s = entry.sheet ?? {};
  const systems = entries.filter((e) => e.kind === 'idiomas' && e.id !== entry.id && e.sheet?.atlas_num);
  const found = {};
  const busy = {};
  const field = (mode) => `<fieldset><legend>${MODES[mode].title}</legend>
    <label>Imagem ${s[MODES[mode].atlas] ? '(vazio mantém os sinais atuais)' : ''}<input type="file" data-file="${mode}" accept="image/png,image/jpeg,image/webp"></label>
    ${s[MODES[mode].atlas] ? `<label class="check"><input type="checkbox" name="apagar_${mode}"> Apagar os sinais atuais</label>` : ''}
    <div data-preview="${mode}"></div></fieldset>`;
  const dialog = openDialog(root, `<form><h2>Sinais de <span class="no-tongue">${esc(entry.name)}</span></h2>
    <p class="muted">Envie só o que este idioma tem: letras, números ou os dois.</p>
    ${field('letras')}${field('numeros')}
    ${systems.length ? `<label>Ou usar os números de<select name="numeros_id"><option value="">Nenhum outro</option>${systems.map((e) => `<option value="${e.id}" ${e.id === s.numeros_id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>` : ''}
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    await Promise.all(Object.values(busy));
    const next = { ...s };
    for (const [mode, { atlas, title }] of Object.entries(MODES)) {
      if (el.elements[`apagar_${mode}`]?.checked) delete next[atlas];
      if (!found[mode]) continue;
      const cut = atlasOf(found[mode].image, found[mode].result);
      if (!cut) { toast(`Diga ao menos um sinal em ${title.toLowerCase()}.`); return false; }
      next[atlas] = cut;
    }
    next.numeros_id = el.elements.numeros_id?.value ?? '';
    // Imagem conhecida que traz letras e números já entrega os dois.
    if (found.letras?.result.known && !found.numeros && !next.numeros_id) {
      try { next.atlas_num = atlasOf(found.letras.image, read(found.letras.image, 'numeros')) ?? next.atlas_num; } catch { /* essa imagem não tem números */ }
    }
    delete next.alfabeto;
    delete next.numeros;
    if (!await saveEntry(entry, { sheet: next })) return false;
    done();
    return true;
  });
  dialog.querySelectorAll('[data-file]').forEach((input) => {
    input.onchange = () => {
      const mode = input.dataset.file;
      const box = dialog.querySelector(`[data-preview=${mode}]`);
      delete found[mode];
      box.textContent = '';
      const file = input.files[0];
      if (!file) return;
      busy[mode] = open(file).then((image) => {
        const result = read(image, mode);
        if (!result.known) number(result, MODES[mode].sequence);
        found[mode] = { image, result };
        preview(box, image, result, mode);
      }).catch((err) => { input.value = ''; toast(err.message); });
    };
  });
}
