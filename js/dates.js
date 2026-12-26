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
export const dateText = ({ dia, mes, ano }, cal) => `${dia ? `${two(dia)}/` : ''}${two(mes)}/${yearText(ano, cal)}`;
export const period = (s, cal) => {
  const start = dateText({ mes: s.start_month, ano: s.start_year }, cal);
  return s.end_year === null || s.end_year === undefined ? start : `${start} a ${dateText({ mes: s.end_month, ano: s.end_year }, cal)}`;
};
export const order = (ano, mes) => ano * 12 + mes;

// Linha do tempo: um ponto por data (o mais novo em cima) e faixas para períodos que se cruzam.
export function layout(stories) {
  const ends = (s) => [{ ano: s.start_year, mes: s.start_month }, s.end_year === null || s.end_year === undefined ? { ano: s.start_year, mes: s.start_month } : { ano: s.end_year, mes: s.end_month }];
  const all = new Map();
  for (const s of stories) for (const d of ends(s)) all.set(order(d.ano, d.mes), d);
  const keys = [...all.keys()].sort((a, b) => b - a);
  const row = (d) => keys.indexOf(order(d.ano, d.mes));
  const items = stories.map((story) => { const [start, end] = ends(story); return { story, top: row(end), bottom: row(start) }; })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);
  const used = [];
  for (const item of items) {
    let lane = used.findIndex((bottom) => bottom < item.top);
    if (lane < 0) lane = used.length;
    used[lane] = item.bottom;
    item.lane = lane;
  }
  return { points: keys.map((k) => all.get(k)), items, lanes: used.length };
}
