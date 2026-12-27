import { db } from './supabase.js';

const MAX_GIF = 5 * 1024 * 1024;
const cache = new Map();

// Imagens são reduzidas para até 1600px; GIFs vão como estão, para não perder a animação.
async function shrink(file, max) {
  if (file.type === 'image/gif') {
    if (file.size > MAX_GIF) throw new Error('O GIF passa de 5 MB. Escolha um menor.');
    return [file, 'gif'];
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Não consegui ler essa imagem.'); });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.82));
  return [blob, blob.type === 'image/webp' ? 'webp' : 'png'];
}

export async function upload(rpgId, file, max = 1600) {
  let [blob, ext] = await shrink(file, max);
  // O armazenamento aceita até 5 MB: um mapa muito detalhado é reduzido um pouco mais.
  if (blob.size > 5 * 1024 * 1024 && file.type !== 'image/gif') [blob, ext] = await shrink(file, 2048);
  const path = `${rpgId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from('imagens').upload(path, blob, { contentType: blob.type });
  if (error) throw new Error('Não foi possível enviar a imagem.');
  return path;
}

export async function removeImages(paths) {
  const list = paths.filter(Boolean);
  if (list.length) await db.storage.from('imagens').remove(list);
}

// Reaproveita o mesmo endereço por um tempo, para o navegador não baixar a imagem de novo.
export async function urls(paths) {
  const now = Date.now();
  const missing = [...new Set(paths.filter((p) => p && !(cache.get(p)?.until > now)))];
  if (missing.length) {
    const { data } = await db.storage.from('imagens').createSignedUrls(missing, 3600);
    for (const item of data ?? []) if (item.signedUrl) cache.set(item.path, { url: item.signedUrl, until: now + 50 * 60000 });
  }
  return (path) => cache.get(path)?.url ?? '';
}
