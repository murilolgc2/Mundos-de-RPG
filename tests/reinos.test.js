import test from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNMENTS, officesHeld, officesFor, originPlace, sheetCards, findSection, parseRoute, originLabel } from '../js/lib.js';
import { leadership } from '../js/rules.js';

test('líder de clã por realeza é Lorde ou Lady; a família continua com chefe', () => {
  const title = (sheet, type = 'cla') => leadership([{ id: 'a', clan_id: 'c', sheet }], [], { c: { succession: 'realeza', clan_type: type } }).a;
  assert.equal(title({ lideranca: 'chefe', sexo: 'm' }), 'Lorde');
  assert.equal(title({ lideranca: 'chefe', sexo: 'f' }), 'Lady');
  assert.equal(title({ lideranca: 'chefe', sexo: 'm', estado: 'morto' }), 'Ex-lorde');
  assert.equal(title({ lideranca: 'fundador', sexo: 'm' }), 'Fundador e lorde');
  assert.equal(title({ lideranca: 'chefe' }, 'familia'), 'Chefe de Família');
});
test('existe a aba Reinos, com quatro sistemas e cargos próprios', () => {
  assert.equal(findSection('reinos')[1], 'Reinos');
  assert.equal(parseRoute('#/rpg/r/reinos/x').section, 'reinos');
  assert.deepEqual(GOVERNMENTS.map((g) => g[1]), ['Monarquia', 'República', 'Parlamentarismo', 'Imperialismo']);
  for (const [system] of GOVERNMENTS) assert.ok(officesFor(system).length > 3);
  assert.equal(originLabel('reinos', { sheet: { sistema: 'republica' } }), 'República');
  assert.equal(originLabel('reinos', { sheet: {} }), 'Sem sistema');
});
test('os cargos de uma pessoa seguem o sistema do reino e o sexo dela', () => {
  const kingdoms = [
    { id: 'r1', kind: 'reinos', sheet: { sistema: 'monarquia', cargos: { monarca: ['ana'], presidente: ['ana'], duque: ['bia', 'ana'] } } },
    { id: 'r2', kind: 'reinos', sheet: { sistema: 'imperialismo', cargos: { imperador: ['rui'] } } },
  ];
  const list = (person) => officesHeld(person, kingdoms).map((o) => [o.kingdom.id, o.label]);
  assert.deepEqual(list({ id: 'ana', sheet: { sexo: 'f' } }), [['r1', 'Rainha'], ['r1', 'Duquesa']]);
  assert.deepEqual(list({ id: 'rui', sheet: {} }), [['r2', 'Imperador']]);
});
test('a origem do personagem acha o local da aba Localização', () => {
  const byId = { v: { id: 'v', kind: 'localizacao', name: 'Vila Rosa', description: 'Terra de flores.', sheet: {} } };
  assert.equal(originPlace({ sheet: { origem_nome: ' vila rosa ' } }, byId), 'v');
  assert.equal(originPlace({ sheet: { origem_id: 'v' } }, byId), 'v');
  assert.equal(originPlace({ sheet: { origem_nome: 'Outro lugar' } }, byId), undefined);
  const card = sheetCards({ sheet: { origem_nome: 'vila rosa' } }, byId).find((c) => c.key === 'origem');
  assert.deepEqual([card.name, card.link.id, card.text], ['Vila Rosa', 'v', 'Terra de flores.']);
  assert.equal(sheetCards({ sheet: { origem_id: 'v', origem_desc: 'Nasceu no moinho' } }, byId).find((c) => c.key === 'origem').text, 'Nasceu no moinho');
});
