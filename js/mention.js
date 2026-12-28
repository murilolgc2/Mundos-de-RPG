// Menções: enquanto se escreve, "{" busca o que está cadastrado. O texto guarda {#id}; a tela mostra o nome.
import { escapeHtml as esc, originLabel, tabOf, TYPED, stripImages } from './lib.js';
import { frame, readCrop } from './crop.js';

const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const previews = new Map();
export function buildTargets(entries, abilities, rpgId, url) {
  const kind = (e) => e.kind === 'historias' ? 'Livro' : e.kind === 'afiliacoes' ? 'Afiliação' : originLabel(e.kind, TYPED[e.kind] ? e : undefined);
  const list = [
    ...entries.map((e) => ({ id: e.id, name: e.name, type: kind(e), href: `#/rpg/${rpgId}/${e.kind}/${e.id}`, image: url(e.image_path), crop: e.crop })),
    ...abilities.map((a) => {
      const owner = entries.find((e) => e.id === a.entry_id);
      return { id: a.id, name: a.name, type: 'Habilidade', href: `#/rpg/${rpgId}/${owner ? `${owner.kind}/${owner.id}` : tabOf(a)}`, image: url(a.image_path), crop: a.crop };
    }),
  ];
  // Nomes repetidos ganham o tipo, para dar para escolher.
  const count = new Map();
  for (const t of list) count.set(fold(t.name), (count.get(fold(t.name)) ?? 0) + 1);
  // Os mesmos dados servem à prévia de qualquer link para uma ficha.
  previews.clear();
  for (const t of list) if (!previews.has(t.href)) previews.set(t.href, t);
  return list.map((t) => ({ ...t, label: (count.get(fold(t.name)) > 1 ? `${t.name} (${t.type})` : t.name).replace(/[{}]/g, '') }));
}

export function openMention(text, caret) {
  const before = text.slice(0, caret);
  const start = before.lastIndexOf('{');
  if (start < 0 || /[{}\n#]/.test(before.slice(start + 1)) || caret - start > 60) return null;
  return { start, query: before.slice(start + 1) };
}

export function suggest(targets, query) {
  const q = fold(query.trim());
  const words = q.split(/\s+/);
  const score = (t) => { const name = fold(t.label); return name.startsWith(q) ? 0 : words.every((w) => `${name} ${fold(t.type)}`.includes(w)) ? 1 : 2; };
  return targets.map((t) => [score(t), t]).filter(([s]) => s < 2).sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label)).slice(0, 8).map(([, t]) => t);
}

// No campo de texto a imagem aparece como <imagem 1a2b3c4d>.
const codes = new Map();
const code = (path) => { const short = path.split('/')[1].slice(0, 8); codes.set(short, path); return `<imagem ${short}>`; };
export function encode(text, targets) {
  return String(text ?? '').replace(/<imagem ([\w-]+)>/g, (all, short) => codes.has(short) ? `<img:${codes.get(short)}>` : all).replace(/\{([^{}#\n]+)\}/g, (all, name) => {
    const found = targets.find((t) => fold(t.label) === fold(name.trim()));
    return found ? `{#${found.id}}` : all;
  });
}
const replaceIds = (text, targets, fn) => {
  const byId = new Map(targets.map((t) => [t.id, t]));
  return String(text ?? '').replace(/\{#([\w-]+)\}/g, (all, id) => fn(byId.get(id), all));
};
export const decode = (text, targets) => replaceIds(String(text ?? '').replace(/<img:([\w-]+\/[\w.-]+)>/g, (all, path) => code(path)), targets, (t, all) => t ? `{${t.label}}` : all);
export const plain = (text, targets) => replaceIds(stripImages(text), targets, (t) => t?.name ?? '???');
// Recebe HTML já escapado e troca as menções por links.
export const linkify = (html, targets) => replaceIds(String(html).replace(/&lt;img:([\w-]+\/[\w-]+\.(?:webp|png|gif|jpe?g))&gt;/g, '<img class="inline" data-path="$1" alt="">'), targets, (t) => t
  ? `<a class="mention" href="${esc(t.href)}" data-kind="${esc(t.type)}" data-img="${esc(t.image)}" data-crop="${Object.values(readCrop(t.crop)).join()}">${esc(t.name)}</a>`
  : '<span class="muted locked" data-locked tabindex="0">???</span>');

// Lista de sugestões embaixo do campo de texto.
// Digitar <> (ou tocar no botão) escolhe uma imagem e a põe naquele ponto do texto.
function images(field, upload) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true });
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost insert-image', textContent: 'Inserir imagem <>' });
  const status = Object.assign(document.createElement('small'), { className: 'muted' });
  field.closest('label').after(button, status, input);
  let at = null;
  const pick = (position) => { at = position; input.value = ''; input.click(); };
  button.onclick = () => pick(field.selectionStart);
  field.addEventListener('input', () => {
    const end = field.selectionStart;
    if (field.value.slice(end - 2, end) !== '<>') return;
    field.setRangeText('', end - 2, end, 'end');
    pick(end - 2);
  });
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    const save = field.form.querySelector('[data-save]');
    save.disabled = button.disabled = true;
    status.textContent = ' Enviando a imagem…';
    try {
      const path = await upload(file);
      field.setRangeText(code(path), at, at, 'end');
      status.textContent = '';
    } catch (error) {
      status.textContent = ` ${error.message}`;
    }
    save.disabled = button.disabled = false;
  };
}

