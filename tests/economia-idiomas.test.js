import test from 'node:test';
import assert from 'node:assert/strict';
import { coins, breakdown, rate, convert } from '../js/money.js';
import { parse, bare, glyphKey, knownTongues, readable, IMAGE_TEMPLATES, UNICODE } from '../js/alphabets.js';

const sys = (id, extra = {}) => ({ id, sheet: { moedas: [{ nome: 'Ouro' }, { nome: 'Prata' }, { nome: 'Cobre' }], taxa1: '10', taxa2: '100', ...extra } });

test('três moedas viram valores na menor', () => {
  assert.deepEqual(coins(sys('a').sheet).map((c) => c.value), [1000, 100, 1]);
  assert.equal(coins({ moedas: [{ nome: 'Ouro' }], taxa1: 1, taxa2: 1 }), null);
  assert.deepEqual(breakdown(2345, coins(sys('a').sheet)).map((c) => c.qty), [2, 3, 45]);
});
test('câmbio direto, ao contrário e por um terceiro', () => {
  const all = [sys('a', { cambio_id: 'b', cambio_valor: '2' }), sys('b', { cambio_id: 'c', cambio_valor: '5' }), sys('c'), sys('d')];
  assert.equal(rate('a', 'b', all), 2);
  assert.equal(rate('b', 'a', all), 0.5);
  assert.equal(rate('a', 'c', all), 10);
  assert.equal(rate('a', 'd', all), null);
  assert.equal(convert(1, 1, all[0], all[1], all), 200);
});
test('marcação de idioma, inclusive cortada por reticências', () => {
  assert.deepEqual(parse('Ele disse =Élfico: olá, amigo= e saiu.')[1], { lang: 'Élfico', phrase: 'olá, amigo', raw: '=Élfico: olá, amigo=' });
  assert.equal(parse('=Élfico: uma frase que foi cort....')[0].phrase, 'uma frase que foi cort');
  assert.equal(parse('2 + 2 = 4').length, 1);
  assert.equal(bare('=Anão: Khaz= Alto'), 'Khaz Alto');
});
test('letra que falta usa a parecida', () => {
  const has = (c) => c in IMAGE_TEMPLATES.demonio.letters;
  assert.equal(glyphKey('W', has), 'v');
  assert.equal(glyphKey('ç', (c) => c === 'c'), 'c');
  assert.equal(glyphKey('!', has), null);
});
test('todos os modelos têm as letras ou os dez números', () => {
  for (const [key, t] of Object.entries(IMAGE_TEMPLATES)) {
    const n = Object.keys(t.letters).length;
    assert.ok(t.numbers ? n === 10 : n >= 24, `${key}: ${n}`);
  }
  assert.equal(Object.keys(UNICODE.hanzi.map).length, 26);
  assert.equal(Object.values(UNICODE.nordico.map).filter(Boolean).length, 26);
});
test('quem sabe o quê: raça dá um, híbrida não dá, jogador lê pelos seus', () => {
  const byId = { elfo: { id: 'elfo', sheet: { idioma_id: 'elf' } }, alto: { id: 'alto', sheet: { origem_id: 'elfo' } }, anao: { id: 'anao', sheet: { idioma_id: 'an' } } };
  const hero = { race_id: 'alto', sheet: { raca2_id: 'anao', idiomas: ['dra'], jogador_id: 'u1' } };
  assert.deepEqual(knownTongues(hero, byId), ['elf', 'dra']);
  assert.deepEqual([...readable('u1', [hero], byId)], ['elf', 'dra']);
  assert.equal(readable('u2', [hero], byId).size, 0);
});
