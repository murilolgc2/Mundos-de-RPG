import test from 'node:test';
import assert from 'node:assert/strict';
import { select, imagePaths, read, FORMAT } from '../js/bundle.js';

const all = {
  entries: [{ id: 'a', kind: 'npcs', name: 'Ana', image_path: 'x/a.png' }, { id: 'b', kind: 'npcs', name: 'Segredo', hidden: true }, { id: 'l', kind: 'localizacao', name: 'Vila', map_path: 'x/m.png' }],
  abilities: [{ id: 'h', entry_id: 'a', name: 'Golpe' }, { id: 'm', entry_id: null, category: 'magia', name: 'Fogo' }],
  relations: [{ person_id: 'a', relative_id: 'b' }],
  stories: [{ entry_id: 'a' }, { entry_id: 'b' }],
  pins: [{ entry_id: 'l', target_id: 'a' }, { entry_id: 'l', target_id: 'b', hidden: true }],
};
test('o arquivo leva só as abas escolhidas e, se pedido, sem o oculto', () => {
  const out = select(all, ['npcs', 'localizacao'], false);
  assert.deepEqual(out.entries.map((e) => e.id), ['a', 'l']);
  assert.deepEqual([out.abilities.length, out.relations.length, out.stories.length, out.pins.length], [1, 0, 1, 1]);
  assert.deepEqual(imagePaths(out), ['x/a.png', 'x/m.png']);
  assert.equal(select(all, ['localizacao'], true).pins[0].target_id, null);
  assert.equal(select(all, ['npcs'], true).relations.length, 1);
});
test('arquivo de fora é conferido antes de entrar', () => {
  assert.throws(() => read('x'), /válido/);
  assert.throws(() => read('{"name":"Kanka"}'), /Livro dos Mundos/);
  const book = read(JSON.stringify({ format: FORMAT, version: 1, entries: [{ id: 'a', name: 'Ana', kind: 'npcs' }, { name: 'sem id' }, null], images: { 'x/a.png': 'data:image/png;base64,AA==', 'x/b': 'https://exemplo.com/i.png' } }));
  assert.deepEqual([book.data.entries.length, book.data.abilities.length, [...book.images.keys()]], [1, 0, ['x/a.png']]);
});
