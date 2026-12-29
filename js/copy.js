// Levar o conteúdo deste mundo para outro: direto, quando o usuário é mestre ou adm dos dois, ou num arquivo .json.
import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { SECTIONS, expandTabs, tabOf, inlinePaths, moveImages } from './lib.js';
import { removeImages } from './images.js';
import { FORMAT, TABLES, select, imagePaths } from './bundle.js';
import { remap, match } from './remap.js';

const TABS = SECTIONS.flatMap((g) => g.items).filter(([s]) => s !== 'linha-do-tempo');
const ENTRY = ['name', 'item_type', 'clan_type', 'succession', 'hidden', 'crop'];
const ABILITY = ['name', 'type', 'category', 'tag', 'hidden', 'crop', 'altura_min', 'altura_max', 'bonus', 'heir_only'];
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k]]));
// O banco entrega no máximo mil linhas por vez.
const rows = async (table, rpg) => {
  const all = [];
  for (;;) {
    const page = await must(db.from(table).select('*').eq('rpg_id', rpg).order(table === 'entry_access' ? 'entry_id' : 'id').range(all.length, all.length + 999));
    all.push(...page);
    if (page.length < 1000) return all;
  }
};
export const load = async (rpg) => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await rows(t, rpg)])));

// source: o que vem de outro mundo. getImage(caminho, destino) grava a imagem lá e devolve o novo caminho.
export async function run(source, target, { tabs: picked, update, seesHidden }, getImage, progress) {
  const tabs = expandTabs(picked);
  const { entries, abilities, relations, stories, pins } = source;
  const { entries: theirs, abilities: theirPowers, stories: theirStories, pins: theirPins } = await load(target);
  const failed = [];
  let skipped = 0;
  let copied = 0;
  const known = new Set(source.known ?? [...entries, ...abilities].map((r) => r.id));
  const map = new Map();
  // Liga o que já existe no destino, mesmo fora das abas escolhidas.
  for (const e of entries) { const old = match(theirs, e, (d) => d.kind === e.kind); if (old) map.set(e.id, old.id); }
  for (const a of abilities) { const old = match(theirPowers, a); if (old) map.set(a.id, old.id); }

  const image = async (path) => {
    if (!path) return null;
    const next = await getImage(path, target);
    if (!next) failed.push('uma imagem');
    return next;
  };
  const written = [];
  const put = async (table, row, old, values, paths) => {
    const images = {};
    for (const key of paths) images[key] = await image(row[key]);
    // Formas extras: uma lista de imagens, mantendo a posição de cada uma.
    let others;
    if (row.form_images?.length) {
      others = [];
      for (const path of row.form_images) others.push(await image(path));
    }
    const sent = [...Object.values(images), ...(others ?? [])];
    const changes = { ...values, ...Object.fromEntries(Object.entries(images).filter(([, v]) => v)), ...(others ? { form_images: others } : {}) };
    const query = old ? db.from(table).update(changes).eq('id', old.id)
      : db.from(table).insert({ ...changes, rpg_id: target, source_id: row.id, ...(table === 'entries' ? { kind: row.kind } : {}) });
    const { data, error } = await query.select('id');
    if (error || !data.length) { await removeImages(sent); failed.push(row.name); return; }
    if (old) await removeImages([...paths.filter((k) => images[k]).map((k) => old[k]), ...(others ? old.form_images ?? [] : [])]);
    map.set(row.id, data[0].id);
    written.push({ table, row, old });
    copied++;
  };

  const chosen = entries.filter((e) => tabs.includes(e.kind));
  for (const [i, e] of chosen.entries()) {
    progress(`Fichas: ${i + 1} de ${chosen.length}`);
    const old = theirs.find((d) => d.id === map.get(e.id));
    if ((old && !update) || (e.hidden && !seesHidden)) { skipped++; continue; }
    await put('entries', e, old, pick(e, ENTRY), ['image_path', 'alt_image_path', 'map_path']);
  }
  const chosenIds = new Set(chosen.map((e) => e.id));
  const powers = abilities.filter((a) => a.entry_id ? chosenIds.has(a.entry_id) : tabs.includes('habilidades') || tabs.includes(tabOf(a)));
  for (const [i, a] of powers.entries()) {
    progress(`Habilidades: ${i + 1} de ${powers.length}`);
    const old = theirPowers.find((d) => d.id === map.get(a.id));
    if ((old && !update) || (a.hidden && !seesHidden) || (a.entry_id && !map.has(a.entry_id))) { skipped++; continue; }
    await put('abilities', a, old, { ...pick(a, ABILITY), entry_id: map.get(a.entry_id) ?? null }, ['image_path']);
  }

  // Imagens no meio dos textos do que foi copiado.
  const moved = new Map();
  const freshIds = new Set(written.map((w) => w.row.id));
  const texts = [...written.map((w) => w.row.description), ...stories.filter((s) => freshIds.has(s.entry_id) && (!s.hidden || seesHidden)).map((s) => s.body)];
  for (const path of new Set(texts.flatMap(inlinePaths))) {
    const next = await image(path);
    if (next) moved.set(path, next);
  }

  progress('Ligando tudo…');
  for (const { table, row, old } of written) {
    const changes = { description: moveImages(remap(row.description, map, known), moved) };
    if (table === 'abilities' && row.parent_id && map.has(row.parent_id)) changes.parent_id = map.get(row.parent_id);
    if (table === 'abilities' && row.element_id && map.has(row.element_id)) changes.element_id = map.get(row.element_id);
    if (table === 'abilities' && row.heir_race_id && map.has(row.heir_race_id)) changes.heir_race_id = map.get(row.heir_race_id);
    if (table === 'entries') {
      Object.assign(changes, { sheet: remap(row.sheet ?? {}, map, known), race_id: map.get(row.race_id) ?? old?.race_id ?? null, clan_id: map.get(row.clan_id) ?? old?.clan_id ?? null });
    }
    const { error } = await db.from(table).update(changes).eq('id', map.get(row.id));
    if (error) failed.push(`${row.name} (texto e ligações)`);
  }
  const fresh = new Set(written.map((w) => w.row.id));
  for (const r of relations) {
    if (!map.has(r.person_id) || !map.has(r.relative_id) || (!fresh.has(r.person_id) && !fresh.has(r.relative_id))) continue;
    const { error } = await db.from('relations').insert({ rpg_id: target, person_id: map.get(r.person_id), relative_id: map.get(r.relative_id), role: r.role, adopted: r.adopted, degree: r.degree });
    if (error && error.code !== '23505') failed.push('um parentesco');
  }
  for (const s of stories) {
    if (!fresh.has(s.entry_id) || (s.hidden && !seesHidden)) continue;
    const entry_id = map.get(s.entry_id);
    const old = theirStories.find((d) => d.entry_id === entry_id && d.title === s.title);
    const values = { ...pick(s, ['category', 'title', 'start_year', 'start_month', 'end_year', 'end_month', 'hidden']), body: moveImages(remap(s.body, map, known), moved) };
    const { error } = await (old ? db.from('stories').update(values).eq('id', old.id) : db.from('stories').insert({ ...values, rpg_id: target, entry_id }));
    if (error) failed.push(`história “${s.title}”`);
  }
  // Pins: só entram onde o local de destino ainda não tem nenhum, para não duplicar.
  for (const p of pins) {
    const entry_id = map.get(p.entry_id);
    if (!fresh.has(p.entry_id) || (p.hidden && !seesHidden) || theirPins.some((t) => t.entry_id === entry_id)) continue;
    const { error } = await db.from('pins').insert({ rpg_id: target, entry_id, ...pick(p, ['x', 'y', 'type', 'hidden']), text: p.text, target_id: map.get(p.target_id) ?? null });
    if (error) failed.push('um pin');
  }
  return { copied, skipped, failed };
}

