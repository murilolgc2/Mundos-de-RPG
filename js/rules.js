// Regras de idade, sexo e liderança. Sem tela e sem banco, para poderem ser testadas.
import { parentEdges, bloodEdges, creationEdges, reach } from './family.js';
import { clanIds } from './lib.js';

export const SEXES = [['m', 'Masculino'], ['f', 'Feminino'], ['h', 'Hermafrodita'], ['a', 'Assexual']];
export const PEOPLE = ['personagens', 'npcs'];
// O que qualquer jogador cria e depois cuida (o mesmo que private.player_kind no banco).
export const PLAYER_KINDS = ['personagens', 'npcs', 'clas', 'armas', 'afiliacoes', 'historias'];

// Com duas raças (híbrido) vale a maior idade, todos os sexos das duas e a imortalidade de qualquer uma.
export function raceRules(ids, byId) {
  const races = ids.map((id) => byId[id]).filter(Boolean);
  const immortal = races.some((r) => r.sheet?.imortal === '1');
  const ages = races.map((r) => Number(r.sheet?.idade_max)).filter((n) => n > 0);
  const allowed = new Set(races.flatMap((r) => r.sheet?.sexos?.length ? r.sheet.sexos : SEXES.map((s) => s[0])));
  return { max: !immortal && ages.length ? Math.max(...ages) : null, immortal, sexes: SEXES.map((s) => s[0]).filter((s) => !races.length || allowed.has(s)) };
}
// Elementos iniciais que as raças permitem: { max, options } (null em cada um é "sem limite") ou null sem regra.
// Evolução e subdivisão sem regra própria seguem a raça de cima; o híbrido soma as opções e fica com o maior número.
export function elementRule(entry, byId) {
  const has = (r) => String(r.sheet?.elementos_max ?? '') !== '' || r.sheet?.elementos_opcoes?.length;
  const config = (race, seen = new Set()) => {
    if (!race || seen.has(race.id)) return null;
    seen.add(race.id);
    return has(race) ? race.sheet : config(byId[race.sheet?.origem_id], seen);
  };
  const rules = [entry.race_id, entry.sheet?.raca2_id].map((id) => config(byId[id])).filter(Boolean);
  if (!rules.length) return null;
  const limits = rules.filter((r) => String(r.elementos_max ?? '') !== '').map((r) => Number(r.elementos_max));
  return { max: limits.length ? Math.max(...limits) : null,
    options: rules.some((r) => !r.elementos_opcoes?.length) ? null : [...new Set(rules.flatMap((r) => r.elementos_opcoes))] };
}
export const ageText = (age, immortal) => [String(age ?? '').trim() ? `${String(age).trim()} anos` : '', immortal ? '∞' : ''].filter(Boolean).join(' ');

const dead = (p) => p.sheet?.estado === 'morto';
const gendered = (p, m, f, n) => p.sheet?.sexo ? (p.sheet.sexo === 'f' ? f : m) : n;

export const SYSTEMS = [['realeza', 'Realeza'], ['patriarcado', 'Patriarcado'], ['matriarcado', 'Matriarcado']];
const REQUIRED = { patriarcado: 'm', matriarcado: 'f' };
// Hermafrodita entra nas duas sucessões; assexual, em nenhuma delas.
const eligible = (sex, required) => !required || sex === required || sex === 'h';
export const systemLabel = (clan) => SYSTEMS.find((s) => s[0] === (clan?.succession || 'realeza'))[1];
// Por que esta pessoa não pode liderar este clã ('' quando pode). Mortos ficam como estão.
export function leaderProblem(sheet, clan) {
  const sex = REQUIRED[clan?.succession];
  if (!sex || !['chefe', 'fundador'].includes(sheet?.lideranca) || sheet.estado === 'morto' || eligible(sheet.sexo, sex)) return '';
  return `Neste clã ou família (${systemLabel(clan)}) o líder precisa ser do sexo ${sex === 'm' ? 'masculino' : 'feminino'} ou hermafrodita.`;
}

