import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { ROLES, COUPLE, SIBLING, ELDER, CREATION, IN_LAW, storedRole, kinship, generations, parentEdges, creationEdges, reach } from './family.js';
import { clanIds } from './lib.js';
import { fullName, paintNames } from './names.js';
import { openDialog, searchable } from './dialog.js';
import { thumb } from './crop.js';
import { leadership, PEOPLE } from './rules.js';

const focused = new Map(); // de quem a árvore está sendo vista, por página
const ORDER = ['Criador', 'Criação', 'Espos', 'Cônj', 'Viúv', 'Falecid', 'Ex-', 'Amante', 'Sogr', 'Genro', 'Nora', 'Cunhad', 'Pai', 'Mãe', 'Filh', 'Irm', 'Avô', 'Avó', 'Neta', 'Neto', 'Bis', 'Tata', 'Tio', 'Tia', 'Sobrinh', 'Prim'];
const rank = (label) => { const i = ORDER.findIndex((o) => label.startsWith(o)); return i < 0 ? ORDER.length : i; };
const sexesOf = (entries) => Object.fromEntries(entries.map((e) => [e.id, e.sheet?.sexo]));
const deadOf = (entries) => new Set(entries.filter((e) => e.sheet?.estado === 'morto').map((e) => e.id));

