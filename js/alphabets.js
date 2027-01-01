// Idiomas: alfabetos, a marcação =Idioma: frase= e quem conhece o quê. Sem tela aqui.
export const COMUM = 'Comum';

// Runas de texto: aparecem quando um idioma não tem desenho para a letra.
export const RUNES = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᚨᛒᚲᛞᛖᚠᚷᚺᛁᛃᚴᛚᛗᚾᛟᛈᛩᚱᛊᛏᚢᚡᚹᛪᚤᛉ'][i]]));
export const DIGITS = '0123456789';
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
// Os sinais que um sistema numérico costuma ter, na ordem das tabelas.
export const NUMBERS = [...DIGITS, '10', '100', '1000', '10000'];

// O tamanho escolhido para os sinais (em %) como fator.
export const sizeOf = (percent) => (Number(percent) ? Math.min(250, Math.max(50, Number(percent))) / 100 : 1);

// Um sinal com mais que o dobro e pouco da altura comum do conjunto (um zero gigante na imagem)
// volta à altura comum. Devolve quanto multiplicar o sinal.
export function fit(height, heights) {
  const usual = [...heights].sort((a, b) => a - b)[Math.floor(heights.length / 2)];
  return height > usual * 2.2 ? usual / height : 1;
}

// Junta os sinais novos aos atuais. Os repetidos ficam como estão, a não ser os de replace.
export function mergeSigns(old, fresh, replace = new Set()) {
  if (!old || !fresh) return fresh || old;
  const added = Object.entries(fresh.at).filter(([k]) => !(k in old.at) || replace.has(k));
  return { ...old, at: { ...old.at, ...Object.fromEntries(added) } };
}
// A altura, na imagem nova, que equivale às 1000 unidades dos sinais atuais, medida nos repetidos.
export function matchingTall(chosen, old) {
  const found = chosen.filter(([k]) => old?.at[k]?.length === 3).map(([k, box]) => (box[3] - box[1]) * 1000 / old.at[k][1]).sort((a, b) => a - b);
  return found.length ? found[Math.floor(found.length / 2)] : null;
}

// Quebra uma palavra em números inteiros, uniões de letras (a maior primeiro) e letras soltas.
export function pieces(word, unions) {
  const keys = [...unions].sort((a, b) => b.length - a.length);
  const number = /\d{1,3}(?:\.\d{3})+(?!\d)|\d+/y;
  const out = [];
  for (let i = 0; i < word.length;) {
    number.lastIndex = i;
    const union = () => { const k = keys.find((key) => word.slice(i, i + key.length).toLowerCase() === key); return k && word.slice(i, i + k.length); };
    const found = number.exec(word)?.[0] ?? union() ?? String.fromCodePoint(word.codePointAt(i));
    out.push(found);
    i += found.length;
  }
  return out;
}
// Separa o que está *entre asteriscos*: são as palavras de fora do idioma.
export function foreign(phrase) {
  return String(phrase).split(/\*([^*\s](?:[^*]*[^*\s])?)\*/).map((text, i) => ({ text, out: i % 2 === 1 })).filter((p) => p.text);
}

// Monta um número de até 5 casas com os sinais de dezena, centena e milhar do sistema.
// Devolve os sinais na ordem, ou null quando o número deve ficar em algarismos comuns.
// Sem sinal acima de 9, só os números de um algarismo são trocados.
export function numerals(text, has) {
  const plain = String(text).replaceAll('.', '');
  const units = [10000, 1000, 100, 10].filter((u) => has(String(u)));
  if (/^\d$/.test(plain) || has(plain)) return [plain];
  if (!units.length || !/^[1-9]\d{0,4}$/.test(plain)) return null;
  const build = (n) => {
    if (has(String(n))) return [String(n)];
    const unit = units.find((u) => n >= u);
    if (!unit) return [...String(n)];
    const times = Math.floor(n / unit);
    const rest = n % unit;
    // Como nas tabelas, o sinal de 10, 100… sozinho já vale um: não leva o 1 antes.
    const head = has(String(times * unit)) ? [String(times * unit)] : [...(times > 1 ? build(times) : []), String(unit)];
    return [...head, ...(rest ? build(rest) : [])];
  };
  return build(Number(plain));
}

