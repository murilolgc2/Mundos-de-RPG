import { db } from './supabase.js';
import { esc, toast } from './ui.js';

const LEFT = [['arma', 'Arma principal', '⚔'], ['aneis', 'Anéis (2)', '💍'], ['bracadeiras', 'Braçadeiras', '🛡'], ['luvas', 'Luvas', '🧤'],
  ['secundaria', 'Arma secundária', '🗡'], ['cinto', 'Cinto', '➰'], ['roupa', 'Roupa', '👕'], ['botas', 'Botas', '🥾']];
const RIGHT = [['elmo', 'Elmo', '⛑'], ['capa', 'Capa', '🧥'], ['amuleto', 'Amuleto', '📿'], ['armadura', 'Armadura', '🦺'],
  ['municao', 'Munição', '🏹'], ['escudo', 'Escudo', '🛡'], ['luz', 'Iluminação', '🔥'], ['outro', 'Outro', '✦']];
const COUNTERS = [['nivel', 'Nível'], ['xp', 'XP'], ['xp_prox', 'XP necessário'], ['vida', 'Vida'], ['vida_max', 'Vida máxima'], ['moedas', 'Moedas']];

export function sheetHtml(entry, picture, can) {
  const data = entry.sheet ?? {};
  const off = can ? '' : 'readonly';
  const slot = ([key, label, icon]) => `<label class="slot"><i aria-hidden="true">${icon}</i><span>${label}</span>
    <textarea name="${key}" rows="2" maxlength="200" ${off}>${esc(data[key])}</textarea></label>`;
  return `<form class="paper sheet" data-sheet>
    <div class="equip"><div class="slots">${LEFT.map(slot).join('')}</div><div class="figure">${picture}</div><div class="slots">${RIGHT.map(slot).join('')}</div></div>
    <div class="bag"><label>Mochila<textarea name="mochila" rows="10" maxlength="4000" ${off}>${esc(data.mochila)}</textarea></label>
      <div class="counters">${COUNTERS.map(([key, label]) => `<label>${label}<input name="${key}" maxlength="12" inputmode="numeric" value="${esc(data[key])}" ${off}></label>`).join('')}</div></div>
    <p class="status" role="status">${can ? 'A ficha salva sozinha quando você sai de um campo.' : 'Só quem criou o personagem ou o dono do RPG pode editar.'}</p></form>`;
}

// Salva um campo de cada vez, em fila, para um salvamento não atropelar o outro.
export function bindSheet(root, entry) {
  const form = root.querySelector('[data-sheet]');
  if (!form) return;
  const status = form.querySelector('.status');
  let queue = Promise.resolve();
  form.onsubmit = (e) => e.preventDefault();
  form.onchange = () => {
    const sheet = Object.fromEntries(new FormData(form));
    form.dataset.saving = '1';
    status.textContent = 'Salvando…';
    queue = queue.then(async () => {
      const { data, error } = await db.from('entries').update({ sheet }).eq('id', entry.id).eq('updated_at', entry.updated_at).select('updated_at');
      if (error || !data.length) {
        status.textContent = 'Não foi salvo. Copie o que escreveu e recarregue a página.';
        return toast(error ? 'Não foi possível salvar a ficha.' : 'Outra pessoa alterou esta ficha. Copie seu texto e recarregue.');
      }
      Object.assign(entry, { sheet, updated_at: data[0].updated_at });
      status.textContent = 'Salvo';
      delete form.dataset.saving;
    });
  };
}