export function attach(field, targets, upload) {
  if (upload) images(field, upload);
  const list = document.createElement('ul');
  list.className = 'suggest';
  list.hidden = true;
  field.after(list);
  let shown = [];
  let active = 0;
  let at = null;
  const close = () => { list.hidden = true; shown = []; };
  const paint = () => {
    list.innerHTML = shown.map((t, i) => `<li><button type="button" data-i="${i}" aria-current="${i === active}">${t.image ? frame(t.image, t.crop) : `<span class="initial">${esc([...t.name][0])}</span>`}<strong>${esc(t.label)}</strong><small>${esc(t.type)}</small></button></li>`).join('');
    list.hidden = !shown.length;
    list.querySelectorAll('button').forEach((b) => {
      b.onpointerdown = (e) => e.preventDefault();
      b.onclick = () => pick(shown[b.dataset.i]);
    });
  };
  const update = () => {
    at = openMention(field.value, field.selectionStart);
    shown = at ? suggest(targets, at.query) : [];
    active = 0;
    paint();
  };
  const pick = (t) => {
    const end = field.selectionStart;
    const rest = field.value.slice(end).replace(/^\}/, '');
    field.value = `${field.value.slice(0, at.start)}{${t.label}}${rest}`;
    const caret = at.start + t.label.length + 2;
    field.focus();
    field.setSelectionRange(caret, caret);
    close();
  };
  field.addEventListener('input', update);
  field.addEventListener('click', update);
  field.addEventListener('blur', () => setTimeout(close, 150));
  field.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(shown[active]); return; }
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    paint();
  });
}

// Ao passar o mouse em qualquer coisa que abre uma ficha, mostra o ícone e o nome. Oculto mostra só "?".
const HOVER = 'a[href^="#/rpg/"], [data-locked]';
export function watchMentions() {
  const box = document.createElement('div');
  box.className = 'peek';
  box.hidden = true;
  document.body.append(box);
  const hide = () => { box.hidden = true; };
  const show = (e) => {
    const link = e.target.closest?.(HOVER);
    if (!link) return;
    if (link.hasAttribute('data-locked')) box.innerHTML = '<span class="initial unknown">?</span>';
    else {
      const t = previews.get(link.getAttribute('href'));
      if (!t) return;
      box.innerHTML = `${t.image ? frame(t.image, t.crop) : `<span class="initial">${esc([...t.name][0])}</span>`}<strong>${esc(t.name)}</strong><small>${esc(t.type)} · clique para abrir</small>`;
    }
    box.hidden = false;
    const r = link.getBoundingClientRect();
    box.style.left = `${Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8))}px`;
    box.style.top = `${r.top > box.offsetHeight + 12 ? r.top - box.offsetHeight - 8 : r.bottom + 8}px`;
  };
  document.addEventListener('mouseover', show);
  document.addEventListener('focusin', show);
  document.addEventListener('mouseout', (e) => { if (e.target.closest?.(HOVER)) hide(); });
  document.addEventListener('focusout', hide);
  document.addEventListener('click', hide);
  addEventListener('scroll', hide, true);
  addEventListener('hashchange', hide);
}
