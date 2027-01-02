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
export function pieces(word, unions, whole = new Map()) {
  const keys = [...unions].sort((a, b) => b.length - a.length);
  const number = /\d{1,3}(?:\.\d{3})+(?!\d)|\d+/y;
  const out = [];
  for (let i = 0; i < word.length;) {
    number.lastIndex = i;
    const union = () => { const k = keys.find((key) => word.slice(i, i + key.length).toLowerCase() === key); return k && word.slice(i, i + k.length); };
    // As palavras inteiras (e frases) só valem quando não há letra grudada antes nem depois.
    const alone = () => {
      if (/\p{L}/u.test(word[i - 1] ?? '')) return undefined;
      let best;
      for (const key of whole.keys()) if (key.length > (best?.length ?? 0) && word.slice(i, i + key.length).toLowerCase() === key && !/\p{L}/u.test(word[i + key.length] ?? '')) best = word.slice(i, i + key.length);
      return best;
    };
    const joined = [union(), alone()].filter(Boolean).sort((a, b) => b.length - a.length)[0];
    const found = number.exec(word)?.[0] ?? joined ?? String.fromCodePoint(word.codePointAt(i));
    out.push(found);
    i += found.length;
  }
  return out;
}
// As palavras e frases inteiras que levam a um sinal do conjunto: { palavra → sinal }.
export function aliasesOf(words, atlas) {
  const out = new Map((atlas?.inteiras ?? []).filter((k) => k in atlas.at).map((k) => [k, k]));
  for (const [key, list] of Object.entries(words ?? {})) {
    if (atlas && key in atlas.at) for (const word of list) out.set(word.trim().replace(/\s+/g, ' ').toLowerCase(), key);
  }
  return out;
}
// A cor com que quem fala o idioma vê as frases dele.
export const colorOf = (value) => (/^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#7a4fbf');
export const PUNCTUATION = ['.', ',', '!', '?', ';', ':', '-', '(', ')', '"', "'"];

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
  hiraganaJuntos: { size: [391, 671], dark: false, mark: 'c9d1c7ccd1c4cbd0c7d0c5cbcfc9c8cfc4cfcdc7cfd0c5cec5cfd6c5ced6c8ccc3cfd6c4cdd6c6cbc3cfd6c3ced6c6cbc4cfd6c5ccd6c8cac1ced6c2cdd6c5c9', syllabary: true, boxes: 'ga:19,8,24,24 gi:99,8,21,24 gu:174,8,18,24 ge:247,8,22,24 go:321,8,21,24 za:21,50,23,25 ji:104,50,15,25 zu:172,50,23,25 ze:247,50,24,25 zo:321,50,23,25 da:19,92,22,24 di:92,92,24,24 du:162,92,23,24 de:246,92,22,24 do:322,92,20,24 ba:20,134,23,24 bi:96,134,24,24 bu:170,134,24,24 be:246,134,23,24 bo:321,134,23,24 pa:20,175,23,25 pi:96,175,25,25 pu:170,175,24,25 pe:246,175,23,25 po:321,175,23,25 kya:8,219,39,23 kyu:160,219,38,23 kyo:311,219,36,23 sha:9,262,37,22 shu:161,262,36,22 sho:312,262,34,22 cha:4,304,43,22 chu:156,304,42,22 cho:307,304,40,22 nya:6,347,42,21 nyu:158,347,41,21 nyo:309,347,39,21 hya:4,390,44,20 hyu:156,390,43,20 hyo:307,390,41,20 mya:4,431,43,21 myu:156,431,42,21 myo:307,431,40,21 rya:10,472,38,22 ryu:162,472,37,22 ryo:313,472,35,22 gya:7,513,41,23 gyu:159,513,40,23 gyo:310,513,38,23 ja:14,556,38,22 ju:166,556,37,22 jo:317,556,35,22 bya:4,598,45,22 byu:156,598,44,22 byo:307,598,42,22 pya:4,640,45,22 pyu:156,640,44,22 pyo:307,640,42,22' },
  kanjiN5: { size: [736, 1104], dark: false, mark: 'dbe0d8cdcccfd6d6ecead7dee0d9e0dee2e4dbdfe7dadbe1e4e3d8e4e3dfdadbe0e1dce5e4dbdbe2e1e4d5dee0dad8dde1e1d7e0e3d7dadfdededadcdfdfdfde', syllabary: true, words: true, also: { antes: ['em frente'], depois: ['atrás'], círculo: ['iên'], entre: ['espaço'], quê: ['o que'], meiodia: ['meio-dia'], ficardepé: ['ficar de pé'], todo: ['toda'] }, boxes: '1:33,181,30,30 2:109,181,29,30 3:181,181,29,30 4:251,181,28,30 5:321,181,30,30 6:392,181,29,30 7:462,181,29,30 8:531,181,32,30 9:604,181,30,30 10:674,181,30,30 100:35,266,30,30 1000:111,266,29,30 10000:182,266,29,30 dia:256,266,22,30 mês:324,266,24,30 fogo:395,266,28,30 água:464,266,30,30 árvore:535,266,29,30 ouro:605,266,31,30 terra:675,266,30,30 livro:34,351,32,34 palavra:110,351,32,34 pessoa:182,351,30,34 mulher:252,351,31,34 homem:324,351,28,34 criança:395,351,31,34 amigo:466,351,30,34 país:538,351,28,34 estudo:607,351,30,34 escola:674,351,33,34 pequeno:35,440,30,31 grande:111,440,29,31 pouco:183,440,30,31 muito:255,440,27,31 hora:326,440,29,31 minuto:396,440,30,31 ano:467,440,29,31 nome:538,440,26,31 antes:607,440,30,31 depois:676,440,30,31 montanha:36,526,27,31 rio:111,526,27,31 flor:183,526,30,31 peixe:255,526,29,31 acima:326,526,29,31 dentro:398,526,27,31 abaixo:467,526,29,31 esquerda:538,526,29,31 direita:609,526,29,31 fora:677,526,31,31 chuva:35,609,30,31 eletricidade:112,609,30,31 céu:185,609,29,31 loja:255,609,28,31 mão:326,609,29,31 antigo:397,609,29,31 novo:467,609,30,31 comprar:540,609,26,31 vida:609,609,29,31 meiodia:677,609,29,31 boca:38,691,24,30 entrar:113,691,29,30 sair:187,691,26,30 longo:256,691,28,30 alto:328,691,27,30 círculo:399,691,26,30 norte:468,691,29,30 sul:539,691,28,30 leste:609,691,29,30 oeste:677,691,29,30 comer:35,771,30,30 beber:114,771,30,30 estação:186,771,30,30 olho:261,771,20,30 ver:328,771,28,30 orelha:398,771,28,30 ouvir:469,771,27,30 pé:539,771,28,30 ir:609,771,29,30 vir:678,771,28,30 empresa:35,848,29,29 descansar:113,848,30,29 carro:187,848,28,29 rua:257,848,29,29 ar:328,848,27,29 falar:397,848,29,29 conversar:467,848,30,29 ler:538,848,30,29 escrever:610,848,27,29 ficardepé:678,848,28,29 mãe:36,926,30,29 pai:115,926,28,29 todo:186,926,29,29 sentimento:257,926,29,29 branco:330,926,23,29 quê:396,926,30,29 semana:467,926,30,29 entre:540,926,27,29 metade:609,926,29,29 agora:677,926,29,29' },
  hiragana: { size: [736, 1104], dark: false, mark: 'bcc2c7c2c2cacfbbd1cce5e2dfe4e4d0d2d7dfdde0d9dfcbd2d5dcdbe0d8dacbd3d3dee0e4ddd8ccd1d9e9dde5e7dcccd1d9f0ecece1e1cda5b0a9a7a8a7aba5', syllabary: true, boxes: 'a:92,224,36,38 i:220,224,36,38 u:348,224,30,38 e:474,224,34,38 o:599,224,38,38 ka:89,295,40,38 ki:219,295,31,38 ku:347,295,25,38 ke:470,295,36,38 ko:599,295,30,38 sa:93,361,31,39 shi:224,361,30,39 su:347,361,37,39 se:472,361,39,39 so:600,361,34,39 ta:92,431,35,37 chi:219,431,33,37 tsu:344,431,37,37 te:471,431,35,37 to:602,431,29,37 na:91,499,36,38 ni:222,499,35,38 nu:337,499,40,38 ne:464,499,40,38 no:592,499,37,38 ha:94,569,38,36 hi:221,569,37,36 fu:344,569,40,36 he:466,569,40,36 ho:595,569,37,36 ma:93,640,30,38 mi:214,640,39,38 mu:343,640,37,38 me:469,640,37,38 mo:597,640,34,38 ya:87,705,38,39 yu:347,705,35,39 yo:594,705,33,39 ra:90,772,31,38 ri:219,772,26,38 ru:332,772,33,38 re:459,772,40,38 ro:589,772,33,38 wa:88,845,39,38 wo:597,845,35,38 n:91,911,38,37' },
  katakana: { size: [736, 1104], dark: false, mark: 'c6d8cac2c0cbc4c4d8e4e9e7e7e4d4d2d5d5dddaddd8ddd1d6d5dcdedcd7ded1d6d6dfdee2ded6d1d6d9eae5dfeadcd2d5dae3e5eaefe2d3a8b3aba9ababaea8', syllabary: true, boxes: 'a:89,213,37,39 i:216,213,36,39 u:348,213,35,39 e:476,213,38,39 o:605,213,37,39 ka:86,285,35,39 ki:216,285,35,39 ku:344,285,36,39 ke:472,285,38,39 ko:605,285,32,39 sa:85,354,39,38 shi:214,354,37,38 su:341,354,37,38 se:468,354,37,38 so:597,354,35,38 ta:88,426,36,40 chi:217,426,38,40 tsu:347,426,37,40 te:477,426,37,40 to:616,426,25,40 na:88,494,37,39 ni:220,494,36,39 nu:351,494,33,39 ne:479,494,39,39 no:611,494,32,39 ha:89,565,39,38 hi:224,565,30,38 fu:340,565,33,38 he:470,565,40,38 ho:604,565,39,38 ma:85,639,38,37 mi:217,639,30,37 mu:343,639,39,37 me:474,639,36,37 mo:604,639,36,37 ya:83,704,39,39 yu:346,704,39,39 yo:602,704,31,39 ra:92,776,34,37 ri:224,776,27,37 ru:348,776,41,37 re:487,776,32,37 ro:614,776,34,37 wa:87,850,34,35 wo:606,850,34,35 n:89,917,36,35' },
  kanjiBasico: { size: [728, 1048], dark: false, mark: 'afb6a6a8aaabb4adcdded4d8dfd6d9d0c8d0d0d0d5c6d0c1c8dccadad6d2d3c3c6d3d0d8d8ced6c8c5d1c3d3d0c1d5bfc5d7c8d6d5c9d2c8afbfb1b5b6afb9b4', syllabary: true, words: true, boxes: '1:39,104,37,37 2:107,104,36,37 3:176,104,35,37 4:244,104,34,37 5:311,104,36,37 6:379,104,36,37 7:447,104,36,37 8:514,104,37,37 9:583,104,36,37 10:650,104,37,37 100:40,190,36,37 1000:108,190,37,37 10000:177,190,36,37 sol:250,190,28,37 lua:314,190,32,37 fogo:383,190,36,37 água:451,190,37,37 árvore:520,190,37,37 ouro:588,190,37,37 terra:657,190,37,37 livro:39,279,37,38 idioma:107,279,38,38 pessoa:176,279,37,38 mulher:244,279,36,38 homem:312,279,34,38 criança:380,279,37,38 amigo:448,279,36,38 país:518,279,34,38 estudo:585,279,36,38 escola:652,279,37,38 pequeno:36,372,38,38 grande:106,372,35,38 pouco:174,372,36,38 muito:244,372,34,38 hora:312,372,36,38 minuto:380,372,36,38 ano:448,372,37,38 nome:517,372,32,38 frente:586,372,36,38 atrás:653,372,38,38 montanha:40,461,33,38 rio:106,461,35,38 flor:175,461,37,38 peixe:243,461,38,38 acima:312,461,37,38 dentro:383,461,33,38 abaixo:441,461,35,38 esquerda:518,461,37,38 direita:586,461,37,38 fora:655,461,37,38 chuva:37,552,37,37 eletricidade:107,552,36,37 céu:175,552,37,37 loja:243,552,37,37 mão:312,552,37,37 velho:381,552,36,37 novo:449,552,37,37 comprar:519,552,35,37 vida:587,552,36,37 meiodia:656,552,36,37 boca:40,643,32,38 entrar:106,643,37,38 sair:176,643,33,38 longo:242,643,37,38 alto:311,643,35,38 círculo:380,643,34,38 norte:446,643,38,38 sul:515,643,36,38 leste:583,643,36,38 oeste:651,643,36,38 comer:38,727,37,37 beber:106,727,37,37 estação:174,727,37,37 olho:246,727,29,37 ver:311,727,36,37 orelha:379,727,36,37 ouvir:448,727,34,37 pé:515,727,37,37 ir:583,727,37,37 vir:651,727,37,37 empresa:37,815,38,38 descansar:106,815,38,38 veículo:175,815,37,38 estrada:244,815,37,38 ar:313,815,35,38 palavra:381,815,37,38 falar:449,815,38,38 ler:518,815,37,38 escrever:587,815,36,38 ficar:655,815,37,38 mãe:39,903,36,38 pai:107,903,37,38 cada:175,903,37,38 sentimento:243,903,37,38 branco:315,903,30,38 quê:379,903,37,38 semana:447,903,37,38 entre:517,903,34,38 metade:583,903,37,38 agora:651,903,37,38' },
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
