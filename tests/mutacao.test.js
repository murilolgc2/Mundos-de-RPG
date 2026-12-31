import test from 'node:test';
import assert from 'node:assert/strict';
import { statsOf, raceStats, mutationKind, mutationBoost, boostText, curses, levelText, boosted } from '../js/rules.js';

const race = (id, sheet) => [id, { id, sheet }];
const byId = Object.fromEntries([
  race('elfo', { st_forca: '2', st_magia: '5' }),
  race('orc', { st_forca: '6' }),
  race('cinzento', { origem_id: 'elfo', origem_tipo: 'inferior', ev_magia: '2', ev_forca: '9' }),
  race('graca', { origem_tipo: 'bencao', mut_magia: 'x3', mut_velocidade: '+2' }),
  race('graca2', { origem_id: 'graca', origem_tipo: 'evolucao', mut_magia: 'x2', mut_velocidade: '+1' }),
  race('praga', { origem_tipo: 'maldicao', mut_forca: '+3', passiva_nome: 'Sede', passiva_desc: 'Precisa beber' }),
  race('praga2', { origem_id: 'praga', origem_tipo: 'evolucao', passiva_nome: 'Sol', passiva_desc: 'Queima' }),
]);
const person = (sheet) => ({ race_id: 'elfo', sheet });

test('a versão inferior tira status da original, sem passar de zero', () => {
  const s = raceStats('cinzento', byId);
  assert.equal(s.magia, 3);
  assert.equal(s.forca, 0);
});

test('a mutação soma e multiplica, também sobre um híbrido, e passa de Lendário', () => {
  const s = statsOf(person({ raca2_id: 'orc', bencao_id: 'graca', maldicao_id: 'praga' }), byId);
  assert.equal(s.forca.base, 7); // média (2+6)/2 = 4, mais 3
  assert.equal(s.magia.base, 15);
  assert.equal(levelText(s.magia.base), '[15] Lendário+');
  assert.equal(levelText(10), '[10] Lendário');
  assert.equal(s.velocidade.base, 2);
  assert.equal(s.inteligencia.base, null);
  assert.equal(boosted(15, 2), 17);
  assert.equal(boosted(9, 4), 10);
});

test('a evolução de uma mutação acumula as somas e fica com o maior múltiplo', () => {
  assert.equal(mutationKind('graca2', byId), 'bencao');
  assert.equal(mutationKind('elfo', byId), null);
  assert.deepEqual(mutationBoost('graca2', byId).magia, { add: 0, mul: 3 });
  assert.equal(boostText(mutationBoost('graca2', byId)), 'Velocidade +3, Magia ×3');
});

test('a maldição e a evolução dela carregam as passivas negativas', () => {
  assert.deepEqual(curses('praga2', byId).map((c) => c.name), ['Sede', 'Sol']);
  assert.deepEqual(curses('graca', byId), []);
});
