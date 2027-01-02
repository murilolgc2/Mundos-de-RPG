import test from 'node:test';
import assert from 'node:assert/strict';
import { soundOf, parseSounds } from '../js/speech.js';
import { pieces, aliasesOf, colorOf, IMAGE_TEMPLATES, identify } from '../js/alphabets.js';

test('sons: sílabas soltas e frases com som próprio', () => {
  const sons = 'Ka, Ke, Doo\nbom dia = Ohayo';
  assert.deepEqual(parseSounds(sons).pool, ['Ka', 'Ke', 'Doo']);
  assert.equal(soundOf('Bom  dia', sons), 'Ohayo');
  const a = soundOf('espada sagrada', sons);
  assert.equal(a, soundOf('espada sagrada', sons));
  assert.match(a, /^(Ka|Ke|Doo)(-(ka|ke|doo))* (ka|ke|doo)(-(ka|ke|doo))*$/i);
  assert.equal(soundOf('oi!', 'Ka'), 'Ka!');
  assert.equal(soundOf('oi', ''), '');
  assert.equal(soundOf('oi', 'sol = ra'), '');
});
test('várias palavras e frases apontam para o mesmo sinal, só quando inteiras', () => {
  const alias = aliasesOf({ sol: ['dia', 'Luz do dia'] }, { at: { sol: 1 } });
  assert.deepEqual([...alias], [['dia', 'sol'], ['luz do dia', 'sol']]);
  assert.deepEqual(pieces('Luz do dia', [], alias), ['Luz do dia']);
  assert.deepEqual(pieces('diabo', [], alias), ['d', 'i', 'a', 'b', 'o']);
  assert.deepEqual(pieces('o dia.', [], alias), ['o', ' ', 'dia', '.']);
  // palavra de sinal que não existe mais é ignorada
  assert.equal(aliasesOf({ lua: ['noite'] }, { at: {} }).size, 0);
  // um conjunto só de palavras inteiras não casa no meio de outra
  assert.deepEqual(pieces('parar ar', [], aliasesOf({}, { at: { ar: 1 }, inteiras: ['ar'] })), ['p', 'a', 'r', 'a', 'r', ' ', 'ar']);
});
test('a cor do idioma só aceita cor', () => {
  assert.equal(colorOf('#2255aa'), '#2255aa');
  assert.equal(colorOf('red;x'), '#7a4fbf');
});
test('hiragana, katakana e kanji básico são imagens conhecidas, cada uma com os seus sinais', () => {
  for (const [key, n] of [['hiragana', 46], ['katakana', 46], ['kanjiBasico', 100], ['kanjiN5', 100]]) {
    const t = IMAGE_TEMPLATES[key];
    assert.equal(Object.keys(t.letters).length, n, key);
    const blocks = t.mark.match(/../g).map((h) => parseInt(h, 16));
    assert.equal(identify(...t.size, blocks), key);
    for (const [x, y, w, h] of Object.values(t.letters)) assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= t.size[0] && y + h <= t.size[1]);
  }
});
