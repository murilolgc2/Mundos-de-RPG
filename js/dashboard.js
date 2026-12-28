import { tidy } from './dialog.js';
import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { SECTIONS, tabOf, findSection, readDisplays, THEMES } from './lib.js';
import { urls } from './images.js';
import { thumb } from './crop.js';
import { buildTargets, plain } from './mention.js';

let timers = [];
export function stop() { timers.forEach(clearInterval); timers = []; }

const SOURCES = [['todos', 'Todas as fichas'], ...SECTIONS.flatMap((g) => g.items)
  .filter(([s]) => s !== 'linha-do-tempo').map(([s, t]) => [s, t])];

export async function dashboard({ found, can }) {
  const [entries, abilities] = await Promise.all([
    must(db.from('entries').select('*').eq('rpg_id', found.id).order('name')),
    must(db.from('abilities').select('*').eq('rpg_id', found.id).order('name')),
  ]);
  const displays = readDisplays(found.dashboard);
  // Fichas ocultas não passam nos displays, mesmo para o dono: a tela pode estar à vista da mesa.
  const visible = entries.filter((e) => !e.hidden);
  const shownIds = new Set(visible.map((e) => e.id));
  const pool = (source) => ['habilidades', 'aprendidas', 'geneticas'].includes(source)
    ? abilities.filter((a) => !a.hidden && (!a.entry_id || shownIds.has(a.entry_id)) && (source === 'habilidades' || tabOf(a) === source))
      .map((a) => ({ ...a, href: `#/rpg/${found.id}/${tabOf(a)}` }))
    : visible.filter((e) => source === 'todos' || e.kind === source)
      .map((e) => ({ ...e, href: `#/rpg/${found.id}/${e.kind}/${e.id}` }));
  const url = await urls([...visible, ...abilities].map((r) => r.image_path));

  const targets = buildTargets(entries, abilities, found.id, url);
  const html = `<header class="banner c-title"><h1>${esc(found.name)}</h1><p>${esc(found.description)}</p></header>
    ${can.manager ? '<div class="row end"><button class="quiet" data-setup>Personalizar painel</button></div>' : ''}
    <div class="displays">${displays.map((d, i) => `<section class="display t-${d.theme}" data-display="${i}">
      <h2>${esc(d.title)}</h2><div class="stage"></div>
      <div class="controls"><button class="ghost" data-prev aria-label="Anterior">‹</button><span></span><button class="ghost" data-next aria-label="Próximo">›</button></div></section>`).join('')}</div>`;

  function bind(root, refresh) {
    stop();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.querySelectorAll('[data-display]').forEach((box, n) => {
      const list = pool(displays[n].source);
      const stage = box.querySelector('.stage');
      const controls = box.querySelector('.controls');
      if (!list.length) {
        stage.innerHTML = `<p class="muted">Nada para mostrar em ${esc(SOURCES.find((s) => s[0] === displays[n].source)[1])} ainda.</p>`;
        controls.hidden = true;
        return;
      }
      let i = n % list.length;
      const show = () => {
        const it = list[i];
        stage.innerHTML = `<a class="slide" href="${it.href}">
          <div class="art">${thumb(url(it.image_path), it.name, it.crop)}</div>
          <strong>${esc(it.name)}</strong><p>${esc(plain(it.description, targets))}</p></a>`;
        controls.querySelector('span').textContent = `${i + 1} de ${list.length}`;
      };
      const go = (step) => { i = (i + step + list.length) % list.length; show(); };
      box.querySelector('[data-prev]').onclick = () => go(-1);
      box.querySelector('[data-next]').onclick = () => go(1);
      show();
      // Para enquanto o mouse ou o teclado está no display.
      if (!still && list.length > 1) timers.push(setInterval(() => { if (!box.matches(':hover, :focus-within')) go(1); }, 6000 + n * 700));
    });
    const setup = root.querySelector('[data-setup]');
    if (setup) setup.onclick = () => editor(root, found, displays, refresh);
  }
  return { html, bind };
}

function editor(root, found, current, refresh) {
  let list = current.map((d) => ({ ...d }));
  const dialog = document.createElement('dialog');
  dialog.className = 'wide';
  root.append(dialog);
  const options = (all, value) => all.map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${t}</option>`).join('');
  const read = () => { list = [...dialog.querySelectorAll('li')].map((li) => ({
    title: li.querySelector('input').value, source: li.querySelector('[data-source]').value, theme: li.querySelector('[data-theme]').value })); };
  const draw = () => {
    dialog.innerHTML = `<form method="dialog"><h2>Personalizar painel</h2><p class="muted">A ordem daqui é a ordem na página inicial.</p>
      <ol class="setup">${list.map((d, i) => `<li>
        <input aria-label="Título" maxlength="40" value="${esc(d.title)}">
        <select aria-label="O que passa" data-source>${options(SOURCES, d.source)}</select>
        <select aria-label="Tema" data-theme>${options(THEMES, d.theme)}</select>
        <button type="button" class="ghost" data-up="${i}" aria-label="Subir" ${i ? '' : 'disabled'}>↑</button>
        <button type="button" class="ghost" data-down="${i}" aria-label="Descer" ${i < list.length - 1 ? '' : 'disabled'}>↓</button>
        <button type="button" class="danger" data-drop="${i}" aria-label="Remover">✕</button></li>`).join('')}</ol>
      <button type="button" class="ghost" data-add ${list.length >= 12 ? 'disabled' : ''}>+ Adicionar display</button>
      <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button type="button" data-save>Salvar</button></div></form>`;
    const change = (sel, fn) => dialog.querySelectorAll(sel).forEach((b) => { b.onclick = () => { read(); fn(b); draw(); }; });
    const swap = (a, b) => { [list[a], list[b]] = [list[b], list[a]]; };
    change('[data-up]', (b) => swap(+b.dataset.up, b.dataset.up - 1));
    change('[data-down]', (b) => swap(+b.dataset.down, +b.dataset.down + 1));
    change('[data-drop]', (b) => list.splice(+b.dataset.drop, 1));
    change('[data-add]', () => list.push({ title: 'Novo display', source: 'todos', theme: 'noite' }));
    dialog.querySelectorAll('[data-source]').forEach((s) => { s.onchange = () => {
      const input = s.closest('li').querySelector('input');
      if (!input.value || input.value === 'Novo display' || SOURCES.some((o) => o[1] === input.value)) input.value = s.selectedOptions[0].text;
    }; });
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelector('[data-save]').onclick = async () => {
      read();
      const { data, error } = await db.from('rpgs').update({ dashboard: list }).eq('id', found.id).select('id');
      if (error || !data.length) return toast('Não foi possível salvar o painel.');
      dialog.close();
      refresh();
    };
  };
  draw();
  dialog.showModal();
  tidy(dialog);
  dialog.addEventListener('close', () => dialog.remove());
}
