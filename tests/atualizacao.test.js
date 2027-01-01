import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { FILES, latestIn } from '../js/update.js';
import { VERSIONS } from '../js/versions.js';

test('a atualização baixa de novo todos os arquivos do site', () => {
  for (const name of readdirSync(new URL('../js', import.meta.url))) assert.ok(FILES.includes(`js/${name}`), name);
});
test('lê a versão publicada no próprio arquivo de notas', () => {
  assert.equal(latestIn(readFileSync(new URL('../js/versions.js', import.meta.url), 'utf8')), VERSIONS[0].version);
});
