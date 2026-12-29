import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { clanIds } from './lib.js';
import { SEXES, raceRules, ageText, leaderProblem } from './rules.js';

const STATES = { vivo: 'Vivo', morto: 'Morto', desconhecido: 'Desconhecido' };
const sexLabel = (v) => SEXES.find((s) => s[0] === v)?.[1];
const options = (list, chosen) => list.map(([v, t]) => `<option value="${v}" ${v === (chosen ?? '') ? 'selected' : ''}>${t}</option>`).join('');
const racesOf = (entry) => [entry.race_id, entry.sheet?.raca2_id];

// Linha "Estado, Idade, Sexo" mostrada na ficha de personagens e NPCs.
export function vitalsHtml(entry, byId, title) {
  const data = entry.sheet ?? {};
  const immortal = raceRules(racesOf(entry), byId).immortal || (entry.kind === 'npcs' && data.imortal === '1');
  const items = [['Estado', STATES[data.estado]], ['Idade', ageText(data.idade, immortal)], ['Sexo', sexLabel(data.sexo)]].filter(([, v]) => v);
  if (!items.length && !title) return '';
  return `<p class="state">${title ? `<span class="rank">${title}</span>` : ''}${items.map(([k, v]) => `<span>${k}: <strong>${esc(v)}</strong></span>`).join('')}</p>`;
}

export function vitalsFields(entry) {
  const data = entry.sheet ?? {};
  return `<label>Estado<select name="estado">${options([['', 'Não mostrar'], ...Object.entries(STATES)], data.estado)}</select></label>
    <label>Idade<input name="idade" type="number" min="0" step="1" value="${esc(data.idade)}"><small class="muted" data-age-hint></small></label>
    <label>Sexo<select name="sexo"></select></label>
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
  form.addEventListener('change', (e) => {
    if (e.target.name === 'sexo') chosen = e.target.value;
    if (['race_id', 'raca2_id'].includes(e.target.name)) paint();
  });
  form.noValidate = true;
  paint();
  return () => {
    const age = form.elements.idade.value;
    const { max } = rules();
    const immortal = form.elements.imortal?.checked;
    if (form.elements.idade.validity.badInput || (age && (Number(age) < 0 || !Number.isInteger(Number(age))))) return 'A idade precisa ser um número inteiro.';
    if (age && max && !immortal && Number(age) > max) return `A idade passa do máximo da raça (${max} anos).`;
    const clan = byId[form.elements.clan_id ? form.elements.clan_id.value : entry.clan_id ?? entry.born?.[0]];
    return leaderProblem({ lideranca: form.elements.lideranca.value, sexo: form.elements.sexo.value, estado: form.elements.estado.value }, clan);
  };
}

export const saveError = (error) => error.code === '23505'
  ? 'Este clã ou família já tem um chefe vivo ou um fundador. Marque o antigo chefe como morto antes; fundador só pode haver um.'
  : 'Não foi possível salvar a ficha.';

export async function saveEntry(entry, changes) {
  // updated_at impede sobrescrever o que outra pessoa salvou enquanto a janela estava aberta.
  const { data, error } = await db.from('entries').update(changes).eq('id', entry.id).eq('updated_at', entry.updated_at).select('id');
  if (!error && data.length) return true;
  toast(error ? saveError(error) : 'Outra pessoa alterou esta ficha. Feche e abra de novo.');
  return false;
}

// Janela dos dados pessoais dos NPCs (nos personagens eles ficam na aba Identidade).
export function editVitals(root, entry, byId, done) {
  let check;
  const dialog = openDialog(root, `<form><h2>Dados de ${esc(entry.name)}</h2><div class="grid">${vitalsFields(entry)}</div>
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const problem = check();
    if (problem) { toast(problem); return false; }
    const sheet = { ...entry.sheet };
    for (const key of ['estado', 'idade', 'sexo', 'lideranca']) sheet[key] = el.elements[key].value;
    sheet.imortal = el.elements.imortal.checked ? '1' : '';
    for (const key of Object.keys(sheet)) if (sheet[key] === '') delete sheet[key];
    if (!await saveEntry(entry, { sheet })) return false;
    done();
    return true;
  });
  check = bindVitals(dialog.querySelector('form'), entry, byId);
}
