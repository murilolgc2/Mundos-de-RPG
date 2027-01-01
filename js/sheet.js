import { esc, toast } from './ui.js';
import { vitalsHtml, vitalsFields, applyBirth, bindVitals, saveEntry } from './vitals.js';
import { openDialog } from './dialog.js';
import { mutationKind } from './rules.js';
import { SHEET_CARDS, sheetCards, balance, itemType, originPlace } from './lib.js';
import { equipment } from './extras.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
// Hélice na diagonal para a raça; hélice em pé dentro de um círculo para o hibridismo.
const ICONS = {
  raca: svg('<g transform="rotate(45 12 12)" stroke-width="1.8"><path d="M6.500 0C6.500 6 17.500 6 17.500 12S6.500 18 6.500 24M17.500 0C17.500 6 6.500 6 6.500 12s11 6 11 12M9 1.800h6M9.500 9.500h5M9 12h6M9.500 14.500h5M9 22.200h6"/></g>'),
  raca2: svg('<circle cx="12" cy="12" r="11"/><path d="M8 4.500c0 7 8 8 8 15M16 4.500c0 7-8 8-8 15M9 7h6M10.500 9.500h3M10.500 14.500h3M9 17h6"/>'),
  prof: svg('<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2-5.6 3.2 1.3-6.2L3 9.500l6.3-.7z"/>'),
  classe: svg('<path d="M4 4h16v7c0 5-4 8-8 10-4-2-8-5-8-10z"/>'),
  afil: svg('<path d="M6 3h12v18l-6-5-6 5z"/>'),
  arma: svg('<path d="M20 3l-1 5-9 9-3-3 9-9zM5 13l6 6M7 17l-3 3"/>'),
  pet: svg('<path d="M3 3l6 4h6l6-4-2 9-4 5-1 4h-4l-1-4-4-5zM8 11l2 1.500M16 11l-2 1.500"/>'),
  origem: svg('<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>'),
  cla: svg('<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="20" r="2"/><path d="M6 7c0 4 3 6 6 6s6-2 6-6M12 13v5"/>'),
  armadura: svg('<path d="M4 20v-8a8 8 0 0 1 16 0v3l-7 1v-4h7M4 20h7l2-4"/>'),
  artefato: svg('<circle cx="12" cy="15" r="6"/><path d="M9 9.500L7 6l2-3h6l2 3-2 3.500"/>'),
};
ICONS.bencao = svg('<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/><circle cx="12" cy="12" r="3"/>');
ICONS.maldicao = svg('<path d="M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14zM10 21v-2M14 21v-2"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/>');
ICONS.armadura2 = ICONS.armadura;
ICONS.artefato2 = ICONS.artefato;

