import test from 'node:test';
import assert from 'node:assert/strict';
import { openMention, suggest, buildTargets, encode, decode, plain, linkify } from '../js/mention.js';
import { dateText, period, readCalendar, readDate, layout } from '../js/dates.js';
import { sheetCards } from '../js/lib.js';

const T = buildTargets([{ id: 'a1', kind: 'npcs', name: 'João' }, { id: 'b2', kind: 'racas', name: 'Oni' }, { id: 'c3', kind: 'npcs', name: 'Oni' }], [], 'r1', () => '');
test('{ aberto é percebido e sugere sem acento', () => {
  assert.deepEqual(openMention('vi {joa', 7), { start: 3, query: 'joa' });
  assert.equal(openMention('vi {joa} e', 10), null);
  assert.equal(openMention('{a\nb', 4), null);
  assert.equal(suggest(T, 'joa')[0].label, 'João');
  assert.deepEqual(suggest(T, 'oni').map((t) => t.label), ['Oni (NPC)', 'Oni (Raça)']);
});
test('menção é guardada pelo cadastro e volta com o nome', () => {
  const saved = encode('{joão} viu {Oni (NPC)} e {ninguém}', T);
  assert.equal(saved, '{#a1} viu {#c3} e {ninguém}');
  assert.equal(decode(saved, T), '{João} viu {Oni (NPC)} e {ninguém}');
  assert.equal(encode('{#zz} fica', T), '{#zz} fica');
  assert.equal(plain('{#a1} e {#zz}', T), 'João e ???');
  const html = linkify('<p>{#a1} {#zz}</p>', T);
  assert.match(html, /<a class="mention" href="#\/rpg\/r1\/npcs\/a1"[^>]*>João<\/a>/);
  assert.ok(!html.includes('{#'));
});
const cal = readCalendar({ divisor: true, antes: 'A.Q', depois: 'D.Q', hoje: { dia: 5, mes: 2, ano: 30 } });
test('datas com e sem marco divisor', () => {
  assert.equal(dateText({ mes: 3, ano: -20 }, cal), '03/20 A.Q');
  assert.equal(dateText(cal.hoje, cal), '05/02/30 D.Q');
  assert.equal(dateText({ mes: 3, ano: 1024 }, readCalendar({})), '03/1024');
  assert.equal(period({ start_year: 1, start_month: 1, end_year: 2, end_month: 12 }, cal), '01/1 D.Q a 12/2 D.Q');
  assert.deepEqual(readDate('3', '10', 'antes', true), { mes: 3, ano: -10 });
  assert.equal(readDate('13', '10', 'depois', true), null);
  assert.equal(readDate('3', '0', 'depois', true), null);
});
test('linha do tempo: o mais novo em cima e períodos sobrepostos em faixas separadas', () => {
  const s = (id, a, am, b = null, bm = null) => ({ id, start_year: a, start_month: am, end_year: b, end_month: bm });
  const out = layout([s('velho', -5, 3), s('longo', 1, 1, 10, 1), s('meio', 4, 1), s('novo', 20, 1)]);
  assert.deepEqual(out.points.map((p) => [p.ano, p.mes]), [[20, 1], [10, 1], [4, 1], [1, 1], [-5, 3]]);
  const by = Object.fromEntries(out.items.map((i) => [i.story.id, [i.top, i.bottom, i.lane]]));
  assert.deepEqual(by, { novo: [0, 0, 0], longo: [1, 3, 0], meio: [2, 2, 1], velho: [4, 4, 0] });
  assert.equal(out.lanes, 2);
});
test('afiliação cadastrada preenche o quadro com o cargo', () => {
  const byId = { f: { id: 'f', kind: 'afiliacoes', name: 'Guilda', description: 'Ladrões.' } };
  const card = sheetCards({ sheet: { afil_id: 'f', afil_cargo: 'Capitã' } }, byId).find((c) => c.key === 'afil');
  assert.deepEqual([card.name, card.text, card.link.id], ['Guilda', 'Cargo: Capitã', 'f']);
  assert.equal(sheetCards({ sheet: { afil_nome: 'Antiga' } }, byId).find((c) => c.key === 'afil').name, 'Antiga');
});
