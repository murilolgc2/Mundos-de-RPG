import test from 'node:test';
import assert from 'node:assert/strict';
import { statsOf, heightRange, formRange, heightProblem, heightText, levelText } from '../js/rules.js';

const race = (id, sheet) => [id, { id, sheet }];
const byId = Object.fromEntries([
  race('orc', { st_forca: '4', st_magia: '0', altura_min: '180', altura_max: '230', transforma: '1', forma_altura_min: '300', forma_altura_max: '400' }),
  race('elfo', { st_forca: '2', st_magia: '5', st_velocidade: '3', altura_min: '160', altura_max: '200' }),
  race('anciao', { origem_id: 'elfo', origem_tipo: 'evolucao', st_forca: '1' }),
  race('livre', {}),
]);

test('o base vem da raça; o híbrido fica com o melhor das duas; o atual começa no base', () => {
  const s = statsOf({ race_id: 'orc', sheet: { raca2_id: 'elfo', at_magia: '0', at_resistencia: '3' } }, byId);
  assert.deepEqual(s.forca, { base: 4, now: 4 });
  assert.deepEqual(s.velocidade, { base: 3, now: 3 });
  assert.deepEqual(s.magia, { base: 5, now: 0 });
  assert.deepEqual(s.resistencia, { base: null, now: 3 });
  assert.deepEqual(s.inteligencia, { base: null, now: null });
});
test('evolução e subdivisão herdam da raça de cima o que não definem', () => {
  const s = statsOf({ race_id: 'anciao' }, byId);
  assert.deepEqual([s.forca.base, s.magia.base], [1, 5]);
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