// Cópia direta: o próprio armazenamento duplica a imagem.
const copyImage = async (path, target) => {
  const next = `${target}/${crypto.randomUUID()}.${path.split('.').pop()}`;
  const { error } = await db.storage.from('imagens').copy(path, next);
  return error ? null : next;
};
const dataUrl = (blob) => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = fail; r.readAsDataURL(blob); });

async function download(found, { tabs, hidden, images }, progress) {
  progress('Lendo o mundo…');
  const data = select(await load(found.id), tabs, hidden);
  const paths = images ? imagePaths(data) : [];
  // O arquivo é montado em pedaços, para não juntar todas as imagens num texto só.
  const parts = [JSON.stringify({ format: FORMAT, version: 1, name: found.name, ...data }).slice(0, -1), ',"images":{'];
  let missing = 0;
  let sent = 0;
  for (const [i, path] of paths.entries()) {
    progress(`Imagens: ${i + 1} de ${paths.length}`);
    const { data: blob } = await db.storage.from('imagens').download(path);
    if (!blob) { missing++; continue; }
    parts.push(`${sent++ ? ',' : ''}${JSON.stringify(path)}:${JSON.stringify(await dataUrl(blob))}`);
  }
  parts.push('}}');
  const file = new Blob(parts, { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `${found.name.normalize('NFD').replace(/[^\w -]/g, '').trim() || 'mundo'}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return `Arquivo criado com ${data.entries.length} fichas e ${sent} imagens (${Math.max(1, Math.round(file.size / 1024 / 1024))} MB).${missing ? ` ${missing} imagens não puderam ser lidas.` : ''}`;
}

const tabFields = `<fieldset><legend>O que levar</legend>${TABS.map(([v, t]) => `<label class="check"><input type="checkbox" name="tab" value="${v}" checked> ${t}</label>`).join('')}</fieldset>`;

// Envolve um envio demorado: trava o botão e avisa se tentarem sair no meio.
function busy(form, job, failure) {
  form.onsubmit = async (event) => {
    event.preventDefault();
    const out = form.querySelector('[data-progress]');
    const button = form.querySelector('button');
    const warn = (e) => e.preventDefault();
    button.disabled = true;
    addEventListener('beforeunload', warn);
    try {
      const end = await job(new FormData(form), (text) => { out.textContent = text; });
      if (end) out.textContent = end;
    } catch {
      out.textContent = failure;
    }
    removeEventListener('beforeunload', warn);
    button.disabled = false;
  };
}

export async function exporter({ found, can, user }) {
  const [rpgs, mine] = await Promise.all([
    must(db.from('rpgs').select('id,name,owner_id').order('name')),
    must(db.from('rpg_members').select('rpg_id,role,gm_view').eq('user_id', user.id)),
  ]);
  const role = Object.fromEntries(mine.map((m) => [m.rpg_id, m]));
  const targets = rpgs.filter((r) => r.id !== found.id && (r.owner_id === user.id || role[r.id]?.role === 'adm'));
  const html = `<h1>Exportar</h1>
    <form class="panel" data-file><h2>Criar um arquivo .json</h2>
      <p>Para mandar a outro mestre. Ele entra no RPG dele, abre <strong>Importar</strong> e escolhe o arquivo.</p>
      ${tabFields}
      <label class="check"><input type="checkbox" name="images" checked> Levar as imagens</label>
      ${can.seesHidden ? '<label class="check"><input type="checkbox" name="hidden" checked> Levar também o que está oculto dos jogadores (quem receber o arquivo consegue ler)</label>' : ''}
      <button>Baixar arquivo</button><p data-progress aria-live="polite"></p></form>
    ${targets.length ? `<form class="panel" data-copy><h2>Copiar direto para outro RPG seu</h2>
      <p>Leva fichas, imagens, habilidades, parentescos, histórias e pins. Nada é apagado aqui nem lá.</p>
      <label>Para qual RPG<select name="target">${targets.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label>
      ${tabFields}
      <label class="check"><input type="checkbox" name="update"> Atualizar o que já existe lá (substitui o que foi mudado no outro mundo)</label>
      <button>Copiar</button><p data-progress aria-live="polite"></p></form>` : ''}`;

  function bind(root) {
    busy(root.querySelector('[data-file]'), async (data, progress) => {
      const tabs = data.getAll('tab');
      if (!tabs.length) { toast('Escolha o que levar.'); return ''; }
      return download(found, { tabs, hidden: data.has('hidden'), images: data.has('images') }, progress);
    }, 'Não consegui criar o arquivo. Verifique a internet e tente de novo.');
    const form = root.querySelector('[data-copy]');
    if (!form) return;
    busy(form, async (data, progress) => {
      const target = data.get('target');
      const tabs = data.getAll('tab');
      const update = data.has('update');
      if (!tabs.length) { toast('Escolha o que copiar.'); return ''; }
      if (update && !confirm('As fichas com o mesmo nome no outro RPG serão substituídas. Continuar?')) return '';
      const seesHidden = targets.find((r) => r.id === target).owner_id === user.id || !!role[target]?.gm_view;
      return summary(await run(await load(found.id), target, { tabs, update, seesHidden }, copyImage, progress));
    }, 'A cópia parou. Verifique a internet e tente de novo.');
  }
  return { html, bind };
}
export const summary = (end) => `Pronto: ${end.copied} copiados ou atualizados, ${end.skipped} pulados.${end.failed.length ? ` Não consegui: ${end.failed.join(', ')}.` : ''}`;
