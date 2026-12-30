import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetCards, nameParts, affiliations, dominantColor } from '../js/lib.js';
import { kinship, generations } from '../js/family.js';
import { leadership, permissions, raceAbilities, canTransform, formCount } from '../js/rules.js';
import { remap, match } from '../js/remap.js';

const r = (person_id, role, relative_id) => ({ id: `${person_id}-${relative_id}`, person_id, role, relative_id, adopted: false });

test('sub-raça vira subtítulo da raça; vários clãs e afiliações viram quadros', () => {
  const byId = {
    h: { id: 'h', name: 'Humano', description: 'pai' }, n: { id: 'n', name: 'Nórdico', description: 'do norte', sheet: { origem_id: 'h', origem_tipo: 'subdivisao' } },
    c1: { id: 'c1', name: 'Lobo', clan_type: 'cla' }, c2: { id: 'c2', name: 'Corvo', clan_type: 'cla' }, f: { id: 'f', name: 'Silva', clan_type: 'familia' },
    a: { id: 'a', name: 'Guarda' }, b: { id: 'b', name: 'Guilda' },
  };
  const entry = { race_id: 'n', clan_id: 'c1', sheet: { raca2_id: 'n', clas: ['c2', 'f'], nome_cla: 'c2', afil_id: 'a', afils: [{ id: 'b', cargo: 'Chefe' }] } };
  const cards = sheetCards(entry, byId);
  const race = cards.find((c) => c.key === 'raca');
  assert.deepEqual([race.name, race.sub.name, race.text], ['Humano', 'Nórdico', 'do norte']);
  assert.equal(cards.find((c) => c.key === 'raca2').sub.name, 'Nórdico');
  assert.deepEqual(cards.filter((c) => c.key === 'cla').map((c) => `${c.label} ${c.name}`), ['Clã Lobo', 'Clã Corvo', 'Família Silva']);
  assert.deepEqual(cards.filter((c) => c.key === 'afil').map((c) => c.name), ['Guarda', 'Guilda']);
  const { clan, family } = nameParts(entry, byId);
  assert.deepEqual([clan.name, family.name], ['Corvo', 'Silva']);
  assert.equal(affiliations(entry).length, 2);
});
test('cor predominante ignora transparência e prefere cor viva', () => {
  const px = (list) => Uint8ClampedArray.from(list.flat());
  assert.equal(dominantColor(px([[255, 255, 255, 255], [255, 255, 255, 255], [200, 20, 20, 255], [0, 0, 255, 0]])), 'rgb(200, 20, 20)');
  assert.equal(dominantColor(px([[1, 2, 3, 0]])), '');
});
test('irmão marcado à mão, sem pais cadastrados', () => {
  const rows = [r('eu', 'irmao', 'leo'), r('sobrinha', 'pai', 'leo')];
  assert.equal(kinship(rows, 'eu', 'leo'), 'Irmão');
  assert.equal(kinship(rows, 'leo', 'eu', { eu: 'f' }), 'Irmã');
  assert.equal(kinship(rows, 'eu', 'sobrinha', { sobrinha: 'f' }), 'Sobrinha');
  const levels = generations(rows, ['eu']);
  assert.deepEqual(levels.map((l) => [...l].sort()), [['eu', 'leo'], ['sobrinha']]);
});
test('criador e criação aparecem na árvore e no parentesco', () => {
  const rows = [r('golem', 'criador', 'mago'), r('mago', 'criacao', 'corvo')];
  assert.equal(kinship(rows, 'golem', 'mago'), 'Criador(a)');
  assert.equal(kinship(rows, 'mago', 'golem'), 'Criação');
  assert.deepEqual(generations(rows, ['mago']).map((l) => [...l].sort()), [['mago'], ['corvo', 'golem']]);
});
test('criação só sucede quando não resta ninguém vivo da linhagem', () => {
  const p = (id, sheet = {}) => ({ id, clan_id: 'c', sheet });
  const rows = [r('golem', 'criador', 'chefe'), r('filho', 'pai', 'chefe')];
  const titles = (people, links = rows) => leadership(people, links, { c: {} });
  const chefe = p('chefe', { lideranca: 'chefe' });
  assert.equal(titles([chefe, p('golem'), p('filho')]).golem, undefined);
  assert.equal(titles([chefe, p('golem'), p('filho', { estado: 'morto' })]).golem, 'Sucessor(a)');
  const irmao = [r('golem', 'criador', 'chefe'), r('chefe', 'irmao', 'mano')];
  assert.equal(titles([chefe, p('golem'), p('mano')], irmao).golem, undefined);
});
test('acesso dado pelo mestre deixa ver e editar, não apagar', () => {
  const can = permissions('eu', { owner_id: 'dono' }, { role: 'jogador' }, new Set(['x']));
  const entry = { id: 'x', kind: 'racas', hidden: true, created_by: 'dono' };
  assert.deepEqual([can.edit(entry), can.remove(entry), can.edit({ ...entry, id: 'y' })], [true, false, false]);
});
test('raça leva as habilidades reaproveitadas; transformação vale para a sub-raça', () => {
  const byId = { a: { id: 'a', sheet: { habilidades: ['1'], transforma: '1' } }, b: { id: 'b', sheet: { origem_id: 'a', origem_tipo: 'subdivisao' } } };
  assert.deepEqual(raceAbilities('a', byId, [{ id: '1', entry_id: 'z' }, { id: '2', entry_id: 'z' }]).map((x) => x.id), ['1']);
  assert.equal(canTransform({ race_id: 'b' }, byId), true);
  assert.equal(canTransform({ race_id: 'nada', sheet: {} }, byId), false);
});
test('cópia entre mundos troca os ids e retira o que não existe no destino', () => {
  const known = new Set(['a', 'b', 'c']);
  const map = new Map([['a', 'A']]);
  assert.deepEqual(remap({ raca2_id: 'b', pet_id: 'a', clas: ['a', 'b'], afils: [{ id: 'b', cargo: 'x' }, { id: 'a', cargo: 'y' }], titulo: 'Rei' }, map, known),
    { pet_id: 'A', clas: ['A'], afils: [{ id: 'A', cargo: 'y' }], titulo: 'Rei' });
  assert.equal(remap('Ver {#a}, {#b} e {#z}', map, known), 'Ver {#A}, ??? e {#z}');
  const rows = [{ id: '1', name: 'Ana', kind: 'npcs' }, { id: '2', name: 'Outra', source_id: 'a', kind: 'npcs' }];
  assert.equal(match(rows, { id: 'a', name: 'Ana' }).id, '2');
  assert.equal(match(rows, { id: 'q', name: 'ana' }).id, '1');
});
test('número de formas: o da raça, ou o que o mestre pôs na ficha', () => {
  const byId = { m: { id: 'm', sheet: { transforma: '1', formas: '4' } }, s: { id: 's', sheet: { origem_id: 'm', origem_tipo: 'subdivisao' } }, a: { id: 'a', sheet: { transforma: '1' } } };
  assert.equal(formCount({ race_id: 's' }, byId), 4);
  assert.equal(formCount({ race_id: 'a' }, byId), 2);
  assert.equal(formCount({ race_id: 'a', sheet: { raca2_id: 'm' } }, byId), 4);
  assert.equal(formCount({ race_id: 'm', sheet: { num_formas: '1' } }, byId), 1);
  assert.equal(formCount({ sheet: { num_formas: '40' } }, byId), 1);
  assert.equal(formCount({ race_id: 'a', sheet: { num_formas: '40' } }, byId), 10);
});

