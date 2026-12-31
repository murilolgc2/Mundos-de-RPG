// Blocos das fichas sobre dinheiro e idiomas, e as janelas para mudá-los.
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { saveEntry } from './vitals.js';
import { PEOPLE } from './rules.js';
import { mutationKind } from './rules.js';
import { coins, breakdown, rate, convert, readNumber } from './money.js';
import { COMUM, knownTongues, raceTongue } from './alphabets.js';
import { alphabetHtml, editAlphabet } from './charts.js';

const ACTIONS = '<div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div>';
const num = (v) => Number(v.toFixed(4)).toLocaleString('pt-BR');
const option = (value, text, chosen) => `<option value="${value}" ${value === (chosen ?? '') ? 'selected' : ''}>${esc(text)}</option>`;
const coinName = (c) => `${esc(c.nome)}${c.simbolo ? ` (${esc(c.simbolo)})` : ''}`;
const money = (units, list) => breakdown(units, list).filter((c) => c.qty).map((c) => `${num(c.qty)} ${c.nome}`).join(', ') || `0 ${list.at(-1).nome}`;

function economyHtml(entry, ctx) {
  const list = coins(entry.sheet);
  const systems = ctx.entries.filter((e) => e.kind === 'economia');
  const edit = ctx.editable ? '<p><button class="ghost" data-coins>Definir moedas</button></p>' : '';
  if (!list) return `<h2>Moedas</h2><p class="muted">Este sistema ainda não tem moedas.</p>${edit}`;
  const a = list[0];
  const small = list.at(-1);
  const others = systems.filter((s) => s.id !== entry.id && coins(s.sheet) && rate(entry.id, s.id, systems) !== null);
  return `<h2>Moedas</h2><ul>
      ${list.slice(0, -1).map((c, i) => `<li><strong>1 ${coinName(c)}</strong> = ${list.slice(i + 1).map((o) => `${num(c.value / o.value)} ${esc(o.nome)}`).join(' = ')}</li>`).join('')}
      <li><strong>${coinName(small)}</strong> é a menor moeda</li></ul>
    ${others.length ? `<h2>Câmbio</h2><ul>${others.map((s) => `<li>1 ${esc(a.nome)} = ${num(rate(entry.id, s.id, systems))} ${esc(coins(s.sheet)[0].nome)} <small class="muted">(<a href="#/rpg/${entry.rpg_id}/economia/${s.id}">${esc(s.name)}</a>)</small></li>`).join('')}</ul>` : ''}
    <h2>Conversor</h2><div class="row converter" data-converter>
      <label>Quantia<input type="number" min="0" step="any" value="1" data-qty></label>
      <label>Moeda<select data-coin>${list.map((x, i) => `<option value="${i}">${esc(x.nome)}</option>`).join('')}</select></label>
      <label>Para<select data-to>${[entry, ...others].map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label></div>
    <p data-result aria-live="polite"></p>${edit}`;
}
function editCoins(root, entry, systems, done) {
  const sheet = entry.sheet ?? {};
  const list = sheet.moedas ?? [];
  const titles = ['Moeda maior', 'Segunda moeda', 'Terceira moeda'];
  const count = list.length === 2 ? 2 : 3;
  const defaults = [['Ouro', 'PO'], ['Prata', 'PP'], ['Cobre', 'PC']];
  openDialog(root, `<form><h2>Moedas de ${esc(entry.name)}</h2>
    <label>Quantas moedas<select name="quantas">${[2, 3].map((n) => `<option value="${n}" ${n === count ? 'selected' : ''}>${n} moedas</option>`).join('')}</select></label>
    ${titles.map((t, i) => `<fieldset ${i === 2 ? 'data-third' : ''}><legend>${t}</legend>
      <label>Nome<input name="nome${i}" maxlength="30" required value="${esc(list[i]?.nome ?? defaults[i][0])}"></label>
      <label>Símbolo<input name="simbolo${i}" maxlength="8" value="${esc(list[i]?.simbolo ?? defaults[i][1])}"></label></fieldset>`).join('')}
    <label>1 moeda maior vale quantas da segunda?<input name="taxa1" inputmode="decimal" required value="${esc(sheet.taxa1 ?? '10')}"></label>
    <label data-third>1 da segunda vale quantas da terceira?<input name="taxa2" inputmode="decimal" required value="${esc(sheet.taxa2 ?? '10')}"></label>
    <fieldset><legend>Câmbio com outro sistema</legend>
      <label>Sistema<select name="cambio_id"><option value="">Nenhum</option>${systems.filter((s) => s.id !== entry.id).map((s) => option(s.id, s.name, sheet.cambio_id)).join('')}</select></label>
      <label>1 moeda maior daqui vale quantas moedas maiores de lá?<input name="cambio_valor" inputmode="decimal" value="${esc(sheet.cambio_valor)}"></label></fieldset>
    ${ACTIONS}</form>`, async (el) => {
    const v = (n) => el.elements[n].value.trim();
    const next = { ...sheet, moedas: [0, 1, 2].slice(0, Number(v('quantas'))).map((i) => ({ nome: v(`nome${i}`), simbolo: v(`simbolo${i}`) })), taxa1: v('taxa1'), taxa2: v('quantas') === '3' ? v('taxa2') : '', cambio_id: v('cambio_id'), cambio_valor: v('cambio_id') ? v('cambio_valor') : '' };
    if (!coins(next)) { toast('Dê nome a cada moeda e um valor maior que zero às relações.'); return false; }
    if (next.cambio_id && !readNumber(next.cambio_valor)) { toast('Diga quanto vale o câmbio.'); return false; }
    if (!await saveEntry(entry, { sheet: next })) return false;
    done();
    return true;
  });
  const form = root.querySelector('dialog form');
  const third = () => {
    const off = form.elements.quantas.value === '2';
    form.querySelectorAll('[data-third]').forEach((el) => {
      el.hidden = off;
      el.querySelectorAll('input').forEach((input) => { input.disabled = off; });
    });
  };
  form.elements.quantas.addEventListener('change', third);
  third();
}

