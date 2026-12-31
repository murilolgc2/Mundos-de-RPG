// Idiomas: alfabetos, a marcação =Idioma: frase= e quem conhece o quê. Sem tela aqui.
export const COMUM = 'Comum';

// Alfabetos que são texto de verdade: não precisam de imagem.
const spread = (letters, glyphs) => Object.fromEntries([...letters].map((c, i) => [c, [...glyphs][i]]));
export const UNICODE = {
  nordico: { label: 'Rúnico (Futhark)', map: { ...spread('abcdefghijklmnopqrstuvwxyz', 'ᚨᛒᚲᛞᛖᚠᚷᚺᛁᛃᚴᛚᛗᚾᛟᛈᛩᚱᛊᛏᚢᚡᚹᛪᚤᛉ') } },
  hanzi: { label: 'Ideogramas (estilo chinês)', map: spread('abcdefghijklmnopqrstuvwxyz', '月官匹刀三下巨升工丁水心冊內口戶己尺弓七臼人山父了乙') },
  kanji: { label: 'Números japoneses', numbers: true, map: spread('0123456789', '〇一二三四五六七八九') },
};

// Alfabetos de imagem: o mestre envia a imagem do modelo e o site recorta as letras.
// Cada letra é "letra:x,y,largura,altura" dentro da imagem de tamanho size.
export const IMAGE_TEMPLATES = {
  daedrico: { size: [724, 725], dark: true, mark: '4f5965665f6a5e4c36403c4546423f392845404e4d44532c24211f272322231a2d3d403b2f3f2a28151d21201a1f231b1125393b452e15111012191c1c171010', boxes: 'a:69,22,48,90 b:158,22,54,90 c:244,22,54,90 d:331,22,46,90 e:422,22,49,90 f:507,22,59,90 g:600,22,43,90 h:69,194,53,94 i:166,194,37,94 j:240,194,53,94 k:332,194,50,94 l:418,194,52,94 m:507,194,55,94 n:604,194,42,94 o:66,359,55,110 p:157,359,54,110 q:247,359,49,110 r:335,359,52,110 s:423,359,47,110 t:510,359,51,110 u:596,359,53,110 v:160,547,47,97 w:243,547,60,97 x:325,547,61,97 y:422,547,46,97 z:522,547,29,97' },
  elfico: { size: [717, 1115], dark: false, mark: 'faf9f1e9e5f7f8f9f7f7f5f2eff5f5f7f2f2f5f5f7f7f6f9f9f5f9fafbf8fafcfbf8f8faf7f8f9f9f7f3f6f9f8fbfafaf5f7f6f8f6f7fffffbf6fbfbf9faf6fd', boxes: '0:23,904,21,45 1:70,904,27,45 2:130,904,28,45 3:192,904,21,45 4:245,904,36,45 5:305,904,18,45 6:351,904,26,45 7:404,904,19,45 8:445,904,16,45 9:485,904,17,45 a:14,492,28,44 b:174,492,18,44 c:250,492,16,44 d:308,492,28,44 e:384,492,16,44 f:456,492,15,44 g:516,492,30,44 h:590,492,26,44 i:663,492,18,44 j:14,595,33,45 k:89,595,32,45 l:179,595,13,45 m:250,595,34,45 n:347,595,31,45 o:420,595,18,45 p:484,595,22,45 q:558,595,26,45 r:12,698,29,45 s:93,698,21,45 t:241,698,33,45 u:327,698,29,45 v:488,698,19,45 w:555,698,32,45 x:643,698,19,45 y:24,802,29,44 z:97,802,31,44' },
  sigilos: { size: [718, 1303], dark: true, mark: '2218151b0f120f0c2623212c1b2b1b1027291f301f2c1d1128281e281c25130e271e1c221729160d1c191a2119311a0d201b1a1c132c180a231711140e14231d', boxes: 'a:41,52,41,129 b:45,215,53,82 c:44,296,63,84 d:39,436,77,98 e:41,568,77,102 f:34,716,59,94 g:39,887,45,72 h:45,1016,49,74 i:39,1150,46,103 j:253,71,47,77 k:255,193,64,106 l:258,324,53,82 m:257,447,58,66 n:255,574,51,86 o:241,720,99,111 p:242,893,51,74 q:489,1035,63,99 r:252,1001,36,87 s:262,1147,24,95 t:487,84,61,52 u:483,197,59,94 v:467,312,78,114 w:474,418,41,94 x:465,546,58,111 y:466,715,76,108 z:478,870,58,126' },
  draconico: { size: [736, 770], dark: false, mark: 'f8e4ece6e8e6e7f9fef9f8f8f8f8f9fedcfbebe5e8c7ebcbe7fefdfdfdfcfbe1edfef3f8f4f0feeed5efe4e8dad2e4c7d3e8fefefeedf2e8effeeff8f8ecfeee', boxes: '0:21,231,82,118 1:202,231,28,118 2:336,231,60,118 3:470,231,96,118 4:625,231,102,118 5:12,527,102,112 6:162,527,101,112 7:312,527,103,112 8:467,527,103,112 9:621,527,104,112' },
  demonio: { size: [563, 797], dark: false, mark: '0135352b22282b0208080b13130b0808f5eadaeae3eadff5f5eee7f2ebe7ecf5f5e4e6e2e6e4e7f5f5e4d7d7e2e2def5f5e4e0eeeceae8f5f4f2f0f0f1f1eff4', boxes: 'a:84,247,43,66 b:149,247,43,66 c:220,247,38,66 d:281,247,43,66 e:346,247,44,66 f:418,247,44,66 g:77,383,43,63 h:149,383,42,63 i:210,383,41,63 j:280,383,46,63 k:355,383,42,63 l:426,383,43,63 m:87,513,45,65 n:142,513,43,65 o:206,513,48,65 p:276,513,48,65 q:353,513,43,65 r:415,513,44,65 s:77,643,41,68 t:147,643,42,68 u:218,643,44,68 v:290,643,42,68 x:361,643,39,68 y:429,643,41,68' },
  demonico: { size: [736, 460], dark: false, mark: 'e4e2ebe9d7e6e4dcf9f8faf4f6f5f8fbefe5e9e3ece3ddeff3ebeddff0dee9eeedeeeff2f3f7fcfbeae3dfe7e8fefefefefefefefefefefefefefefefefefefe', boxes: 'a:44,117,35,49 b:118,117,36,49 c:185,117,37,49 d:260,117,33,49 e:332,117,34,49 f:408,117,23,49 g:452,117,41,49 h:527,117,42,49 i:595,117,43,49 j:666,117,30,49 k:38,190,44,62 l:116,190,24,62 m:170,190,35,62 n:252,190,40,62 o:323,190,36,62 p:401,190,34,62 q:449,190,49,62 r:531,190,27,62 s:595,190,45,62 t:667,190,41,62 u:39,287,38,55 v:101,287,44,55 w:163,287,46,55 x:245,287,39,55 y:307,287,35,55 z:372,287,44,55' },
  runas: { size: [735, 490], dark: false, mark: 'f5f7f8f9f9fbf7f5f8fbfdeeeef4eaf1f5f1eaeae7d4e0f2f2ebccd0e2e3dff4f4d9c4e2d2dbcefef7ccb6ddcecbcdfce6deeefefdf9feffd6e4f6fbfbffffff', boxes: '0:609,276,39,71 1:70,276,27,71 2:124,276,27,71 3:178,276,27,71 4:232,276,41,71 5:300,276,37,71 6:364,276,37,71 7:428,276,37,71 8:491,276,37,71 9:554,276,29,71' },
  tengwar: { size: [412, 412], dark: false, mark: 'f2f4f4edf1f2f6f8e6dddee4e1e1e5e8fcfcfdf6fbfdfcfcffe7f0eceee7eeffffeef5efedeff2fff0eff4ecececf1f2f9f0e3e4e1e6eef2fff0ecedebf1fbff', boxes: 'a:10,17,21,72 b:41,17,15,72 c:66,17,9,72 d:86,17,20,72 e:109,17,15,72 f:124,17,25,72 g:159,17,12,72 h:181,17,21,72 i:204,17,5,72 j:218,17,11,72 k:239,17,17,72 l:261,17,20,72 m:288,17,28,72 n:322,17,20,72 o:353,17,12,72 p:372,17,21,72 q:70,149,15,54 r:91,149,20,54 s:121,149,23,54 t:153,149,25,54 u:189,149,13,54 v:212,149,18,54 w:239,149,23,54 x:270,149,19,54 y:299,149,14,54 z:320,149,14,54' },
};
const IMAGE_LABELS = { daedrico: 'Daédrico (Skyrim)', elfico: 'Élfico cursivo', sigilos: 'Sigilos (arte de Justyna Bardoga)', tengwar: 'Élfico Tengwar', demonio: 'Demônio (fonte de J. Pingo Lindstrom)', demonico: 'Demoníaco', draconico: 'Números dracônicos', runas: 'Números rúnicos' };
for (const [key, t] of Object.entries(IMAGE_TEMPLATES)) {
  t.label = IMAGE_LABELS[key];
  t.letters = Object.fromEntries(t.boxes.split(' ').map((p) => { const [c, box] = p.split(':'); return [c, box.split(',').map(Number)]; }));
  t.numbers = Object.keys(t.letters).every((c) => /\d/.test(c));
}
export const templateOf = (key) => UNICODE[key] ?? IMAGE_TEMPLATES[key] ?? null;
export const templateOptions = (numbers) => [...Object.entries(UNICODE), ...Object.entries(IMAGE_TEMPLATES)].filter(([, t]) => !!t.numbers === numbers).map(([k, t]) => [k, t.label]);

export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
// Letra que o alfabeto não tem usa a parecida.
const NEAR = { w: 'v', v: 'u', z: 's', y: 'i', j: 'i', k: 'c', q: 'c', x: 's' };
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
