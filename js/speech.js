// O som de um idioma: o que se ouve sem entender. Só contas, sem tela.

// Uma linha “bom dia = ko-ni” dá o som de uma palavra ou frase; as outras são sílabas soltas (“Ka, Ke, Doo”).
export function parseSounds(text) {
  const pool = [];
  const said = new Map();
  for (const line of String(text ?? '').split('\n')) {
    const at = line.indexOf('=');
    if (at < 0) { pool.push(...line.split(/[,;]/).map((s) => s.trim()).filter(Boolean)); continue; }
    const [phrase, sound] = [line.slice(0, at), line.slice(at + 1)].map((s) => s.trim());
    if (phrase && sound) said.set(phrase.toLowerCase().replace(/\s+/g, ' '), sound);
  }
  return { pool, said };
}

const hash = (text) => [...text].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
const letter = /[\p{L}\p{N}]/u;

// A mesma palavra soa sempre igual. Sem sons cadastrados, devolve ''.
export function soundOf(phrase, text) {
  const { pool, said } = parseSounds(text);
  if (!pool.length && !said.size) return '';
  const plain = String(phrase).replace(/\s+/g, ' ').trim();
  const low = plain.toLowerCase();
  // As frases mais compridas valem antes, e só inteiras.
  const known = [...said.keys()].sort((a, b) => b.length - a.length);
  let out = '';
  let heard = false;
  for (let i = 0; i < plain.length;) {
    const found = !letter.test(plain[i - 1] ?? '') && known.find((k) => low.startsWith(k, i) && !letter.test(plain[i + k.length] ?? ''));
    if (found) { out += said.get(found); i += found.length; heard = true; continue; }
    const word = /^[\p{L}\p{M}\p{N}]+/u.exec(plain.slice(i))?.[0];
    if (!word) { out += plain[i++]; continue; }
    i += word.length;
    if (!pool.length) { out += '…'; continue; }
    const key = word.toLowerCase();
    const count = Math.min(4, Math.max(1, Math.ceil(key.length / 3)));
    out += Array.from({ length: count }, (_, n) => pool[hash(`${n}:${key}`) % pool.length]).join('-').toLowerCase();
    heard = true;
  }
  return heard ? out[0].toUpperCase() + out.slice(1) : '';
}
