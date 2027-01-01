import test from 'node:test';
import assert from 'node:assert/strict';
import { coins, breakdown, rate, convert } from '../js/money.js';
import { detect, fill, retype } from '../js/detect.js';
import { parse, bare, glyphKey, knownTongues, readable, IMAGE_TEMPLATES, identify, RUNES, accentOf } from '../js/alphabets.js';

const sys = (id, extra = {}) => ({ id, sheet: { moedas: [{ nome: 'Ouro' }, { nome: 'Prata' }, { nome: 'Cobre' }], taxa1: '10', taxa2: '100', ...extra } });

test('três moedas viram valores na menor', () => {
  assert.deepEqual(coins(sys('a').sheet).map((c) => c.value), [1000, 100, 1]);
  assert.equal(coins({ moedas: [{ nome: 'Ouro' }], taxa1: 1, taxa2: 1 }), null);
  assert.deepEqual(breakdown(2345, coins(sys('a').sheet)).map((c) => c.qty), [2, 3, 45]);
});
test('um sistema pode ter duas moedas, nunca uma ou quatro', () => {
  const duas = { moedas: [{ nome: 'Ouro' }, { nome: 'Cobre' }], taxa1: '20' };
  assert.deepEqual(coins(duas).map((c) => c.value), [20, 1]);
  assert.deepEqual(breakdown(45, coins(duas)).map((c) => c.qty), [2, 5]);
  assert.equal(coins({ moedas: [{ nome: 'Ouro' }], taxa1: '1' }), null);
  assert.equal(coins({ moedas: [1, 2, 3, 4].map((n) => ({ nome: `m${n}` })), taxa1: '1', taxa2: '1' }), null);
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
test('cada imagem conhecida é reconhecida por si mesma, e outra não', () => {
  for (const [key, t] of Object.entries(IMAGE_TEMPLATES)) {
    const blocks = t.mark.match(/../g).map((h) => parseInt(h, 16));
    assert.equal(identify(...t.size, blocks), key);
    assert.equal(identify(...t.size, blocks.map((v) => (v + 40) % 256)), null);
    const n = Object.keys(t.letters).length;
    assert.ok(n === 9 || n === 10 || n === 13 || n >= 22, `${key}: ${n}`);
  }
  assert.equal(Object.keys(RUNES).length, 26);
});
test('sinais achados numa imagem desenhada, com ponto junto da letra', () => {
  const [w, h] = [200, 100];
  const rgba = new Uint8Array(w * h * 4).fill(255);
  const block = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) rgba.set([0, 0, 0, 255], (y * w + x) * 4); };
  block(10, 10, 24, 40); block(60, 10, 74, 40); block(67, 3, 71, 7); block(110, 10, 124, 40); block(160, 10, 174, 40);
  const { dark, lines } = detect(rgba, w, h);
  assert.equal(dark, false);
  assert.deepEqual(lines.filter((l) => l.use).map((l) => l.items.length), [4]);
  assert.deepEqual(lines[0].items[1], [60, 3, 74, 40]);
});
test('corrigir um sinal arrasta os seguintes', () => {
  assert.deepEqual(fill(4, 'abc'), ['a', 'b', 'c', '']);
  assert.deepEqual(retype(['a', 'b', 'c', 'd'], 1, '', 'abcdef'), ['a', '', 'b', 'c']);
  assert.deepEqual(retype(['a', 'b', 'c', 'd'], 1, 'd', 'abcdef'), ['a', 'd', 'e', 'f']);
});
test('quem sabe o quê: raça dá um, híbrida não dá, jogador lê pelos seus', () => {
  const byId = { elfo: { id: 'elfo', sheet: { idioma_id: 'elf' } }, alto: { id: 'alto', sheet: { origem_id: 'elfo' } }, anao: { id: 'anao', sheet: { idioma_id: 'an' } } };
  const hero = { race_id: 'alto', sheet: { raca2_id: 'anao', idiomas: ['dra'], jogador_id: 'u1' } };
  assert.deepEqual(knownTongues(hero, byId), ['elf', 'dra']);
  assert.deepEqual([...readable('u1', [hero], byId)], ['elf', 'dra']);
  assert.equal(readable('u2', [hero], byId).size, 0);
});
test('acentos e cedilha são desenhados junto do sinal', () => {
  assert.deepEqual(accentOf('á'), { mark: '´', below: false });
  assert.deepEqual(accentOf('Ã'), { mark: '˜', below: false });
  assert.deepEqual(accentOf('ç'), { mark: '¸', below: true });
  assert.equal(accentOf('a'), null);
});
