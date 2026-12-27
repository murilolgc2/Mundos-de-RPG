// Parentesco calculado a partir das ligações. Cada linha diz: "relative_id é <role> de person_id".
export const ROLES = [['pai', 'Pai'], ['mae', 'Mãe'], ['filho', 'Filho'], ['filha', 'Filha'], ['esposo', 'Esposo'], ['esposa', 'Esposa'],
  ['ex_esposo', 'Ex-esposo'], ['ex_esposa', 'Ex-esposa'], ['amante', 'Amante'], ['primo', 'Primo'], ['prima', 'Prima'], ['tio', 'Tio'], ['tia', 'Tia'], ['avo', 'Avô'], ['avo_f', 'Avó'], ['bisavo', 'Bisavô'], ['bisavo_f', 'Bisavó'], ['tataravo', 'Tataravô'], ['tataravo_f', 'Tataravó'], ['irmao', 'Irmão'], ['irma', 'Irmã'], ['criador', 'Criador(a)'], ['criacao', 'Criação']];
export const SIBLING = ['irmao', 'irma'];
export const CREATION = ['criador', 'criacao'];
// Criador → criação. Não é laço de sangue: não entra no parentesco de família nem na sucessão.
export const creationEdges = (rows) => rows.flatMap((r) => r.role === 'criador' ? [{ parent: r.relative_id, child: r.person_id }]
  : r.role === 'criacao' ? [{ parent: r.person_id, child: r.relative_id }] : []);
// Irmãos marcados à mão contam como filhos de um pai em comum desconhecido. Avós e tios marcados viram
// uma corrente de pais desconhecidos, para o parentesco continuar sozinho a partir deles.
export const bloodEdges = (rows) => {
  const siblings = rows.filter((r) => SIBLING.includes(r.role));
  const guessed = rows.filter((r) => ELDERS[r.role]).flatMap((r) => {
    const key = `~${r.id ?? `${r.person_id}${r.role}${r.relative_id}`}`;
    const gap = ELDERS[r.role];
    const uncle = gap === 1;
    // Para o tio, a corrente sobe duas gerações até os pais que ele divide com o pai desconhecido.
    const steps = uncle ? 2 : gap;
    const chain = Array.from({ length: steps - 1 }, (_, i) => `${key}.${i}`);
    const top = uncle ? `${key}.avo` : r.relative_id;
    const path = [...chain, top];
    const mine = [r.person_id, ...siblings.filter((s) => s.person_id === r.person_id || s.relative_id === r.person_id)
      .map((s) => (s.person_id === r.person_id ? s.relative_id : s.person_id))];
    return [...mine.map((child) => ({ parent: path[0], child })),
      ...path.slice(1).map((parent, i) => ({ parent, child: path[i] })),
      ...(uncle ? [{ parent: top, child: r.relative_id }] : [])].map((e) => ({ ...e, adopted: false }));
  });
  return [...parentEdges(rows), ...siblings.flatMap((r) => [r.person_id, r.relative_id]
    .map((child) => ({ parent: `~${r.id ?? r.person_id + r.relative_id}`, child, adopted: false }))), ...guessed];
};
export const COUPLE = ['esposo', 'esposa', 'ex_esposo', 'ex_esposa', 'amante'];
const PARTNER = { esposo: ['Esposo', 'Esposa', 'Cônjuge'], ex: ['Ex-esposo', 'Ex-esposa', 'Ex-cônjuge'], amante: ['Amante', 'Amante', 'Amante'] };
const between = (r, a, b) => (r.person_id === a && r.relative_id === b) || (r.person_id === b && r.relative_id === a);
const UP = ['pai', 'mae'];
const DOWN = ['filho', 'filha'];
const COUSIN = ['primo', 'prima'];
// Parentes mais velhos que dá para marcar sem cadastrar os pais: quantas gerações acima cada um fica.
export const ELDERS = { tio: 1, tia: 1, avo: 2, avo_f: 2, bisavo: 3, bisavo_f: 3, tataravo: 4, tataravo_f: 4 };
export const ELDER = Object.keys(ELDERS);
const ELDER_M = ['tio', 'avo', 'bisavo', 'tataravo'];
const ELDER_F = ['tia', 'avo_f', 'bisavo_f', 'tataravo_f'];

export const parentEdges = (rows) => rows.flatMap((r) => UP.includes(r.role) ? [{ parent: r.relative_id, child: r.person_id, adopted: r.adopted }]
  : DOWN.includes(r.role) ? [{ parent: r.person_id, child: r.relative_id, adopted: r.adopted }] : []);

