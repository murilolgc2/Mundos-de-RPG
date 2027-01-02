import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { clanIds } from './lib.js';
import { SEXES, raceRules, ageText, leaderProblem, STATS, LEVELS, levelText, boosted, statsOf, heightRange, heightProblem, heightText, rangeText, MUTATION_SLOTS } from './rules.js';

const STATES = { vivo: 'Vivo', morto: 'Morto', desconhecido: 'Desconhecido' };
const sexLabel = (v) => SEXES.find((s) => s[0] === v)?.[1];
const options = (list, chosen) => list.map(([v, t]) => `<option value="${v}" ${v === (chosen ?? '') ? 'selected' : ''}>${t}</option>`).join('');
const racesOf = (entry) => [entry.race_id, entry.sheet?.raca2_id];

// Linha "Estado, Idade, Sexo" mostrada na ficha de personagens e NPCs.
export function vitalsHtml(entry, byId, title, form = 0, bonus = {}) {
  const data = entry.sheet ?? {};
  // Transformado, a altura e a descrição são as da forma.
  const height = form ? data.formas_altura?.[form - 1] : data.altura;
  const about = form ? data.formas_desc?.[form - 1] : '';
  const immortal = raceRules(racesOf(entry), byId).immortal || (entry.kind === 'npcs' && data.imortal === '1');
  const items = [['Estado', STATES[data.estado]], ['Idade', ageText(data.idade, immortal)], ['Sexo', sexLabel(data.sexo)], ['Altura', heightText(height)]].filter(([, v]) => v);
  const line = items.length || title ? `<p class="state">${title ? `<span class="rank">${title}</span>` : ''}${items.map(([k, v]) => `<span>${k}: <strong>${esc(v)}</strong></span>`).join('')}</p>` : '';
  const inner = `${about ? `<p class="form-about">${esc(about)}</p>` : ''}${line}${statsHtml(entry, byId, bonus)}`;
  return inner && `<div class="vitals">${inner}</div>`;
}

// Transformado, aparece mais uma coluna com o atual somado ao bônus da forma.
function statsHtml(entry, byId, bonus) {
  const stats = statsOf(entry, byId);
  const plus = STATS.some(([key]) => bonus[key]);
  if (!plus && !Object.values(stats).some((s) => s.now !== null)) return '';
  const morphed = (key) => `<td><strong>${levelText(boosted(stats[key].now, bonus[key]))}</strong>${bonus[key] ? ` <span class="plus">+${bonus[key]}</span>` : ''}</td>`;
  return `<table class="status"><thead><tr><th>Status</th><th>Base</th><th>Atual</th>${plus ? '<th>Na forma</th>' : ''}</tr></thead><tbody>${
    STATS.map(([key, label]) => `<tr><th>${label}</th><td>${levelText(stats[key].base)}</td><td><strong>${levelText(stats[key].now)}</strong></td>${plus ? morphed(key) : ''}</tr>`).join('')}</tbody></table>`;
}

// O ano de nascimento é guardado com sinal: negativo é antes do marco.
export function applyBirth(sheet) {
  const year = String(sheet.nascimento ?? '').trim();
  if (year && sheet.nascimento_era) sheet.nascimento = String(sheet.nascimento_era === 'antes' ? -Math.abs(Number(year)) : Math.abs(Number(year)));
  delete sheet.nascimento_era;
  if (!year) delete sheet.nascimento;
  return sheet;
}

export function vitalsFields(entry, calendar = {}) {
  const data = entry.sheet ?? {};
  const born = data.nascimento ?? '';
  const era = calendar.divisor ? `<label>Marcação do nascimento<select name="nascimento_era">${options([['depois', esc(calendar.depois)], ['antes', esc(calendar.antes)]], Number(born) < 0 ? 'antes' : 'depois')}</select></label>` : '';
  return `<label>Ano de nascimento<input name="nascimento" type="number" step="1" value="${esc(calendar.divisor && born ? Math.abs(Number(born)) : born)}"><small class="muted">Aparece na linha do tempo.</small></label>${era}
    <label>Estado<select name="estado">${options([['', 'Não mostrar'], ...Object.entries(STATES)], data.estado)}</select></label>
    <label>Idade<input name="idade" type="number" min="0" step="1" value="${esc(data.idade)}"><small class="muted" data-age-hint></small></label>
    <label>Sexo<select name="sexo"></select></label>
    <label>Altura em cm<input name="altura" type="number" min="1" step="1" value="${esc(data.altura)}" placeholder="175"><small class="muted" data-height-hint></small></label>
    <fieldset class="full"><legend>Status atual</legend>${STATS.map(([key, label]) => `<label>${label}<select name="at_${key}">${options([['', 'Igual ao base'], ...LEVELS.map((_, i) => [String(i), levelText(i)])], data[`at_${key}`])}</select><small class="muted" data-base="${key}"></small></label>`).join('')}</fieldset>
    ${entry.kind === 'npcs' ? `<label class="check"><input type="checkbox" name="imortal" value="1" ${data.imortal === '1' ? 'checked' : ''}> Imortal por idade (∞)</label>` : ''}
    ${clanIds(entry).length ? `<label>Liderança no clã ou família<select name="lideranca">${options([['', 'Nenhuma'], ['chefe', 'Chefe'], ['fundador', 'Fundador(a)']], data.lideranca)}</select></label>`
    : '<input type="hidden" name="lideranca" value="">'}`;
}

