import test from 'node:test';
import assert from 'node:assert/strict';
import { kinship, generations } from '../js/family.js';

const r = (person_id, role, relative_id, extra = {}) => ({ person_id, role, relative_id, adopted: false, degree: null, ...extra });
// linha(x, n): x descende de "raiz" por n gerações
const line = (name, n) => Array.from({ length: n }, (_, i) => r(`${name}${i + 1}`, 'pai', i ? `${name}${i}` : 'raiz'));

test('parentes próximos, com gênero e adoção', () => {
  const rows = [r('eu', 'pai', 'joao'), r('eu', 'mae', 'ana'), r('joao', 'filha', 'mana'), r('joao', 'pai', 'vo'), r('vo', 'filho', 'tio'), r('eu', 'filha', 'bia', { adopted: true })];
  assert.equal(kinship(rows, 'eu', 'joao'), 'Pai');
  assert.equal(kinship(rows, 'eu', 'ana'), 'Mãe');
  assert.equal(kinship(rows, 'eu', 'mana'), 'Irmã');
  assert.equal(kinship(rows, 'eu', 'vo'), 'Avô');
  assert.equal(kinship(rows, 'eu', 'tio'), 'Tio');
  assert.equal(kinship(rows, 'eu', 'bia'), 'Filha adotiva');
  assert.equal(kinship(rows, 'vo', 'eu'), 'Neto(a)');
  assert.equal(kinship(rows, 'joao', 'bia'), 'Neta (por adoção)');
  assert.equal(kinship(rows, 'ana', 'joao'), null);
});
test('o grau do primo conta as gerações do outro abaixo do tio, de 1º a 6º', () => {
  for (let degree = 1; degree <= 6; degree++) {
    const rows = [...line('a', degree + 1), ...line('b', degree + 1)];
    assert.equal(kinship(rows, `a${degree + 1}`, `b${degree + 1}`), `Primo(a) de ${degree}º grau`);
  }
  const rows = [...line('a', 3), ...line('b', 3)];
  // Filho do meu primo é de 2º grau; filho da minha tia-avó é de 1º.
  assert.equal(kinship(rows, 'a2', 'b3'), 'Primo(a) de 2º grau');
  assert.equal(kinship(rows, 'a3', 'b2'), 'Primo de 1º grau');
  const far = [...line('a', 2), ...line('b', 9)];
  assert.equal(kinship(far, 'a2', 'b7'), 'Primo de 6º grau');
  assert.equal(kinship(far, 'a2', 'b8'), 'Parente distante');
});
test('os descendentes de um primo marcado à mão continuam a contagem', () => {
  const rows = [r('eu', 'primo', 'lia', { degree: 1 }), r('lia', 'filho', 'nino'), r('nino', 'filho', 'bia'), r('eu', 'filho', 'leo'), r('eu', 'irmao', 'rui')];
  assert.equal(kinship(rows, 'eu', 'nino'), 'Primo de 2º grau');
  assert.equal(kinship(rows, 'eu', 'bia'), 'Primo de 3º grau');
  assert.equal(kinship(rows, 'leo', 'lia'), 'Primo de 1º grau');
  assert.equal(kinship(rows, 'rui', 'nino'), 'Primo de 2º grau');
  const last = [r('eu', 'primo', 'lia', { degree: 6 }), r('lia', 'filho', 'nino')];
  assert.equal(kinship(last, 'eu', 'nino'), 'Parente distante');
});
test('primo informado à mão vale quando não há antepassados cadastrados', () => {
  const rows = [r('eu', 'prima', 'lia', { degree: 4 })];
  assert.equal(kinship(rows, 'eu', 'lia'), 'Prima de 4º grau');
  assert.equal(kinship(rows, 'lia', 'eu'), 'Primo(a) de 4º grau');
});
test('árvore em gerações, só com quem tem ligação, sem travar em ciclo', () => {
  const rows = [r('eu', 'pai', 'joao'), r('eu', 'mae', 'ana'), r('joao', 'pai', 'vo'), r('x', 'pai', 'y')];
  assert.deepEqual(generations(rows, ['eu']), [['vo'], ['joao', 'ana'], ['eu']]);
  assert.deepEqual(generations(rows, ['sozinho']), [['sozinho']]);
  assert.equal(generations([r('a', 'pai', 'b'), r('b', 'pai', 'a')], ['a']).flat().length, 2);
});
test('tio e tia marcados à mão valem nos dois sentidos e ficam uma geração acima', () => {
  const rows = [r('eu', 'tio', 'beto'), r('eu', 'tia', 'rosa'), r('eu', 'pai', 'joao')];
  assert.equal(kinship(rows, 'eu', 'beto'), 'Tio');
  assert.equal(kinship(rows, 'eu', 'rosa'), 'Tia');
  assert.equal(kinship(rows, 'beto', 'eu'), 'Sobrinho(a)');
  const levels = generations(rows, ['eu']);
  assert.deepEqual(levels.map((l) => [...l].sort()), [['beto', 'joao', 'rosa'], ['eu']]);
});
test('avós, bisavós e tataravós marcados à mão, nos dois sentidos e nas gerações certas', () => {
  const rows = [r('eu', 'avo', 'a'), r('eu', 'avo_f', 'b'), r('eu', 'bisavo_f', 'c'), r('eu', 'tataravo', 'd'), r('eu', 'pai', 'joao')];
  assert.deepEqual(['a', 'b', 'c', 'd'].map((x) => kinship(rows, 'eu', x)), ['Avô', 'Avó', 'Bisavó', 'Tataravô']);
  assert.equal(kinship(rows, 'a', 'eu'), 'Neto(a)');
  assert.equal(kinship(rows, 'd', 'eu'), 'Tataraneto(a)');
  assert.deepEqual(generations(rows, ['eu']).map((l) => [...l].sort()), [['d'], ['c'], ['a', 'b'], ['joao'], ['eu']]);
});
test('avô ou bisavô marcado se encadeia com os pais cadastrados', () => {
  // Arthur é filho de Olaf e avô (marcado) de Elizabeth, que é mãe de Zankun.
  const rows = [r('arthur', 'pai', 'olaf'), r('eliz', 'avo', 'arthur'), r('zankun', 'mae', 'eliz')];
  assert.equal(kinship(rows, 'eliz', 'olaf'), 'Bisavô');
  assert.equal(kinship(rows, 'zankun', 'arthur'), 'Bisavô');
  assert.equal(kinship(rows, 'zankun', 'olaf'), 'Tataravô');
  assert.equal(kinship(rows, 'olaf', 'zankun'), 'Tataraneto(a)');
});
test('o avô marcado vale para o irmão marcado, e o tio marcado vira tio-avô do filho', () => {
  const rows = [r('eu', 'avo', 'v'), r('eu', 'irma', 'mana'), r('eu', 'tio', 't'), r('filho', 'pai', 'eu')];
  assert.equal(kinship(rows, 'mana', 'v'), 'Avô');
  assert.equal(kinship(rows, 'filho', 't'), 'Tio-avô');
});
test('criação: só o criador aparece, e as criações só no ponto de vista do criador', () => {
  const rows = [r('cria', 'criador', 'deus'), r('deus', 'irmao', 'outro'), r('deus', 'criacao', 'segunda'), r('cria', 'filho', 'neto')];
  const ids = (members, focus) => generations(rows, members, {}, focus).flat().sort();
  assert.deepEqual(ids(['cria'], 'cria'), ['cria', 'deus', 'neto']);
  assert.deepEqual(ids(['cria'], 'deus'), ['cria', 'deus', 'neto', 'segunda']);
  assert.deepEqual(ids(['deus'], 'deus'), ['cria', 'deus', 'outro', 'segunda']);
  assert.deepEqual(ids(['deus'], 'outro'), ['deus', 'outro']);
});

