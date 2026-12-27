// Tela de importação do Kanka. Só o mestre e o adm chegam aqui.
import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { upload, removeImages } from './images.js';
import { readZip, plan, mentions, pinPosition, KINDS } from './kanka.js';
import { findSection, SECTIONS, HIDDEN } from './lib.js';
import { read as readBundle } from './bundle.js';
import { run as bring, summary } from './copy.js';

const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const LOOSE = [['', 'Descobrir sozinho'], ['characters', 'Personagens'], ['families', 'Famílias'], ['organisations', 'Organizações'], ['races', 'Raças'],
  ['creatures', 'Criaturas'], ['items', 'Itens'], ['journals', 'Diários'], ['events', 'Eventos'], ['locations', 'Locais'], ['maps', 'Mapas'], ['timelines', 'Linhas do tempo'], ['quests', 'Missões'], ['abilities', 'Habilidades']];

async function readFiles(list) {
  const files = [];
  const images = new Map();
  const parse = (path, bytes) => {
    try { files.push({ path, data: JSON.parse(new TextDecoder().decode(bytes)) }); }
    catch { files.push({ path, data: null }); }
  };
  for (const file of list) {
    if (/\.zip$/i.test(file.name)) {
      for (const [path, read] of readZip(await file.arrayBuffer())) {
        if (/\.json$/i.test(path)) parse(path, await read());
        else images.set(path, read);
      }
    } else if (/\.json$/i.test(file.name)) parse(file.name, await file.arrayBuffer());
  }
  return { files, images };
}

const findImage = (images, wanted) => {
  for (const want of wanted) {
    for (const [path, read] of images) if (path === want || (want.endsWith('.') && path.startsWith(want))) return { path, read };
  }
  return null;
};

