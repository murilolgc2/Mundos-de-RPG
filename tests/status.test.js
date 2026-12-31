import test from 'node:test';
import assert from 'node:assert/strict';
import { statsOf, heightRange, formRange, heightProblem, heightText, levelText, formBonus, boosted , raceBonus, visibleForms, hybridStat } from '../js/rules.js';

const race = (id, sheet) => [id, { id, sheet }];
const byId = Object.fromEntries([
  race('orc', { st_forca: '4', st_magia: '0', altura_min: '180', altura_max: '230', transforma: '1', forma_altura_min: '300', forma_altura_max: '400' }),
  race('elfo', { st_forca: '2', st_magia: '5', st_velocidade: '3', altura_min: '160', altura_max: '200' }),
  race('anciao', { origem_id: 'elfo', origem_tipo: 'evolucao', ev_forca: '1', ev_magia: '9' }),
  race('neve', { origem_id: 'elfo', origem_tipo: 'subdivisao', st_forca: '9' }),
  race('antiga', { origem_id: 'elfo', origem_tipo: 'evolucao', st_forca: '1', st_magia: '8' }),
  race('livre', {}),
]);

test('o base vem da raça; o híbrido tira a média inteira; o atual começa no base', () => {
  const s = statsOf({ race_id: 'orc', sheet: { raca2_id: 'elfo', at_magia: '0', at_resistencia: '3' } }, byId);
  assert.deepEqual(s.forca, { base: 3, now: 3 });
  assert.deepEqual(s.velocidade, { base: 3, now: 3 });
  assert.deepEqual(s.magia, { base: 2, now: 0 });
  assert.deepEqual(s.resistencia, { base: null, now: 3 });
  assert.deepEqual(s.inteligencia, { base: null, now: null });
});
test('a evolução soma em cima da original e a sub-raça repete os status dela', () => {
  const s = statsOf({ race_id: 'anciao' }, byId);
  assert.deepEqual([s.forca.base, s.magia.base, s.velocidade.base], [3, 10, 3]);
  const sub = statsOf({ race_id: 'neve' }, byId);
  assert.deepEqual([sub.forca.base, sub.magia.base], [2, 5]);
  const old = statsOf({ race_id: 'antiga' }, byId);
  assert.deepEqual([old.forca.base, old.magia.base], [2, 8]);
  assert.deepEqual(heightRange({ race_id: 'anciao' }, byId), { min: 160, max: 200 });
});
test('altura limitada pela raça, somando as duas do híbrido', () => {
  assert.deepEqual(heightRange({ race_id: 'orc', sheet: { raca2_id: 'elfo' } }, byId), { min: 160, max: 230 });
  assert.deepEqual(heightRange({ race_id: 'livre' }, byId), { min: null, max: null });
});
test('a forma transformada segue a raça e as habilidades de transformação', () => {
  assert.deepEqual(formRange({ race_id: 'orc' }, byId, []), { min: 300, max: 400 });
  assert.deepEqual(formRange({ race_id: 'orc' }, byId, [{ altura_min: 250, altura_max: 500 }]), { min: 250, max: 500 });
  assert.deepEqual(formRange({ race_id: 'elfo' }, byId, [{ altura_min: null, altura_max: 90 }]), { min: null, max: 90 });
  assert.deepEqual(formRange({ race_id: 'elfo' }, byId, []), { min: null, max: null });
});
test('avisos e textos', () => {
  const range = { min: 160, max: 200 };
  assert.equal(heightProblem('', range), '');
  assert.equal(heightProblem('180', range), '');
  assert.match(heightProblem('150', range), /mínimo.*1,60 m/);
  assert.match(heightProblem('201', range), /máximo.*2,00 m/);
  assert.match(heightProblem('1.5', range), /centímetros/);
  assert.equal(heightText('175'), '1,75 m');
  assert.equal(heightText(''), '');
  assert.equal(levelText(0), '[0] Nenhuma');
  assert.equal(levelText(5), '[5] Insano');
  assert.equal(levelText(null), '—');
});

