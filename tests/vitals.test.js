import test from 'node:test';
import assert from 'node:assert/strict';
import { raceRules, leadership, ageText, leaderProblem } from '../js/rules.js';
import { kinship } from '../js/family.js';

const race = (id, sheet) => ({ id, kind: 'racas', sheet });
test('idade e sexo seguem a raça; híbrido soma as duas', () => {
  const byId = { a: race('a', { idade_max: '80', sexos: ['m', 'f'] }), b: race('b', { idade_max: '900', sexos: ['h'] }), c: race('c', { imortal: '1' }) };
  assert.deepEqual(raceRules(['a'], byId), { max: 80, immortal: false, sexes: ['m', 'f'] });
  assert.deepEqual(raceRules(['a', 'b'], byId), { max: 900, immortal: false, sexes: ['m', 'f', 'h'] });
  assert.deepEqual(raceRules(['a', 'c'], byId), { max: null, immortal: true, sexes: ['m', 'f', 'h', 'a'] });
  assert.deepEqual(raceRules([undefined], byId), { max: null, immortal: false, sexes: ['m', 'f', 'h', 'a'] });
  assert.equal(ageText('30', false), '30 anos');
  assert.equal(ageText('300', true), '300 anos ∞');
  assert.equal(ageText('', true), '∞');
  assert.equal(ageText('', false), '');
});
test('o sexo cadastrado manda no nome do parentesco', () => {
  const rows = [{ person_id: 'eu', relative_id: 'p', role: 'pai', adopted: false }, { person_id: 'p', relative_id: 'avo', role: 'pai', adopted: false }];
  assert.equal(kinship(rows, 'eu', 'p', { p: 'f' }), 'Mãe');
  assert.equal(kinship(rows, 'eu', 'avo', { avo: 'f' }), 'Avó');
  assert.equal(kinship(rows, 'eu', 'avo', { avo: 'a' }), 'Avô');
  assert.equal(kinship(rows, 'eu', 'p', { p: 'h' }), 'Pai');
  const up = Array.from({ length: 4 }, (_, i) => ({ person_id: `n${i}`, relative_id: `n${i + 1}`, role: 'pai', adopted: false }));
  assert.equal(kinship(up, 'n0', 'n4', { n4: 'f' }), 'Tataravó');
  assert.equal(kinship(up, 'n4', 'n0', { n0: 'm' }), 'Tataraneto');
});
test('chefe, ex-chefe, fundador e sucessão pela idade', () => {
  const person = (id, sheet) => ({ id, clan_id: 'c', sheet });
  const clans = { c: { id: 'c', clan_type: 'familia' } };
  const child = (parent, id) => ({ person_id: id, relative_id: parent, role: 'pai', adopted: false });
  const rows = [child('f', 'v'), child('v', 'novo'), child('v', 'velho'), child('v', 'morto')];
  const people = [person('f', { lideranca: 'fundador', estado: 'morto', sexo: 'm' }), person('v', { lideranca: 'chefe', sexo: 'f' }),
    person('novo', { idade: '10', sexo: 'm' }), person('velho', { idade: '30', sexo: 'f' }), person('morto', { idade: '50', estado: 'morto' })];
  assert.deepEqual(leadership(people, rows, clans), { f: 'Fundador', v: 'Chefe de Família', velho: 'Sucessora', novo: '2º na sucessão' });
  people[1].sheet.estado = 'morto';
  assert.deepEqual(leadership(people, rows, clans), { f: 'Fundador', v: 'Ex-chefe', velho: 'Sucessora', novo: '2º na sucessão' });
  assert.equal(leadership([person('x', { lideranca: 'fundador' })], [], {}).x, 'Fundador(a) e chefe');
});
test('patriarcado, matriarcado e realeza', () => {
  const people = [{ id: 'c', clan_id: 'x', sheet: { lideranca: 'chefe', sexo: 'm' } }, { id: 'h', sheet: { sexo: 'h', idade: '50' } },
    { id: 'f', sheet: { sexo: 'f', idade: '40' } }, { id: 'm', sheet: { sexo: 'm', idade: '20' } }, { id: 's', sheet: { idade: '60' } }];
  const rows = ['h', 'f', 'm', 's'].map((id) => ({ person_id: id, relative_id: 'c', role: 'pai', adopted: false }));
  const heirs = (succession) => { const t = leadership(people, rows, { x: { id: 'x', succession } }); delete t.c; return t; };
  assert.deepEqual(heirs('patriarcado'), { h: 'Sucessor', m: '2º na sucessão' });
  assert.deepEqual(heirs('matriarcado'), { h: 'Sucessor', f: '2º na sucessão' });
  assert.deepEqual(heirs('realeza'), { s: 'Sucessor(a)', h: '2º na sucessão', f: '3º na sucessão', m: '4º na sucessão' });
  for (const succession of ['patriarcado', 'matriarcado']) {
    assert.equal(leaderProblem({ lideranca: 'chefe', sexo: 'h' }, { succession }), '');
    assert.notEqual(leaderProblem({ lideranca: 'chefe', sexo: 'a' }, { succession }), '');
  }
  assert.equal(leaderProblem({ lideranca: 'chefe', sexo: 'a' }, { succession: 'realeza' }), '');
  assert.match(leaderProblem({ lideranca: 'fundador' }, { succession: 'matriarcado' }), /feminino/);
  assert.equal(leaderProblem({ lideranca: 'chefe', sexo: 'm', estado: 'morto' }, { succession: 'matriarcado' }), '');
  assert.equal(leaderProblem({ lideranca: 'chefe', sexo: 'f' }, { succession: 'realeza' }), '');
  assert.equal(leaderProblem({ sexo: 'f' }, { succession: 'patriarcado' }), '');
});