// Imagens que o site já conhece: reconhecidas sozinhas, com cada sinal no lugar certo.
// Cada sinal é "letra:x,y,largura,altura" dentro da imagem de tamanho size; mark é o claro e escuro em 64 blocos.
export const IMAGE_TEMPLATES = {
  chines: { size: [320, 428], dark: false, mark: 'ccefc2d6e1cff4dbe0f4d0e4e3dff7e1ecfbe3efece2f9ecd2ebdbdbd7c6eee3d6f3cbe1e7cef8d2dff0e2ebeedefae5e2f3eceef0e7fbf0def6fefefefefefe', boxes: 'a:13,5,30,42 b:75,3,40,44 c:141,8,35,34 d:203,9,38,33 e:266,9,43,33 f:10,80,41,38 g:80,80,32,36 h:137,76,44,42 i:201,83,44,28 j:269,81,39,35 k:11,149,43,41 l:73,158,42,26 m:137,151,44,39 n:208,149,33,41 o:271,156,34,27 p:11,220,37,43 q:79,223,34,37 r:137,223,44,37 s:210,221,27,42 t:267,223,40,36 u:13,295,38,38 v:72,296,47,34 w:141,296,37,35 x:205,296,41,36 y:273,295,30,39 z:14,368,34,35' },
  futhark: { size: [432, 598], dark: false, mark: 'e8d2cbd3c5c4d3e6d6c7c7c1bfcbc8d2e2d5d7d4d4dbdee4dbd1d0cac4c6c6d8e2d8dfdad6d7dae3d5d3d2cfdad1dee8eaead3e7d9cfe9ebebedd6e4dcdcecef', boxes: 'a:38,104,28,69 b:85,104,31,69 d:134,104,47,69 e:197,104,39,69 f:255,104,30,69 g:299,104,45,69 h:349,104,56,69 i:40,228,5,72 j:76,228,48,72 k:145,228,38,72 l:208,228,18,72 m:247,228,45,72 n:313,228,32,72 o:361,228,43,72 p:37,347,34,77 r:95,347,32,77 s:145,347,31,77 t:191,347,40,77 u:252,347,34,77 v:308,347,30,77 w:308,347,30,77 y:76,228,48,72 z:359,347,39,77' },
  kanji: { size: [736, 1308], dark: false, mark: 'dee0dbd4cacdd6dad3dad6d5d4c7c5d0d1d7d1cfd1bdbfcdcbd3cfc8cfb9bdc9cadad4cbd0b8bcd9c3d2d1c8ceb0babdd2d5d8ccd9a39dacd7c4e4e4e4bdd1d8', boxes: '1:92,84,42,33 2:92,155,42,33 3:91,236,42,33 4:98,311,42,33 5:96,387,42,33 6:95,459,42,33 7:95,536,42,33 8:101,599,42,33 9:100,675,42,33 10:100,740,42,32 100:373,1015,42,33 1000:650,660,42,33 10000:646,732,42,33' },
  daedrico: { size: [724, 725], dark: true, mark: '4f5965665f6a5e4c36403c4546423f392845404e4d44532c24211f272322231a2d3d403b2f3f2a28151d21201a1f231b1125393b452e15111012191c1c171010', boxes: 'a:69,22,48,90 b:158,22,54,90 c:244,22,54,90 d:331,22,46,90 e:422,22,49,90 f:507,22,59,90 g:600,22,43,90 h:69,194,53,94 i:166,194,37,94 j:240,194,53,94 k:332,194,50,94 l:418,194,52,94 m:507,194,55,94 n:604,194,42,94 o:66,359,55,110 p:157,359,54,110 q:247,359,49,110 r:335,359,52,110 s:423,359,47,110 t:510,359,51,110 u:596,359,53,110 v:160,547,47,97 w:243,547,60,97 x:325,547,61,97 y:422,547,46,97 z:522,547,29,97' },
  elfico: { size: [717, 1115], dark: false, mark: 'faf9f1e9e5f7f8f9f7f7f5f2eff5f5f7f2f2f5f5f7f7f6f9f9f5f9fafbf8fafcfbf8f8faf7f8f9f9f7f3f6f9f8fbfafaf5f7f6f8f6f7fffffbf6fbfbf9faf6fd', boxes: '0:23,904,21,45 1:70,904,27,45 2:130,904,28,45 3:192,904,21,45 4:245,904,36,45 5:305,904,18,45 6:351,904,26,45 7:404,904,19,45 8:445,904,16,45 9:485,904,17,45 a:14,492,28,44 b:174,492,18,44 c:250,492,16,44 d:308,492,28,44 e:384,492,16,44 f:456,492,15,44 g:516,492,30,44 h:590,492,26,44 i:663,492,18,44 j:14,595,33,45 k:89,595,32,45 l:179,595,13,45 m:250,595,34,45 n:347,595,31,45 o:420,595,18,45 p:484,595,22,45 q:558,595,26,45 r:12,698,29,45 s:93,698,21,45 t:241,698,33,45 u:327,698,29,45 v:488,698,19,45 w:555,698,32,45 x:643,698,19,45 y:24,802,29,44 z:97,802,31,44' },
  sigilos: { size: [718, 1303], dark: true, mark: '2218151b0f120f0c2623212c1b2b1b1027291f301f2c1d1128281e281c25130e271e1c221729160d1c191a2119311a0d201b1a1c132c180a231711140e14231d', boxes: 'a:41,52,41,129 b:45,215,53,82 c:44,296,63,84 d:39,436,77,98 e:41,568,77,102 f:34,716,59,94 g:39,887,45,72 h:45,1016,49,74 i:39,1150,46,103 j:253,71,47,77 k:255,193,64,106 l:258,324,53,82 m:257,447,58,66 n:255,574,51,86 o:241,720,99,111 p:242,893,51,74 q:489,1035,63,99 r:252,1001,36,87 s:262,1147,24,95 t:487,84,61,52 u:483,197,59,94 v:467,312,78,114 w:474,418,41,94 x:465,546,58,111 y:466,715,76,108 z:478,870,58,126' },
  draconico: { size: [736, 770], dark: false, mark: 'f8e4ece6e8e6e7f9fef9f8f8f8f8f9fedcfbebe5e8c7ebcbe7fefdfdfdfcfbe1edfef3f8f4f0feeed5efe4e8dad2e4c7d3e8fefefeedf2e8effeeff8f8ecfeee', boxes: '0:21,231,82,118 1:202,231,28,118 2:336,231,60,118 3:470,231,96,118 4:625,231,102,118 5:12,527,102,112 6:162,527,101,112 7:312,527,103,112 8:467,527,103,112 9:621,527,104,112' },
  demonio: { size: [563, 797], dark: false, mark: '0135352b22282b0208080b13130b0808f5eadaeae3eadff5f5eee7f2ebe7ecf5f5e4e6e2e6e4e7f5f5e4d7d7e2e2def5f5e4e0eeeceae8f5f4f2f0f0f1f1eff4', boxes: 'a:84,247,43,66 b:149,247,43,66 c:220,247,38,66 d:281,247,43,66 e:346,247,44,66 f:418,247,44,66 g:77,383,43,63 h:149,383,42,63 i:210,383,41,63 j:280,383,46,63 k:355,383,42,63 l:426,383,43,63 m:87,513,45,65 n:142,513,43,65 o:206,513,48,65 p:276,513,48,65 q:353,513,43,65 r:415,513,44,65 s:77,643,41,68 t:147,643,42,68 u:218,643,44,68 v:290,643,42,68 x:361,643,39,68 y:429,643,41,68' },
  demonico: { size: [736, 460], dark: false, mark: 'e4e2ebe9d7e6e4dcf9f8faf4f6f5f8fbefe5e9e3ece3ddeff3ebeddff0dee9eeedeeeff2f3f7fcfbeae3dfe7e8fefefefefefefefefefefefefefefefefefefe', boxes: 'a:44,117,35,49 b:118,117,36,49 c:185,117,37,49 d:260,117,33,49 e:332,117,34,49 f:408,117,23,49 g:452,117,41,49 h:527,117,42,49 i:595,117,43,49 j:666,117,30,49 k:38,190,44,62 l:116,190,24,62 m:170,190,35,62 n:252,190,40,62 o:323,190,36,62 p:401,190,34,62 q:449,190,49,62 r:531,190,27,62 s:595,190,45,62 t:667,190,41,62 u:39,287,38,55 v:101,287,44,55 w:163,287,46,55 x:245,287,39,55 y:307,287,35,55 z:372,287,44,55' },
  runas: { size: [735, 490], dark: false, mark: 'f5f7f8f9f9fbf7f5f8fbfdeeeef4eaf1f5f1eaeae7d4e0f2f2ebccd0e2e3dff4f4d9c4e2d2dbcefef7ccb6ddcecbcdfce6deeefefdf9feffd6e4f6fbfbffffff', boxes: '0:609,276,39,71 1:70,276,27,71 2:124,276,27,71 3:178,276,27,71 4:232,276,41,71 5:300,276,37,71 6:364,276,37,71 7:428,276,37,71 8:491,276,37,71 9:554,276,29,71' },
  tengwar: { size: [412, 412], dark: false, mark: 'f2f4f4edf1f2f6f8e6dddee4e1e1e5e8fcfcfdf6fbfdfcfcffe7f0eceee7eeffffeef5efedeff2fff0eff4ecececf1f2f9f0e3e4e1e6eef2fff0ecedebf1fbff', boxes: 'a:10,17,21,72 b:41,17,15,72 c:66,17,9,72 d:86,17,20,72 e:109,17,15,72 f:124,17,25,72 g:159,17,12,72 h:181,17,21,72 i:204,17,5,72 j:218,17,11,72 k:239,17,17,72 l:261,17,20,72 m:288,17,28,72 n:322,17,20,72 o:353,17,12,72 p:372,17,21,72 q:70,149,15,54 r:91,149,20,54 s:121,149,23,54 t:153,149,25,54 u:189,149,13,54 v:212,149,18,54 w:239,149,23,54 x:270,149,19,54 y:299,149,14,54 z:320,149,14,54' },
};
for (const t of Object.values(IMAGE_TEMPLATES)) {
  t.letters = Object.fromEntries(t.boxes.split(' ').map((p) => { const [c, box] = p.split(':'); return [c, box.split(',').map(Number)]; }));
}
// Qual imagem conhecida é esta, pelo formato e pelos 64 blocos. Nenhuma parecida: null.
export function identify(width, height, blocks) {
  let best = null;
  let near = 7;
  for (const [key, t] of Object.entries(IMAGE_TEMPLATES)) {
    const [w, h] = t.size;
    if (Math.abs(width / height - w / h) > 0.03 * (w / h)) continue;
    const off = blocks.reduce((n, v, i) => n + Math.abs(v - parseInt(t.mark.slice(i * 2, i * 2 + 2), 16)), 0) / 64;
    if (off <= near) { near = off; best = key; }
  }
  return best;
}

