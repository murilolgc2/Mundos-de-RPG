import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { ROLES, kinship, generations, parentEdges, reach } from './family.js';
import { openDialog } from './dialog.js';
import { leadership, PEOPLE } from './rules.js';

const focused = new Map(); // de quem a árvore está sendo vista, por página
const ORDER = ['Pai', 'Mãe', 'Filh', 'Irm', 'Avô', 'Avó', 'Neta', 'Neto', 'Bis', 'Tata', 'Tio', 'Tia', 'Sobrinh', 'Prim'];
const rank = (label) => { const i = ORDER.findIndex((o) => label.startsWith(o)); return i < 0 ? ORDER.length : i; };
const sexesOf = (entries) => Object.fromEntries(entries.map((e) => [e.id, e.sheet?.sexo]));
const initial = (name) => `<span class="initial" aria-hidden="true">${esc([...name][0])}</span>`;

export function genealogy({ page, entries, rows, members, url, href, editable }) {
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const known = rows.filter((r) => byId[r.person_id] && byId[r.relative_id]);
  const sexes = sexesOf(entries);
  const titles = leadership(entries.filter((e) => PEOPLE.includes(e.kind)), known, byId);
  const current = () => members.includes(focused.get(page)) || known.some((r) => [r.person_id, r.relative_id].includes(focused.get(page))) ? focused.get(page) : members[0];

  function html() {
    const focus = current();
    const head = `<div class="head"><h2>Árvore genealógica</h2>${editable ? '<button data-family>Editar parentes</button>' : ''}</div>`;
    if (!focus) return `<section class="paper genealogy">${head}<p>Ninguém nesta família ainda. Escolha este clã ou família na ficha de um personagem ou NPC.</p></section>`;
    const levels = generations(known, members);
    const ids = levels.flat();
    if (ids.length < 2) return `<section class="paper genealogy">${head}<p>Nenhum parente cadastrado ainda.</p></section>`;
    const relatives = ids.map((id) => [id, kinship(known, focus, id, sexes)]).filter(([, label]) => label).sort((a, b) => rank(a[1]) - rank(b[1]) || a[1].localeCompare(b[1]));
    const labels = Object.fromEntries(relatives);
    return `<section class="paper genealogy">${head}
      <label>Ver a partir de<select data-view>${ids.map((id) => `<option value="${id}" ${id === focus ? 'selected' : ''}>${esc(byId[id].name)}</option>`).join('')}</select></label>
      <div class="tree"><div class="tree-inner"><svg aria-hidden="true"></svg>${levels.map((level) => `<div class="level">${level.map((id) => `
        <div class="kin${id === focus ? ' focus' : ''}${members.includes(id) ? ' member' : ''}" data-node="${id}">
          <button type="button" data-focus="${id}">${url(byId[id].image_path) ? `<img src="${esc(url(byId[id].image_path))}" alt="">` : initial(byId[id].name)}
          <strong>${esc(byId[id].name)}${byId[id].sheet?.estado === 'morto' ? ' †' : ''}</strong>${titles[id] ? `<em>${titles[id]}</em>` : ''}<small>${id === focus ? 'Em foco' : labels[id] ?? 'Sem parentesco direto'}</small></button>
          <a href="${href(byId[id])}">Abrir ficha</a></div>`).join('')}</div>`).join('')}</div></div>
      <p class="muted">Linha cheia: filiação. Tracejada: adoção. Pontilhada: primos informados à mão.</p>
      <h3 class="origin">Parentes de ${esc(byId[focus].name)}</h3>
      ${relatives.length ? `<ul class="relatives">${relatives.map(([id, label]) => `<li><strong>${label}</strong> <a href="${href(byId[id])}">${esc(byId[id].name)}</a>${titles[id] ? ` <span class="tag">${titles[id]}</span>` : ''}</li>`).join('')}</ul>` : '<p>Nenhum parentesco conhecido.</p>'}</section>`;
  }

  function draw(section) {
    const inner = section.querySelector('.tree-inner');
    if (!inner) return;
    const at = (id) => inner.querySelector(`[data-node="${id}"]`);
    const paths = parentEdges(known).map((e) => {
      const p = at(e.parent); const c = at(e.child);
      if (!p || !c) return '';
      const x1 = p.offsetLeft + p.offsetWidth / 2; const y1 = p.offsetTop + p.offsetHeight;
      const x2 = c.offsetLeft + c.offsetWidth / 2; const y2 = c.offsetTop;
      return `<path ${e.adopted ? 'stroke-dasharray="7 5"' : ''} d="M${x1} ${y1}V${y2 - 16}H${x2}V${y2}"/>`;
    }).concat(known.filter((r) => r.degree).map((r) => {
      const a = at(r.person_id); const b = at(r.relative_id);
      if (!a || !b) return '';
      return `<path stroke-dasharray="2 6" d="M${a.offsetLeft + a.offsetWidth / 2} ${a.offsetTop}Q${(a.offsetLeft + b.offsetLeft + a.offsetWidth) / 2} ${Math.min(a.offsetTop, b.offsetTop) - 30} ${b.offsetLeft + b.offsetWidth / 2} ${b.offsetTop}"/>`;
    }));
    const svg = inner.querySelector('svg');
    svg.setAttribute('width', inner.scrollWidth);
    svg.setAttribute('height', inner.scrollHeight);
    svg.innerHTML = paths.join('');
  }

  function bind(root, refresh) {
    const section = root.querySelector('.genealogy');
    if (!section) return;
    const family = section.querySelector('[data-family]');
    if (family) family.onclick = () => editFamily(root, byId[members[0]], entries, known, refresh);
    const show = (id) => {
      focused.set(page, id);
      const holder = document.createElement('div');
      holder.innerHTML = html();
      section.replaceWith(holder.firstElementChild);
      bind(root, refresh);
    };
    const view = section.querySelector('[data-view]');
    if (view) view.onchange = () => show(view.value);
    section.querySelectorAll('[data-focus]').forEach((b) => { b.onclick = () => show(b.dataset.focus); });
    const inner = section.querySelector('.tree-inner');
    if (inner) new ResizeObserver(() => draw(section)).observe(inner);
  }
  return { html, bind };
}

