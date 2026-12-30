import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, eventItems, readWhen, dateText, period, birthItems, takeMark } from '../js/dates.js';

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
  assert.deepEqual(readWhen('30', 'antes', true), { ano: -30 });
  assert.equal(readWhen('x', '', false), null);
  assert.equal(dateText({ ano: 30 }, { divisor: false }), '30');
});

test('o mês não conta: só o ano ordena e aparece', () => {
  const out = layout([{ id: 'a', start_year: 5, start_month: 9, end_year: null }, { id: 'b', start_year: 5, start_month: 1, end_year: null }]);
  assert.equal(out.points.length, 1);
  assert.equal(period({ start_year: 5, start_month: 3, end_year: 5, end_month: 8 }, { divisor: false }), '5');
  assert.equal(period({ start_year: 5, end_year: 9 }, { divisor: false }), '5 a 9');
});
test('nascimentos entram como marcas menores, pelo ano informado ou pela idade', () => {
  const p = (id, sheet) => ({ id, kind: 'npcs', name: id, sheet });
  const cal = { divisor: true, hoje: { ano: 10 } };
  const out = birthItems([p('dita', { nascimento: '-30', idade: '99' }), p('idade', { idade: '15' }), p('morto', { idade: '15', estado: 'morto' }), p('nada', {}),
    { id: 'r', kind: 'racas', sheet: { nascimento: '1' } }], cal);
  assert.deepEqual(out.map((i) => [i.title, i.start_year, i.minor, i.estimated]), [['Nascimento de dita', -30, true, false], ['Nascimento de idade', -6, true, true]]);
  assert.equal(birthItems([p('x', { idade: '3' })], { divisor: false, hoje: null }).length, 0);
});
test('o evento ou a história escolhida ocupa o lugar da troca', () => {
  const items = [...eventItems([ev('Grande Guerra', { data: { ano: 1 } }), ev('paz', { rel: { quando: 'depois', ref: 'Grande Guerra' } })]), { id: 's', title: 'A Queda', start_year: -3, end_year: null }];
  const chosen = takeMark(items, { divisor: true, marco_id: 's' }, '');
  assert.equal(chosen.mark.id, 's');
  const named = takeMark(items, { divisor: true }, 'grande guerra');
  assert.equal(named.mark.id, 'Grande Guerra');
  assert.deepEqual(named.rest.find((i) => i.id === 'paz').rel, { quando: 'depois', ref: 'marco' });
  assert.equal(takeMark(items, { divisor: false, marco_id: 's' }, '').mark, null);
});
