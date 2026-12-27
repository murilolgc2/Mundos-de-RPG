// Mapa de um local: a imagem e os pins que a mesa põe nela.
import { db } from './supabase.js';
import { esc, toast } from './ui.js';
import { openDialog } from './dialog.js';
import { upload, removeImages } from './images.js';
import { saveEntry } from './vitals.js';

export const PIN_TYPES = [['local', 'Local', '📍'], ['cidade', 'Cidade', '🏰'], ['perigo', 'Perigo', '⚠️'], ['missao', 'Missão', '🎯'],
  ['tesouro', 'Tesouro', '💰'], ['personagem', 'Personagem', '♟'], ['nota', 'Nota', '📝']];
const zooms = new Map(); // zoom escolhido em cada mapa

// Posição do clique na imagem, em porcentagem.
export const point = (event, rect) => ({
  x: Math.round(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)) * 1000) / 1000,
  y: Math.round(Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)) * 1000) / 1000,
});

export function mapHtml({ entry, pins, byId, url, href, members, user, editable }) {
  const src = url(entry.map_path);
  const tools = editable ? `<button class="ghost" data-map-image>${entry.map_path ? 'Trocar mapa' : 'Enviar mapa'}</button>` : '';
  if (!src) return `<div class="head"><h2>Mapa</h2>${tools}</div><p class="muted">Este local ainda não tem mapa.</p>`;
  const zoom = zooms.get(entry.id) ?? 1;
  const own = pins.filter((p) => p.entry_id === entry.id);
  const author = (p) => members.find((m) => m.user_id === p.created_by)?.name ?? 'alguém';
  const target = (p) => {
    if (!p.target_id) return '';
    const to = byId[p.target_id];
    return to && !to.locked ? `<a href="${href(to)}">${esc(to.name)}</a>` : '<span class="locked" data-locked tabindex="0">???</span>';
  };
  return `<div class="head"><h2>Mapa</h2><div class="row">
      <button class="ghost" data-zoom="-1" aria-label="Diminuir o mapa">−</button><button class="ghost" data-zoom="1" aria-label="Aumentar o mapa">+</button>
      <button data-add-pin>+ Pin</button>${tools}</div></div>
    <p class="muted" data-hint hidden>Clique no mapa onde o pin deve ficar.</p>
    <div class="map-scroll"><div class="worldmap" data-map style="width:${zoom * 100}%">
      <img src="${esc(src)}" alt="Mapa de ${esc(entry.name)}">
      ${own.map((p) => {
    const [, label, icon] = PIN_TYPES.find((t) => t[0] === p.type) ?? PIN_TYPES[0];
    const mine = editable || p.created_by === user;
    return `<div class="pin${p.hidden ? ' secret' : ''}${p.x > 60 ? ' left' : ''}${p.y > 60 ? ' up' : ''}" style="left:${Number(p.x)}%;top:${Number(p.y)}%">
          <button type="button" class="mark-pin" aria-label="${esc(label)}: ${esc(p.text.slice(0, 80))}">${icon}</button>
          <div class="pin-card"><strong>${label}${p.hidden ? ' 🔒' : ''}</strong>${p.text ? `<p>${esc(p.text)}</p>` : ''}${target(p)}
            <small>por ${esc(author(p))}</small>${mine ? `<span class="row"><button type="button" class="ghost" data-pin="${p.id}">Editar</button><button type="button" class="ghost" data-move="${p.id}">Mover</button></span>` : ''}</div></div>`;
  }).join('')}
    </div></div>`;
}

