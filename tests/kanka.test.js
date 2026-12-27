import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readZip, htmlToText, mentions, plan, familyRole, pinPosition, parseDate, side } from '../js/kanka.js';
import { readCrop, cropStyle } from '../js/crop.js';

const e = (id, extra = {}) => ({ id, entry: '', is_private: false, ...extra });
const files = [
  { path: 'characters/ana_10.json', data: { id: 1, name: 'Ana', age: '30', sex: 'Feminino', title: 'Capitã', entity: e(10, { status_id: 3, entry: '<p>Filha de [character:11].</p>', relationships: [{ target_id: 11, relation: 'Pai' }, { target_id: 30, relation: 'Rival' }], abilities: [{ ability_id: 7 }], inventories: [{ item_id: 5 }, { item_id: 99 }] }), characterRaces: [{ race_id: 2 }], characterFamilies: [{ family_id: 3 }], organisationMemberships: [{ organisation_id: 4, role: 'Líder' }] } },
  { path: 'characters/beto_11.json', data: { id: 2, name: 'Beto', entity: e(11), characterRaces: [], characterFamilies: [] } },
  { path: 'races/elfo_20.json', data: { id: 2, name: 'Elfo', entity: e(20) } },
  { path: 'races/elfo-negro_21.json', data: { id: 8, name: 'Elfo negro', entity: e(21, { parent_id: 20, is_private: true }) } },
  { path: 'families/silva_30.json', data: { id: 3, name: 'Silva', pivotMembers: [], entity: e(30) } },
  { path: 'organisations/guarda_40.json', data: { id: 4, name: 'Guarda', entity: e(40) } },
  { path: 'items/cota_50.json', data: { id: 5, name: 'Cota', entity: e(50, { type: 'Armadura pesada' }) } },
  { path: 'abilities/golpe_60.json', data: { id: 7, name: 'Golpe', entity: e(60, { type: 'Ataque' }) } },
  { path: 'info.json', data: {} },
  { path: 'settings/modules.json', data: {} },
];

