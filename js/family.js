// Parentesco calculado a partir das ligações. Cada linha diz: "relative_id é <role> de person_id".
// As opções ficam no masculino; o que é gravado e mostrado segue o sexo de quem foi escolhido.
export const ROLES = [['pai', 'Pai'], ['filho', 'Filho'], ['irmao', 'Irmão'], ['esposo', 'Esposo'], ['ex_esposo', 'Ex-esposo'], ['viuvo', 'Viúvo'], ['amante', 'Amante'],
  ['sogro', 'Sogro'], ['ex_sogro', 'Ex-sogro'], ['cunhado', 'Cunhado'], ['ex_cunhado', 'Ex-cunhado'], ['tio', 'Tio'], ['avo', 'Avô'], ['bisavo', 'Bisavô'], ['tataravo', 'Tataravô'], ['primo', 'Primo'],
  ['criador', 'Criador'], ['criacao', 'Criação']];
const FEMALE = { pai: 'mae', filho: 'filha', irmao: 'irma', esposo: 'esposa', ex_esposo: 'ex_esposa', viuvo: 'viuva', sogro: 'sogra', ex_sogro: 'ex_sogra',
  cunhado: 'cunhada', ex_cunhado: 'ex_cunhada', tio: 'tia', avo: 'avo_f', bisavo: 'bisavo_f', tataravo: 'tataravo_f', primo: 'prima' };
export const storedRole = (role, sex) => (sex === 'f' && FEMALE[role]) || role;
export const IN_LAW = ['sogro', 'sogra', 'ex_sogro', 'ex_sogra', 'cunhado', 'cunhada', 'ex_cunhado', 'ex_cunhada'];
const PARENT_IN_LAW = ['sogro', 'sogra', 'ex_sogro', 'ex_sogra'];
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
export const COUPLE = ['esposo', 'esposa', 'ex_esposo', 'ex_esposa', 'viuvo', 'viuva', 'amante'];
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
  if (roles.some((role) => ['pai', 'filho', 'primo', 'esposo', 'ex_esposo', 'viuvo', 'sogro', 'ex_sogro', 'cunhado', 'ex_cunhado', 'irmao', ...ELDER_M].includes(role))) return 0;
  return roles.some((role) => ['mae', 'filha', 'prima', 'esposa', 'ex_esposa', 'viuva', 'sogra', 'ex_sogra', 'cunhada', 'ex_cunhada', 'irma', ...ELDER_F].includes(role)) ? 1 : 2;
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
export function kinship(rows, id, other, sexes = {}, dead = new Set()) {
  if (id === other) return null;
  let blood = bloodKin(rows, id, other, sexes);
  const made = creationEdges(rows).find((e) => (e.parent === id && e.child === other) || (e.parent === other && e.child === id));
  if (made) {
    const word = made.child === other ? 'Criação' : ['Criador', 'Criadora', 'Criador(a)'][gender(rows, other, sexes)];
    blood = blood ? `${word} (${blood})` : word;
  }
  const g = gender(rows, other, sexes);
  const with_ = (label) => (blood ? `${label} (${blood})` : label);
  const couple = rows.find((r) => COUPLE.includes(r.role) && between(r, id, other));
  if (couple) {
    const widow = ['Viúvo', 'Viúva', 'Viúvo(a)'][g];
    const late = ['Falecido esposo', 'Falecida esposa', 'Cônjuge falecido'][g];
    if (couple.role.startsWith('viuv')) return with_(couple.relative_id === other ? widow : late);
    const kind = couple.role === 'amante' ? 'amante' : couple.role.startsWith('ex_') ? 'ex' : 'esposo';
    // Casal em que só um morreu: quem ficou é viúvo.
    if (kind === 'esposo' && dead.has(id) !== dead.has(other)) return with_(dead.has(id) ? widow : late);
    return with_(PARTNER[kind][g]);
  }
  const marked = rows.find((r) => IN_LAW.includes(r.role) && between(r, id, other));
  if (marked) {
    const words = !PARENT_IN_LAW.includes(marked.role) ? ['Cunhado', 'Cunhada', 'Cunhado(a)']
      : marked.person_id === id ? ['Sogro', 'Sogra', 'Sogro(a)'] : ['Genro', 'Nora', 'Genro/nora'];
    return with_(marked.role.startsWith('ex_') ? `Ex-${words[g].toLowerCase()}` : words[g]);
  }
  return blood ?? inLaw(rows, id, other, g);
}