// Os filhos de quem é de um clã ou família também são, e assim por diante. Marca entry.born em cada um.
export function bornInto(people, rows) {
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  for (const p of people) delete p.born;
  const edges = parentEdges(rows).filter((e) => byId[e.parent] && byId[e.child]);
  for (let changed = true; changed;) {
    changed = false;
    for (const { parent, child } of edges) {
      const mine = clanIds(byId[child]);
      const news = clanIds(byId[parent]).filter((id) => !mine.includes(id));
      if (!news.length) continue;
      byId[child].born = [...(byId[child].born ?? []), ...news];
      changed = true;
    }
  }
}

// 'Extinta', 'Desfeita' (no masculino para clãs) ou ''. Clã ou família sem nenhum membro vivo se extingue sozinho.
export function groupState(group, people) {
  let state = group.sheet?.situacao;
  if (!state && group.kind === 'clas') {
    const members = people.filter((p) => clanIds(p).includes(group.id));
    if (members.length && members.every(dead)) state = 'extinta';
  }
  if (!state) return '';
  const word = state === 'desfeita' ? 'Desfeit' : 'Extint';
  return word + (group.kind === 'clas' && group.clan_type !== 'familia' ? 'o' : 'a');
}

// Há algum parente de sangue vivo (subindo e descendo a partir dos líderes)?
function livingRelative(rows, from, leaders, byId) {
  const edges = bloodEdges(rows);
  const seen = new Set(from.map((p) => p.id));
  for (const id of seen) for (const e of edges) {
    if (e.parent === id) seen.add(e.child);
    if (e.child === id) seen.add(e.parent);
  }
  return [...seen].some((id) => byId[id] && !dead(byId[id]) && !leaders.some((p) => p.id === id));
}

// A pessoa é da raça superior? Vale a própria, uma evolução ou subdivisão dela e qualquer uma das duas do híbrido.
function ofRace(person, raceId, byId) {
  const from = (id, seen = new Set()) => !!id && !seen.has(id) && !!seen.add(id) && (id === raceId || from(byId[id]?.sheet?.origem_id, seen));
  return from(person.race_id) || from(person.sheet?.raca2_id);
}

