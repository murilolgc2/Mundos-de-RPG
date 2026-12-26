// Parentesco calculado a partir das ligações. Cada linha diz: "relative_id é <role> de person_id".
export const ROLES = [['pai', 'Pai'], ['mae', 'Mãe'], ['filho', 'Filho'], ['filha', 'Filha'], ['primo', 'Primo'], ['prima', 'Prima']];
const UP = ['pai', 'mae'];
const DOWN = ['filho', 'filha'];
const COUSIN = ['primo', 'prima'];

export const parentEdges = (rows) => rows.flatMap((r) => UP.includes(r.role) ? [{ parent: r.relative_id, child: r.person_id, adopted: r.adopted }]
  : DOWN.includes(r.role) ? [{ parent: r.person_id, child: r.relative_id, adopted: r.adopted }] : []);

function gender(rows, id, sexes) {
  if (sexes[id]) return { m: 0, f: 1 }[sexes[id]] ?? 2;
  const roles = rows.filter((r) => r.relative_id === id).map((r) => r.role);
  if (roles.some((role) => ['pai', 'filho', 'primo'].includes(role))) return 0;
  return roles.some((role) => ['mae', 'filha', 'prima'].includes(role)) ? 1 : 2;
}

// Antepassados (ou descendentes) de alguém, com a distância em gerações. Visita cada um uma vez.
export function reach(edges, id, from = 'child', to = 'parent') {
  const found = new Map([[id, { d: 0, adopted: false }]]);
  for (const current of found.keys()) {
    const { d, adopted } = found.get(current);
    for (const e of edges) if (e[from] === current && !found.has(e[to])) found.set(e[to], { d: d + 1, adopted: adopted || e.adopted });
  }
  return found;
}

const DIRECT_UP = [['Pai', 'Mãe', 'Pai/mãe'], ['Avô', 'Avó', 'Avô/avó'], ['Bisavô', 'Bisavó', 'Bisavô/avó'], ['Tataravô', 'Tataravó', 'Tataravô/avó']];
const DIRECT_DOWN = [['Filho', 'Filha', 'Filho(a)'], ['Neto', 'Neta', 'Neto(a)'], ['Bisneto', 'Bisneta', 'Bisneto(a)'], ['Tataraneto', 'Tataraneta', 'Tataraneto(a)']];
const UNCLES = [['Tio', 'Tia', 'Tio(a)'], ['Tio-avô', 'Tia-avó', 'Tio(a)-avô(ó)'], ['Tio-bisavô', 'Tia-bisavó', 'Tio(a)-bisavô(ó)']];
const NEPHEWS = [['Sobrinho', 'Sobrinha', 'Sobrinho(a)'], ['Sobrinho-neto', 'Sobrinha-neta', 'Sobrinho(a)-neto(a)'], ['Sobrinho-bisneto', 'Sobrinha-bisneta', 'Sobrinho(a)-bisneto(a)']];

// O que "other" é de "id". Devolve null quando não há parentesco conhecido.
export function kinship(rows, id, other, sexes = {}) {
  if (id === other) return null;
  const edges = parentEdges(rows);
  const g = gender(rows, other, sexes);
  const mineUp = reach(edges, id);
  let best;
  for (const [ancestor, b] of reach(edges, other)) {
    const a = mineUp.get(ancestor);
    if (a && (!best || a.d + b.d < best.m + best.n)) best = { m: a.d, n: b.d, adopted: a.adopted || b.adopted };
  }
  if (!best) {
    const row = rows.find((r) => COUSIN.includes(r.role) && ((r.person_id === id && r.relative_id === other) || (r.person_id === other && r.relative_id === id)));
    return row ? `${['Primo', 'Prima', 'Primo(a)'][g]} de ${row.degree}º grau` : null;
  }
  const { m, n, adopted } = best;
  let words;
  let extra = '';
  if (!n) words = DIRECT_UP[m - 1];
  else if (!m) words = DIRECT_DOWN[n - 1];
  else if (m === 1 && n === 1) words = ['Irmão', 'Irmã', 'Irmão(ã)'];
  else if (n === 1) words = UNCLES[m - 2];
  else if (m === 1) words = NEPHEWS[n - 2];
  else if (Math.min(m, n) <= 7) {
    words = ['Primo', 'Prima', 'Primo(a)'];
    extra = ` de ${Math.min(m, n) - 1}º grau${m === n ? '' : n < m ? ' (geração acima)' : ' (geração abaixo)'}`;
  }
  if (!words) return 'Parente distante';
  if (adopted) extra += m + n === 1 ? ` ${['adotivo', 'adotiva', 'adotivo(a)'][g]}` : ' (por adoção)';
  return words[g] + extra;
}

// Linhas da árvore, da geração mais antiga para a mais nova, com todos os ligados aos membros.
export function generations(rows, members) {
  const edges = parentEdges(rows);
  const ids = new Set(members);
  for (const id of ids) for (const r of rows) {
    if (r.person_id === id) ids.add(r.relative_id);
    if (r.relative_id === id) ids.add(r.person_id);
  }
  const inside = edges.filter((e) => ids.has(e.parent) && ids.has(e.child));
  const level = new Map([...ids].map((id) => [id, 0]));
  for (let pass = 0; pass < ids.size; pass++) {
    for (const e of inside) if (level.get(e.child) <= level.get(e.parent)) level.set(e.child, Math.min(level.get(e.parent) + 1, ids.size));
  }
  // Quem entrou na família sem pais cadastrados fica logo acima dos filhos.
  for (const id of ids) {
    if (inside.some((e) => e.child === id)) continue;
    const below = inside.filter((e) => e.parent === id).map((e) => level.get(e.child));
    if (below.length) level.set(id, Math.min(...below) - 1);
  }
  const result = [];
  for (const value of [...new Set(level.values())].sort((a, b) => a - b)) {
    const above = result.at(-1) ?? [];
    const weight = (id) => {
      const places = inside.filter((e) => e.child === id).map((e) => above.indexOf(e.parent)).filter((i) => i >= 0);
      return places.length ? places.reduce((s, i) => s + i, 0) / places.length : above.length;
    };
    result.push([...ids].filter((id) => level.get(id) === value).sort((a, b) => weight(a) - weight(b)));
  }
  return result;
}
