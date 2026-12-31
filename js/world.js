// Blocos das fichas sobre dinheiro e idiomas, e as janelas para mudá-los.
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { saveEntry } from './vitals.js';
import { PEOPLE } from './rules.js';
import { coins, breakdown, rate, convert, readNumber } from './money.js';
import { COMUM, templateOf, templateOptions, IMAGE_TEMPLATES, knownTongues, raceTongue } from './alphabets.js';
import { cutAtlas } from './tongue.js';

const ACTIONS = '<div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div>';
const num = (v) => Number(v.toFixed(4)).toLocaleString('pt-BR');
const option = (value, text, chosen) => `<option value="${value}" ${value === (chosen ?? '') ? 'selected' : ''}>${esc(text)}</option>`;
const coinName = (c) => `${esc(c.nome)}${c.simbolo ? ` (${esc(c.simbolo)})` : ''}`;
const money = (units, list) => breakdown(units, list).filter((c) => c.qty).map((c) => `${num(c.qty)} ${c.nome}`).join(', ') || `0 ${list[2].nome}`;

function economyHtml(entry, ctx) {
  const list = coins(entry.sheet);
  const systems = ctx.entries.filter((e) => e.kind === 'economia');
  const edit = ctx.editable ? '<p><button class="ghost" data-coins>Definir moedas</button></p>' : '';
  if (!list) return `<h2>Moedas</h2><p class="muted">Este sistema ainda não tem as três moedas.</p>${edit}`;
  const [a, b, c] = list;
  const others = systems.filter((s) => s.id !== entry.id && coins(s.sheet) && rate(entry.id, s.id, systems) !== null);
  return `<h2>Moedas</h2><ul>
      <li><strong>1 ${coinName(a)}</strong> = ${num(a.value / b.value)} ${esc(b.nome)} = ${num(a.value)} ${esc(c.nome)}</li>
      <li><strong>1 ${coinName(b)}</strong> = ${num(b.value)} ${esc(c.nome)}</li>
      <li><strong>${coinName(c)}</strong> é a menor moeda</li></ul>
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
  const titles = ['Moeda maior', 'Moeda do meio', 'Moeda menor'];
  const defaults = [['Ouro', 'PO'], ['Prata', 'PP'], ['Cobre', 'PC']];
  openDialog(root, `<form><h2>Moedas de ${esc(entry.name)}</h2>
    ${titles.map((t, i) => `<fieldset><legend>${t}</legend>
      <label>Nome<input name="nome${i}" maxlength="30" required value="${esc(list[i]?.nome ?? defaults[i][0])}"></label>
      <label>Símbolo<input name="simbolo${i}" maxlength="8" value="${esc(list[i]?.simbolo ?? defaults[i][1])}"></label></fieldset>`).join('')}
    <label>1 moeda maior vale quantas do meio?<input name="taxa1" inputmode="decimal" required value="${esc(sheet.taxa1 ?? '10')}"></label>
    <label>1 moeda do meio vale quantas menores?<input name="taxa2" inputmode="decimal" required value="${esc(sheet.taxa2 ?? '10')}"></label>
    <fieldset><legend>Câmbio com outro sistema</legend>
      <label>Sistema<select name="cambio_id"><option value="">Nenhum</option>${systems.filter((s) => s.id !== entry.id).map((s) => option(s.id, s.name, sheet.cambio_id)).join('')}</select></label>
      <label>1 moeda maior daqui vale quantas moedas maiores de lá?<input name="cambio_valor" inputmode="decimal" value="${esc(sheet.cambio_valor)}"></label></fieldset>
    ${ACTIONS}</form>`, async (el) => {
    const v = (n) => el.elements[n].value.trim();
    const next = { ...sheet, moedas: [0, 1, 2].map((i) => ({ nome: v(`nome${i}`), simbolo: v(`simbolo${i}`) })), taxa1: v('taxa1'), taxa2: v('taxa2'), cambio_id: v('cambio_id'), cambio_valor: v('cambio_id') ? v('cambio_valor') : '' };
    if (!coins(next)) { toast('Dê nome às três moedas e um valor maior que zero às duas relações.'); return false; }
    if (next.cambio_id && !readNumber(next.cambio_valor)) { toast('Diga quanto vale o câmbio.'); return false; }
    if (!await saveEntry(entry, { sheet: next })) return false;
    done();
    return true;
  });
}

const sample = (key) => templateOf(key)?.label ?? 'não escolhido';
function alphabetHtml(entry, ctx) {
  const s = entry.sheet ?? {};
  const ready = s.alfabeto && (templateOf(s.alfabeto)?.map || s.atlas);
  const speakers = ctx.entries.filter((e) => PEOPLE.includes(e.kind) && knownTongues(e, ctx.byId).includes(entry.id));
  const races = ctx.entries.filter((e) => e.kind === 'racas' && e.sheet?.idioma_id === entry.id);
  return `<h2>Alfabeto</h2><p><strong><em>Letras:</em></strong> ${esc(sample(s.alfabeto))}${s.numeros ? `<br><strong><em>Números:</em></strong> ${esc(sample(s.numeros))}` : ''}</p>
    ${ready ? `<p>Escreva <code class="no-tongue">=${esc(entry.name)}: sua frase=</code> em qualquer texto, título ou nome.</p><p class="specimen">=${esc(entry.name)}: abcdefghijklm nopqrstuvwxyz 0123456789=</p>` : '<p class="muted">Escolha o alfabeto para começar a escrever.</p>'}
    ${ctx.editable ? '<p><button class="ghost" data-alphabet>Escolher alfabeto</button></p>' : ''}
    ${races.length ? `<p><strong><em>Raças que falam:</em></strong> ${races.map(ctx.link).join(', ')}</p>` : ''}
    ${speakers.length ? `<p><strong><em>Quem conhece:</em></strong> ${speakers.map(ctx.link).join(', ')}</p>` : ''}`;
}
function editAlphabet(root, entry, done) {
  const s = entry.sheet ?? {};
  const list = (numbers, chosen) => templateOptions(numbers).map(([k, t]) => option(k, t, chosen)).join('');
  const upload = (name) => `<label data-upload="${name}" hidden><span></span><input type="file" name="${name}" accept="image/png,image/jpeg,image/webp"></label>`;
  const dialog = openDialog(root, `<form><h2>Alfabeto de <span class="no-tongue">${esc(entry.name)}</span></h2>
    <label>Letras<select name="alfabeto"><option value="">Escolha</option>${list(false, s.alfabeto)}</select></label>${upload('letras')}
    <label>Números<select name="numeros"><option value="">Números comuns</option>${list(true, s.numeros)}</select></label>${upload('algarismos')}
    ${ACTIONS}</form>`, async (el) => {
    const next = { ...s };
    for (const [field, input, atlas] of [['alfabeto', 'letras', 'atlas'], ['numeros', 'algarismos', 'atlas_num']]) {
      const key = el.elements[field].value;
      next[field] = key;
      if (!IMAGE_TEMPLATES[key]) { delete next[atlas]; continue; }
      const file = el.elements[input].files[0];
      if (!file) { if (key === s[field] && s[atlas]) continue; toast(`Envie a imagem do modelo ${IMAGE_TEMPLATES[key].label}.`); return false; }
      try { next[atlas] = await cutAtlas(file, key); } catch (err) { toast(err.message); return false; }
    }
    if (!next.alfabeto && !next.numeros) { toast('Escolha as letras ou os números.'); return false; }
    if (!await saveEntry(entry, { sheet: next })) return false;
    done();
    return true;
  });
  const sync = () => {
    for (const [field, input] of [['alfabeto', 'letras'], ['numeros', 'algarismos']]) {
      const key = dialog.querySelector(`[name=${field}]`).value;
      const row = dialog.querySelector(`[data-upload=${input}]`);
      row.hidden = !IMAGE_TEMPLATES[key];
      if (!row.hidden) row.querySelector('span').textContent = `Imagem do modelo ${IMAGE_TEMPLATES[key].label}${key === s[field] ? ' (vazio mantém a atual)' : ''}`;
    }
  };
  dialog.querySelectorAll('select').forEach((el) => el.addEventListener('change', sync));
  sync();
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
  if (['racas', 'reinos'].includes(entry.kind)) return oneTongueHtml(entry, ctx);
  return PEOPLE.includes(entry.kind) ? personTongueHtml(entry, ctx) : '';
}
export function bindWorld(root, entry, ctx, done) {
  const on = (sel, fn) => { const el = root.querySelector(sel); if (el) el.onclick = fn; };
  const systems = ctx.entries.filter((e) => e.kind === 'economia');
  on('[data-coins]', () => editCoins(root, entry, systems, done));
  on('[data-alphabet]', () => editAlphabet(root, entry, done));
  on('[data-tongue]', () => editTongue(root, entry, ctx.entries.filter((e) => e.kind === 'idiomas'), done));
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
