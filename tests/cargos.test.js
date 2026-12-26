import test from 'node:test';
import assert from 'node:assert/strict';
import { permissions, raceAbilities } from '../js/rules.js';
import { kinship, generations } from '../js/family.js';

test('o que cada cargo pode', () => {
  const rpg = { owner_id: 'dono' };
  const npc = { kind: 'npcs', created_by: 'dono' };
  const meu = { kind: 'personagens', created_by: 'eu' };
  const oculto = { ...npc, hidden: true };
  const jog = permissions('eu', rpg, { role: 'jogador' });
  for (const kind of ['personagens', 'npcs', 'clas', 'armas', 'afiliacoes', 'historias']) assert.ok(jog.create(kind) && jog.edit({ kind, created_by: 'eu' }) && jog.remove({ kind, created_by: 'eu' }) && !jog.edit({ kind, created_by: 'outro' }), kind);
  assert.deepEqual([jog.create('racas'), jog.create('bestiario'), jog.edit(meu), jog.edit(npc), jog.edit({ ...meu, kind: 'racas' }), jog.seesHidden], [false, false, true, false, false, false]);
  const aux = permissions('eu', rpg, { role: 'auxiliar', sections: ['npcs'] });
  assert.deepEqual([aux.create('npcs'), aux.create('racas'), aux.edit(npc), aux.edit(oculto), aux.remove(npc), aux.manager], [true, false, true, false, false, false]);
  const adm = permissions('eu', rpg, { role: 'adm', gm_view: false });
  assert.deepEqual([adm.manager, adm.edit(npc), adm.remove(npc), adm.edit(oculto), adm.owner], [true, true, true, false, false]);
  assert.equal(permissions('eu', rpg, { role: 'adm', gm_view: true }).edit(oculto), true);
  assert.equal(permissions('dono', rpg, {}).edit(oculto), true);
});
const r = (person_id, role, relative_id) => ({ person_id, role, relative_id, adopted: false });
test('casais têm nome próprio e ficam na mesma linha, lado a lado', () => {
  const rows = [r('eu', 'esposa', 'bia'), r('eu', 'ex_esposa', 'cida'), r('eu', 'amante', 'dan'), r('bia', 'pai', 'sogro')];
  assert.equal(kinship(rows, 'eu', 'bia'), 'Esposa');
  assert.equal(kinship(rows, 'bia', 'eu'), 'Cônjuge');
  assert.equal(kinship(rows, 'bia', 'eu', { eu: 'h' }), 'Esposo');
  assert.equal(kinship(rows, 'eu', 'cida'), 'Ex-esposa');
  assert.equal(kinship(rows, 'eu', 'dan'), 'Amante');
  const levels = generations(rows, ['eu']);
  assert.deepEqual(levels.map((l) => [...l].sort()), [['sogro'], ['bia', 'cida', 'dan', 'eu']]);
  const line = levels[1];
  assert.equal(Math.abs(line.indexOf('eu') - line.indexOf('bia')), 1);
});
test('irmãos ficam juntos, do mais velho para o mais novo', () => {
  const rows = [r('a', 'pai', 'p'), r('b', 'pai', 'p'), r('c', 'pai', 'p')];
  assert.deepEqual(generations(rows, ['a'], { a: 10, b: 30, c: 20 }), [['p'], ['b', 'c', 'a']]);
});
test('raça evoluída ou subdividida leva só as habilidades escolhidas', () => {
  const byId = { base: { id: 'base', sheet: {} }, sup: { id: 'sup', sheet: { origem_id: 'base', herdadas: ['1'] } }, top: { id: 'top', sheet: { origem_id: 'sup', herdadas: ['1', '3', '9'] } } };
  const all = [{ id: '1', entry_id: 'base' }, { id: '2', entry_id: 'base' }, { id: '3', entry_id: 'sup' }, { id: '4', entry_id: 'top' }, { id: '9', entry_id: 'outra' }];
  const ids = (id) => raceAbilities(id, byId, all).map((a) => a.id);
  assert.deepEqual(ids('sup'), ['1', '3']);
  assert.deepEqual(ids('top'), ['1', '3', '4']);
  byId.base.sheet = { origem_id: 'top', herdadas: ['4'] };
  assert.ok(ids('top').includes('4'));
});
test('pai e filha que têm um filho em comum por adoção continuam em gerações diferentes', () => {
  const rows = [r('lia', 'pai', 'joao'), r('caio', 'mae', 'lia'), r('caio', 'pai', 'joao')];
  assert.deepEqual(generations(rows, ['joao']), [['joao'], ['lia'], ['caio']]);
});