export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
// O acento (ou a cedilha) de uma letra, para desenhar junto do sinal. Sem acento: null.
const MARKS = { '\u0300': '`', '\u0301': '´', '\u0302': 'ˆ', '\u0303': '˜', '\u0308': '¨', '\u0327': '¸' };
export function accentOf(char) {
  const code = char.normalize('NFD')[1];
  return MARKS[code] ? { mark: MARKS[code], below: code === '\u0327' } : null;
}
// Letra que o alfabeto não tem usa a parecida.
const NEAR = { w: 'v', v: 'u', z: 's', y: 'i', j: 'i', k: 'c', c: 'k', q: 'k', x: 's' };
export function glyphKey(char, has) {
  const c = char.normalize('NFD')[0].toLowerCase();
  if (has(c)) return c;
  const near = NEAR[c];
  return near && has(near) ? near : null;
}

const MARK = /=\s*([^=:\n<>{}]{1,80}?)\s*:\s*([^=\n]+?)\s*=|=\s*([^=:\n<>{}]{1,80}?)\s*:\s*([^=\n]*?)(?=\.{3,4}$)/g;
// Divide o texto em pedaços comuns (texto) e marcados ({ lang, phrase, raw }).
export function parse(text) {
  const out = [];
  let at = 0;
  for (const m of String(text ?? '').matchAll(MARK)) {
    if (m.index > at) out.push(String(text).slice(at, m.index));
    out.push({ lang: m[1] ?? m[3], phrase: m[2] ?? m[4], raw: m[0] });
    at = m.index + m[0].length;
  }
  if (at < String(text ?? '').length) out.push(String(text).slice(at));
  return out;
}
// Só a frase, sem a marcação (para iniciais e lugares sem desenho).
export const bare = (text) => parse(text).map((p) => (typeof p === 'string' ? p : p.phrase)).join('');

// O idioma da raça. Evolução e sub-raça sem um próprio usam o da original.
export function raceTongue(raceId, byId) {
  const seen = new Set();
  let race = byId[raceId];
  while (race && !seen.has(race.id)) {
    if (race.sheet?.idioma_id) return race.sheet.idioma_id;
    seen.add(race.id);
    race = byId[race.sheet?.origem_id];
  }
  return null;
}
// Os idiomas de um personagem, além do Comum: os dados pelo mestre e o da raça principal (a híbrida não dá).
export function knownTongues(entry, byId) {
  return [...new Set([raceTongue(entry.race_id, byId), ...(entry.sheet?.idiomas ?? [])].filter(Boolean))];
}
// O que quem está olhando consegue ler: a união dos idiomas dos personagens dele.
export function readable(user, people, byId) {
  return new Set(people.filter((p) => p.sheet?.jogador_id === user).flatMap((p) => knownTongues(p, byId)));
}
// O que já foi enviado para um idioma.
export const tongueKind = ({ sheet = {} }) => (sheet.atlas || sheet.atlas_mai ? 'Alfabeto' : sheet.atlas_uni || sheet.atlas_fora ? 'Sílabas' : sheet.atlas_num ? 'Sistema numérico' : 'Sem sinais ainda');
