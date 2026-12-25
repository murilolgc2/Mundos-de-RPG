import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, inviteLink, escapeHtml, readDisplays, rich } from '../js/lib.js';

test('rotas', () => {
  assert.deepEqual(parseRoute(''), { view: 'home' });
  assert.deepEqual(parseRoute('#/novidades'), { view: 'news' });
  assert.deepEqual(parseRoute('#/rpg/abc-1'), { view: 'rpg', id: 'abc-1', section: 'painel' });
  assert.equal(parseRoute('#/rpg/x/racas').section, 'racas');
  assert.equal(parseRoute('#/rpg/x/participantes').section, 'participantes');
  assert.equal(parseRoute('#/rpg/x/nada').section, 'painel');
  assert.deepEqual(parseRoute('#/convite/0f3a'), { view: 'invite', code: '0f3a' });
  assert.deepEqual(parseRoute('#/qualquer/coisa'), { view: 'home' });
});
test('link de convite ignora query e hash atuais', () => {
  assert.equal(inviteLink({ origin: 'https://x.io', pathname: '/site/' }, 'abc'), 'https://x.io/site/#/convite/abc');
});
test('html vira texto', () => {
  assert.equal(escapeHtml(`<img src=x onerror="a('1')">&`), '&lt;img src=x onerror=&quot;a(&#39;1&#39;)&quot;&gt;&amp;');
});
test('rota de ficha', () => {
  assert.equal(parseRoute('#/rpg/x/racas/abc').item, 'abc');
});
test('displays inválidos são descartados', () => {
  assert.equal(readDisplays([]).length, 4);
  assert.deepEqual(readDisplays([{ title: 'T', source: 'armas', theme: '"><x' }, { source: 'mapa' }, null]), [{ title: 'T', source: 'armas', theme: 'noite' }]);
});
test('texto da página: títulos, destaques e nada de HTML', () => {
  assert.equal(rich('Intro\n\n## Oni <b>\n**Idade:** 800'), '<p>Intro</p><h2>Oni &lt;b&gt;</h2><p><strong><em>Idade:</em></strong> 800</p>');
});