// Título de cada um dentro do seu clã ou família: { id: título }.
export function leadership(people, rows, clans) {
  const edges = parentEdges(rows);
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const titles = {};
  const groups = new Map();
  for (const p of people) {
    const main = p.clan_id ?? p.born?.[0];
    if (main) groups.set(main, [...(groups.get(main) ?? []), p]);
  }
  for (const [clanId, members] of groups) {
    const leaders = members.filter((p) => ['chefe', 'fundador'].includes(p.sheet?.lideranca));
    if (!leaders.length) continue;
    const family = clans[clanId]?.clan_type === 'familia';
    // No patriarcado e no matriarcado o líder tem nome próprio.
    // Na realeza, o líder de um clã é Lorde ou Lady.
    const head = { patriarcado: 'Patriarca', matriarcado: 'Matriarca', realeza: family ? undefined : 'Lorde' }[clans[clanId]?.succession];
    for (const p of leaders) {
      const own = head === 'Lorde' && p.sheet.sexo === 'f' ? 'Lady' : head;
      if (p.sheet.lideranca === 'fundador') titles[p.id] = gendered(p, 'Fundador', 'Fundadora', 'Fundador(a)') + (dead(p) ? '' : ` e ${own?.toLowerCase() ?? 'chefe'}`);
      else if (own) titles[p.id] = dead(p) ? `Ex-${own.toLowerCase()}` : own;
      else titles[p.id] = dead(p) ? 'Ex-chefe' : family ? 'Chefe de Família' : 'Chefe do Clã';
    }
    // Herdeiros do chefe vivo; sem chefe vivo, os do último (quem não é antepassado de outro chefe).
    const alive = leaders.filter((p) => !dead(p));
    const last = alive.length ? alive : leaders.filter((p) => !leaders.some((o) => o !== p && reach(edges, o.id).has(p.id)));
    const childrenOf = (list) => [...new Set(list.filter((e) => last.some((p) => p.id === e.parent)).map((e) => e.child))]
      .map((id) => byId[id]).filter((p) => p && !dead(p) && !alive.includes(p));
    const { raca_superior: race, linhagem_real: royal } = clans[clanId]?.sheet ?? {};
    // Descendentes de sangue da linhagem real, com a distância em gerações.
    const line = royal ? reach(bloodEdges(rows).filter((e) => !e.adopted), royal, 'parent', 'child') : null;
    line?.delete(royal);
    const fits = (p) => eligible(p.sheet?.sexo, REQUIRED[clans[clanId]?.succession]) && (!race || ofRace(p, race, clans)) && (!line || line.has(p.id));
    const age = (p) => Number(p.sheet?.idade) || -1;
    let candidates = childrenOf(edges);
    // A criação só herda quando não sobra ninguém vivo na linhagem de sangue do líder.
    if (!candidates.length && !livingRelative(rows, last, leaders, byId)) candidates = childrenOf(creationEdges(rows));
    let heirs = candidates.filter(fits).sort((a, b) => age(b) - age(a));
    // Nenhum filho do líder serve: a vez passa aos outros descendentes da linhagem que são do grupo.
    if (!heirs.length && line) {
      heirs = [...line.keys()].map((id) => byId[id]).filter((p) => p && !dead(p) && !alive.includes(p) && clanIds(p).includes(clanId) && fits(p))
        .sort((a, b) => line.get(a.id).d - line.get(b.id).d || age(b) - age(a));
    }
    heirs.forEach((p, i) => { titles[p.id] = i ? `${i + 1}º na sucessão` : gendered(p, 'Sucessor', 'Sucessora', 'Sucessor(a)'); });
  }
  return titles;
}

// Habilidade de herança de um clã ou família: só os líderes e seus descendentes de sangue, ou só uma raça.
export function mayInherit(person, ability, people, rows, races) {
  const { entry_id: group, heir_only: line, heir_race_id: race } = ability;
  if (!line && !race) return true;
  if (!clanIds(person).includes(group)) return false;
  if (race && ofRace(person, race, races)) return true;
  if (!line) return false;
  const leaders = people.filter((p) => (p.clan_id ?? p.born?.[0]) === group && ['chefe', 'fundador'].includes(p.sheet?.lideranca));
  const blood = bloodEdges(rows).filter((e) => !e.adopted);
  return leaders.some((leader) => reach(blood, leader.id, 'parent', 'child').has(person.id));
}

// O mesmo que as regras do banco, para a tela mostrar só o que a pessoa pode fazer.
export function permissions(userId, rpg, member, granted = new Set()) {
  const owner = rpg.owner_id === userId;
  const manager = owner || member?.role === 'adm';
  const seesHidden = owner || (member?.role === 'adm' && !!member.gm_view);
  const aux = (section) => member?.role === 'auxiliar' && (member.sections ?? []).includes(section);
  const create = (section) => manager || PLAYER_KINDS.includes(section) || aux(section);
  const byRole = (e) => (!e.hidden || seesHidden) && (manager || aux(e.kind) || (e.created_by === userId && PLAYER_KINDS.includes(e.kind)));
  // O acesso dado pelo mestre permite ver e editar, mas não apagar.
  const edit = (e) => granted.has(e.id) || byRole(e);
  return { owner, manager, seesHidden, create, edit, remove: (e) => byRole(e) && (manager || e.created_by === userId) };
}

// Habilidades de uma raça: as próprias e as escolhidas da raça de onde ela veio.
export function raceAbilities(id, byId, abilities, seen = new Set()) {
  if (!byId[id] || seen.has(id)) return [];
  seen.add(id);
  const picked = new Set(byId[id].sheet?.herdadas ?? []);
  const inherited = raceAbilities(byId[id].sheet?.origem_id, byId, abilities, seen).filter((a) => picked.has(a.id));
  const chosen = new Set(byId[id].sheet?.habilidades ?? []);
  return [...inherited, ...abilities.filter((a) => a.entry_id === id || chosen.has(a.id))];
}

