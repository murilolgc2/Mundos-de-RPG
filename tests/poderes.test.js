import test from 'node:test';
import assert from 'node:assert/strict';
import { summary, sheetCards, ORIGIN_KINDS, abilityTree, professionIds, parseRoute, expandTabs, tabOf } from '../js/lib.js';
import { formCount } from '../js/rules.js';

test('resumo curto fica inteiro', () => assert.equal(summary('Curto, sim.', 40), 'Curto, sim.'));
test('resumo longo termina no ponto', () => assert.equal(summary('Primeira frase. Segunda frase bem comprida demais', 25), 'Primeira frase.'));
test('na vírgula, seguem as reticências', () => assert.equal(summary('Uma frase comprida, que continua e não acaba nunca', 25), 'Uma frase comprida....'));
test('sem pontuação, corta na palavra', () => assert.equal(summary('uma duas tres quatro cinco seis sete oito', 14), 'uma duas tres....'));
test('número com vírgula não é lugar de corte', () => assert.equal(summary('Mede 1,80 de altura, e pesa muito mesmo', 30), 'Mede 1,80 de altura....'));
test('origens permitidas', () => {
  assert.ok(ORIGIN_KINDS.includes('magia') && ORIGIN_KINDS.includes('clas'));
  for (const no of ['bestiario', 'afiliacoes', 'historias', 'localizacao']) assert.ok(!ORIGIN_KINDS.includes(no));
});

test('magias ficam logo abaixo daquela em que estão', () => {
  const list = [{ id: 'b', parent_id: 'a' }, { id: 'c' }, { id: 'a' }, { id: 'd', parent_id: 'b' }];
  assert.deepEqual(abilityTree(list).map((a) => [a.id, a.depth]), [['c', 0], ['a', 0], ['b', 1], ['d', 2]]);
});
test('profissão escolhida ou escrita com o nome de uma cadastrada', () => {
  const entries = [{ id: 'f', kind: 'profissoes', name: 'Ferreiro' }, { id: 'g', kind: 'profissoes', name: 'Guerreiro' }];
  assert.deepEqual(professionIds({ sheet: { prof_nome: ' ferreiro ' } }, entries), ['f']);
  assert.deepEqual(professionIds({ sheet: { prof_id: 'g', prof_nome: 'Ferreiro', profissoes: ['f'] } }, entries), ['g', 'f']);
  assert.deepEqual(professionIds({}, entries), []);
});
test('endereços antigos caem nas aprendidas, e a aba leva elementos, artes e profissões', () => {
  assert.equal(parseRoute('#/rpg/x/habilidades').section, 'aprendidas');
  assert.equal(parseRoute('#/rpg/x/magia/abc').item, 'abc');
  assert.deepEqual(expandTabs(['aprendidas']), ['aprendidas', 'magia', 'artes-marciais', 'profissoes']);
  assert.equal(tabOf({ category: 'genetica' }), 'geneticas');
  assert.equal(tabOf({}), 'aprendidas');
});
test('transformação aprendida soma formas, salvo quando o mestre pôs o número', () => {
  const byId = { m: { id: 'm', sheet: { transforma: '1', formas: '3' } } };
  assert.equal(formCount({}, byId, 1), 1);
  assert.equal(formCount({ sheet: { num_formas: '4' } }, byId), 1);
  assert.equal(formCount({ race_id: 'm' }, byId, 1), 4);
  assert.equal(formCount({ race_id: 'm', sheet: { num_formas: '2' } }, byId, 1), 2);
});

test('uma pessoa pode ter vários pets, cada um com o seu quadro', async () => {
  const { petIds, sheetCards } = await import('../js/lib.js');
  const byId = { a: { id: 'a', name: 'Lobo', description: '' }, b: { id: 'b', name: 'Corvo', description: '' } };
  const entry = { sheet: { pet_id: 'a', pets: ['b', 'a'] } };
  assert.deepEqual(petIds(entry), ['a', 'b']);
  assert.deepEqual(sheetCards(entry, byId).filter((c) => c.key === 'pet').map((c) => c.name), ['Lobo', 'Corvo']);
});

test('a runa monta elementos e subelementos', async () => {
  const { elementTree } = await import('../js/lib.js');
  const entries = [{ id: 'f', kind: 'magia', name: 'Fogo' }, { id: 'l', kind: 'magia', name: 'Lava', sheet: { origem_id: 'f' } }, { id: 'x', kind: 'magia', name: 'Solto', sheet: { origem_id: 'sumiu' } }, { id: 'p', kind: 'magia', name: 'Primordial', sheet: { primordial: '1' } }];
  const shape = (nodes) => nodes.map((n) => [n.name, shape(n.moons)]);
  assert.deepEqual(shape(elementTree(entries)), [['Fogo', [['Lava', []]]], ['Solto', []]]);
});

test('a raça diz quantos e quais elementos o personagem escolhe', async () => {
  const { elementRule } = await import('../js/rules.js');
  const byId = { elfo: { id: 'elfo', sheet: { elementos_max: '2', elementos_opcoes: ['f', 'a'] } },
    alto: { id: 'alto', sheet: { origem_id: 'elfo', origem_tipo: 'subdivisao' } },
    anao: { id: 'anao', sheet: { elementos_max: '1', elementos_opcoes: ['t'] } },
    humano: { id: 'humano', sheet: {} }, gnomo: { id: 'gnomo', sheet: { elementos_max: '0' } } };
  assert.equal(elementRule({ race_id: 'humano', sheet: {} }, byId), null);
  assert.deepEqual(elementRule({ race_id: 'alto' }, byId), { max: 2, options: ['f', 'a'] });
  assert.deepEqual(elementRule({ race_id: 'anao', sheet: { raca2_id: 'elfo' } }, byId), { max: 2, options: ['t', 'f', 'a'] });
  assert.deepEqual(elementRule({ race_id: 'gnomo' }, byId), { max: 0, options: null });
});
