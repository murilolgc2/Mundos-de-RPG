import { PEOPLE } from './rules.js';

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Calendário do mundo. Anos antes do marco são negativos; não existe ano zero quando há marco.
const int = (v) => /^-?\d{1,7}$/.test(String(v ?? '').trim()) ? Number(v) : null;

// Só o ano conta. Devolve null se estiver vazio ou inválido.
export function readDate(ano, era, divisor) {
  let y = int(ano);
  if (y === null || (divisor && y === 0)) return null;
  if (divisor) y = era === 'antes' ? -Math.abs(y) : Math.abs(y);
  return { ano: y };
}
export const readWhen = readDate;

export function readCalendar(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const word = (v, fallback) => String(v ?? '').trim().slice(0, 12) || fallback;
  const ano = int(s.hoje?.ano);
  return { divisor: !!s.divisor, antes: word(s.antes, 'A.C'), depois: word(s.depois, 'D.C'), marco: String(s.marco ?? '').slice(0, 2000),
    marco_id: String(s.marco_id ?? ''), hoje: ano !== null ? { ano } : null };
}

export const yearText = (ano, cal) => cal.divisor ? `${Math.abs(ano)} ${ano < 0 ? cal.antes : cal.depois}` : `${ano}`;
export const dateText = ({ ano }, cal) => yearText(ano, cal);
export const period = (s, cal) => {
  const start = yearText(s.start_year, cal);
  return s.end_year === null || s.end_year === undefined || s.end_year === s.start_year ? start : `${start} a ${yearText(s.end_year, cal)}`;
};
export const order = (ano) => ano;

// Os eventos entram na linha do tempo pela data ou, sem ela, antes ou depois de outro acontecimento.
export function eventItems(entries) {
  return entries.filter((e) => e.kind === 'eventos').map((e) => {
    const { data, fim, rel, menor } = e.sheet ?? {};
    const dated = Number.isInteger(data?.ano);
    return { id: e.id, event: e, title: e.name, hidden: e.hidden, minor: menor === '1', start_year: dated ? data.ano : null,
      end_year: dated && Number.isInteger(fim?.ano) ? fim.ano : null,
      rel: !dated && (rel?.quando === 'antes' || rel?.quando === 'depois') ? rel : null };
  }).filter((i) => i.start_year !== null || i.rel);
}

// Nascimentos: o ano escrito na ficha ou, para quem está vivo, o ano atual do mundo menos a idade.
export function birthItems(entries, calendar) {
  return entries.filter((e) => PEOPLE.includes(e.kind)).flatMap((e) => {
    const { nascimento, idade, estado } = e.sheet ?? {};
    let year = int(nascimento);
    const estimated = year === null;
    const age = int(idade);
    if (estimated) {
      if (!calendar.hoje || age === null || age < 0 || estado === 'morto' || estado === 'desconhecido') return [];
      year = calendar.hoje.ano - age;
      if (calendar.divisor && calendar.hoje.ano > 0 && year <= 0) year -= 1; // não existe ano zero
    }
    return [{ id: `nascimento-${e.id}`, person: e, title: `Nascimento de ${e.name}`, hidden: e.hidden, minor: true, estimated, start_year: year, end_year: null }];
  });
}

// O evento ou a história que marca a troca de contagem sai das datas e ocupa o lugar do divisor.
// Vale o escolhido no calendário ou, sem escolha, o que tiver o mesmo nome escrito no marco.
export function takeMark(items, calendar, text) {
  const wanted = fold(text ?? '').trim();
  const mark = !calendar.divisor ? null : items.find((i) => i.id === calendar.marco_id)
    ?? (wanted && items.find((i) => !i.person && fold(i.title).trim() === wanted)) ?? null;
  if (!mark) return { mark: null, rest: items };
  const rest = items.filter((i) => i !== mark).map((i) => i.rel?.ref === mark.id ? { ...i, rel: { ...i.rel, ref: 'marco' } } : i);
  return { mark, rest };
}

// Linha do tempo: um ponto por data (o mais novo em cima) e faixas para períodos que se cruzam.
export function layout(stories, divisor = false) {
  const has = (v) => v !== null && v !== undefined;
  const key = (d) => order(d.ano);
  const ends = (s) => {
    const start = { ano: s.start_year };
    return [start, has(s.end_year) ? { ano: s.end_year } : start];
  };
  const dated = stories.filter((s) => has(s.start_year));
  const all = new Map();
  for (const s of dated) for (const d of ends(s)) if (!all.has(key(d))) all.set(key(d), d);
  const points = [...all.keys()].sort((a, b) => b - a).map((k) => all.get(k));
  const placed = new Map(dated.map((s) => { const [start, end] = ends(s); return [s.id, { story: s, top: all.get(key(end)), bottom: all.get(key(start)) }]; }));

  // Quem não tem data entra logo acima (depois) ou abaixo (antes) do acontecimento de referência.
  const put = (story, index, ano) => {
    const point = { ano, rel: story.rel };
    points.splice(index, 0, point);
    placed.set(story.id, { story, top: point, bottom: point });
  };
  const atMark = (story) => {
    const after = story.rel.quando === 'depois';
    const mark = points.findIndex((p) => p.ano < 0);
    const index = divisor ? (mark < 0 ? points.length : mark) : after ? 0 : points.length;
    put(story, index, after ? 1 : -1);
  };
  let pending = stories.filter((s) => !has(s.start_year) && s.rel);
  while (pending.length) {
    const ready = pending.find((s) => placed.has(s.rel.ref) || !pending.some((o) => o.id === s.rel.ref));
    const story = ready ?? pending[0]; // referências em círculo: uma delas vai para o marco
    const ref = placed.get(story.rel.ref);
    if (ref) {
      const after = story.rel.quando === 'depois';
      const at = points.indexOf(after ? ref.top : ref.bottom);
      put(story, after ? at : at + 1, (after ? ref.top : ref.bottom).ano < 0 ? -1 : 1);
    } else atMark(story);
    pending = pending.filter((s) => s !== story);
  }

  const items = [...placed.values()].map(({ story, top, bottom }) => ({ story, top: points.indexOf(top), bottom: points.indexOf(bottom) }))
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);
  const used = [];
  for (const item of items) {
    let lane = used.findIndex((bottom) => bottom < item.top);
    if (lane < 0) lane = used.length;
    used[lane] = item.bottom;
    item.lane = lane;
  }
  return { points, items, lanes: used.length };
}

// "Antes de X" ou "Depois do marco", para quem não tem data.
export const relText = (rel, byId) => `${rel.quando === 'antes' ? 'Antes' : 'Depois'} ${byId[rel.ref] ? `de ${byId[rel.ref].name}` : 'do marco'}`;
