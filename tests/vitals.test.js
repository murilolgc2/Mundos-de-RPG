import test from 'node:test';
import assert from 'node:assert/strict';
import { raceRules, leadership, ageText } from '../js/rules.js';
import { kinship } from '../js/family.js';

const race = (id, sheet) => ({ id, kind: 'racas', sheet });
test('idade e sexo seguem a raça; híbrido soma as duas', () => {
  const byId = { a: race('a', { idade_max: '80', sexos: ['m', 'f'] }), b: race('b', { idade_max: '900', sexos: ['h'] }), c: race('c', { imortal: '1' }) };
  assert.deepEqual(raceRules(['a'], byId), { max: 80, immortal: false, sexes: ['m', 'f'] });
  assert.deepEqual(raceRules(['a', 'b'], byId), { max: 900, immortal: false, sexes: ['m', 'f', 'h'] });
  assert.deepEqual(raceRules(['a', 'c'], byId), { max: null, immortal: true, sexes: ['m', 'f', 'h', 'a'] });
  assert.deepEqual(raceRules([undefined], byId), { max: null, immortal: false, sexes: ['m', 'f', 'h', 'a'] });
  assert.equal(ageText('30', false), '30 anos');
  assert.equal(ageText('300', true), '300 anos ∞');
  assert.equal(ageText('', true), '∞');
  assert.equal(ageText('', false), '');
});
test('o sexo cadastrado manda no nome do parentesco', () => {
  const rows = [{ person_id: 'eu', relative_id: 'p', role: 'pai', adopted: false }, { person_id: 'p', relative_id: 'avo', role: 'pai', adopted: false }];
  assert.equal(kinship(rows, 'eu', 'p', { p: 'f' }), 'Mãe');
  assert.equal(kinship(rows, 'eu', 'avo', { avo: 'f' }), 'Avó');
  assert.equal(kinship(rows, 'eu', 'avo', { avo: 'a' }), 'Avô/avó');
  const up = Array.from({ length: 4 }, (_, i) => ({ person_id: `n${i}`, relative_id: `n${i + 1}`, role: 'pai', adopted: false }));
  assert.equal(kinship(up, 'n0', 'n4', { n4: 'f' }), 'Tataravó');
  assert.equal(kinship(up, 'n4', 'n0', { n0: 'm' }), 'Tataraneto');
});
test('chefe, ex-chefe, fundador e sucessão pela idade', () => {
  const person = (id, sheet) => ({ id, clan_id: 'c', sheet });
  const clans = { c: { id: 'c', clan_type: 'familia' } };
  const child = (parent, id) => ({ person_id: id, relative_id: parent, role: 'pai', adopted: false });
  const rows = [child('f', 'v'), child('v', 'novo'), child('v', 'velho'), child('v', 'morto')];
  const people = [person('f', { lideranca: 'fundador', estado: 'morto', sexo: 'm' }), person('v', { lideranca: 'chefe', sexo: 'f' }),
    person('novo', { idade: '10', sexo: 'm' }), person('velho', { idade: '30', sexo: 'f' }), person('morto', { idade: '50', estado: 'morto' })];
  assert.deepEqual(leadership(people, rows, clans), { f: 'Fundador', v: 'Chefe de Família', velho: 'Sucessora', novo: '2º na sucessão' });
  people[1].sheet.estado = 'morto';
  assert.deepEqual(leadership(people, rows, clans), { f: 'Fundador', v: 'Ex-chefe', velho: 'Sucessora', novo: '2º na sucessão' });
  assert.equal(leadership([person('x', { lideranca: 'fundador' })], [], {}).x, 'Fundador(a) e chefe');
});
