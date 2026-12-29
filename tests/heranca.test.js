import test from 'node:test';
import assert from 'node:assert/strict';
import { leadership, mayInherit } from '../js/rules.js';

const p = (id, sheet = {}, more = {}) => ({ id, kind: 'npcs', clan_id: 'casa', sheet, ...more });
const r = (person_id, relative_id, adopted = false) => ({ person_id, role: 'pai', relative_id, adopted });
const titlesIn = (succession, sheet) => leadership([p('a', sheet)], [], { casa: { succession } }).a;

test('o líder é Patriarca no patriarcado e Matriarca no matriarcado', () => {
  assert.equal(titlesIn('patriarcado', { lideranca: 'chefe', sexo: 'm' }), 'Patriarca');
  assert.equal(titlesIn('patriarcado', { lideranca: 'chefe', sexo: 'm', estado: 'morto' }), 'Ex-patriarca');
  assert.equal(titlesIn('patriarcado', { lideranca: 'fundador', sexo: 'm' }), 'Fundador e patriarca');
  assert.equal(titlesIn('matriarcado', { lideranca: 'chefe', sexo: 'f' }), 'Matriarca');
  assert.equal(titlesIn('matriarcado', { lideranca: 'chefe', sexo: 'f', estado: 'morto' }), 'Ex-matriarca');
  assert.equal(titlesIn('matriarcado', { lideranca: 'fundador', sexo: 'f' }), 'Fundadora e matriarca');
  assert.equal(titlesIn('matriarcado', { lideranca: 'fundador', sexo: 'f', estado: 'morto' }), 'Fundadora');
  assert.equal(titlesIn('realeza', { lideranca: 'chefe' }), 'Chefe do Clã');
});

const people = [p('rei', { lideranca: 'chefe' }), p('filho'), p('neto'), p('adotado'), p('primo'), p('elfo', {}, { race_id: 'alto' }),
  p('fora', {}, { clan_id: 'outra', race_id: 'elfo' })];
const rows = [r('filho', 'rei'), r('neto', 'filho'), r('adotado', 'rei', true), r('fora', 'x')];
const races = { elfo: { id: 'elfo', sheet: {} }, alto: { id: 'alto', sheet: { origem_id: 'elfo' } } };
const who = (ability) => people.filter((x) => mayInherit(x, ability, people, rows, races)).map((x) => x.id);

test('habilidade sem restrição é de qualquer um', () => {
  assert.equal(who({ entry_id: 'casa' }).length, people.length);
});
test('herança do líder: ele e os descendentes de sangue', () => {
  assert.deepEqual(who({ entry_id: 'casa', heir_only: true }), ['rei', 'filho', 'neto']);
});
test('herança de uma raça: só membros dela, contando as subdivisões', () => {
  assert.deepEqual(who({ entry_id: 'casa', heir_race_id: 'elfo' }), ['elfo']);
});
test('com as duas, vale uma ou outra', () => {
  assert.deepEqual(who({ entry_id: 'casa', heir_only: true, heir_race_id: 'elfo' }), ['rei', 'filho', 'neto', 'elfo']);
});
test('os descendentes de um líder que já morreu continuam herdando', () => {
  const two = [p('velho', { lideranca: 'chefe', estado: 'morto' }), p('novo', { lideranca: 'chefe' }), p('irmao')];
  const links = [r('novo', 'velho'), r('irmao', 'velho')];
  assert.deepEqual(two.filter((x) => mayInherit(x, { entry_id: 'casa', heir_only: true }, two, links, {})).map((x) => x.id), ['velho', 'novo', 'irmao']);
});