test('os níveis vão até 10, Lendário', () => {
  assert.deepEqual([6, 7, 8, 9, 10].map(levelText), ['[6] Excepcional', '[7] Extraordinário', '[8] Heroico', '[9] Épico', '[10] Lendário']);
});
test('a forma da raça usa o bônus da raça; a forma extra usa o da habilidade', () => {
  const races = { lobo: { id: 'lobo', sheet: { transforma: '1', bn_forca: '2', bn_magia: '1' } }, urso: { id: 'urso', sheet: { transforma: '1', bn_forca: '3' } }, homem: { id: 'homem', sheet: { bn_forca: '9' } } };
  const fera = { bonus: { velocidade: 2 } };
  const titan = { bonus: { forca: 4 } };
  const wolf = { race_id: 'lobo' };
  assert.deepEqual(formBonus(wolf, races, 0, [], [titan]), {});
  assert.deepEqual(formBonus(wolf, races, 1, [], [titan]), { forca: 2, magia: 1 });
  // A habilidade que vem com a raça soma na forma da raça.
  assert.deepEqual(formBonus(wolf, races, 1, [fera], []), { forca: 2, magia: 1, velocidade: 2 });
  assert.deepEqual(formBonus(wolf, races, 2, [], [titan]), { forca: 4 });
  // Híbrido: o melhor das duas em cada status.
  assert.deepEqual(formBonus({ race_id: 'lobo', sheet: { raca2_id: 'urso' } }, races, 1, [], []), { forca: 3, magia: 1 });
  // Raça que não transforma não dá bônus; a forma vem só da habilidade.
  assert.deepEqual(formBonus({ race_id: 'homem' }, races, 1, [], [titan]), { forca: 4 });
  // Formas postas à mão além do que há seguem a última fonte.
  assert.deepEqual(formBonus(wolf, races, 3, [], []), { forca: 2, magia: 1 });
  assert.deepEqual(formBonus({ race_id: 'homem' }, races, 3, [], [fera, titan]), { forca: 4 });
});
test('o status transformado soma o bônus e para no 10', () => {
  assert.equal(boosted(4, 3), 7);
  assert.equal(boosted(9, 5), 10);
  assert.equal(boosted(null, 2), 2);
  assert.equal(boosted(null, 0), null);
});

test('o status a mais de uma forma vai até +5', () => {
  const byId = { r: { id: 'r', kind: 'racas', sheet: { transforma: '1', bn_forca: '9' } } };
  assert.equal(raceBonus({ race_id: 'r' }, byId).forca, 5);
});

test('jogador só vê as formas que o mestre liberou', () => {
  const byId = { m: { id: 'm', sheet: { transforma: '1', formas: '4' } }, h: { id: 'h', sheet: {} } };
  const who = { race_id: 'm', sheet: { formas_liberadas: ['3', '1', '9'] } };
  assert.deepEqual(visibleForms(who, byId, 4, false), [0, 1, 3]);
  assert.deepEqual(visibleForms(who, byId, 4, true), [0, 1, 2, 3]);
  assert.deepEqual(visibleForms({ race_id: 'm' }, byId, 4, false), [0]);
  assert.deepEqual(visibleForms({ ...who, race_id: 'h' }, byId, 4, false), [0]);
  // Raça oculta do jogador: vale o que o mestre liberou.
  assert.deepEqual(visibleForms({ race_id: 'x', sheet: { formas_liberadas: ['2'] } }, byId, 1, false), [0, 2]);
});

test('híbrido: diferentes viram média inteira, iguais somam média e mediana até 10', () => {
  assert.deepEqual([[4, 1], [3, 3], [7, 7], [0, 0], [null, 4], [null, null]].map(([a, b]) => hybridStat(a, b)), [2, 6, 10, 0, 4, null]);
});
