// Sistema econômico: duas ou três moedas por sistema, da maior para a menor, e câmbio entre sistemas.
const positive = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
export const readNumber = positive;

// Cada moeda com o seu valor contado na menor. São 2 ou 3, com uma relação entre cada par vizinho.
export function coins(sheet = {}) {
  const list = sheet.moedas ?? [];
  const a = positive(sheet.taxa1);
  const b = list.length === 3 ? positive(sheet.taxa2) : 1;
  if (list.length < 2 || list.length > 3 || list.some((c) => !String(c?.nome ?? '').trim()) || !a || !b) return null;
  const values = list.length === 3 ? [a * b, b, 1] : [a, 1];
  return list.map((c, i) => ({ nome: c.nome, simbolo: c.simbolo ?? '', value: values[i] }));
}
// Uma quantia (na menor moeda) em moedas inteiras, começando pela maior.
export function breakdown(units, list) {
  let rest = Math.round(units);
  return list.map((c, i) => {
    const qty = i === list.length - 1 ? rest : Math.floor(rest / c.value + 1e-9);
    rest = Math.round(rest - qty * c.value);
    return { ...c, qty };
  });
}
// Quantas moedas principais do destino vale uma principal da origem, mesmo passando por outros sistemas.
export function rate(from, to, systems) {
  const edges = new Map();
  const link = (a, b, v) => { if (!edges.has(a)) edges.set(a, []); edges.get(a).push([b, v]); };
  for (const s of systems) {
    const value = positive(s.sheet?.cambio_valor);
    const other = s.sheet?.cambio_id;
    if (!value || !other || !systems.some((o) => o.id === other)) continue;
    link(s.id, other, value);
    link(other, s.id, 1 / value);
  }
  const queue = [[from, 1]];
  const seen = new Set([from]);
  while (queue.length) {
    const [at, so] = queue.shift();
    if (at === to) return so;
    for (const [next, v] of edges.get(at) ?? []) if (!seen.has(next)) { seen.add(next); queue.push([next, so * v]); }
  }
  return null;
}
// qty moedas da posição index do sistema from, na menor moeda do sistema to.
export function convert(qty, index, from, to, systems) {
  const mine = coins(from.sheet);
  const theirs = coins(to.sheet);
  const r = from.id === to.id ? 1 : rate(from.id, to.id, systems);
  if (!mine || !theirs || r === null || !(qty >= 0)) return null;
  return (qty * mine[index].value / mine[0].value) * r * theirs[0].value;
}

// A bolsa: uma linha por moeda (sistema e posição), somando repetidas e sem as zeradas.
export function walletRows(sheet = {}) {
  const total = new Map();
  for (const { s, c, q } of sheet.carteira ?? []) {
    if (!s || !(q > 0)) continue;
    const key = `${s}:${c}`;
    total.set(key, { s, c, q: (total.get(key)?.q ?? 0) + q });
  }
  return [...total.values()];
}
