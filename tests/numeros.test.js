import test from 'node:test';
import assert from 'node:assert/strict';
import { numerals, sizeOf, fit, mergeSigns, matchingTall, NUMBERS, IMAGE_TEMPLATES } from '../js/alphabets.js';
import { byLabels } from '../js/labels.js';

const set = (...keys) => (k) => keys.includes(k);
const digits = '123456789'.split('');
const japanese = set(...digits, '10', '100', '1000', '10000');
const say = (text, has = japanese) => numerals(text, has)?.join(' ') ?? null;

test('números de até 5 casas são montados com os sinais de 10, 100, 1000 e 10000', () => {
  assert.equal(say('10'), '10');
  assert.equal(say('15'), '10 5');
  assert.equal(say('25'), '2 10 5');
  assert.equal(say('105'), '100 5');
  assert.equal(say('1000'), '1000');
  assert.equal(say('10000'), '10000');
  assert.equal(say('99999'), '9 10000 9 1000 9 100 9 10 9');
  assert.equal(say('12.345'), '10000 2 1000 3 100 4 10 5');
});
test('sinal próprio para o número vale antes de montar', () => {
  assert.equal(say('25', set(...digits, '10', '20')), '20 5');
});
test('sem sinal acima de 9, só números de um algarismo são trocados', () => {
  const plain = set('0', ...digits);
  assert.equal(say('7', plain), '7');
  assert.equal(say('10', plain), null);
  assert.equal(say('2500', plain), null);
});
test('zero à esquerda ou mais de 5 casas ficam em algarismos comuns', () => {
  assert.equal(say('007'), null);
  assert.equal(say('100000'), null);
});
test('a imagem japonesa conhecida traz as cinco casas', () => {
  for (const key of ['1', '9', '10', '100', '1000', '10000']) assert.ok(IMAGE_TEMPLATES.kanji.letters[key], key);
});
test('legenda de 10 ou 100 é lida como um número só', () => {
  const item = (x, y, w, h, char = '', score = 0) => ({ box: [x, y, x + w, y + h], char, score });
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '100'];
  const chart = labels.flatMap((text, i) => [
    item(10 + i * 60, 10, 24, 30, 'x', 0.3),
    ...[...text].map((c, j) => item(10 + i * 60 + j * 11, 50, 9, 14, c, 0.95)),
  ]);
  const r = byLabels(chart, NUMBERS);
  assert.deepEqual(r.symbols.map((s) => s.char), labels);
});

test('tamanho dos sinais: 100% quando não foi ajustado, sempre entre 50% e 250%', () => {
  assert.equal(sizeOf(undefined), 1);
  assert.equal(sizeOf(''), 1);
  assert.equal(sizeOf(150), 1.5);
  assert.equal(sizeOf(10), 0.5);
  assert.equal(sizeOf(999), 2.5);
});

test('um sinal muito maior que os outros é reduzido; letras altas normais ficam', () => {
  const zero = fit(5500, [5500, 1000, 1000, 950, 1000]);
  assert.equal(zero * 5500, 1000);
  assert.equal(fit(1000, [500, 500, 520, 1000]), 1);
  assert.equal(fit(150, [150, 1000, 1000]), 1);
});

test('sinais novos se juntam aos atuais; o repetido só troca se for pedido', () => {
  const old = { at: { a: [10, 1000, 'A'], b: [10, 1000, 'B'] } };
  const fresh = { at: { b: [10, 900, 'B2'], c: [10, 900, 'C'] } };
  assert.deepEqual(mergeSigns(old, fresh).at, { a: old.at.a, b: old.at.b, c: fresh.at.c });
  assert.deepEqual(mergeSigns(old, fresh, new Set(['b'])).at.b, fresh.at.b);
  assert.equal(mergeSigns(undefined, fresh), fresh);
  assert.equal(mergeSigns(old, null), old);
  // o recorte antigo (pedaço de imagem) continua com a imagem dele
  assert.equal(mergeSigns({ src: 'x', w: 9, h: 9, at: { a: [0, 5] } }, fresh).src, 'x');
});
test('a medida dos novos segue a dos sinais repetidos', () => {
  const old = { at: { a: [10, 500, 'A'] } };
  assert.equal(matchingTall([['a', [0, 0, 10, 40]], ['b', [0, 0, 10, 60]]], old), 80);
  assert.equal(matchingTall([['b', [0, 0, 10, 60]]], old), null);
});