// Sogros, genros e cunhados que saem sozinhos dos casais e do sangue.
function inLaw(rows, id, other, g) {
  const edges = bloodEdges(rows);
  const parents = (x) => edges.filter((e) => e.child === x).map((e) => e.parent);
  const siblings = (x) => { const mine = new Set(parents(x)); return edges.filter((e) => mine.has(e.parent) && e.child !== x).map((e) => e.child); };
  for (const ex of [false, true]) {
    const roles = ex ? ['ex_esposo', 'ex_esposa'] : ['esposo', 'esposa', 'viuvo', 'viuva'];
    const partners = (x) => rows.filter((r) => roles.includes(r.role) && (r.person_id === x || r.relative_id === x))
      .map((r) => (r.person_id === x ? r.relative_id : r.person_id));
    const say = (words) => (ex ? `Ex-${words[g].toLowerCase()}` : words[g]);
    if (partners(id).some((p) => parents(p).includes(other))) return say(['Sogro', 'Sogra', 'Sogro(a)']);
    if (partners(other).some((p) => parents(p).includes(id))) return say(['Genro', 'Nora', 'Genro/nora']);
    if (partners(id).some((p) => siblings(p).includes(other)) || siblings(id).some((s) => partners(s).includes(other))) return say(['Cunhado', 'Cunhada', 'Cunhado(a)']);
  }
  return null;
}

// Primo marcado à mão, sem antepassados cadastrados: cada geração abaixo dele soma um grau.
function marked(rows, edges, id, other, g) {
  // A própria pessoa, os irmãos e os antepassados, com quantas gerações acima cada um está.
  const lineOf = (x) => {
    const parents = new Set(edges.filter((e) => e.child === x).map((e) => e.parent));
    const found = reach(edges, x);
    for (const e of edges) if (parents.has(e.parent) && !found.has(e.child)) found.set(e.child, { d: 0 });
    return found;
  };
  const mine = lineOf(id);
  const theirs = lineOf(other);
  let best;
  for (const r of rows.filter((x) => COUSIN.includes(x.role))) {
    for (const [near, far] of [[r.person_id, r.relative_id], [r.relative_id, r.person_id]]) {
      const y = mine.get(near);
      const x = theirs.get(far);
      if (x && y && (!best || x.d + y.d < best.gap)) best = { gap: x.d + y.d, degree: r.degree + x.d };
    }
  }
  if (!best) return null;
  return best.degree > 6 ? 'Parente distante' : `${['Primo', 'Prima', 'Primo(a)'][g]} de ${best.degree}º grau`;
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
  if (!best) return marked(rows, edges, id, other, g);
  const { m, n, adopted } = best;
  let words;
  let extra = '';
  if (!n) words = DIRECT_UP[m - 1];
  else if (!m) words = DIRECT_DOWN[n - 1];
  else if (m === 1 && n === 1) words = ['Irmão', 'Irmã', 'Irmão(ã)'];
  else if (n === 1) words = UNCLES[m - 2];
  else if (m === 1) words = NEPHEWS[n - 2];
  // O grau do primo é quantas gerações o outro está abaixo do tio (ou tio-avô) de quem se olha.
  else if (n <= 7) {
    words = ['Primo', 'Prima', 'Primo(a)'];
    extra = ` de ${n - 1}º grau`;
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
  // Cunhados marcados ficam na mesma linha.
  for (const r of rows) if (r.role.endsWith('cunhado') || r.role.endsWith('cunhada')) if (!lineage(r.person_id, r.relative_id)) join(r.person_id, r.relative_id);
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
  const elders = rows.filter((r) => (ELDER.includes(r.role) || PARENT_IN_LAW.includes(r.role)) && ids.has(r.person_id) && ids.has(r.relative_id))
    .map((r) => ({ parent: r.relative_id, child: r.person_id, gap: ELDERS[r.role] ?? 1 }));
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
