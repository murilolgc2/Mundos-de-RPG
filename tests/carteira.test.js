import test from 'node:test';
import assert from 'node:assert/strict';
import { walletRows } from '../js/money.js';

test('a bolsa soma a mesma moeda e tira as zeradas', () => {
  const rows = walletRows({ carteira: [{ s: 'a', c: 0, q: 5 }, { s: 'a', c: 1, q: 0 }, { s: 'a', c: 0, q: 2 }, { s: 'b', c: 0, q: 1 }, { s: '', c: 0, q: 9 }] });
  assert.deepEqual(rows, [{ s: 'a', c: 0, q: 7 }, { s: 'b', c: 0, q: 1 }]);
  assert.deepEqual(walletRows({}), []);
});
