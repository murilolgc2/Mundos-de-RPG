export { escapeHtml as esc } from './lib.js';
export const app = () => document.getElementById('app');
let timer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => { el.textContent = ''; }, 4000);
}
// Devolve os dados ou lança o erro do Supabase.
export async function must(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
