import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { SHEET_CARDS, sheetCards, balance } from './lib.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const DNA = '<path d="M7 2c0 6 10 8 10 14 0 3-2 5-3 6M17 2c0 6-10 8-10 14 0 3 2 5 3 6M8.5 6h7M9 18h6"/>';
const ICONS = {
  raca: svg(DNA), raca2: svg(`<g transform="translate(-3 0)">${DNA}</g><path d="M18.5 9.5v5M16 12h5"/>`),
  prof: svg('<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2-5.6 3.2 1.3-6.2L3 9.500l6.3-.7z"/>'),
  classe: svg('<path d="M4 4h16v7c0 5-4 8-8 10-4-2-8-5-8-10z"/>'),
  afil: svg('<path d="M6 3h12v18l-6-5-6 5z"/>'),
  arma: svg('<path d="M20 3l-1 5-9 9-3-3 9-9zM5 13l6 6M7 17l-3 3"/>'),
  pet: svg('<path d="M3 3l6 4h6l6-4-2 9-4 5-1 4h-4l-1-4-4-5zM8 11l2 1.500M16 11l-2 1.500"/>'),
  origem: svg('<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>'),
  cla: svg('<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="20" r="2"/><path d="M6 7c0 4 3 6 6 6s6-2 6-6M12 13v5"/>'),
  armadura: svg('<path d="M4 20v-8a8 8 0 0 1 16 0v3l-7 1v-4h7M4 20h7l2-4"/>'),
  artefato: svg('<circle cx="12" cy="15" r="6"/><path d="M9 9.500L7 6l2-3h6l2 3-2 3.500"/>'),
};
const STATES = { vivo: 'Vivo', morto: 'Morto', desconhecido: 'Desconhecido' };
const COUNTERS = [['nivel', 'Nível'], ['xp', 'XP'], ['xp_prox', 'XP necessário'], ['vida', 'Vida'], ['vida_max', 'Vida máxima'], ['moedas', 'Moedas']];

export function sheetHtml(entry, picture, byId, href) {
  const data = entry.sheet ?? {};
  const card = (c) => `<section class="trait">${ICONS[c.key]}<div><h2>${c.label}</h2>
    ${c.name ? `<strong>${c.link ? `<a href="${href(c.link)}">${esc(c.name)}</a>` : esc(c.name)}</strong>` : ''}
    ${c.text ? `<p>${esc(c.text)}</p>` : ''}</div></section>`;
  const [left, right] = balance(sheetCards(entry, byId));
  const bag = String(data.mochila ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const stats = COUNTERS.filter(([key]) => String(data[key] ?? '').trim());
  return `<div class="paper hero">
      <header><h1>${esc(entry.name)}</h1>${data.titulo ? `<p>${esc(data.titulo)}</p>` : ''}</header>
      <div class="side-l">${left.map(card).join('')}</div>
      <div class="figure">${picture}</div>
      <div class="side-r">${right.map(card).join('')}</div>
      ${STATES[data.estado] ? `<p class="state">Estado: <strong>${STATES[data.estado]}</strong></p>` : ''}
    </div>
    ${stats.length ? `<dl class="paper stats">${stats.map(([key, label]) => `<div><dt>${label}</dt><dd>${esc(data[key])}</dd></div>`).join('')}</dl>` : ''}
    ${bag.length ? `<section class="paper bag"><h2>Mochila</h2><ul>${bag.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>` : ''}`;
}

export function editSheet(root, entry, races, clans, done) {
  const data = entry.sheet ?? {};
  const options = (list, chosen, empty) => [['', empty], ...list.map((e) => [e.id, e.name])]
    .map(([v, t]) => `<option value="${v}" ${v === (chosen ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const input = (name, label, max = 80) => `<label>${label}<input name="${name}" maxlength="${max}" value="${esc(data[name])}"></label>`;
  const area = (name, label, max, rows) => `<label>${label}<textarea name="${name}" rows="${rows}" maxlength="${max}">${esc(data[name])}</textarea></label>`;
  const linked = { raca: ['race_id', races, entry.race_id], raca2: ['raca2_id', races, data.raca2_id], cla: ['clan_id', clans, entry.clan_id] };
  const group = ([key, label, , second = 'desc', secondLabel]) => {
    const [field, list, chosen] = linked[key] ?? [];
    return `<fieldset><legend>${label}</legend>
      ${field ? `<label>Ficha ligada<select name="${field}">${options(list, chosen, 'Nenhuma (escrever o nome)')}</select></label>` : ''}
      ${input(`${key}_nome`, 'Nome')}${second === 'desc' ? area(`${key}_desc`, 'Descrição', 800, 2) : input(`${key}_${second}`, secondLabel)}</fieldset>`;
  };
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<form data-sheet-form><h2>Editar ficha</h2><p class="muted">Só aparece na ficha o que você preencher.</p>
    ${input('titulo', 'Título')}
    <label>Estado<select name="estado">${[['', 'Não mostrar'], ...Object.entries(STATES)].map(([v, t]) => `<option value="${v}" ${v === (data.estado ?? '') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${SHEET_CARDS.map(group).join('')}
    <fieldset><legend>Números</legend>${COUNTERS.map(([key, label]) => input(key, label, 12)).join('')}</fieldset>
    ${area('mochila', 'Mochila (um item por linha)', 4000, 6)}
    <div class="row end"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`;
  root.append(dialog);
  dialog.showModal();
  dialog.addEventListener('close', () => dialog.remove());
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
  const el = dialog.querySelector('form');
  el.onsubmit = async (e) => {
    e.preventDefault();
    const { race_id, clan_id, ...fields } = Object.fromEntries(new FormData(el));
    const sheet = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    const save = el.querySelector('[data-save]');
    save.disabled = true;
    // updated_at impede sobrescrever o que outra pessoa salvou enquanto a janela estava aberta.
    const { data: rows, error } = await db.from('entries').update({ sheet, race_id: race_id || null, clan_id: clan_id || null })
      .eq('id', entry.id).eq('updated_at', entry.updated_at).select('id');
    if (error || !rows.length) {
      save.disabled = false;
      return toast(error ? 'Não foi possível salvar a ficha.' : 'Outra pessoa alterou esta ficha. Copie seu texto, feche e abra de novo.');
    }
    dialog.close();
    done();
  };
}
