export { escapeHtml as esc } from './lib.js';
export const app = () => document.getElementById('app');
let timer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  // Como popover, o aviso fica por cima das janelas abertas.
  el.popover = 'manual';
  try { el.hidePopover(); el.showPopover(); } catch { /* navegador sem popover */ }
  clearTimeout(timer);
  timer = setTimeout(() => { el.textContent = ''; try { el.hidePopover(); } catch { /* já fechado */ } }, 4000);
}
// Devolve os dados ou lança o erro do Supabase.
export async function must(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