test('leva só o que tem lugar no site, com as ligações', () => {
  const { items, relations, skipped } = plan(files);
  const ana = items.find((i) => i.name === 'Ana');
  assert.equal(ana.kind, 'npcs');
  assert.deepEqual(ana.links, { race: 'e20', race2: undefined, clan: 'e30', afil: 'e40', armadura: 'e50' });
  assert.deepEqual(ana.sheet, { afil_cargo: 'Líder', titulo: 'Capitã', idade: '30', sexo: 'f', estado: 'morto' });
  assert.equal(items.find((i) => i.name === 'Elfo negro').links.origin, 'e20');
  assert.equal(items.find((i) => i.name === 'Elfo negro').hidden, true);
  assert.equal(items.find((i) => i.name === 'Cota').itemType, 'armadura');
  const golpe = items.find((i) => i.name === 'Golpe');
  assert.deepEqual([golpe.abilityType, golpe.links.owner], ['Ataque', 'e10']);
  assert.deepEqual(relations, [{ from: 'e10', to: 'e11', role: 'pai', adopted: false }]);
  assert.deepEqual(skipped, { 'Itens de inventário sem correspondência': 1, 'Ligações que não são parentesco ou apontam para fora': 1 });
});
test('módulos sem correspondência são descartados e contados', () => {
  const out = plan([{ path: 'notes/x.json', data: { name: 'X' } }, { path: 'notes/y.json', data: { name: 'Y' } }, { path: 'solto.json', data: { name: 'Z' } }]);
  assert.deepEqual([out.items.length, out.skipped], [0, { Notas: 2, 'Arquivos que não reconheci': 1 }]);
  assert.equal(plan([{ path: 'solto.json', data: { name: 'Z' } }], { loose: 'creatures' }).items[0].kind, 'bestiario');
});
test('quando tudo tem lugar, nada fica de fora', () => {
  assert.deepEqual(plan([files[2], files[5], files[8]]).skipped, {});
});
test('html do Kanka vira texto, sem marcação perigosa', () => {
  assert.equal(htmlToText('<h2>Origem</h2><p><strong>Idade:</strong> 8&nbsp;anos</p><ul><li>a</li></ul><script>x()</script>'), '## Origem\n**Idade:** 8 anos\n\n• a');
  assert.equal(htmlToText('<img src=x onerror=a()>oi'), 'oi');
});
test('menções apontam para o que foi importado', () => {
  const id = (n) => (n === 1 ? 'abc' : undefined);
  const name = (n) => (n === 2 ? 'Beto' : undefined);
  assert.equal(mentions('[character:1] [character:2] [location:3|a vila] [note:4]', id, name), '{#abc} Beto a vila ');
});
test('só palavras de parentesco viram parentesco', () => {
  assert.deepEqual(familyRole('Adoptive Mother'), { role: 'mae', adopted: true });
  assert.equal(familyRole('Ex-Wife').role, 'ex_esposa');
  assert.equal(familyRole('Amigo'), null);
  assert.equal(familyRole('Irmã').role, 'irma');
  assert.equal(familyRole('Brother').role, 'irmao');
  assert.equal(familyRole('Creator').role, 'criador');
});
test('lê um .zip com e sem compactação', async () => {
  const make = (list) => {
    const locals = [], central = [];
    let offset = 0;
    for (const [name, text, method] of list) {
      const data = method ? deflateRawSync(Buffer.from(text)) : Buffer.from(text);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(name.length, 26);
      const head = Buffer.alloc(46);
      head.writeUInt32LE(0x02014b50, 0); head.writeUInt16LE(method, 10); head.writeUInt32LE(data.length, 20); head.writeUInt16LE(name.length, 28); head.writeUInt32LE(offset, 42);
      locals.push(local, Buffer.from(name), data);
      central.push(head, Buffer.from(name));
      offset += 30 + name.length + data.length;
    }
    const dir = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length, 10); end.writeUInt32LE(offset, 16);
    return Uint8Array.from(Buffer.concat([...locals, dir, end])).buffer;
  };
  const zip = readZip(make([['races/a.json', '{"name":"A"}', 8], ['info.json', '{}', 0]]));
  assert.equal(new TextDecoder().decode(await zip.get('races/a.json')()), '{"name":"A"}');
  assert.equal(new TextDecoder().decode(await zip.get('info.json')()), '{}');
  assert.throws(() => readZip(new ArrayBuffer(40)));
});
test('o recorte da miniatura fica sempre dentro dos limites', () => {
  assert.deepEqual(readCrop(undefined), { x: 50, y: 50, z: 1 });
  assert.deepEqual(readCrop({ x: -5, y: 500, z: '"><x' }), { x: 0, y: 100, z: 1 });
  assert.equal(cropStyle({ x: 10, y: 20, z: 2 }), 'object-position:10% 20%;transform-origin:10% 20%;transform:scale(2)');
});
test('locais e mapas viram Localizações, com pins', () => {
  const out = plan([
    { path: 'locations/reino.json', data: { id: 1, name: 'Reino', entity: e(70) } },
    { path: 'locations/vila.json', data: { id: 2, name: 'Vila', entity: e(71, { parent_id: 70 }) } },
    { path: 'maps/mapa.json', data: { id: 9, name: 'Mapa do reino', location_id: 1, width: 1000, height: 500, entity: e(72, { image_uuid: 'abc' }), markers: [{ name: 'Porto', latitude: 400, longitude: 250, entity_id: 71, visibility_id: 2 }] } },
    { path: 'maps/solto.json', data: { id: 10, name: 'Mundo', entity: e(73), markers: [] } },
  ]);
  assert.deepEqual(out.items.map((i) => [i.name, i.kind]), [['Reino', 'localizacao'], ['Vila', 'localizacao'], ['Mundo', 'localizacao']]);
  assert.equal(out.items[1].links.inside, 'e70');
  assert.deepEqual(out.items[0].map.pins, [{ latitude: 400, longitude: 250, text: 'Porto', hidden: true, to: 'e71' }]);
  assert.deepEqual(out.items[0].map.images, ['gallery/abc.']);
  assert.deepEqual(out.skipped, {});
});
test('a posição do pin do Kanka vira porcentagem a partir do canto de cima', () => {
  assert.deepEqual(pinPosition(400, 250, 1000, 500), { x: 25, y: 20 });
  assert.deepEqual(pinPosition(-10, 2000, 1000, 500), { x: 100, y: 100 });
});
test('datas e lados das linhas do tempo do Kanka', () => {
  assert.deepEqual(parseDate('12/03/120'), { dia: 12, mes: 3, ano: 120 });
  assert.deepEqual(parseDate('Ano 40 A.C'), { ano: -40 });
  assert.deepEqual(parseDate('120-03-01'), { dia: 1, mes: 3, ano: 120 });
  assert.equal(parseDate('três verões depois'), null);
  assert.deepEqual([side('Antes da Guerra'), side('Depois da Guerra'), side('A.C'), side('Era dos dragões'), side('Reino')], ['antes', 'depois', 'antes', null, null]);
});
test('várias linhas do tempo viram uma, com antes e depois do acontecimento', () => {
  const out = plan([
    { path: 'timelines/b.json', data: { id: 2, name: 'Depois da Grande Guerra', eras: [], elements: [{ id: 1, name: 'Paz', date: '5', position: 1 }, { id: 2, name: 'Festa', position: 2 }] } },
    { path: 'timelines/a.json', data: { id: 1, name: 'Antes da Grande Guerra', eras: [], elements: [{ id: 3, entity_id: 90, position: 2, date: '10' }, { id: 4, name: 'Presságio', position: 1 }] } },
    { path: 'events/cerco.json', data: { id: 1, name: 'Cerco', date: '', entity: e(90) } },
  ]);
  const by = Object.fromEntries(out.items.map((i) => [i.name, i]));
  assert.equal(out.items.length, 4);
  assert.equal(by.Cerco.sheet.data.ano, -10);
  assert.equal(by.Paz.sheet.data.ano, 5);
  assert.deepEqual(by['Presságio'].links.when, { quando: 'antes', key: 'e90' });
  assert.deepEqual(by.Festa.links.when, { quando: 'depois', key: by.Paz.key });
  assert.deepEqual(out.calendar, { marco: 'Grande Guerra' });
  assert.deepEqual(out.skipped, {});
});
