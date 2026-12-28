import { expandTabs, tabOf, inlinePaths } from './lib.js';

// O arquivo .json que leva um mundo para quem não participa dele: fichas, ligações e imagens.
export const FORMAT = 'livro-dos-mundos';
export const TABLES = ['entries', 'abilities', 'relations', 'stories', 'pins'];
const IMAGE_KEYS = ['image_path', 'alt_image_path', 'map_path'];
const MIME = /^data:image\/(png|jpeg|webp|gif);base64,/;

// Só o que foi escolhido: as abas marcadas e o que pertence a elas.
export function select(all, chosen, hidden) {
  const tabs = expandTabs(chosen);
  const visible = (r) => hidden || !r.hidden;
  const entries = all.entries.filter((e) => tabs.includes(e.kind) && visible(e));
  const ids = new Set(entries.map((e) => e.id));
  return {
    entries,
    abilities: all.abilities.filter((a) => visible(a) && (a.entry_id ? ids.has(a.entry_id) : tabs.includes('habilidades') || tabs.includes(tabOf(a)))),
    relations: all.relations.filter((r) => ids.has(r.person_id) && ids.has(r.relative_id)),
    stories: all.stories.filter((s) => ids.has(s.entry_id) && visible(s)),
    pins: all.pins.filter((p) => ids.has(p.entry_id) && visible(p)).map((p) => (ids.has(p.target_id) ? p : { ...p, target_id: null })),
    // Todos os ids do mundo de origem, para limpar no destino as ligações com o que ficou de fora.
    known: [...all.entries, ...all.abilities].map((r) => r.id),
  };
}
export const textImages = (data) => [...new Set([...[...data.entries, ...data.abilities].map((r) => r.description), ...(data.stories ?? []).map((s) => s.body)].flatMap(inlinePaths))];
export const imagePaths = (data) => [...new Set([...[...data.entries, ...data.abilities].flatMap((r) => [...IMAGE_KEYS.map((k) => r[k]), ...(Array.isArray(r.form_images) ? r.form_images : [])].filter(Boolean)), ...textImages(data)])];

// O arquivo vem de fora: confere o formato antes de usar.
export function read(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error('Este arquivo não é um .json válido.'); }
  if (file?.format !== FORMAT) throw new Error('Este .json não foi criado pelo Livro dos Mundos. Se for do Kanka, use o quadro do Kanka.');
  if (file.version !== 1) throw new Error('Este arquivo é de uma versão mais nova do site. Atualize a página.');
  const data = Object.fromEntries(TABLES.map((t) => [t, (Array.isArray(file[t]) ? file[t] : []).filter((r) => r && typeof r === 'object')]));
  const named = (r) => typeof r.id === 'string' && typeof r.name === 'string';
  data.entries = data.entries.filter((r) => named(r) && typeof r.kind === 'string').map((r) => ({ ...r, description: String(r.description ?? '') }));
  // Arquivos antigos chamavam o tipo Auxiliar de Suporte.
  data.abilities = data.abilities.filter(named).map((r) => ({ ...r, type: r.type === 'Suporte' ? 'Auxiliar' : r.type, description: String(r.description ?? '') }));
  data.known = Array.isArray(file.known) ? file.known : [...data.entries, ...data.abilities].map((r) => r.id);
  const images = new Map(Object.entries(file.images ?? {}).filter(([, v]) => typeof v === 'string' && MIME.test(v)));
  return { name: String(file.name ?? 'Mundo'), data, images };
}