export function genealogy({ page, entries, rows, members, url, href, editable, only = false }) {
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const known = rows.filter((r) => byId[r.person_id] && byId[r.relative_id]);
  const sexes = sexesOf(entries);
  const titles = leadership(entries.filter((e) => PEOPLE.includes(e.kind)), known, byId);
  // Na página da família só aparece quem tem a marca dela; os parentes de fora ficam nas fichas de cada um.
  const current = () => members.includes(focused.get(page)) || (!only && known.some((r) => [r.person_id, r.relative_id].includes(focused.get(page)))) ? focused.get(page) : members[0];

  // Símbolo da família ou do clã, como marca-d'água. Com mais de um, o fundo é dividido entre eles.
  const mark = (person) => {
    const all = clanIds(person).map((id) => byId[id]).filter(Boolean);
    // Só divide entre clãs; a família vira o símbolo quando não há clã.
    const only = all.filter((c) => c.clan_type !== 'familia');
    const clans = (only.length ? only : all).slice(0, only.length ? 2 : 1);
    if (!clans.length) return '';
    return `<span class="mark${clans.length > 1 ? ' split' : ''}" aria-hidden="true">${clans.map((c) => url(c.image_path)
      ? `<span><img src="${esc(url(c.image_path))}" alt=""></span>` : '<span>⚜</span>').join('')}</span>`;
  };

  function html() {
    const focus = current();
    const head = `<div class="head"><h2>Árvore genealógica</h2>${editable ? '<button data-family>Editar parentes</button>' : ''}</div>`;
    if (!focus) return `<section class="paper genealogy">${head}<p>Ninguém nesta família ainda. Escolha este clã ou família na ficha de um personagem ou NPC.</p></section>`;
    const levels = generations(known, members, Object.fromEntries(entries.map((e) => [e.id, e.sheet?.idade])), focus)
      .map((level) => only ? level.filter((id) => members.includes(id)) : level).filter((level) => level.length);
    const ids = levels.flat();
    if (ids.length < (only ? 1 : 2)) return `<section class="paper genealogy">${head}<p>Nenhum parente cadastrado ainda.</p></section>`;
    const relatives = ids.map((id) => [id, kinship(known, focus, id, sexes, deadOf(entries))]).filter(([, label]) => label).sort((a, b) => rank(a[1]) - rank(b[1]) || a[1].localeCompare(b[1]));
    const labels = Object.fromEntries(relatives);
    return `<section class="paper genealogy">${head}
      <label>Ver a partir de<select data-view>${ids.map((id) => `<option value="${id}" ${id === focus ? 'selected' : ''}>${esc(byId[id].name)}</option>`).join('')}</select></label>
      <div class="tree"><div class="tree-inner"><svg aria-hidden="true"></svg>${levels.map((level) => `<div class="level">${level.map((id) => `
        <div class="kin${id === focus ? ' focus' : ''}${members.includes(id) ? ' member' : ''}" data-node="${id}">${mark(byId[id])}
          <button type="button" data-focus="${id}">${thumb(url(byId[id].image_path), byId[id].name, byId[id].crop)}
          <strong>${fullName(byId[id], byId, url)}${byId[id].sheet?.estado === 'morto' ? ' †' : ''}</strong>${titles[id] ? `<em>${titles[id]}</em>` : ''}<small>${id === focus ? 'Em foco' : labels[id] ?? 'Sem parentesco direto'}</small></button>
          <a href="${href(byId[id])}">Abrir ficha</a></div>`).join('')}</div>`).join('')}</div></div>
      <p class="muted legend"><span class="l-child">Filhos e irmãos</span><span class="l-adopted">Adoção</span><span class="l-wed">Casal</span><span class="l-ex">Ex-casal</span><span class="l-lover">Amante</span><span class="l-cousin">Primos informados</span><span class="l-sib">Irmãos marcados</span><span class="l-uncle">Tios e avós marcados</span><span class="l-inlaw">Sogros e cunhados marcados</span><span class="l-creation">Criador e criação</span></p>
      <h3 class="origin">Parentes de ${esc(byId[focus].name)}</h3>
      ${relatives.length ? `<ul class="relatives">${relatives.map(([id, label]) => `<li><strong>${label}</strong> <a href="${href(byId[id])}">${esc(byId[id].name)}</a>${titles[id] ? ` <span class="tag">${titles[id]}</span>` : ''}</li>`).join('')}</ul>` : '<p>Nenhum parentesco conhecido.</p>'}</section>`;
  }

  function draw(section) {
    const inner = section.querySelector('.tree-inner');
    if (!inner) return;
    const at = (id) => inner.querySelector(`[data-node="${id}"]`);
    const box = (id) => {
      const el = at(id);
      return el && { l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth, x: el.offsetLeft + el.offsetWidth / 2, top: el.offsetTop, bottom: el.offsetTop + el.offsetHeight, y: el.offsetTop + el.offsetHeight / 2 };
    };
    // Irmãos saem de uma barra só, ligada aos pais, como nas árvores de família.
    const families = new Map();
    const edges = parentEdges(known).filter((e) => at(e.parent) && at(e.child));
    for (const child of new Set(edges.map((e) => e.child))) {
      const parents = [...new Set(edges.filter((e) => e.child === child).map((e) => e.parent))].sort();
      const key = parents.join();
      if (!families.has(key)) families.set(key, { parents, children: [] });
      families.get(key).children.push({ id: child, adopted: edges.some((e) => e.child === child && e.adopted) });
    }
    const paths = [...families.values()].map(({ parents, children }, n) => {
      const ps = parents.map(box);
      const kids = children.map((c) => ({ ...box(c.id), adopted: c.adopted }));
      const join = Math.max(...ps.map((p) => p.bottom)) + 12;
      const bar = Math.min(...kids.map((k) => k.top)) - 14 - (n % 3) * 5;
      const xs = ps.map((p) => p.x);
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      const reachX = [mid, ...kids.map((k) => k.x)];
      return ps.map((p) => `<path d="M${p.x} ${p.bottom}V${join}H${mid}"/>`).join('')
        + `<path d="M${mid} ${join}V${bar}M${Math.min(...reachX)} ${bar}H${Math.max(...reachX)}"/>`
        + kids.map((k) => `<path ${k.adopted ? 'stroke-dasharray="7 5"' : ''} d="M${k.x} ${bar}V${k.top}"/>`).join('');
    }).concat(creationEdges(known).filter((e) => [e.parent, e.child].includes(current())).map((e) => {
      const a = box(e.parent); const b = box(e.child);
      return a && b ? `<path class="creation" d="M${a.x} ${a.bottom}C${a.x} ${a.bottom + 24} ${b.x} ${b.top - 24} ${b.x} ${b.top}"/>` : '';
    }), known.filter((r) => ELDER.includes(r.role) || /sogr[oa]$/.test(r.role)).map((r) => {
      const a = box(r.relative_id); const b = box(r.person_id);
      return a && b ? `<path class="${ELDER.includes(r.role) ? 'uncle' : 'inlaw'}" d="M${a.x} ${a.bottom}C${a.x} ${a.bottom + 24} ${b.x} ${b.top - 24} ${b.x} ${b.top}"/>` : '';
    }), known.filter((r) => COUPLE.includes(r.role) || SIBLING.includes(r.role) || /cunhad[oa]$/.test(r.role) || r.degree).map((r) => {
      let a = box(r.person_id); let b = box(r.relative_id);
      if (!a || !b) return '';
      if (a.l > b.l) [a, b] = [b, a];
      const css = SIBLING.includes(r.role) ? 'sib' : IN_LAW.includes(r.role) ? 'inlaw' : r.degree ? 'cousin' : r.role === 'amante' ? 'lover' : r.role.startsWith('ex_') ? 'ex' : 'wed';
      // Vizinhos ligam de lado a lado; os distantes, por um arco em cima.
      const near = Math.abs(a.top - b.top) < 1 && b.l - a.r < 40;
      return near ? `<path class="${css}" d="M${a.r} ${a.y}H${b.l}"/>`
        : `<path class="${css}" d="M${a.x} ${a.top}Q${(a.x + b.x) / 2} ${Math.min(a.top, b.top) - 34} ${b.x} ${b.top}"/>`;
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
    paintNames(section);
    const view = section.querySelector('[data-view]');
    if (view) { view.onchange = () => show(view.value); searchable(view); }
    section.querySelectorAll('[data-focus]').forEach((b) => { b.onclick = () => show(b.dataset.focus); });
    const inner = section.querySelector('.tree-inner');
    if (inner) new ResizeObserver(() => draw(section)).observe(inner);
  }
  return { html, bind };
}

// Janela para ligar e desligar parentes de um personagem ou NPC.
export function editFamily(root, entry, entries, known, refresh) {
  let rows = [...known];
  let changed = false;
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const person = (e) => PEOPLE.includes(e.kind);
  // Raças e criaturas só entram na relação Criador/Criação.
  const roles = person(entry) ? ROLES : ROLES.filter(([v]) => CREATION.includes(v));
  const KIND = { npcs: 'NPC', personagens: 'personagem', racas: 'raça', bestiario: 'criatura' };
  const dialog = openDialog(root, `<form><h2>Parentes de ${esc(entry.name)}</h2><ul class="relatives" data-list></ul>
    <fieldset class="grid"><legend>Adicionar parente</legend>
      <label>O que a pessoa é de ${esc(entry.name)}<select name="role">${roles.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label>Quem<select name="relative"></select></label>
      <label data-other>Ou uma raça ou criatura<select name="other"></select></label>
      <label data-degree>Grau do primo<select name="degree">${[1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}">${d}º grau</option>`).join('')}</select></label>
      <label class="check" data-adopted><input type="checkbox" name="adopted"> Por adoção (adotivo ou adotiva)</label></fieldset>
    <p class="muted">As opções ficam no masculino e a árvore ajusta pelo sexo da ficha de quem você escolher. </p><p class="muted">Irmãos, avós, tios, primos, sogros, cunhados, genros e noras aparecem sozinhos quando os pais e os casais estão cadastrados; sem os pais, marque direto o irmão, o tio, o avô (ou bisavô e tataravô) ou o primo. A criação não entra na sucessão, a não ser que seja a única viva da linhagem.</p>
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Fechar</button><button data-save>Adicionar</button></div></form>`, async (el) => {
    const choice = el.elements.role.value;
    const cousin = choice === 'primo';
    const relative = el.elements.relative.value || el.elements.other.value;
    if (!relative) { toast('Escolha a pessoa.'); return false; }
    const role = storedRole(choice, byId[relative]?.sheet?.sexo);
    const { data, error } = await db.from('relations').insert({ rpg_id: entry.rpg_id, person_id: entry.id, relative_id: relative, role,
      adopted: ['pai', 'filho'].includes(choice) && el.elements.adopted.checked, degree: cousin ? Number(el.elements.degree.value) : null }).select('*');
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
    const couple = COUPLE.includes(role);
    const sibling = SIBLING.includes(role);
    const creation = CREATION.includes(role);
    const elder = ELDER.includes(role);
    const inlaw = IN_LAW.includes(role);
    el.querySelector('[data-adopted]').hidden = !['pai', 'filho'].includes(role);
    const edges = parentEdges(rows);
    const group = (r) => COUPLE.includes(r.role) ? 1 : CREATION.includes(r.role) ? 2 : IN_LAW.includes(r.role) ? 3 : 0;
    // Cada par tem uma ligação de família, uma de casal, uma de sogro ou cunhado e uma de criação. Ninguém é pai de um antepassado nem criador do próprio criador.
    const blocked = new Set(rows.filter((r) => group(r) === group({ role }))
      .flatMap((r) => r.person_id === entry.id ? [r.relative_id] : r.relative_id === entry.id ? [r.person_id] : []));
    if (!cousin && !couple && !sibling && !creation && !inlaw) for (const id of (role === 'pai' ? reach(edges, entry.id, 'parent', 'child') : reach(edges, entry.id)).keys()) blocked.add(id);
    // Um descendente não é tio nem avô.
    if (elder) for (const id of reach(edges, entry.id, 'parent', 'child').keys()) blocked.add(id);
    if (creation) for (const id of (role === 'criador' ? reach(creationEdges(rows), entry.id, 'parent', 'child') : reach(creationEdges(rows), entry.id)).keys()) blocked.add(id);
    const fill = (select, list, empty) => {
      select.innerHTML = `<option value="">${list.length ? 'Escolha' : empty}</option>${list.map((p) => `<option value="${p.id}">${esc(p.name)} (${KIND[p.kind]})</option>`).join('')}`;
    };
    const free = entries.filter((p) => p.id !== entry.id && !blocked.has(p.id));
    fill(el.elements.relative, free.filter(person), 'Ninguém disponível');
    // Raças e criaturas ficam numa lista à parte, só na criação.
    el.querySelector('[data-other]').hidden = !creation;
    fill(el.elements.other, creation ? free.filter((p) => ['racas', 'bestiario'].includes(p.kind)) : [], 'Nenhuma disponível');
  }
  function paint() {
    const mine = rows.filter((r) => [r.person_id, r.relative_id].includes(entry.id));
    const list = el.querySelector('[data-list]');
    list.innerHTML = mine.length ? mine.map((r) => {
      const other = byId[r.person_id === entry.id ? r.relative_id : r.person_id];
      return `<li><strong>${kinship(rows, entry.id, other.id, sexesOf(entries), deadOf(entries)) ?? 'Parente'}</strong> ${esc(other.name)} <button type="button" class="danger" data-unlink="${r.id}">Remover</button></li>`;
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
  // Só uma das duas listas fica escolhida.
  el.elements.relative.addEventListener('change', () => { if (el.elements.relative.value) el.elements.other.value = ''; });
  el.elements.other.addEventListener('change', () => { if (el.elements.other.value) el.elements.relative.value = ''; });
  dialog.addEventListener('close', () => { if (changed) refresh(); });
  paint();
}