// ref(ficha) devolve o link (ou o nome travado, se oculta). view troca título e imagem na transformação.
export function sheetHtml(entry, picture, byId, ref, title, { name, heading, form, bonus, band = '', purse = '', player = '' }) {
  const data = entry.sheet ?? {};
  const card = (c) => `<section class="trait">${ICONS[c.key]}<div><h2>${c.label}</h2>
    ${c.name ? `<strong>${c.link ? ref(c.link) : esc(c.name)}</strong>` : ''}
    ${c.sub ? `<small class="subrace">${ref(c.sub)}</small>` : ''}
    ${c.text ? `<p>${esc(c.text)}</p>` : ''}</div></section>`;
  const [left, right] = balance(sheetCards(entry, byId));
  const bag = String(data.mochila ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  // O que está nos quadros não se repete aqui.
  const extra = equipment({ sheet: { equip: data.equip } }).map((id) => byId[id]).filter(Boolean);
  return `<div class="paper hero">
      <header><h1>${name}</h1>${heading ? `<p>${esc(heading)}</p>` : ''}${player ? `<p class="current">Personagem atual de <strong class="no-tongue">${esc(player)}</strong></p>` : ''}</header>
      <div class="side-l">${left.map(card).join('')}</div>
      <div class="figure">${picture}</div>
      <div class="side-r">${right.map(card).join('')}</div>
      ${vitalsHtml(entry, byId, title, form, bonus)}
    </div>
    ${band}
    ${purse}
    ${bag.length || extra.length ? `<section class="paper bag"><h2>Mochila</h2><ul>${extra.map((e) => `<li>${ref(e)}</li>`).join('')}${bag.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>` : ''}`;
}

const ACTIONS = '<div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div>';

export function chooseAbilities(root, entry, groups, done) {
  const chosen = new Set(entry.sheet?.habilidades ?? []);
  // O que não aparece na lista (oculto para este usuário) continua marcado.
  const listed = new Set(groups.flatMap((g) => g.list.map((a) => a.id)));
  const unseen = [...chosen].filter((id) => !listed.has(id));
  openDialog(root, `<form><h2>Escolher habilidades</h2><p class="muted">Habilidades e magias já cadastradas. As de raça entram sozinhas.</p>
    ${groups.length ? groups.map((g) => `<fieldset><legend>${g.label}${g.entry ? `: ${esc(g.entry.name)}` : ''}</legend>
      ${g.list.map((a) => `<label class="check"><input type="checkbox" name="h" value="${a.id}" ${chosen.has(a.id) ? 'checked' : ''}> ${esc(a.name)} <span class="tag ${a.type.toLowerCase()}">${a.type}</span></label>`).join('')}</fieldset>`).join('')
    : '<p>Ainda não há habilidades para escolher. Cadastre em Magia, Armas, Artes marciais ou na aba Habilidades.</p>'}
    ${ACTIONS}</form>`, async (el) => {
    const habilidades = [...new FormData(el).getAll('h'), ...unseen];
    if (!await saveEntry(entry, { sheet: { ...entry.sheet, habilidades } })) return false;
    done();
    return true;
  });
}

export function editSheet(root, entry, sources, done, calendar, { members = [], manager = false } = {}) {
  const byId = Object.fromEntries(sources.map((e) => [e.id, e]));
  let check;
  const data = entry.sheet ?? {};
  // Um vínculo que este usuário não enxerga (ficha oculta) continua selecionado, para não se perder ao salvar.
  const options = (list, chosen) => [['', 'Nenhum'], ...list.map((e) => [e.id, e.name]), ...(chosen && !list.some((e) => e.id === chosen) ? [[chosen, sources.find((e) => e.id === chosen)?.name ?? 'Ficha oculta']] : [])]
    .map(([v, t]) => `<option value="${esc(v)}" ${v === (chosen ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const input = (name, label, max = 80) => `<label>${label}<input name="${name}" maxlength="${max}" value="${esc(data[name])}"></label>`;
  const area = (name, label, max, rows) => `<label>${label}<textarea name="${name}" rows="${rows}" maxlength="${max}">${esc(data[name])}</textarea></label>`;
  const linked = {
    raca: ['race_id', 'racas', entry.race_id, 'Raças'], afil: ['afil_id', 'afiliacoes', data.afil_id, 'Afiliações'], raca2: ['raca2_id', 'racas', data.raca2_id, 'Raças'], bencao: ['bencao_id', 'racas', data.bencao_id, 'Raças'], maldicao: ['maldicao_id', 'racas', data.maldicao_id, 'Raças'], cla: ['clan_id', 'clas', entry.clan_id, 'Clãs e Famílias'],
    pet: ['pet_id', 'bestiario', data.pet_id, 'Bestiário'], prof: ['prof_id', 'profissoes', data.prof_id, 'Profissões'],
    origem: ['origem_id', 'localizacao', originPlace(entry, byId), 'Localizações'],
    ...Object.fromEntries([['arma', 'arma'], ['armadura', 'armadura'], ['armadura2', 'armadura'], ['artefato', 'artefato'], ['artefato2', 'artefato']]
      .map(([key, type]) => [key, [`${key}_id`, 'armas', data[`${key}_id`], 'Equipamentos', type]])),
  };
  const group = ([key, name, , second = 'desc', secondLabel]) => {
    const label = key === 'cla' ? 'Clã ou família' : name;
    if (linked[key]) {
      const [field, kind, chosen, tab, type] = linked[key];
      // Raças que são bênção ou maldição só aparecem no campo delas.
      const mutation = key === 'bencao' || key === 'maldicao' ? key : null;
      const list = sources.filter((e) => e.kind === kind && (!type || itemType(e) === type) && (kind !== 'racas' || mutationKind(e.id, byId) === mutation));
      // A afiliação pede também o cargo; o nome digitado antes de existir o cadastro é mantido.
      const extra = key === 'prof' ? input('prof_nome', 'Ou escreva o nome') : key === 'origem' ? `${input('origem_nome', 'Ou escreva o nome')}${area('origem_desc', 'Sobre a origem (opcional)', 800, 2)}` : key !== 'afil' ? '' : `${input('afil_cargo', 'Cargo na afiliação')}${data.afil_nome ? `<input type="hidden" name="afil_nome" value="${esc(data.afil_nome)}">` : ''}`;
      return `<label>${label}<select name="${field}">${options(list, chosen)}</select>${list.length ? '' : `<small class="muted">${type ? `Nenhum item deste tipo em ${tab}.` : `Nada cadastrado em ${tab} ainda.`}</small>`}</label>${extra}`;
    }
    return `<fieldset><legend>${label}</legend>${input(`${key}_nome`, 'Nome')}${second === 'desc' ? area(`${key}_desc`, 'Descrição', 800, 2) : input(`${key}_${second}`, secondLabel)}</fieldset>`;
  };
  const card = (key) => group(SHEET_CARDS.find((c) => c[0] === key));
  const TABS = [
    ['Identidade', `${input('titulo', 'Título')}
      ${manager ? `<label>Personagem atual de<select name="jogador_id">${options(members.map((m) => ({ id: m.user_id, name: m.name })), data.jogador_id)}</select><small class="muted">Cada jogador tem um personagem atual.</small></label>` : ''}
      ${vitalsFields(entry, calendar)}
      ${['raca', 'raca2', 'bencao', 'maldicao'].map(card).join('')}`],
    ['Trajetória', ['prof', 'classe', 'origem'].map(card).join('')],
    ['Equipamentos', ['arma', 'armadura', 'armadura2', 'artefato', 'artefato2'].map(card).join('')],
    ['Mochila', `<div class="full">${area('mochila', 'Mochila (um item por linha)', 4000, 8)}</div>`],
  ];
  const dialog = openDialog(root, `<form data-sheet-form><h2>Editar ficha</h2><p class="muted">Só aparece na ficha o que você preencher.</p>
    <div class="tabs" role="tablist">${TABS.map(([name], i) => `<button type="button" role="tab" class="ghost" data-tab="${i}" aria-selected="${!i}">${name}</button>`).join('')}</div>
    ${TABS.map(([, fields], i) => `<div class="grid" role="tabpanel" data-panel="${i}" ${i ? 'hidden' : ''}>${fields}</div>`).join('')}
    ${ACTIONS}</form>`, async (el) => {
    const problem = check();
    if (problem) { toast(problem); return false; }
    const { race_id, ...fields } = Object.fromEntries(new FormData(el));
    const sheet = { ...data };
    for (const [key, value] of Object.entries(fields)) {
      if (value.trim()) sheet[key] = value.trim();
      else delete sheet[key];
    }
    if (!('nascimento' in fields) || !fields.nascimento.trim()) delete sheet.nascimento;
    applyBirth(sheet);
    if (!await saveEntry(entry, { sheet, race_id: race_id || null })) return false;
    // O jogador tem um só personagem atual: a marca sai dos outros.
    if (sheet.jogador_id && sheet.jogador_id !== data.jogador_id) {
      for (const other of sources.filter((e) => e.id !== entry.id && e.sheet?.jogador_id === sheet.jogador_id)) {
        const { jogador_id, ...rest } = other.sheet;
        await saveEntry(other, { sheet: rest });
      }
    }
    done();
    return true;
  });
  check = bindVitals(dialog.querySelector('form'), entry, byId);
  // A raça escolhida em um campo some do outro.
  const pair = [dialog.querySelector('[name=race_id]'), dialog.querySelector('[name=raca2_id]')];
  const exclude = () => pair.forEach((select, i) => { for (const o of select.options) o.disabled = o.hidden = !!o.value && o.value === pair[1 - i].value && o.value !== select.value; });
  pair.forEach((select) => select.addEventListener('change', exclude));
  exclude();
  dialog.querySelectorAll('[data-tab]').forEach((tab) => { tab.onclick = () => {
    dialog.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', t === tab));
    dialog.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
  }; });
}
