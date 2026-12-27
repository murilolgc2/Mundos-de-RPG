// Calendário do mundo. Anos antes do marco são negativos; não existe ano zero quando há marco.
const int = (v) => /^-?\d{1,7}$/.test(String(v ?? '').trim()) ? Number(v) : null;
const two = (n) => String(n).padStart(2, '0');

export function readDate(mes, ano, era, divisor) {
  const m = int(mes);
  let y = int(ano);
  if (!(m >= 1 && m <= 12) || y === null || (divisor && y === 0)) return null;
  if (divisor) y = era === 'antes' ? -Math.abs(y) : Math.abs(y);
  return { mes: m, ano: y };
}

export function readCalendar(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const word = (v, fallback) => String(v ?? '').trim().slice(0, 12) || fallback;
  const h = s.hoje ?? {};
  const [dia, mes, ano] = [int(h.dia), int(h.mes), int(h.ano)];
  return { divisor: !!s.divisor, antes: word(s.antes, 'A.C'), depois: word(s.depois, 'D.C'), marco: String(s.marco ?? '').slice(0, 2000),
    hoje: mes >= 1 && mes <= 12 && ano !== null ? { ...(dia >= 1 && dia <= 99 ? { dia } : {}), mes, ano } : null };
}

export const yearText = (ano, cal) => cal.divisor ? `${Math.abs(ano)} ${ano < 0 ? cal.antes : cal.depois}` : `${ano}`;
export const dateText = ({ dia, mes, ano }, cal) => `${mes && dia ? `${two(dia)}/` : ''}${mes ? `${two(mes)}/` : ''}${yearText(ano, cal)}`;
export const period = (s, cal) => {
  const start = dateText({ mes: s.start_month, ano: s.start_year }, cal);
  return s.end_year === null || s.end_year === undefined ? start : `${start} a ${dateText({ mes: s.end_month, ano: s.end_year }, cal)}`;
};
export const order = (ano, mes) => ano * 12 + mes;

// Data de um evento: o ano basta; mês e dia são opcionais. Devolve null se estiver vazia ou inválida.
export function readWhen(dia, mes, ano, era, divisor) {
  const m = int(mes);
  let y = int(ano);
  if (y === null || (divisor && y === 0) || (String(mes ?? '').trim() && !(m >= 1 && m <= 12))) return null;
  if (divisor) y = era === 'antes' ? -Math.abs(y) : Math.abs(y);
  const d = int(dia);
  return { ...(m && d >= 1 && d <= 99 ? { dia: d } : {}), ...(m ? { mes: m } : {}), ano: y };
}

// Os eventos entram na linha do tempo pela data ou, sem ela, antes ou depois de outro acontecimento.
export function eventItems(entries) {
  return entries.filter((e) => e.kind === 'eventos').map((e) => {
    const { data, fim, rel } = e.sheet ?? {};
    const dated = Number.isInteger(data?.ano);
    return { id: e.id, event: e, title: e.name, hidden: e.hidden, start_year: dated ? data.ano : null, start_month: dated ? data.mes ?? null : null, start_day: dated ? data.dia : null,
      end_year: dated && Number.isInteger(fim?.ano) ? fim.ano : null, end_month: dated ? fim?.mes ?? null : null,
      rel: !dated && (rel?.quando === 'antes' || rel?.quando === 'depois') ? rel : null };
  }).filter((i) => i.start_year !== null || i.rel);
}

// Linha do tempo: um ponto por data (o mais novo em cima) e faixas para períodos que se cruzam.
export function layout(stories, divisor = false) {
  const has = (v) => v !== null && v !== undefined;
  const key = (d) => order(d.ano, d.mes ?? 0);
  const ends = (s) => {
    const start = { ano: s.start_year, mes: s.start_month, ...(s.start_day ? { dia: s.start_day } : {}) };
    return [start, has(s.end_year) ? { ano: s.end_year, mes: s.end_month } : start];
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
