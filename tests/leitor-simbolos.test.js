import test from 'node:test';
import assert from 'node:assert/strict';
import { byLabels } from '../js/labels.js';
import { contours, trace } from '../js/trace.js';

const item = (x, y, w, h, char = '', score = 0) => ({ box: [x, y, x + w, y + h], char, score });
// Uma tabela como a das imagens: símbolo grande em cima, letra comum embaixo.
const chart = (read) => [...read].flatMap((c, i) => [
  item(10 + i * 40, 10, 24, 30, 'x', 0.3),
  item(14 + i * 40, 50, 10, 12, c, 0.95),
]);

test('legendas em letra comum ficam de fora e nomeiam os símbolos', () => {
  const r = byLabels(chart('abcdefgh'), 'abcdefghijkl');
  assert.equal(r.side, 'acima');
  assert.equal(r.symbols.map((s) => s.char).join(''), 'abcdefgh');
  assert.ok(r.symbols.every((s) => s.box[1] === 10));
});

test('uma legenda mal lida é consertada pela ordem', () => {
  const r = byLabels(chart('abcqefgh'), 'abcdefghijkl');
  assert.equal(r.symbols.map((s) => s.char).join(''), 'abcdefgh');
});

test('números na ordem 1 a 9 e zero no fim', () => {
  const r = byLabels(chart('1234567890'), '0123456789');
  assert.equal(r.symbols.length, 10);
  assert.equal(r.symbols.find((s) => s.box[0] === 370).char, '0');
});

test('sem legendas, não inventa', () => {
  assert.equal(byLabels([item(0, 0, 20, 30), item(40, 0, 20, 30)], 'abcdefghij'), null);
});

test('o redesenho contorna o traço e os buracos', () => {
  // um anel quadrado de 8 × 8 com um vão no meio
  const ink = Float32Array.from({ length: 144 }, (_, i) => {
    const [x, y] = [i % 12, Math.floor(i / 12)];
    return x >= 2 && x < 10 && y >= 2 && y < 10 && !(x >= 4 && x < 8 && y >= 4 && y < 8) ? 1 : 0;
  });
  assert.equal(contours(ink, 12, 12).length, 2);
  assert.match(trace(ink, 12, 12, 100), /^M[\d LQZM]+Z$/);
});
