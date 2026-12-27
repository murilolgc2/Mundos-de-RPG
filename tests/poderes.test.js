import test from 'node:test';
import assert from 'node:assert/strict';
import { summary, sheetCards, ORIGIN_KINDS } from '../js/lib.js';

test('resumo curto fica inteiro', () => assert.equal(summary('Curto, sim.', 40), 'Curto, sim.'));
test('resumo longo termina no ponto', () => assert.equal(summary('Primeira frase. Segunda frase bem comprida demais', 25), 'Primeira frase.'));
test('na vírgula, seguem as reticências', () => assert.equal(summary('Uma frase comprida, que continua e não acaba nunca', 25), 'Uma frase comprida....'));
test('sem pontuação, corta na palavra', () => assert.equal(summary('uma duas tres quatro cinco seis sete oito', 14), 'uma duas tres....'));
test('número com vírgula não é lugar de corte', () => assert.equal(summary('Mede 1,80 de altura, e pesa muito mesmo', 30), 'Mede 1,80 de altura....'));
test('origens permitidas', () => {
  assert.ok(ORIGIN_KINDS.includes('magia') && ORIGIN_KINDS.includes('clas'));
  for (const no of ['bestiario', 'afiliacoes', 'historias', 'localizacao']) assert.ok(!ORIGIN_KINDS.includes(no));
});