// Janela para ligar e desligar parentes de um personagem ou NPC.
function editFamily(root, entry, entries, known, refresh) {
  let rows = [...known];
  let changed = false;
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const people = entries.filter((e) => ['personagens', 'npcs'].includes(e.kind) && e.id !== entry.id);
  const dialog = openDialog(root, `<form><h2>Parentes de ${esc(entry.name)}</h2><ul class="relatives" data-list></ul>
    <fieldset class="grid"><legend>Adicionar parente</legend>
      <label>O que a pessoa é de ${esc(entry.name)}<select name="role">${ROLES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label>Quem<select name="relative" required></select></label>
      <label data-degree>Grau do primo<select name="degree">${[1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}">${d}º grau</option>`).join('')}</select></label>
      <label class="check" data-adopted><input type="checkbox" name="adopted"> Por adoção (adotivo ou adotiva)</label></fieldset>
    <p class="muted">Irmãos, avós, tios e primos aparecem sozinhos quando os pais estão cadastrados.</p>
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Fechar</button><button data-save>Adicionar</button></div></form>`, async (el) => {
    const role = el.elements.role.value;
    const cousin = role.startsWith('prim');
    const relative = el.elements.relative.value;
    if (!relative) { toast('Escolha a pessoa.'); return false; }
    const { data, error } = await db.from('relations').insert({ rpg_id: entry.rpg_id, person_id: entry.id, relative_id: relative, role,
      adopted: !cousin && el.elements.adopted.checked, degree: cousin ? Number(el.elements.degree.value) : null }).select('*');
    if (error) { toast('Não foi possível adicionar. Você precisa ser o criador de um dos dois ou o dono do RPG.'); return false; }
    rows.push(...data);
    changed = true;
    paint();
    return false;
  });
  const el = dialog.querySelector('form');
  function options() {
    const role = el.elements.role.value;
    const cousin = role.startsWith('prim');
    el.querySelector('[data-degree]').hidden = !cousin;
    el.querySelector('[data-adopted]').hidden = cousin;
    const edges = parentEdges(rows);
    // Ninguém pode ser pai de um antepassado nem filho de um descendente.
    const blocked = new Set(rows.flatMap((r) => r.person_id === entry.id ? [r.relative_id] : r.relative_id === entry.id ? [r.person_id] : []));
    if (!cousin) for (const id of (role === 'pai' || role === 'mae' ? reach(edges, entry.id, 'parent', 'child') : reach(edges, entry.id)).keys()) blocked.add(id);
    // Pai, filho e primo não listam quem é do sexo feminino; mãe, filha e prima, do masculino.
    const excluded = ['pai', 'filho', 'primo'].includes(role) ? 'f' : 'm';
    const list = people.filter((p) => !blocked.has(p.id) && p.sheet?.sexo !== excluded);
    el.elements.relative.innerHTML = `<option value="">${list.length ? 'Escolha' : 'Ninguém disponível'}</option>${list.map((p) => `<option value="${p.id}">${esc(p.name)} (${p.kind === 'npcs' ? 'NPC' : 'personagem'})</option>`).join('')}`;
  }
  function paint() {
    const mine = rows.filter((r) => [r.person_id, r.relative_id].includes(entry.id));
    const list = el.querySelector('[data-list]');
    list.innerHTML = mine.length ? mine.map((r) => {
      const other = byId[r.person_id === entry.id ? r.relative_id : r.person_id];
      return `<li><strong>${kinship(rows, entry.id, other.id, sexesOf(entries)) ?? 'Parente'}</strong> ${esc(other.name)} <button type="button" class="danger" data-unlink="${r.id}">Remover</button></li>`;
    }).join('') : '<li class="muted">Nenhum parente ligado.</li>';
    list.querySelectorAll('[data-unlink]').forEach((b) => { b.onclick = async () => {
      const { data, error } = await db.from('relations').delete().eq('id', b.dataset.unlink).select('id');
      if (error || !data.length) return toast('Não foi possível remover.');
      rows = rows.filter((r) => r.id !== b.dataset.unlink);
      changed = true;
      paint();
    }; });
    options();
  }
  el.elements.role.onchange = options;
  dialog.addEventListener('close', () => { if (changed) refresh(); });
  paint();
}
