import { upload } from './images.js';
// Histórias: capítulos de um livro ou lembranças de um personagem, com data no calendário do mundo.
import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { rich } from './lib.js';
import { period, readDate, order } from './dates.js';
import { attach, encode, decode, linkify } from './mention.js';

export const CATEGORIES = [['origem', 'Origem'], ['passado', 'Passado'], ['trajetoria', 'Trajetória']];
const byDate = (a, b) => order(a.start_year, a.start_month) - order(b.start_year, b.start_month) || a.title.localeCompare(b.title);

export function storiesHtml({ entry, stories, calendar, targets, editable }) {
  const one = (s) => `<article class="story"><div class="head"><h3>${esc(s.title)}${s.hidden ? ' <span class="tag">Oculta</span>' : ''}</h3>
      ${editable ? `<button class="ghost" data-story="${s.id}">Editar</button>` : ''}</div>
    <p class="when">${esc(period(s, calendar))}</p>${linkify(rich(s.body), targets)}</article>`;
  const own = stories.filter((s) => s.entry_id === entry.id).sort(byDate);
  const add = (category, text) => editable ? `<button data-new-story="${category}">${text}</button>` : '';
  if (entry.kind === 'historias') {
    return `<div class="head"><h2>Histórias</h2>${add('', '+ Escrever história')}</div>${own.map(one).join('') || '<p>Nenhuma história escrita ainda.</p>'}`;
  }
  // No personagem, "História" junta quantas histórias quiser, além das três partes da vida.
  return [['', 'História'], ...CATEGORIES].map(([key, label]) => {
    const list = own.filter((s) => (s.category ?? '') === key);
    return `<div class="head"><h2>${label}</h2>${add(key, '+ Escrever')}</div>${list.map(one).join('') || '<p class="muted">Nada escrito ainda.</p>'}`;
  }).join('');
}

// Dia (se houver), mês, ano e, com marco divisor, de que lado dele.
export function dateFields(prefix, legend, value, calendar, { day = false, required = false } = {}) {
  const era = calendar.divisor ? `<label>Marcação<select name="${prefix}_era">${[['depois', calendar.depois], ['antes', calendar.antes]].map(([v, t]) =>
    `<option value="${v}" ${(value?.ano < 0 ? 'antes' : 'depois') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '';
  const num = (name, label, val, extra) => `<label>${label}<input name="${prefix}_${name}" type="number" step="1" ${extra} ${required ? 'required' : ''} value="${val ?? ''}"></label>`;
  return `<fieldset class="date"><legend>${legend}</legend>
    ${day ? `<label>Dia (opcional)<input name="${prefix}_dia" type="number" min="1" max="99" value="${value?.dia ?? ''}"></label>` : ''}
    ${num('mes', 'Mês', value?.mes, 'min="1" max="12"')}
    ${num('ano', 'Ano', value ? (calendar.divisor ? Math.abs(value.ano) : value.ano) : '', calendar.divisor ? 'min="1"' : '')}${era}</fieldset>`;
}
export const takeDate = (el, prefix, calendar) => readDate(el.elements[`${prefix}_mes`].value, el.elements[`${prefix}_ano`].value,
  el.elements[`${prefix}_era`]?.value, calendar.divisor);

export function editStory(root, { story, entry, category, calendar, targets, canHide, done }) {
  const start = story && { mes: story.start_month, ano: story.start_year };
  const end = story && story.end_year !== null ? { mes: story.end_month, ano: story.end_year } : null;
  const dialog = openDialog(root, `<form><h2>${story ? 'Editar história' : 'Nova história'}</h2>
    <label>Título<input name="title" required maxlength="120" value="${esc(story?.title)}"></label>
    ${entry.kind === 'personagens' ? `<label>Parte da vida<select name="category">${[['', 'História'], ...CATEGORIES].map(([v, t]) => `<option value="${v}" ${v === (story ? story.category ?? '' : category) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
    <label class="check"><input type="checkbox" name="range" ${end ? 'checked' : ''}> A história tem início e fim</label>
    ${dateFields('start', 'Data', start, calendar, { required: true })}
    <div data-end>${dateFields('end', 'Fim', end, calendar)}</div>
    <label>Texto <small class="muted">Digite { para mencionar; # Título # cria um título e &lt;&gt; põe uma imagem.</small><textarea name="body" rows="12" maxlength="20000">${esc(decode(story?.body, targets))}</textarea></label>
    ${canHide ? `<label class="check"><input type="checkbox" name="hidden" ${story?.hidden ? 'checked' : ''}> Esconder dos jogadores</label>` : ''}
    <div class="row end actions">${story ? '<button type="button" class="danger" data-remove>Apagar</button>' : ''}<button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const title = el.elements.title.value.trim();
    const from = takeDate(el, 'start', calendar);
    const ranged = el.elements.range.checked;
    const to = ranged ? takeDate(el, 'end', calendar) : null;
    if (!title) { toast('Dê um título.'); return false; }
    if (!from || (ranged && !to)) { toast('Preencha mês (1 a 12) e ano.'); return false; }
    if (to && order(to.ano, to.mes) < order(from.ano, from.mes)) { toast('O fim não pode ser antes do início.'); return false; }
    const values = { title, body: encode(el.elements.body.value.trim(), targets), start_year: from.ano, start_month: from.mes,
      end_year: to?.ano ?? null, end_month: to?.mes ?? null,
      ...(entry.kind === 'personagens' ? { category: el.elements.category.value || null } : {}),
      ...(canHide ? { hidden: el.elements.hidden.checked } : {}) };
    const query = story ? db.from('stories').update(values).eq('id', story.id).eq('updated_at', story.updated_at)
      : db.from('stories').insert({ rpg_id: entry.rpg_id, entry_id: entry.id, ...values });
    const { data, error } = await query.select('id');
    if (error) { toast('Não foi possível salvar. Tente de novo.'); return false; }
    if (!data.length) { toast('Outra pessoa alterou isto. Copie seu texto, feche e abra de novo.'); return false; }
    done();
    return true;
  });
  const form = dialog.querySelector('form');
  const endBox = dialog.querySelector('[data-end]');
  form.elements.range.onchange = () => { endBox.hidden = !form.elements.range.checked; };
  endBox.hidden = !form.elements.range.checked;
  attach(form.elements.body, targets, (file) => upload(entry.rpg_id, file));
  const remove = dialog.querySelector('[data-remove]');
  if (remove) remove.onclick = async () => {
    if (!confirm(`Apagar "${story.title}"?`)) return;
    const { data, error } = await db.from('stories').delete().eq('id', story.id).select('id');
    if (error || !data.length) return toast('Não foi possível apagar.');
    dialog.close();
    done();
  };
}