// Atualiza os sexos e o limite de idade conforme as raças escolhidas na própria janela.
export function bindVitals(form, entry, byId) {
  const rules = () => raceRules([form.elements.race_id?.value ?? entry.race_id, form.elements.raca2_id?.value ?? entry.sheet?.raca2_id], byId);
  let chosen = entry.sheet?.sexo ?? '';
  const paint = () => {
    const { max, immortal, sexes } = rules();
    form.elements.sexo.innerHTML = options([['', 'Não informado'], ...SEXES.filter((s) => sexes.includes(s[0]))], chosen);
    form.querySelector('[data-age-hint]').textContent = immortal ? 'Raça imortal por idade: sem limite.' : max ? `Máximo da raça: ${max} anos.` : 'A raça não tem idade máxima definida.';
  };
  const chosenRaces = () => ({ race_id: form.elements.race_id?.value ?? entry.race_id,
    sheet: Object.fromEntries(['raca2_id', ...MUTATION_SLOTS].map((k) => [k, form.elements[k]?.value ?? entry.sheet?.[k]])) });
  const paintStats = () => {
    const range = rangeText(heightRange(chosenRaces(), byId));
    form.querySelector('[data-height-hint]').textContent = range ? `A raça permite: ${range}.` : 'A raça não limita a altura.';
    const stats = statsOf(chosenRaces(), byId);
    for (const [key] of STATS) form.querySelector(`[data-base="${key}"]`).textContent = `Base da raça: ${levelText(stats[key].base)}`;
  };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'sexo') chosen = e.target.value;
    if (['race_id', 'raca2_id', ...MUTATION_SLOTS].includes(e.target.name)) { paint(); paintStats(); }
  });
  form.noValidate = true;
  paint();
  paintStats();
  return () => {
    const age = form.elements.idade.value;
    const { max } = rules();
    const immortal = form.elements.imortal?.checked;
    if (form.elements.idade.validity.badInput || (age && (Number(age) < 0 || !Number.isInteger(Number(age))))) return 'A idade precisa ser um número inteiro.';
    if (age && max && !immortal && Number(age) > max) return `A idade passa do máximo da raça (${max} anos).`;
    if (form.elements.altura.validity.badInput) return 'A altura é em centímetros, sem vírgula (ex.: 175).';
    const tall = heightProblem(form.elements.altura.value, heightRange(chosenRaces(), byId));
    if (tall) return tall;
    const clan = byId[form.elements.clan_id ? form.elements.clan_id.value : entry.clan_id ?? entry.born?.[0]];
    return leaderProblem({ lideranca: form.elements.lideranca.value, sexo: form.elements.sexo.value, estado: form.elements.estado.value }, clan);
  };
}

export const saveError = (error) => error.code === '23505'
  ? 'Este clã ou família já tem um chefe vivo ou um fundador. Marque o antigo chefe como morto antes; fundador só pode haver um.'
  : /entries_sheet_check/.test(error.message ?? '') ? 'A ficha ficou grande demais para salvar. Apague sinais ou textos que não usa.'
  : 'Não foi possível salvar a ficha.';

export async function saveEntry(entry, changes) {
  // updated_at impede sobrescrever o que outra pessoa salvou enquanto a janela estava aberta.
  const { data, error } = await db.from('entries').update(changes).eq('id', entry.id).eq('updated_at', entry.updated_at).select('id');
  if (!error && data.length) return true;
  toast(error ? saveError(error) : 'Outra pessoa alterou esta ficha. Feche e abra de novo.');
  return false;
}

// Janela dos dados pessoais dos NPCs (nos personagens eles ficam na aba Identidade).
export function editVitals(root, entry, byId, done, calendar) {
  let check;
  const dialog = openDialog(root, `<form><h2>Dados de ${esc(entry.name)}</h2><div class="grid">${vitalsFields(entry, calendar)}</div>
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const problem = check();
    if (problem) { toast(problem); return false; }
    const sheet = { ...entry.sheet };
    for (const key of ['estado', 'idade', 'sexo', 'lideranca', 'altura', 'nascimento', ...STATS.map(([k]) => `at_${k}`)]) sheet[key] = el.elements[key].value;
    sheet.nascimento_era = el.elements.nascimento_era?.value;
    applyBirth(sheet);
    sheet.imortal = el.elements.imortal.checked ? '1' : '';
    for (const key of Object.keys(sheet)) if (sheet[key] === '') delete sheet[key];
    if (!await saveEntry(entry, { sheet })) return false;
    done();
    return true;
  });
  check = bindVitals(dialog.querySelector('form'), entry, byId);
}
