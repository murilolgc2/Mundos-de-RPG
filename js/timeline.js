// Linha do tempo de baixo para cima: o começo fica no fim da página e o momento atual, no início.
import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { openDialog } from './dialog.js';
import { urls } from './images.js';
import { readCalendar, dateText, period, layout, eventItems, birthItems, takeMark, relText } from './dates.js';
import { buildTargets, attach, encode, decode, linkify, plain } from './mention.js';
import { dateFields, takeDate, CATEGORIES } from './stories.js';

export async function timeline({ found, can }) {
  const [entries, abilities, stories] = await Promise.all(['entries', 'abilities', 'stories']
    .map((t) => must(db.from(t).select('*').eq('rpg_id', found.id))));
  const url = await urls([...entries, ...abilities].map((r) => r.image_path));
  const targets = buildTargets(entries, abilities, found.id, url);
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const calendar = readCalendar(found.calendar);
  const moments = [...stories.filter((s) => byId[s.entry_id]), ...eventItems(entries)];
  const { mark, rest } = takeMark([...moments, ...birthItems(entries, calendar)], calendar, plain(calendar.marco, targets));
  const { points, items, lanes } = layout(rest, calendar.divisor);
  const colors = 5;
  const now = calendar.hoje ? dateText(calendar.hoje, calendar) : '';

  const when = (story) => story.rel ? relText(story.rel, byId) : period(story, calendar);
  const card = ({ story }, i) => {
    if (story.person) {
      return `<a class="event minor k${i % colors}" href="#/rpg/${found.id}/${story.person.kind}/${story.person.id}"><strong>${esc(story.title)}${story.hidden ? ' 🔒' : ''}</strong>${story.estimated ? ' <small>(pela idade)</small>' : ''}</a>`;
    }
    if (story.event) {
      return `<a class="event${story.minor ? ' minor' : ''} k${i % colors}" href="#/rpg/${found.id}/eventos/${story.event.id}"><strong>${esc(story.title)}${story.hidden ? ' 🔒' : ''}</strong>
        ${story.minor ? '' : `<span>${esc(when(story))}</span><small>Evento</small>`}</a>`;
    }
    const entry = byId[story.entry_id];
    const category = CATEGORIES.find((c) => c[0] === story.category)?.[1];
    return `<a class="event k${i % colors}" href="#/rpg/${found.id}/${entry.kind}/${entry.id}"><strong>${esc(story.title)}${story.hidden ? ' 🔒' : ''}</strong>
      <span>${esc(period(story, calendar))}</span><small>${category ? `${category} de ` : ''}${esc(entry.name)}</small></a>`;
  };
  // O evento ou a história da troca aparece no próprio divisor, com o começo do texto.
  const turning = () => {
    const text = plain(mark.event ? mark.event.description : mark.body, targets).trim();
    const dated = mark.start_year !== null && mark.start_year !== undefined;
    return `${card({ story: { ...mark, minor: false, rel: dated ? null : mark.rel } }, 0)}${text ? `<p>${esc(text.length > 240 ? `${text.slice(0, 240).trim()}…` : text)}</p>` : ''}`;
  };
  // O marco fica entre a contagem positiva (em cima) e a negativa (embaixo).
  let split = -1;
  if (calendar.divisor) { split = points.findIndex((p) => p.ano < 0); if (split < 0) split = points.length; }
  const rowOf = (i) => i + 1 + (split >= 0 && i >= split ? 1 : 0);
  const cells = points.map((p, i) => `<div class="date" style="grid-area:${rowOf(i)}/1">${p.rel ? (p.rel.quando === 'antes' ? 'antes' : 'depois') : esc(dateText(p, calendar))}</div>
    <div class="events" style="grid-area:${rowOf(i)}/${Math.max(lanes, 1) + 2}">${items.map((it, n) => it.top === i ? card(it, n) : '').join('')}</div>`).join('');
  const bars = items.map((it, n) => `<span class="bar k${n % colors}${it.top === it.bottom && (it.story.end_year ?? null) === null ? ' dot' : ''}" title="${esc(it.story.title)}"
    style="grid-column:${it.lane + 2};grid-row:${rowOf(it.top)}/${rowOf(it.bottom) + 1}"></span>`).join('');
  const divider = split >= 0 ? `<div class="divider" style="grid-row:${split + 1};grid-column:1/-1"><strong>${esc(calendar.depois)} ↑ &nbsp; ↓ ${esc(calendar.antes)}</strong>
    <div>${mark ? turning() : linkify(esc(calendar.marco), targets) || 'Marco divisor'}</div></div>` : '';

  const html = `<div class="head"><h1>Linha do tempo</h1>${now ? `<p class="now">Hoje no mundo: <strong>${esc(now)}</strong></p>` : ''}
      ${can.manager ? '<button class="quiet" data-calendar>Calendário e data atual</button>' : ''}</div>
    <section class="paper">${now ? `<p class="now end">▲ Momento atual: <strong>${esc(now)}</strong></p>` : ''}
      ${points.length || mark ? `<div class="timeline" style="grid-template-columns:auto repeat(${Math.max(lanes, 1)},14px) minmax(0,1fr)">${cells}${bars}${divider}</div><p class="muted">Início</p>`
      : '<p>Nada com data ainda. Escreva uma história com data ou crie um evento e diga quando aconteceu.</p>'}</section>`;

  function bind(root, refresh) {
    const button = root.querySelector('[data-calendar]');
    if (button) button.onclick = () => editCalendar(root, found, calendar, targets, moments, refresh);
  }
  return { html, bind };
}