// Quantas formas alguém tem, contando a normal. O número posto na ficha vale mais que o da raça.
export const MAX_FORMS = 10;
export function raceForms(entry, byId) {
  return Math.max(1, ...racesOf(entry).map((id) => {
    const race = byId[id];
    const parent = race?.sheet?.origem_tipo === 'subdivisao' ? byId[race.sheet.origem_id] : null;
    const morph = [race, parent].find((r) => r?.sheet?.transforma === '1');
    return morph ? Number(morph.sheet.formas) || 2 : 1;
  }));
}
// Só se transforma quem tem isso pela raça. Raça que o jogador não enxerga não dá para conferir.
export const canUseForms = (entry, byId) => raceForms(entry, byId) > 1 || racesOf(entry).some((id) => id && !byId[id]?.sheet);
// Em quem se transforma, cada habilidade que não vem da raça dá mais uma forma. O número posto pelo mestre manda.
export const formCount = (entry, byId, extra = 0) => canUseForms(entry, byId)
  ? Math.min(Number(entry.sheet?.num_formas) || raceForms(entry, byId) + extra, MAX_FORMS) : 1;
// Formas que aparecem para quem olha (0 é a normal). Os jogadores só recebem as que o mestre liberou.
export function visibleForms(entry, byId, count, sees) {
  if (sees) return Array.from({ length: count }, (_, i) => i);
  if (!canUseForms(entry, byId)) return [0];
  const limit = raceForms(entry, byId) > 1 ? count : MAX_FORMS;
  const released = (entry.sheet?.formas_liberadas ?? []).map(Number).filter((i) => i > 0 && i < limit);
  return [0, ...[...new Set(released)].sort((a, b) => a - b)];
}
export const canTransform = (entry, byId) => formCount(entry, byId) > 1;

// ---------- status e altura ----------
export const STATS = [['forca', 'Força'], ['velocidade', 'Velocidade'], ['inteligencia', 'Inteligência'], ['resistencia', 'Resistência'], ['magia', 'Magia']];
export const LEVELS = ['Nenhuma', 'Baixo', 'Comum', 'Bom', 'Muito Bom', 'Insano', 'Excepcional', 'Extraordinário', 'Heroico', 'Épico', 'Lendário'];
export const MAX_LEVEL = LEVELS.length - 1;
// Quem já passou de Lendário (por mutação) continua subindo; os demais param nele.
export const boosted = (now, plus) => (plus ? (now > MAX_LEVEL ? now + plus : Math.min(MAX_LEVEL, (now ?? 0) + plus)) : now);
export const bonusText = (bonus = {}) => STATS.filter(([k]) => bonus[k]).map(([k, label]) => `${label} +${bonus[k]}`).join(', ');
export const levelText = (n) => (n === null ? '—' : `[${n}] ${n > MAX_LEVEL ? `${LEVELS[MAX_LEVEL]}+` : LEVELS[n]}`);
const filled = (v) => String(v ?? '') !== '';

// O valor da raça ou, se ela não define, o da raça de onde veio.
function raceValue(id, byId, key, seen = new Set()) {
  const race = byId[id];
  if (!race || seen.has(id)) return null;
  seen.add(id);
  return filled(race.sheet?.[key]) ? Number(race.sheet[key]) : raceValue(race.sheet?.origem_id, byId, key, seen);
}
const raceValues = (entry, byId, key) => [entry.race_id, entry.sheet?.raca2_id].map((id) => raceValue(id, byId, key)).filter((n) => n !== null);

