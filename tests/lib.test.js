import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, inviteLink, escapeHtml, readDisplays, rich, sheetCards, balance, groupAbilities, findSection } from '../js/lib.js';

test('rotas', () => {
  assert.deepEqual(parseRoute(''), { view: 'home' });
  assert.deepEqual(parseRoute('#/novidades'), { view: 'news' });
  assert.deepEqual(parseRoute('#/rpg/abc-1'), { view: 'rpg', id: 'abc-1', section: 'painel' });
  assert.equal(parseRoute('#/rpg/x/racas').section, 'racas');
  assert.equal(parseRoute('#/rpg/x/participantes').section, 'participantes');
  assert.equal(parseRoute('#/rpg/x/nada').section, 'painel');
  assert.deepEqual(parseRoute('#/convite/0f3a'), { view: 'invite', code: '0f3a' });
  assert.deepEqual(parseRoute('#/qualquer/coisa'), { view: 'home' });
});
test('link de convite ignora query e hash atuais', () => {
  assert.equal(inviteLink({ origin: 'https://x.io', pathname: '/site/' }, 'abc'), 'https://x.io/site/#/convite/abc');
});
test('html vira texto', () => {
  assert.equal(escapeHtml(`<img src=x onerror="a('1')">&`), '&lt;img src=x onerror=&quot;a(&#39;1&#39;)&quot;&gt;&amp;');
});
test('rota de ficha', () => {
  assert.equal(parseRoute('#/rpg/x/racas/abc').item, 'abc');
});
test('displays inválidos são descartados', () => {
  assert.equal(readDisplays([]).length, 4);
  assert.deepEqual(readDisplays([{ title: 'T', source: 'armas', theme: '"><x' }, { source: 'mapa' }, null]), [{ title: 'T', source: 'armas', theme: 'noite' }]);
});
test('texto da página: títulos, destaques e nada de HTML', () => {
  assert.equal(rich('Intro\n\n## Oni <b>\n**Idade:** 800'), '<p>Intro</p><h2>Oni &lt;b&gt;</h2><p><strong><em>Idade:</em></strong> 800</p>');
});
test('ficha: o que tem cadastro vem só da fonte; o resto é o que foi escrito', () => {
  const byId = { r1: { id: 'r1', name: 'Oni', description: '## Título\nSão **fortes**.' }, a1: { id: 'a1', name: 'Arco', description: '' } };
  const cards = sheetCards({ race_id: 'r1', clan_id: 'sumiu', sheet: { arma_id: 'a1', pet_nome: 'digitado', afil_cargo: 'Capitã', pet_desc: '  ' } }, byId);
  assert.deepEqual(cards.map((c) => [c.key, c.name, c.text, c.link?.id]), [['raca', 'Oni', 'São fortes.', 'r1'], ['afil', '', 'Capitã', undefined], ['arma', 'Arco', '', 'a1']]);
  assert.deepEqual(sheetCards({}, {}), []);
});
test('ficha: os dois lados ficam com no máximo um de diferença', () => {
  const make = (sides) => [...sides].map((side, i) => ({ side, i }));
  for (const sides of ['', 'L', 'LL', 'LLLLLL', 'RRRRR', 'LLLLLLRRRRR', 'LLLLR']) {
    const [l, r] = balance(make(sides));
    assert.equal(l.length + r.length, sides.length);
    assert.ok(Math.abs(l.length - r.length) <= 1, sides);
  }
  assert.deepEqual(balance(make('LRLR')).map((side) => side.map((c) => c.i)), [[0, 2], [1, 3]]);
});
test('habilidades agrupadas pela origem, raça primeiro', () => {
  const entries = [{ id: 'm', kind: 'magia', name: 'Fogo' }, { id: 'r', kind: 'racas', name: 'Oni' }];
  const groups = groupAbilities([{ id: 1, entry_id: null }, { id: 2, entry_id: 'm' }, { id: 3, entry_id: 'r' }, { id: 4, entry_id: 'r' }, { id: 5, entry_id: 'sumiu' }], entries);
  assert.deepEqual(groups.map((g) => [g.label, g.entry?.name, g.list.map((a) => a.id)]), [['Raça', 'Oni', [3, 4]], ['Elemento', 'Fogo', [2]], ['Sem origem', undefined, [1, 5]]]);
});
test('a descrição na ficha para na primeira estrofe', () => {
  const [card] = sheetCards({ sheet: { prof_nome: 'P', prof_desc: '## Título\nLinha um\nLinha **dois**\n\nOutra estrofe' } }, {});
  assert.equal(card.text, 'Linha um\nLinha dois');
  const long = 'a'.repeat(100);
  assert.equal(sheetCards({ race_id: 'r' }, { r: { id: 'r', name: 'R', description: `${long}\n  \nfim` } })[0].text, long);
});
test('equipamentos: duas armaduras e dois artefatos; a origem diz o tipo', () => {
  assert.equal(findSection('armas')[1], 'Equipamentos');
  const byId = Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, { id, name: id }]));
  const cards = sheetCards({ sheet: { armadura_id: 'a', armadura2_id: 'b', artefato_id: 'c', artefato2_id: 'd', armadura_nome: 'digitada' } }, byId);
  assert.deepEqual(cards.map((c) => c.name), ['a', 'b', 'c', 'd']);
  const groups = groupAbilities([{ entry_id: 'x' }, { entry_id: 'y' }], [{ id: 'x', kind: 'armas', name: 'Anel', item_type: 'artefato' }, { id: 'y', kind: 'armas', name: 'Arco' }]);
  assert.deepEqual(groups.map((g) => g.label), ['Arma', 'Artefato']);
});

test('cada local fica dentro do seu superior, sem se perder em voltas ou superiores ocultos', async () => {
  const { placeTree, placePath } = await import('../js/lib.js');
  const p = (id, dentro_id) => ({ id, name: id, sheet: { dentro_id } });
  const places = [p('continente'), p('pais', 'continente'), p('vila', 'pais'), p('solta', 'sumiu'), p('a', 'b'), p('b', 'a')];
  const shape = (nodes) => nodes.map((n) => [n.place.id, shape(n.children)]);
  assert.deepEqual(shape(placeTree(places)), [['continente', [['pais', [['vila', []]]]]], ['solta', []], ['a', [['b', []]]]]);
  assert.deepEqual(placePath(places[2], places).map((x) => x.id), ['continente', 'pais']);
  assert.deepEqual(placePath(places[3], places), []);
});
