// A bolsa do personagem: quantidade de cada moeda, tirada dos sistemas econômicos do mundo.
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { saveEntry } from './vitals.js';
import { coins, walletRows } from './money.js';

const systemsOf = (entries) => entries.filter((e) => e.kind === 'economia' && coins(e.sheet));
const num = (n) => n.toLocaleString('pt-BR');

export function walletHtml(entry, entries, editable) {
  const rows = walletRows(entry.sheet);
  const systems = systemsOf(entries);
  const line = ({ s, c, q }) => {
    const system = systems.find((e) => e.id === s);
    const coin = system && coins(system.sheet)[c];
    return `<li><strong>${num(q)}</strong> <span class="no-tongue">${coin ? `${esc(coin.nome)}${coin.simbolo ? ` (${esc(coin.simbolo)})` : ''}` : 'moeda que não aparece para você'}</span>${system ? ` <small class="muted">${esc(system.name)}</small>` : ''}</li>`;
  };
  // O que foi escrito antes das moedas terem tipo continua à vista até alguém salvar a bolsa.
  const old = String(entry.sheet?.moedas ?? '').trim();
  if (!rows.length && !old && !editable) return '';
  return `<section class="paper purse"><h2>Moedas</h2>
    ${rows.length ? `<ul>${rows.map(line).join('')}</ul>` : old ? `<p>${esc(old)} <small class="muted">(sem tipo de moeda)</small></p>` : '<p class="muted">Nenhuma moeda.</p>'}
    ${editable ? '<p><button class="ghost" data-wallet>Alterar moedas</button></p>' : ''}</section>`;
}

export function editWallet(root, entry, entries, done) {
  const systems = systemsOf(entries);
  const known = (row) => !!systems.find((s) => s.id === row.s && coins(s.sheet)[row.c]);
  const all = walletRows(entry.sheet);
  // Moedas de um sistema oculto para quem edita não se perdem.
  const unseen = all.filter((row) => !known(row));
  const options = (chosen) => systems.map((s) => `<optgroup label="${esc(s.name)}">${coins(s.sheet).map((coin, i) => `<option value="${s.id}:${i}" ${chosen === `${s.id}:${i}` ? 'selected' : ''}>${esc(coin.nome)}</option>`).join('')}</optgroup>`).join('');
  const row = ({ s, c, q }) => `<div class="row purse-row" data-row>
    <label>Quantia<input type="number" min="0" step="1" inputmode="numeric" data-q value="${q ?? 0}"></label>
    <label>Tipo de moeda<select data-coin>${options(`${s}:${c}`)}</select></label>
    <button type="button" class="ghost" data-drop>Tirar</button></div>`;
  const old = String(entry.sheet?.moedas ?? '').trim();
  const dialog = openDialog(root, `<form><h2>Moedas de ${esc(entry.name)}</h2>
    ${old && !all.length ? `<p class="muted">Anotação antiga: ${esc(old)}. Ela sai quando você salvar.</p>` : ''}
    ${systems.length ? `<div data-rows>${all.filter(known).map(row).join('')}</div><p><button type="button" class="ghost" data-add>+ Moeda</button></p>`
    : '<p class="muted">Crie antes um sistema na aba Economia e defina as moedas.</p>'}
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save ${systems.length ? '' : 'disabled'}>Salvar</button></div></form>`, async (el) => {
    const typed = [...el.querySelectorAll('[data-row]')].map((line) => {
      const [s, c] = line.querySelector('[data-coin]').value.split(':');
      return { s, c: Number(c), q: Number(line.querySelector('[data-q]').value), input: line.querySelector('[data-q]') };
    });
    if (typed.some((t) => t.input.validity.badInput || !Number.isInteger(t.q) || t.q < 0)) { toast('A quantia é um número inteiro, de zero para cima.'); return false; }
    const sheet = { ...entry.sheet, carteira: walletRows({ carteira: [...typed, ...unseen] }) };
    delete sheet.moedas;
    if (!await saveEntry(entry, { sheet })) return false;
    done();
    return true;
  });
  const form = dialog.querySelector('form');
  form.noValidate = true;
  const rows = form.querySelector('[data-rows]');
  if (!rows) return;
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-drop]')) e.target.closest('[data-row]').remove();
    if (e.target.closest('[data-add]')) rows.insertAdjacentHTML('beforeend', row({ s: systems[0].id, c: 0, q: 0 }));
  });
  if (!rows.children.length) rows.insertAdjacentHTML('beforeend', row({ s: systems[0].id, c: 0, q: 0 }));
}