// Status base: a sub-raça tem os mesmos da original; a evolução só soma em cima dos da original.
function statValue(id, byId, stat, seen = new Set()) {
  const race = byId[id];
  if (!race || seen.has(id)) return null;
  seen.add(id);
  const { origem_tipo: kind, origem_id: origin } = race.sheet ?? {};
  const own = filled(race.sheet?.[`st_${stat}`]) ? Number(race.sheet[`st_${stat}`]) : null;
  if (!origin || !['evolucao', 'subdivisao', 'inferior'].includes(kind)) return own;
  const base = statValue(origin, byId, stat, seen);
  if (kind === 'subdivisao') return base;
  const plus = race.sheet[`ev_${stat}`];
  // A versão inferior tira do que a original tem.
  if (kind === 'inferior') return base === null ? null : Math.max(0, base - Number(plus || 0));
  if (filled(plus)) return Math.min(MAX_LEVEL, (base ?? 0) + Number(plus));
  // Evolução preenchida antes desta regra: o valor antigo só vale se for maior que o da original.
  return own === null ? base : Math.max(own, base ?? 0);
}
// Híbrido: valores diferentes dão a média sem quebrados; iguais dão a média mais a mediana.
export function hybridStat(a, b) {
  if (a === null) return b;
  if (b === null) return a;
  return a === b ? Math.min(MAX_LEVEL, a + a) : Math.floor((a + b) / 2);
}

// ---------- mutações: raças que são só bênção ou maldição ----------
export const MUTATIONS = [['bencao', 'Bênção'], ['maldicao', 'Maldição']];
export const MUTATION_SLOTS = MUTATIONS.map(([key]) => `${key}_id`);
// Todas as raças de alguém: a principal, a do híbrido e as mutações.
export const racesOf = (entry) => [entry.race_id, entry.sheet?.raca2_id, ...MUTATION_SLOTS.map((slot) => entry.sheet?.[slot])];
// 'bencao', 'maldicao' ou null. A evolução de uma mutação continua sendo mutação.
export function mutationKind(id, byId, seen = new Set()) {
  const race = byId[id];
  if (!race || seen.has(id)) return null;
  seen.add(id);
  const kind = race.sheet?.origem_tipo;
  if (MUTATIONS.some(([key]) => key === kind)) return kind;
  return kind === 'evolucao' ? mutationKind(race.sheet.origem_id, byId, seen) : null;
}
// O que a mutação dá a cada status: soma e multiplicador. Na evolução as somas se acumulam e vale o maior múltiplo.
export function mutationBoost(id, byId, seen = new Set()) {
  const race = byId[id];
  if (!mutationKind(id, byId) || seen.has(id)) return {};
  seen.add(id);
  const below = race.sheet.origem_tipo === 'evolucao' ? mutationBoost(race.sheet.origem_id, byId, seen) : {};
  return Object.fromEntries(STATS.map(([key]) => {
    const own = String(race.sheet[`mut_${key}`] ?? '');
    const before = below[key] ?? { add: 0, mul: 1 };
    return [key, { add: before.add + (own.startsWith('+') ? Number(own.slice(1)) : 0), mul: Math.max(before.mul, own.startsWith('x') ? Number(own.slice(1)) : 1) }];
  }));
}
export const boostText = (boost) => STATS.flatMap(([key, label]) => {
  const { add = 0, mul = 1 } = boost[key] ?? {};
  return add || mul > 1 ? [`${label} ${[mul > 1 ? `×${mul}` : '', add ? `+${add}` : ''].filter(Boolean).join(' ')}`] : [];
}).join(', ');
// Primeiro multiplica e depois soma. Sem mutação, o valor fica como veio.
function mutate(base, key, boosts) {
  const mul = boosts.reduce((m, b) => m * (b[key]?.mul ?? 1), 1);
  const add = boosts.reduce((s, b) => s + (b[key]?.add ?? 0), 0);
  return mul === 1 && !add ? base : (base ?? 0) * mul + add;
}
// As passivas negativas de uma maldição e das evoluções dela, da primeira à última.
export function curses(id, byId, seen = new Set()) {
  const race = byId[id];
  if (!race || seen.has(id) || mutationKind(id, byId) !== 'maldicao') return [];
  seen.add(id);
  const before = race.sheet.origem_tipo === 'evolucao' ? curses(race.sheet.origem_id, byId, seen) : [];
  return race.sheet.passiva_nome ? [...before, { name: race.sheet.passiva_nome, text: race.sheet.passiva_desc ?? '' }] : before;
}