export function bindMap(root, { entry, pins, entries, canHide, done }) {
  const button = root.querySelector('[data-map-image]');
  if (button) button.onclick = () => editImage(root, entry, done);
  const map = root.querySelector('[data-map]');
  if (!map) return;
  root.querySelectorAll('[data-zoom]').forEach((el) => {
    el.onclick = () => {
      const zoom = Math.min(4, Math.max(1, (zooms.get(entry.id) ?? 1) + Number(el.dataset.zoom) * 0.5));
      zooms.set(entry.id, zoom);
      map.style.width = `${zoom * 100}%`;
    };
  });
  const hint = root.querySelector('[data-hint]');
  let pending = null; // o que o próximo clique no mapa faz
  const place = (action) => { pending = action; hint.hidden = !action; map.classList.toggle('placing', !!action); };
  const add = root.querySelector('[data-add-pin]');
  add.onclick = () => place(pending ? null : (at) => editPin(root, { entry, pin: null, at, entries, canHide, done }));
  map.onclick = (event) => {
    if (!pending || event.target.closest('.pin')) return;
    const action = pending;
    place(null);
    action(point(event, map.getBoundingClientRect()));
  };
  root.querySelectorAll('[data-pin]').forEach((el) => {
    el.onclick = () => editPin(root, { entry, pin: pins.find((p) => p.id === el.dataset.pin), entries, canHide, done });
  });
  root.querySelectorAll('[data-move]').forEach((el) => {
    el.onclick = () => {
      el.blur();
      place(async (at) => {
        const { data, error } = await db.from('pins').update(at).eq('id', el.dataset.move).select('id');
        if (error || !data.length) return toast('Não foi possível mover o pin.');
        done();
      });
    };
  });
}

function editPin(root, { entry, pin, at, entries, canHide, done }) {
  const others = entries.filter((e) => e.id !== entry.id);
  const dialog = openDialog(root, `<form><h2>${pin ? 'Editar pin' : 'Novo pin'}</h2>
    <label>Tipo<select name="type">${PIN_TYPES.map(([v, t, i]) => `<option value="${v}" ${v === (pin?.type ?? 'local') ? 'selected' : ''}>${i} ${t}</option>`).join('')}</select></label>
    <label>Texto<textarea name="text" rows="4" maxlength="2000">${esc(pin?.text)}</textarea></label>
    <label>Ligado a (opcional)<select name="target_id"><option value="">Nada</option>${others.map((e) => `<option value="${e.id}" ${e.id === pin?.target_id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}${
  pin?.target_id && !others.some((e) => e.id === pin.target_id) ? `<option value="${pin.target_id}" selected>Ficha oculta</option>` : ''}</select></label>
    ${canHide ? `<label class="check"><input type="checkbox" name="hidden" ${pin?.hidden ? 'checked' : ''}> Esconder dos jogadores</label>` : ''}
    <div class="row end actions">${pin ? '<button type="button" class="danger" data-remove>Apagar</button>' : ''}<button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const values = { type: el.elements.type.value, text: el.elements.text.value.trim(), target_id: el.elements.target_id.value || null,
      ...(canHide ? { hidden: el.elements.hidden.checked } : {}) };
    const query = pin ? db.from('pins').update(values).eq('id', pin.id) : db.from('pins').insert({ rpg_id: entry.rpg_id, entry_id: entry.id, ...at, ...values });
    const { data, error } = await query.select('id');
    if (error || !data.length) { toast('Não foi possível salvar o pin.'); return false; }
    done();
    return true;
  });
  const remove = dialog.querySelector('[data-remove]');
  if (remove) remove.onclick = async () => {
    if (!confirm('Apagar este pin?')) return;
    const { data, error } = await db.from('pins').delete().eq('id', pin.id).select('id');
    if (error || !data.length) return toast('Não foi possível apagar.');
    dialog.close();
    done();
  };
}

function editImage(root, entry, done) {
  openDialog(root, `<form><h2>Mapa de ${esc(entry.name)}</h2>
    <label>Imagem do mapa<input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
    ${entry.map_path ? '<label class="check"><input type="checkbox" name="clear"> Tirar o mapa (os pins ficam guardados)</label><p class="muted">Ao trocar a imagem, os pins continuam na mesma posição relativa.</p>' : ''}
    <div class="row end actions"><button type="button" class="ghost" data-cancel>Cancelar</button><button data-save>Salvar</button></div></form>`, async (el) => {
    const file = el.elements.image.files[0];
    const clear = el.elements.clear?.checked;
    if (!file && !clear) { toast('Escolha a imagem.'); return false; }
    let path = null;
    if (file) {
      try { path = await upload(entry.rpg_id, file, 4096); } catch (e) { toast(e.message); return false; }
    }
    if (!await saveEntry(entry, { map_path: path })) { await removeImages([path]); return false; }
    await removeImages([entry.map_path]);
    done();
    return true;
  });
}