// Raças e reinos escolhem um idioma.
function oneTongueHtml(entry, ctx) {
  const race = entry.kind === 'racas';
  const id = race ? raceTongue(entry.id, ctx.byId) : entry.sheet?.idioma_id;
  const lang = ctx.byId[id];
  if (!lang && !ctx.editable) return '';
  return `<p><strong><em>${race ? 'Idioma da raça' : 'Idioma padrão'}:</em></strong> ${lang ? ctx.link(lang) : COMUM}${race && lang && !entry.sheet?.idioma_id ? ' <small class="muted">(da raça original)</small>' : ''}
    ${ctx.editable ? '<button class="ghost" data-tongue>Escolher idioma</button>' : ''}</p>`;
}
function editTongue(root, entry, languages, done) {
  openDialog(root, `<form><h2>Idioma</h2><label>${entry.kind === 'racas' ? 'Que os personagens desta raça recebem' : 'Padrão deste reino'}<select name="idioma_id">
    <option value="">${entry.kind === 'racas' && entry.sheet?.origem_id ? 'O mesmo da raça original' : 'Só o Comum'}</option>${languages.map((l) => option(l.id, l.name, entry.sheet?.idioma_id)).join('')}</select></label>
    ${languages.length ? '' : '<p class="muted">Cadastre primeiro na aba Idiomas.</p>'}${ACTIONS}</form>`, async (el) => {
    if (!await saveEntry(entry, { sheet: { ...entry.sheet, idioma_id: el.elements.idioma_id.value } })) return false;
    done();
    return true;
  });
}

