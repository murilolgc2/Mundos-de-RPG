// Regras de idade, sexo e liderança. Sem tela e sem banco, para poderem ser testadas.
import { parentEdges, reach } from './family.js';

export const SEXES = [['m', 'Masculino'], ['f', 'Feminino'], ['h', 'Hermafrodita'], ['a', 'Assexual']];
export const PEOPLE = ['personagens', 'npcs'];

// Com duas raças (híbrido) vale a maior idade, todos os sexos das duas e a imortalidade de qualquer uma.
export function raceRules(ids, byId) {
  const races = ids.map((id) => byId[id]).filter(Boolean);
  const immortal = races.some((r) => r.sheet?.imortal === '1');
  const ages = races.map((r) => Number(r.sheet?.idade_max)).filter((n) => n > 0);
  const allowed = new Set(races.flatMap((r) => r.sheet?.sexos?.length ? r.sheet.sexos : SEXES.map((s) => s[0])));
  return { max: !immortal && ages.length ? Math.max(...ages) : null, immortal, sexes: SEXES.map((s) => s[0]).filter((s) => !races.length || allowed.has(s)) };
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

// Título de cada um dentro do seu clã ou família: { id: título }.
export function leadership(people, rows, clans) {
  const edges = parentEdges(rows);
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const titles = {};
  const groups = new Map();
  for (const p of people) if (p.clan_id) groups.set(p.clan_id, [...(groups.get(p.clan_id) ?? []), p]);
  for (const [clanId, members] of groups) {
    const leaders = members.filter((p) => ['chefe', 'fundador'].includes(p.sheet?.lideranca));
    if (!leaders.length) continue;
    const family = clans[clanId]?.clan_type === 'familia';
    for (const p of leaders) {
      if (p.sheet.lideranca === 'fundador') titles[p.id] = gendered(p, 'Fundador', 'Fundadora', 'Fundador(a)') + (dead(p) ? '' : ' e chefe');
      else titles[p.id] = dead(p) ? 'Ex-chefe' : family ? 'Chefe de Família' : 'Chefe do Clã';
    }
    // Herdeiros do chefe vivo; sem chefe vivo, os do último (quem não é antepassado de outro chefe).
    const alive = leaders.filter((p) => !dead(p));
    const last = alive.length ? alive : leaders.filter((p) => !leaders.some((o) => o !== p && reach(edges, o.id).has(p.id)));
    const heirs = [...new Set(edges.filter((e) => last.some((p) => p.id === e.parent)).map((e) => e.child))]
      .map((id) => byId[id]).filter((p) => p && !dead(p) && !alive.includes(p))
      .filter((p) => eligible(p.sheet?.sexo, REQUIRED[clans[clanId]?.succession]))
      .sort((a, b) => (Number(b.sheet?.idade) || -1) - (Number(a.sheet?.idade) || -1));
    heirs.forEach((p, i) => { titles[p.id] = i ? `${i + 1}º na sucessão` : gendered(p, 'Sucessor', 'Sucessora', 'Sucessor(a)'); });
  }
  return titles;
}