async function run(found, can, { items, relations, skipped, names, calendar }, images, progress) {
  const failed = [];
  const notes = { ...skipped };
  const skip = (label) => { notes[label] = (notes[label] ?? 0) + 1; };
  const [entries, abilities] = await Promise.all([
    must(db.from('entries').select('id,kind,name,map_path,sheet').eq('rpg_id', found.id)),
    must(db.from('abilities').select('id,name').eq('rpg_id', found.id)),
  ]);
  const same = (rows, name) => rows.find((r) => r.name.toLowerCase() === name.toLowerCase());
  const ids = new Map(); // chave do plano → id no site
  const created = [];
  let existing = 0;
  let done = 0;

  const picture = async (wanted, max) => {
    if (!wanted.length) return null;
    const hit = findImage(images, wanted);
    const type = hit && MIME[hit.path.split('.').pop().toLowerCase()];
    if (!type) { skip('Imagens que não vieram nos arquivos ou têm outro formato'); return null; }
    try { return await upload(found.id, new Blob([await hit.read()], { type }), max); }
    catch { skip('Imagens que não puderam ser enviadas'); return null; }
  };

  // Primeiro cria tudo, para depois ligar uns aos outros.
  const fichas = items.filter((i) => i.kind !== 'habilidades');
  for (const item of fichas) {
    progress(`Criando ${++done} de ${items.length}: ${item.name}`);
    const old = same(entries.filter((e) => e.kind === item.kind), item.name);
    if (old) { ids.set(item.key, old.id); existing++; continue; }
    if (item.hidden && !can.seesHidden) { skip('Fichas privadas (só quem tem visão de mestre importa)'); continue; }
    const image_path = await picture(item.images);
    const { data, error } = await db.from('entries').insert({ rpg_id: found.id, kind: item.kind, name: item.name, hidden: item.hidden, image_path,
      ...(item.itemType ? { item_type: item.itemType } : {}), ...(item.clanType ? { clan_type: item.clanType } : {}) }).select('id').single();
    if (error) { await removeImages([image_path]); failed.push(item.name); continue; }
    ids.set(item.key, data.id);
    created.push(item);
  }

  const powers = items.filter((i) => i.kind === 'habilidades');
  for (const item of powers) {
    progress(`Criando ${++done} de ${items.length}: ${item.name}`);
    const old = same(abilities, item.name);
    if (old) { ids.set(item.key, old.id); existing++; continue; }
    if (item.hidden && !can.seesHidden) { skip('Fichas privadas (só quem tem visão de mestre importa)'); continue; }
    const image_path = await picture(item.images);
    const { data, error } = await db.from('abilities').insert({ rpg_id: found.id, entry_id: ids.get(item.links.owner) ?? null, name: item.name,
      type: item.abilityType, hidden: item.hidden, image_path }).select('id').single();
    if (error) { await removeImages([image_path]); failed.push(item.name); continue; }
    ids.set(item.key, data.id);
    created.push(item);
  }

  // Mapas: a imagem vai para o local; os pins só entram junto de um mapa novo.
  const charted = [];
  for (const item of fichas.filter((i) => i.map && ids.get(i.key))) {
    const old = entries.find((e) => e.id === ids.get(item.key));
    if (old?.map_path) { skip('Mapas de locais que já tinham um'); continue; }
    progress(`Enviando o mapa de ${item.name}`);
    const map_path = await picture(item.map.images, 4096);
    if (!map_path) continue;
    const { data, error } = await db.from('entries').update({ map_path }).eq('id', ids.get(item.key)).select('id');
    if (error || !data.length) { await removeImages([map_path]); failed.push(`mapa de ${item.name}`); continue; }
    charted.push({ item, map_path });
  }

  const byEntity = new Map(items.filter((i) => i.entityId).map((i) => [i.entityId, ids.get(i.key)]));
  const textOf = (item, max) => {
    const text = mentions(item.text, (id) => byEntity.get(id), (id) => names.get(id));
    if (text.length > max) skip('Textos cortados por serem longos demais');
    return text.slice(0, max);
  };
  done = 0;
  for (const item of created) {
    progress(`Ligando ${++done} de ${created.length}: ${item.name}`);
    const id = ids.get(item.key);
    let changes;
    if (item.kind === 'habilidades') changes = { description: textOf(item, 5000) };
    else {
      const { links } = item;
      const sheet = { ...item.sheet };
      const slots = { raca2: 'raca2_id', afil: 'afil_id', arma: 'arma_id', armadura: 'armadura_id', armadura2: 'armadura2_id', artefato: 'artefato_id', artefato2: 'artefato2_id' };
      for (const [link, field] of Object.entries(slots)) if (ids.get(links[link])) sheet[field] = ids.get(links[link]);
      if (ids.get(links.origin)) Object.assign(sheet, { origem_id: ids.get(links.origin), origem_tipo: 'subdivisao' });
      if (ids.get(links.inside)) sheet.dentro_id = ids.get(links.inside);
      if (links.clans) sheet.clas = links.clans.map((k) => ids.get(k)).filter(Boolean);
      if (links.afils) sheet.afils = links.afils.map((a) => ({ id: ids.get(a.key), cargo: a.cargo })).filter((a) => a.id);
      if (links.abilities) sheet.habilidades = links.abilities.map((k) => ids.get(k)).filter(Boolean);
      changes = { description: textOf(item, 20000), sheet, race_id: ids.get(links.race) ?? null, clan_id: ids.get(links.clan) ?? null };
    }
    const { error } = await db.from(item.kind === 'habilidades' ? 'abilities' : 'entries').update(changes).eq('id', id);
    if (error) failed.push(`${item.name} (texto e ligações)`);
  }

  for (const { item, map_path } of charted) {
    let { width, height } = item.map;
    if (!width || !height) {
      const hit = findImage(images, item.map.images);
      ({ width, height } = await createImageBitmap(new Blob([await hit.read()])));
    }
    for (const pin of item.map.pins) {
      if (pin.hidden && !can.seesHidden) { skip('Pins privados (só quem tem visão de mestre importa)'); continue; }
      const text = mentions(pin.text, (id) => byEntity.get(id), (id) => names.get(id)).replace(/\{#([\w-]+)\}/g, (all, id) => items.find((i) => ids.get(i.key) === id)?.name ?? '');
      const { error } = await db.from('pins').insert({ rpg_id: found.id, entry_id: ids.get(item.key), ...pinPosition(pin.latitude, pin.longitude, width, height),
        type: 'local', text: text.slice(0, 2000), target_id: ids.get(pin.to) ?? null, hidden: pin.hidden });
      if (error) failed.push(`um pin de ${item.name}`);
    }
  }

  // Datas dos eventos: vão para os novos e para os que já existiam sem data.
  const when = ({ links }) => (links.when ? { quando: links.when.quando, ref: ids.get(links.when.key) ?? 'marco' } : null);
  const made = new Set(created);
  for (const item of items.filter((i) => i.kind === 'eventos' && ids.get(i.key) && (i.sheet.data || i.links.when))) {
    const old = entries.find((e) => e.id === ids.get(item.key));
    if (old?.sheet?.data || old?.sheet?.rel || (!old && !made.has(item))) continue;
    const { error } = await db.from('entries').update({ sheet: { ...(old?.sheet ?? item.sheet), data: item.sheet.data ?? null, rel: when(item) } }).eq('id', ids.get(item.key));
    if (error) failed.push(`data de ${item.name}`);
  }
  // Se há coisas "antes" de um acontecimento e o mundo ainda não tem marco, liga o marco.
  if (calendar && !found.calendar?.divisor) {
    const { data, error } = await db.from('rpgs').update({ calendar: { ...found.calendar, divisor: true, marco: calendar.marco } }).eq('id', found.id).select('id');
    if (error || !data.length) failed.push('o marco do calendário');
  }

  const fresh = new Set(created.map((i) => i.key));
  for (const r of relations) {
    const person_id = ids.get(r.from);
    const relative_id = ids.get(r.to);
    if (!person_id || !relative_id || (!fresh.has(r.from) && !fresh.has(r.to))) continue;
    const cousin = r.role.startsWith('prim');
    const { error } = await db.from('relations').insert({ rpg_id: found.id, person_id, relative_id, role: r.role, adopted: r.adopted, degree: cousin ? 1 : null });
    // 23505: o par já está ligado (o Kanka costuma guardar os dois sentidos).
    if (error && error.code !== '23505') failed.push('Um parentesco');
  }
  return { created: created.length, existing, failed, notes };
}

const counts = (items) => {
  const total = {};
  for (const i of items) total[i.kind] = (total[i.kind] ?? 0) + 1;
  return Object.entries(total).map(([kind, n]) => `<li>${findSection(kind)[1]}: <strong>${n}</strong></li>`).join('');
};
const leftOut = (notes) => Object.entries(notes).map(([label, n]) => `<li>${esc(label)}: <strong>${n}</strong></li>`).join('');

export function importer({ found, can }) {
  const html = `<h1>Importar</h1>
    <section class="panel" data-book><h2>Arquivo do Livro dos Mundos</h2>
      <p>O <strong>.json</strong> criado em “Exportar” por quem quer lhe mandar um mundo ou alterações. Nada é apagado aqui.</p>
      <label>Arquivo<input type="file" data-book-file accept=".json"></label>
      <label class="check"><input type="checkbox" data-book-update> Atualizar o que já existe aqui com o mesmo nome</label>
      <button data-book-go>Importar arquivo</button><p data-book-progress aria-live="polite"></p></section>
    <section class="panel"><h2>Do Kanka</h2><p>Envie o <strong>.zip</strong> da exportação em JSON do Kanka (assim as imagens vêm junto) ou os arquivos <strong>.json</strong> soltos.
      Só entra o que tem lugar aqui: ${Object.keys(KINDS).length} tipos (personagens, famílias, organizações, raças, criaturas, itens, diários, habilidades, eventos, missões, locais, mapas e linhas do tempo). O resto é descartado e listado.</p>
    <label>Arquivos<input type="file" data-files accept=".json,.zip" multiple></label>
    <label>Personagens do Kanka entram como<select data-characters><option value="npcs">NPCs</option><option value="personagens">Personagens</option></select></label>
    <label>Arquivos soltos são<select data-loose>${LOOSE.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    <button data-read>Ler arquivos</button></section><div data-result></div>`;

  // Envia a imagem que veio dentro do arquivo, como está.
  const fromFile = (images) => async (path, target) => {
    const data = images.get(path);
    if (!data) return null;
    const blob = await (await fetch(data)).blob();
    const next = `${target}/${crypto.randomUUID()}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`;
    const { error } = await db.storage.from('imagens').upload(next, blob, { contentType: blob.type });
    return error ? null : next;
  };
  function bindBook(root) {
    const button = root.querySelector('[data-book-go]');
    const out = root.querySelector('[data-book-progress]');
    button.onclick = async () => {
      const file = root.querySelector('[data-book-file]').files[0];
      const update = root.querySelector('[data-book-update]').checked;
      if (!file) return toast('Escolha o arquivo.');
      let book;
      try { book = readBundle(await file.text()); } catch (e) { return toast(e.message); }
      if (!confirm(`Importar “${book.name}” (${book.data.entries.length} fichas) para “${found.name}”?${update ? ' As fichas com o mesmo nome serão substituídas.' : ''}`)) return;
      button.disabled = true;
      const warn = (e) => e.preventDefault();
      addEventListener('beforeunload', warn);
      try {
        const tabs = [...SECTIONS.flatMap((g) => g.items), ...HIDDEN].map((i) => i[0]);
        out.textContent = summary(await bring(book.data, found.id, { tabs, update, seesHidden: can.seesHidden }, fromFile(book.images), (text) => { out.textContent = text; }));
      } catch {
        out.textContent = 'A importação parou. Verifique a internet e tente de novo.';
      }
      removeEventListener('beforeunload', warn);
      button.disabled = false;
    };
  }

  function bind(root) {
    bindBook(root);
    const out = root.querySelector('[data-result]');
    const read = root.querySelector('[data-read]');
    root.querySelectorAll('[data-files], [data-characters], [data-loose]').forEach((el) => { el.onchange = () => { out.innerHTML = ''; }; });
    read.onclick = async () => {
      const chosen = [...root.querySelector('[data-files]').files];
      if (!chosen.length) return toast('Escolha os arquivos.');
      read.disabled = true;
      try {
        const { files, images } = await readFiles(chosen);
        const result = plan(files, { characters: root.querySelector('[data-characters]').value, loose: root.querySelector('[data-loose]').value });
        out.innerHTML = `<section class="panel"><h2>O que vai entrar</h2>${result.items.length ? `<ul>${counts(result.items)}</ul>` : '<p>Nada com lugar no site.</p>'}
          ${Object.keys(result.skipped).length ? `<h2>O que será descartado</h2><ul>${leftOut(result.skipped)}</ul>` : ''}
          ${result.items.length ? '<button data-go>Importar</button>' : ''}<p data-progress aria-live="polite"></p></section>`;
        const go = out.querySelector('[data-go]');
        if (go) go.onclick = async () => {
          go.disabled = true;
          // Sair da página no meio deixaria a importação pela metade.
          const warn = (e) => e.preventDefault();
          addEventListener('beforeunload', warn);
          const progress = out.querySelector('[data-progress]');
          try {
            const end = await run(found, can, result, images, (text) => { progress.textContent = text; });
            const all = !end.failed.length && !Object.keys(end.notes).length;
            out.innerHTML = `<section class="panel"><h2>${all ? 'Tudo foi importado ✔' : 'Importação concluída, com sobras'}</h2>
              <p>Criados: <strong>${end.created}</strong>.${end.existing ? ` Já existiam com o mesmo nome e não foram alterados: <strong>${end.existing}</strong>.` : ''}</p>
              ${Object.keys(end.notes).length ? `<h2>Ficou de fora</h2><ul>${leftOut(end.notes)}</ul>` : ''}
              ${end.failed.length ? `<h2>Não consegui salvar</h2><p>${end.failed.map(esc).join(', ')}</p>` : ''}</section>`;
          } catch {
            progress.textContent = 'A importação parou. Verifique a internet e tente de novo.';
            go.disabled = false;
          }
          removeEventListener('beforeunload', warn);
        };
      } catch (err) {
        toast(err.message);
      }
      read.disabled = false;
    };
  }
  return { html, bind };
}