// Para cada status, o base recebido da raça e o estágio atual.
export function statsOf(entry, byId) {
  const boosts = MUTATION_SLOTS.map((slot) => mutationBoost(entry.sheet?.[slot], byId));
  return Object.fromEntries(STATS.map(([key]) => {
    const [a, b] = [entry.race_id, entry.sheet?.raca2_id].map((id) => statValue(id, byId, key));
    const base = mutate(hybridStat(a, b), key, boosts);
    const own = entry.sheet?.[`at_${key}`];
    return [key, { base, now: filled(own) ? Number(own) : base }];
  }));
}

export const raceStats = (id, byId) => Object.fromEntries(STATS.map(([key]) => [key, statValue(id, byId, key)]));

const span = (mins, maxes) => ({ min: mins.length ? Math.min(...mins) : null, max: maxes.length ? Math.max(...maxes) : null });
export const heightRange = (entry, byId) => span(raceValues(entry, byId, 'altura_min'), raceValues(entry, byId, 'altura_max'));
// Transformado: junta o que a raça permite com o das habilidades de transformação que a pessoa tem.
export function formRange(entry, byId, abilities) {
  const pick = (end) => [...raceValues(entry, byId, `forma_altura_${end}`), ...abilities.map((a) => a[`altura_${end}`]).filter(filled).map(Number)];
  return span(pick('min'), pick('max'));
}

// Bônus que a raça dá transformada (no híbrido, o melhor das duas). Só raça que transforma.
export function raceBonus(entry, byId) {
  return Object.fromEntries(STATS.map(([key]) => [key, Math.max(0, ...racesOf(entry)
    .filter((id) => raceForms({ race_id: id }, byId) > 1).map((id) => Math.min(MAX_BONUS, raceValue(id, byId, `bn_${key}`) ?? 0)))]).filter(([, v]) => v));
}
// Numa forma, cada status ganha de +1 até +5, mesmo juntando raça e habilidades.
export const MAX_BONUS = 5;
const addBonus = (list) => list.reduce((sum, bonus) => {
  for (const [key, value] of Object.entries(bonus ?? {})) if (value) sum[key] = Math.min(MAX_BONUS, (sum[key] ?? 0) + Number(value));
  return sum;
}, {});
// Bônus da forma escolhida (0 é a normal). As primeiras formas são as da raça, com as habilidades que
// vêm dela; cada uma a mais é de uma habilidade de transformação própria, na ordem.
export function formBonus(entry, byId, form, granted, own) {
  if (!form) return {};
  const fromRace = raceForms(entry, byId) - 1;
  if (form <= fromRace || !own.length) return fromRace ? addBonus([raceBonus(entry, byId), ...granted.map((a) => a.bonus)]) : {};
  return addBonus([own[Math.min(form - fromRace, own.length) - 1].bonus]);
}

export const heightText = (cm) => (filled(cm) ? `${(Number(cm) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} m` : '');
export const rangeText = ({ min, max }) => (min && max ? `${heightText(min)} a ${heightText(max)}` : min ? `a partir de ${heightText(min)}` : max ? `até ${heightText(max)}` : '');
export function heightProblem(value, { min, max }) {
  if (!filled(value)) return '';
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return 'A altura é em centímetros, sem vírgula (ex.: 175).';
  if (min && n < min) return `A altura fica abaixo do mínimo permitido (${heightText(min)}).`;
  if (max && n > max) return `A altura passa do máximo permitido (${heightText(max)}).`;
  return '';
}