test('sogros, genros e cunhados saem dos casais; viúvo vem da morte de um deles', async () => {
  const { kinship, storedRole } = await import('../js/family.js');
  const r = (person_id, role, relative_id) => ({ id: `${person_id}-${role}-${relative_id}`, person_id, role, relative_id, adopted: false });
  const rows = [r('eu', 'esposa', 'bia'), r('bia', 'pai', 'sergio'), r('leo', 'pai', 'sergio'), r('eu', 'ex_esposa', 'cida'), r('cida', 'mae', 'dora')];
  const sexes = { eu: 'm', bia: 'f', sergio: 'm', leo: 'm', dora: 'f' };
  assert.equal(kinship(rows, 'eu', 'sergio', sexes), 'Sogro');
  assert.equal(kinship(rows, 'sergio', 'eu', sexes), 'Genro');
  assert.equal(kinship(rows, 'eu', 'leo', sexes), 'Cunhado');
  assert.equal(kinship(rows, 'eu', 'dora', sexes), 'Ex-sogra');
  assert.equal(kinship(rows, 'eu', 'bia', sexes, new Set(['eu'])), 'Viúva');
  assert.equal(kinship(rows, 'eu', 'bia', sexes, new Set(['bia'])), 'Falecida esposa');
  assert.equal(kinship([r('a', 'viuvo', 'b')], 'a', 'b', { b: 'f' }), 'Viúva');
  assert.equal(kinship([r('a', 'ex_cunhado', 'b')], 'a', 'b', { b: 'f' }), 'Ex-cunhada');
  assert.equal(kinship([r('a', 'sogro', 'b')], 'b', 'a', { a: 'f' }), 'Nora');
  assert.equal(storedRole('pai', 'f'), 'mae');
  assert.equal(storedRole('pai', 'h'), 'pai');
});