test('raça superior e linhagem real limitam a lista de sucessão', () => {
  const p = (id, extra = {}, race) => ({ id, clan_id: 'c', race_id: race, sheet: { sexo: 'm', ...extra } });
  const r = (person_id, relative_id, adopted = false) => ({ person_id, role: 'pai', relative_id, adopted });
  const people = [p('rei', { estado: 'morto' }, 'elfo'), p('chefe', { lideranca: 'chefe' }, 'humano'), p('a', { idade: '30' }, 'humano'),
    p('b', { idade: '20' }, 'alto'), p('h', { idade: '10', raca2_id: 'elfo' }, 'humano'), p('adotado', { idade: '40' }, 'elfo'), p('primo', { idade: '25' }, 'elfo')];
  const rows = [r('chefe', 'rei'), r('a', 'chefe'), r('b', 'chefe'), r('h', 'chefe'), r('adotado', 'chefe', true), r('primo', 'rei')];
  const heirs = (sheet) => {
    const t = leadership(people, rows, { c: { id: 'c', sheet }, alto: { id: 'alto', sheet: { origem_id: 'elfo' } } });
    delete t.chefe;
    return Object.keys(t).sort((x, y) => (parseInt(t[x], 10) || 1) - (parseInt(t[y], 10) || 1));
  };
  assert.deepEqual(heirs({}), ['adotado', 'a', 'b', 'h']);
  // Só a raça escolhida, com as subdivisões dela e os híbridos.
  assert.deepEqual(heirs({ raca_superior: 'elfo' }), ['adotado', 'b', 'h']);
  // Só quem descende da pessoa, por sangue.
  assert.deepEqual(heirs({ linhagem_real: 'chefe' }), ['a', 'b', 'h']);
  // Sem filho do chefe que sirva, a lista passa aos outros descendentes da linhagem.
  assert.deepEqual(heirs({ linhagem_real: 'rei', raca_superior: 'humano' }), ['a', 'h']);
  assert.deepEqual(heirs({ linhagem_real: 'primo' }), []);
});