test('filhos entram na família sozinhos, e família sem ninguém vivo fica extinta', async () => {
  const { bornInto, groupState } = await import('../js/rules.js');
  const { clanIds } = await import('../js/lib.js');
  const p = (id, clan_id = null, sheet = {}) => ({ id, clan_id, sheet });
  const people = [p('avo', 'silva'), p('mae'), p('pai', 'lobo'), p('neto'), p('irmao'), p('adotado')];
  const r = (person_id, role, relative_id) => ({ person_id, role, relative_id, adopted: false });
  bornInto(people, [r('mae', 'pai', 'avo'), r('neto', 'mae', 'mae'), r('neto', 'pai', 'pai'), r('mae', 'irmao', 'irmao'), { ...r('avo', 'filho', 'adotado'), adopted: true }]);
  assert.deepEqual(people.map((x) => [x.id, clanIds(x).sort()]), [['avo', ['silva']], ['mae', ['silva']], ['pai', ['lobo']], ['neto', ['lobo', 'silva']], ['irmao', []], ['adotado', ['silva']]]);
  const clan = (sheet = {}) => ({ id: 'silva', kind: 'clas', clan_type: 'familia', sheet });
  assert.equal(groupState(clan(), people), '');
  for (const x of people) x.sheet = { estado: 'morto' };
  assert.equal(groupState(clan(), people), 'Extinta');
  assert.equal(groupState(clan(), []), '');
  assert.equal(groupState(clan({ situacao: 'desfeita' }), []), 'Desfeita');
  assert.equal(groupState({ ...clan({ situacao: 'extinta' }), clan_type: 'cla' }, []), 'Extinto');
  assert.equal(groupState({ id: 'g', kind: 'afiliacoes', sheet: { situacao: 'desfeita' } }, []), 'Desfeita');
});
