import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces, foreign, tongueKind } from '../js/alphabets.js';
import { byCaptions } from '../js/labels.js';
import { inkOf } from '../js/detect.js';

test('a maior união de letras vem antes, sem olhar maiúsculas; acento diferente não conta', () => {
  assert.deepEqual(pieces('Shakar', ['sh', 'ka']), ['Sh', 'a', 'ka', 'r']);
  assert.deepEqual(pieces('thes', ['th', 'the']), ['the', 's']);
  assert.deepEqual(pieces('ká', ['ka']), ['k', 'á']);
  assert.deepEqual(pieces('ka2500!', ['ka']), ['ka', '2500', '!']);
});
test('o que está entre asteriscos é palavra de fora', () => {
  assert.deepEqual(foreign('eu sou *São Paulo* hoje'), [
    { text: 'eu sou ', out: false }, { text: 'São Paulo', out: true }, { text: ' hoje', out: false },
  ]);
  assert.deepEqual(foreign('2 * 3'), [{ text: '2 * 3', out: false }]);
});
test('um idioma só de sílabas também está pronto', () => {
  assert.equal(tongueKind({ sheet: { atlas_uni: { at: {} } } }), 'Sílabas');
});
test('o pingo faz do traço um i', () => {
  const item = (x, y, w, h, char = '', score = 0) => ({ box: [x, y, x + w, y + h], char, score });
  const chart = [
    item(10, 0, 30, 40), item(10, 60, 9, 14, 's', 0.95), item(21, 60, 3, 14, 'l', 0.9), item(21, 55, 3, 3, '', 0),
    item(90, 0, 30, 40), item(90, 60, 9, 14, 'k', 0.95), item(101, 60, 9, 14, 'a', 0.95),
  ];
  assert.deepEqual(byCaptions(chart).symbols.map((s) => s.char), ['si', 'ka']);
});
test('legendas de várias letras são lidas juntas e ligadas ao símbolo', () => {
  const item = (x, y, w, h, char = '', score = 0) => ({ box: [x, y, x + w, y + h], char, score });
  const chart = ['ka', 'shi', 'a'].flatMap((text, i) => [
    item(10 + i * 80, 10, 30, 40, 'x', 0.3),
    ...[...text].map((c, j) => item(10 + i * 80 + j * 11, 60, 9, 14, c, 0.95)),
  ]);
  const r = byCaptions(chart);
  assert.deepEqual(r.symbols.map((s) => s.char), ['ka', 'shi', 'a']);
});

test('em preto e branco puros o limiar fica no meio', () => {
  const rgba = [0, 255, 255, 255].flatMap((v) => [v, v, v, 255]);
  const { cut } = inkOf(rgba, 4, 1);
  assert.ok(cut > 100 && cut < 155, String(cut));
});
