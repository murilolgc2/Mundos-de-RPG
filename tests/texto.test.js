import test from 'node:test';
import assert from 'node:assert/strict';
import { rich, excerpt, inlinePaths } from '../js/lib.js';
import { encode, decode, plain, linkify } from '../js/mention.js';

const IMG = '<img:r1/abcd1234-aaaa.webp>';

test('# Título # vira título, com ou sem espaços, e ## continua valendo', () => {
  assert.equal(rich('# Origem #\n#Costumes#\n## Antigo\nNota #1 da mesa'), '<h2>Origem</h2><h2>Costumes</h2><h2>Antigo</h2><p>Nota #1 da mesa</p>');
});
test('a imagem no meio do texto aparece onde foi posta', () => {
  assert.equal(linkify(rich(`antes ${IMG} depois`), []), '<p>antes <img class="inline" data-path="r1/abcd1234-aaaa.webp" alt=""> depois</p>');
  assert.deepEqual(inlinePaths(`x ${IMG} y ${IMG}`), ['r1/abcd1234-aaaa.webp']);
});
test('no campo de texto a imagem aparece curta e volta inteira ao salvar', () => {
  const shown = decode(`a ${IMG} b`, []);
  assert.equal(shown, 'a <imagem abcd1234> b');
  assert.equal(encode(shown, []), `a ${IMG} b`);
});
test('resumos não mostram o código da imagem e param no título', () => {
  assert.equal(plain(`a ${IMG}b`, []), 'a b');
  assert.equal(excerpt(`${IMG}\nPrimeiro.\n# Outro #\nDepois`), 'Primeiro.');
});
