// Copiar o conteúdo deste mundo para outro em que o usuário também é mestre ou adm.
import { db } from './supabase.js';
import { esc, toast, must } from './ui.js';
import { SECTIONS } from './lib.js';
import { removeImages } from './images.js';
import { remap, match } from './remap.js';

const TABS = SECTIONS.flatMap((g) => g.items).filter(([s]) => s !== 'linha-do-tempo');
const ENTRY = ['name', 'item_type', 'clan_type', 'succession', 'hidden', 'crop'];
const ABILITY = ['name', 'type', 'category', 'hidden', 'crop'];
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k]]));
const load = (rpg) => Promise.all(['entries', 'abilities', 'relations', 'stories', 'pins'].map((t) => must(db.from(t).select('*').eq('rpg_id', rpg))));

async function run(source, target, { tabs, update, seesHidden }, progress) {
  const [[entries, abilities, relations, stories, pins], [theirs, theirPowers, , theirStories, theirPins]] = await Promise.all([load(source), load(target)]);
  const failed = [];
  let skipped = 0;
  let copied = 0;
  const known = new Set([...entries, ...abilities].map((r) => r.id));
  const map = new Map();
  // Liga o que já existe no destino, mesmo fora das abas escolhidas.
  for (const e of entries) { const old = match(theirs, e, (d) => d.kind === e.kind); if (old) map.set(e.id, old.id); }
  for (const a of abilities) { const old = match(theirPowers, a); if (old) map.set(a.id, old.id); }

  const image = async (path) => {
    if (!path) return null;
    const next = `${target}/${crypto.randomUUID()}.${path.split('.').pop()}`;
    const { error } = await db.storage.from('imagens').copy(path, next);
    if (error) { failed.push('uma imagem'); return null; }
    return next;
  };
  const written = [];
  const put = async (table, row, old, values, paths) => {
    const images = {};
    for (const key of paths) images[key] = await image(row[key]);
    const changes = { ...values, ...Object.fromEntries(Object.entries(images).filter(([, v]) => v)) };
    const query = old ? db.from(table).update(changes).eq('id', old.id)
      : db.from(table).insert({ ...changes, rpg_id: target, source_id: row.id, ...(table === 'entries' ? { kind: row.kind } : {}) });
    const { data, error } = await query.select('id');
    if (error || !data.length) { await removeImages(Object.values(images)); failed.push(row.name); return; }
    if (old) await removeImages(paths.filter((k) => images[k]).map((k) => old[k]));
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
  const powers = abilities.filter((a) => a.entry_id ? chosenIds.has(a.entry_id) : tabs.includes('habilidades') || tabs.includes(a.category));
  for (const [i, a] of powers.entries()) {
    progress(`Habilidades: ${i + 1} de ${powers.length}`);
    const old = theirPowers.find((d) => d.id === map.get(a.id));
    if ((old && !update) || (a.hidden && !seesHidden) || (a.entry_id && !map.has(a.entry_id))) { skipped++; continue; }
    await put('abilities', a, old, { ...pick(a, ABILITY), entry_id: map.get(a.entry_id) ?? null }, ['image_path']);
  }

  progress('Ligando tudo…');
  for (const { table, row, old } of written) {
    const changes = { description: remap(row.description, map, known) };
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
    const values = { ...pick(s, ['category', 'title', 'start_year', 'start_month', 'end_year', 'end_month', 'hidden']), body: remap(s.body, map, known) };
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

export async function exporter({ found, user }) {
  const [rpgs, mine] = await Promise.all([
    must(db.from('rpgs').select('id,name,owner_id').order('name')),
    must(db.from('rpg_members').select('rpg_id,role,gm_view').eq('user_id', user.id)),
  ]);
  const role = Object.fromEntries(mine.map((m) => [m.rpg_id, m]));
  const targets = rpgs.filter((r) => r.id !== found.id && (r.owner_id === user.id || role[r.id]?.role === 'adm'));
  const html = `<h1>Copiar para outro RPG</h1>${targets.length ? `<form class="panel" data-copy>
    <p>Leva fichas, imagens, habilidades, parentescos e histórias deste mundo para outro. Nada é apagado aqui nem lá.</p>
    <label>Para qual RPG<select name="target">${targets.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label>
    <fieldset><legend>O que copiar</legend>${TABS.map(([v, t]) => `<label class="check"><input type="checkbox" name="tab" value="${v}" checked> ${t}</label>`).join('')}</fieldset>
    <label class="check"><input type="checkbox" name="update"> Atualizar o que já existe lá (substitui o que foi mudado no outro mundo)</label>
    <button>Copiar</button><p data-progress aria-live="polite"></p></form>`
    : '<section class="panel empty"><p>Você precisa ser mestre ou adm de um segundo RPG. Crie um em “Seus mundos”.</p></section>'}`;

  function bind(root) {
    const form = root.querySelector('[data-copy]');
    if (!form) return;
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const target = data.get('target');
      const tabs = data.getAll('tab');
      const update = data.has('update');
      if (!tabs.length) return toast('Escolha o que copiar.');
      if (update && !confirm('As fichas com o mesmo nome no outro RPG serão substituídas. Continuar?')) return;
      const button = form.querySelector('button');
      const out = form.querySelector('[data-progress]');
      button.disabled = true;
      const warn = (e) => e.preventDefault();
      addEventListener('beforeunload', warn);
      try {
        const seesHidden = targets.find((r) => r.id === target).owner_id === user.id || !!role[target]?.gm_view;
        const end = await run(found.id, target, { tabs, update, seesHidden }, (text) => { out.textContent = text; });
        out.textContent = `Pronto: ${end.copied} copiados ou atualizados, ${end.skipped} pulados.${end.failed.length ? ` Não consegui: ${end.failed.join(', ')}.` : ''}`;
      } catch {
        out.textContent = 'A cópia parou. Verifique a internet e tente de novo.';
      }
      removeEventListener('beforeunload', warn);
      button.disabled = false;
    };
  }
  return { html, bind };
}