function gender(rows, id, sexes) {
  if (sexes[id]) return sexes[id] === 'f' ? 1 : 0;
  const roles = rows.filter((r) => r.relative_id === id).map((r) => r.role);
  if (roles.some((role) => ['pai', 'filho', 'primo', 'esposo', 'ex_esposo', 'irmao', ...ELDER_M].includes(role))) return 0;
  return roles.some((role) => ['mae', 'filha', 'prima', 'esposa', 'ex_esposa', 'irma', ...ELDER_F].includes(role)) ? 1 : 2;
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
  let blood = bloodKin(rows, id, other, sexes);
  const made = creationEdges(rows).find((e) => (e.parent === id && e.child === other) || (e.parent === other && e.child === id));
  if (made) {
    const word = made.child === other ? 'Criação' : ['Criador', 'Criadora', 'Criador(a)'][gender(rows, other, sexes)];
    blood = blood ? `${word} (${blood})` : word;
  }
  const couple = rows.find((r) => COUPLE.includes(r.role) && between(r, id, other));
  if (!couple) return blood;
  const kind = couple.role === 'amante' ? 'amante' : couple.role.startsWith('ex_') ? 'ex' : 'esposo';
  const label = PARTNER[kind][gender(rows, other, sexes)];
  return blood ? `${label} (${blood})` : label;
}

function bloodKin(rows, id, other, sexes) {
  const edges = bloodEdges(rows);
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

// Linhas da árvore, da geração mais antiga para a mais nova. Casais (e pais do mesmo filho) andam juntos,
// e irmãos ficam lado a lado, do mais velho para o mais novo.
export function generations(all, members, ages = {}, focus = members[0]) {
  // A criação não arrasta a família de ninguém: só as ligações de quem está em foco aparecem.
  const made = (r) => CREATION.includes(r.role);
  const rows = all.filter((r) => !made(r) || r.person_id === focus || r.relative_id === focus);
  const edges = [...parentEdges(rows), ...creationEdges(rows)];
  const ids = new Set(members);
  for (const id of ids) for (const r of rows.filter((x) => !made(x))) {
    if (r.person_id === id) ids.add(r.relative_id);
    if (r.relative_id === id) ids.add(r.person_id);
  }
  if (focus) ids.add(focus);
  for (const r of rows.filter(made)) { ids.add(r.person_id); ids.add(r.relative_id); }
  const inside = edges.filter((e) => ids.has(e.parent) && ids.has(e.child));
  const links = new Map([...ids].map((id) => [id, new Set()]));
  const join = (a, b) => { if (a !== b && links.has(a) && links.has(b)) { links.get(a).add(b); links.get(b).add(a); } };
  for (const r of rows) if (COUPLE.includes(r.role)) join(r.person_id, r.relative_id);
  const lineage = (x, y) => reach(inside, x).has(y) || reach(inside, y).has(x);
  for (const r of rows) if (SIBLING.includes(r.role) && !lineage(r.person_id, r.relative_id)) join(r.person_id, r.relative_id);
  for (const e of inside) for (const o of inside) if (o.child === e.child && !lineage(e.parent, o.parent)) join(e.parent, o.parent);

  // Cada grupo começa por quem tem menos ligações, para quem tem dois pares ficar no meio.
  const group = new Map();
  const groups = [];
  for (const start of [...ids].sort((a, b) => links.get(a).size - links.get(b).size)) {
    if (group.has(start)) continue;
    const list = [];
    const visit = (id) => { if (group.has(id)) return; group.set(id, groups.length); list.push(id); links.get(id).forEach(visit); };
    visit(start);
    for (let i = 0; i < list.length; i++) {
      // Quem tem vários pares vai para junto do meio deles.
      if (links.get(list[i]).size > 1 && i === 0 && list.length > 2) list.splice(1, 0, ...list.splice(0, 1));
    }
    groups.push(list);
  }
  // Tios e avós marcados à mão não são pais, mas ficam as suas gerações acima.
  const elders = rows.filter((r) => ELDER.includes(r.role) && ids.has(r.person_id) && ids.has(r.relative_id)).map((r) => ({ parent: r.relative_id, child: r.person_id, gap: ELDERS[r.role] }));
  const above2 = [...inside, ...elders];
  const between2 = above2.map((e) => [group.get(e.parent), group.get(e.child), e.gap ?? 1]).filter(([p, c]) => p !== c);
  const level = groups.map(() => 0);
  for (let pass = 0; pass < groups.length; pass++) for (const [p, c, gap] of between2) if (level[c] < level[p] + gap) level[c] = Math.min(level[p] + gap, groups.length * 4);
  groups.forEach((_, g) => {
    if (between2.some(([, c]) => c === g)) return;
    const below = between2.filter(([p]) => p === g).map(([, c, gap]) => level[c] - gap);
    if (below.length) level[g] = Math.min(...below);
  });
  const order = [...ids];
  const result = [];
  for (const value of [...new Set(level)].sort((a, b) => a - b)) {
    const above = result.at(-1) ?? [];
    const weight = (list) => {
      const places = above2.filter((e) => list.includes(e.child)).map((e) => above.indexOf(e.parent)).filter((i) => i >= 0);
      return places.length ? places.reduce((s, i) => s + i, 0) / places.length : above.length;
    };
    const age = (list) => Math.max(...list.map((id) => inside.some((e) => e.child === id) ? Number(ages[id]) || -1 : -1));
    const row = groups.filter((_, g) => level[g] === value)
      .sort((a, b) => weight(a) - weight(b) || age(b) - age(a) || order.indexOf(a[0]) - order.indexOf(b[0]));
    result.push(row.flat());
  }
  return result;
}