function editCalendar(root, found, calendar, targets, moments, done) {
  const choices = [...moments].sort((a, b) => a.title.localeCompare(b.title)).map((m) => `<option value="${m.id}" ${m.id === calendar.marco_id ? 'selected' : ''}>${esc(m.title)} (${m.event ? 'evento' : 'história'})</option>`).join('');
  const word = (name, label) => `<label>${label}<input name="${name}" maxlength="12" value="${esc(calendar[name])}"></label>`;
  // Os campos de data mostram as duas marcações sempre que o marco estiver ligado no formulário.
  const dialog = openDialog(root, `<form><h2>Calendário e data atual</h2>
    <label class="check"><input type="checkbox" name="divisor" ${calendar.divisor ? 'checked' : ''}> Há um marco que divide a contagem (como A.C e D.C)</label>
    <div data-split>${word('antes', 'Marcação antes do marco')}${word('depois', 'Marcação depois do marco')}
      <label>Evento ou história da troca <small class="muted">Ocupa o lugar do divisor na linha do tempo.</small><select name="marco_id"><option value="">Nenhum (usar o texto abaixo)</option>${choices}</select></label>
      <label>O que marca a divisão <small class="muted">Um evento, uma pessoa ou algo; digite { para mencionar.</small><textarea name="marco" rows="2" maxlength="500">${esc(decode(calendar.marco, targets))}</textarea></label></div>
    ${dateFields('hoje', 'Momento atual do mundo', calendar.hoje, { ...calendar, divisor: true })}
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const divisor = el.elements.divisor.checked;
    const next = { divisor, antes: el.elements.antes.value.trim(), depois: el.elements.depois.value.trim(), marco: encode(el.elements.marco.value.trim(), targets), marco_id: el.elements.marco_id.value };
    if (el.elements.hoje_ano.value) {
      const date = takeDate(el, 'hoje', { divisor });
      if (!date) { toast('No momento atual, preencha um ano válido.'); return false; }
      next.hoje = date;
    }
    const { data, error } = await db.from('rpgs').update({ calendar: next }).eq('id', found.id).select('id');
    if (error || !data.length) { toast('Não foi possível salvar o calendário.'); return false; }
    done();
    return true;
  });
  const form = dialog.querySelector('form');
  const sync = () => {
    const on = form.elements.divisor.checked;
    dialog.querySelector('[data-split]').hidden = !on;
    form.elements.hoje_era.closest('label').hidden = !on;
  };
  form.elements.divisor.onchange = sync;
  sync();
  attach(form.elements.marco, targets);
}