function personTongueHtml(entry, ctx) {
  const player = ctx.members.find((m) => m.user_id === entry.sheet?.jogador_id);
  const known = knownTongues(entry, ctx.byId).map((id) => ctx.byId[id]).filter(Boolean);
  return `<h2>Idiomas conhecidos</h2><p class="chips"><span class="tag">${COMUM} (português)</span> ${known.map((l) => `<span class="tag">${ctx.link(l)}</span>`).join(' ')}</p>
    ${player ? `<p><strong><em>Personagem atual de:</em></strong> <span class="no-tongue">${esc(player.name)}</span></p>` : ''}
    ${ctx.manager ? '<p><button class="ghost" data-speaks>Idiomas e jogador</button></p>' : ''}`;
}
function editSpeaks(root, entry, ctx, done) {
  const languages = ctx.entries.filter((e) => e.kind === 'idiomas');
  const mine = new Set(entry.sheet?.idiomas ?? []);
  const race = raceTongue(entry.race_id, ctx.byId);
  openDialog(root, `<form><h2>Idiomas e jogador</h2>
    <label>Personagem atual de<select name="jogador_id"><option value="">Ninguém</option>${ctx.members.map((m) => option(m.user_id, m.name, entry.sheet?.jogador_id)).join('')}</select></label>
    <fieldset><legend>Idiomas além do Comum</legend>${languages.map((l) => `<label class="check"><input type="checkbox" name="i" value="${l.id}" ${mine.has(l.id) || l.id === race ? 'checked' : ''} ${l.id === race ? 'disabled' : ''}> <span class="no-tongue">${esc(l.name)}</span>${l.id === race ? ' <small class="muted">da raça</small>' : ''}</label>`).join('') || '<p class="muted">Cadastre primeiro na aba Idiomas.</p>'}</fieldset>
    ${ACTIONS}</form>`, async (el) => {
    // Um idioma oculto para quem edita continua com o personagem.
    const unseen = [...mine].filter((id) => !languages.some((l) => l.id === id));
    const sheet = { ...entry.sheet, jogador_id: el.elements.jogador_id.value, idiomas: [...new FormData(el).getAll('i'), ...unseen] };
    if (!await saveEntry(entry, { sheet })) return false;
    done();
    return true;
  });
}

// ctx: { entries, byId, link, editable, manager, members }
export function worldHtml(entry, ctx) {
  if (entry.kind === 'economia') return economyHtml(entry, ctx);
  if (entry.kind === 'idiomas') return alphabetHtml(entry, ctx);
  // Bênção e maldição não dão idioma.
  if (['racas', 'reinos'].includes(entry.kind)) return mutationKind(entry.id, ctx.byId) ? '' : oneTongueHtml(entry, ctx);
  return PEOPLE.includes(entry.kind) ? personTongueHtml(entry, ctx) : '';
}
export function bindWorld(root, entry, ctx, done) {
  const on = (sel, fn) => { const el = root.querySelector(sel); if (el) el.onclick = fn; };
  const systems = ctx.entries.filter((e) => e.kind === 'economia');
  on('[data-coins]', () => editCoins(root, entry, systems, done));
  on('[data-alphabet]', () => editAlphabet(root, entry, ctx.entries, done));
  on('[data-tongue]', () => editTongue(root, entry, ctx.entries.filter((e) => e.kind === 'idiomas' && !(e.sheet?.atlas_num && !e.sheet?.atlas)), done));
  on('[data-speaks]', () => editSpeaks(root, entry, ctx, done));
  const box = root.querySelector('[data-converter]');
  if (box) {
    const show = () => {
      const to = systems.find((s) => s.id === box.querySelector('[data-to]').value);
      const units = convert(Number(box.querySelector('[data-qty]').value), Number(box.querySelector('[data-coin]').value), entry, to, systems);
      root.querySelector('[data-result]').textContent = units === null ? 'Digite uma quantia.' : `Dá ${money(units, coins(to.sheet))}.`;
    };
    box.addEventListener('input', show);
    box.addEventListener('change', show);
    show();
  }
}
