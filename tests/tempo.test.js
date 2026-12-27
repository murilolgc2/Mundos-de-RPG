import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, eventItems, readWhen, dateText } from '../js/dates.js';

const ev = (id, sheet) => ({ id, kind: 'eventos', name: id, sheet });
test('eventos entram pela data ou antes e depois de outro acontecimento', () => {
  const items = eventItems([ev('guerra', { data: { ano: -10 } }), ev('paz', { data: { ano: 5, mes: 2 } }), ev('festa', { rel: { quando: 'depois', ref: 'paz' } }),
    ev('sinal', { rel: { quando: 'antes', ref: 'guerra' } }), ev('queda', { rel: { quando: 'antes', ref: 'marco' } }), ev('solto', {}), { id: 'n', kind: 'npcs', sheet: {} }]);
  const out = layout(items, true);
  const rows = out.points.map((_, i) => out.items.filter((it) => it.top === i).map((it) => it.story.id).join());
  assert.deepEqual(rows, ['festa', 'paz', 'queda', 'guerra', 'sinal']);
  assert.deepEqual(out.points.map((p) => p.ano < 0), [false, false, true, true, true]);
});
test('referências em círculo não travam', () => {
  const out = layout(eventItems([ev('a', { rel: { quando: 'depois', ref: 'b' } }), ev('b', { rel: { quando: 'depois', ref: 'a' } })]));
  assert.equal(out.items.length, 2);
});
test('a data de um evento pode ter só o ano', () => {
  assert.deepEqual(readWhen('', '', '30', 'antes', true), { ano: -30 });
  assert.equal(readWhen('', '13', '30', '', false), null);
  assert.equal(dateText({ ano: 30 }, { divisor: false }), '30');
});
