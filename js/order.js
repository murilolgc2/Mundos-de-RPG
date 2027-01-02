// A ordem das palavras de um idioma. A frase é escrita em português (sujeito, verbo, objeto)
// e quem não fala o idioma vê os sinais na ordem dele.
export const ORDERS = {
  '': 'Como foi escrita (sujeito, verbo, objeto)',
  sov: 'Japonês e tupi antigo: sujeito, objeto, verbo',
  vso: 'Irlandês e galês: verbo, sujeito, objeto',
  vos: 'Malgaxe: verbo, objeto, sujeito',
  ovs: 'Hixkaryana: objeto, verbo, sujeito',
  osv: 'Nadëb: objeto, sujeito, verbo',
};

// Formas dos verbos irregulares mais usados. Ficam de fora as que quase sempre são outra coisa.
const FORMS = `sou és é somos são era eras éramos eram fui foi fomos foram serei será seremos serão seja sejam ser sendo sido
estou está estamos estão estava estávamos estavam estive esteve estivemos estiveram estará estarão esteja estejam estar estando estado
tenho tem temos têm tinha tínhamos tinham tive teve tivemos tiveram terei terá teremos terão tenha tenham ter tendo tido
há havia houve vou vais vai vamos vão ia íamos iam irei irá iremos irão ir indo
venho vem vêm vinha vinham vim veio viemos vieram virá virão venha venham vir vindo
vejo vê vemos veem via viam vi viu vimos viram verá verão veja vejam ver vendo visto
dou dá damos dão dei deu demos deram dar dando dado
faço faz fazemos fazem fazia faziam fiz fez fizemos fizeram fará farão faça façam fazer fazendo feito
digo diz dizemos dizem dizia diziam disse dissemos disseram dirá dirão diga digam dizer dizendo dito
posso pode podemos podem podia podiam pude pôde pudemos puderam poderá poderão possa possam poder
quero quer queremos querem queria queriam quis quisemos quiseram queira queiram querer querendo
sei sabe sabemos sabem sabia sabiam soube soubemos souberam saberá saber sabendo
trago traz trazemos trazem trouxe trouxemos trouxeram traga tragam trazer trazendo trazido
ponho põe põem punha pus pôs puseram pôr pondo posto
leio lê lemos leem lia li leu leram ler lendo lido
saio sai saímos saem saí saiu saíram sair saindo saído
caio cai caem caiu caíram cair caindo caído
durmo dorme dormem dormir dormiu dormindo
sigo segue seguem seguir seguiu seguindo
sinto sente sentem sentir sentiu sentindo
peço pede pedem pedir pediu pedindo
perco perde perdem perder perdeu perdendo perdido
ouço ouve ouvem ouvir ouviu ouvindo ouvido
morro morre morrem morrer morreu morrerá morrendo morto`;
// Verbos regulares comuns num RPG; as conjugações são montadas a partir deles.
const REGULAR = `amar andar atacar ajudar buscar caçar cantar chamar chegar comprar contar cortar dançar deixar derrotar encontrar entrar escutar esperar falar ficar gostar guardar jurar lançar levar lutar matar morar mostrar olhar parar pegar procurar quebrar queimar roubar salvar tocar tomar usar voltar voar
beber comer correr conhecer defender descer escolher escrever esconder entender nascer receber responder romper vencer vender viver
abrir assistir decidir destruir dividir existir fugir partir proibir reunir subir unir proteger`;
const ENDINGS = {
  ar: 'ar o as a amos am ei ou aram ava avas avam ará arão arei aria ariam e em ando ado',
  er: 'er o es e emos em i eu eram ia iam erá erão erei eria eriam a am endo ido',
  ir: 'ir o es e imos em i iu iram ia iam irá irão irei iria iriam a am indo ido',
};
const VERBS = new Set(FORMS.split(/\s+/));
for (const verb of REGULAR.split(/\s+/)) {
  const stem = verb.slice(0, -2);
  for (const end of ENDINGS[verb.slice(-2)]?.split(' ') ?? []) VERBS.add(stem + end);
}
// Nomes e palavras que se parecem com uma forma verbal.
for (const word of ['como', 'para', 'nada', 'casa', 'rio', 'entre', 'levo', 'conta', 'parte', 'uso', 'ou']) VERBS.delete(word);
const ENDS_LIKE_VERB = /(?:ou|aram|eram|iram|ava|avam|ará|arão|erá|erão|irá|irão)$/;
const DETERMINERS = new Set('o a os as um uma uns umas meu minha teu tua seu sua nosso nossa este esta esse essa aquele aquela do da dos das no na nos nas ao à pelo pela de em com sem'.split(' '));
const BEFORE = new Set('não nunca já também me te se lhe nos vos'.split(' '));
const OPENERS = new Set('e mas porque pois quando se que então porém ou'.split(' '));

const marked = (word) => /^\[.+\]$/.test(word);
export const unmark = (text) => String(text).replace(/\[([^[\]]+)\]/g, '$1');

// Onde está o verbo (e o que anda junto dele): [início, fim] ou null.
function verbIn(words) {
  const isVerb = (i) => {
    const low = words[i]?.toLowerCase();
    if (!low) return false;
    if (DETERMINERS.has(words[i - 1]?.toLowerCase())) return false;
    return VERBS.has(low) || (low.length > 3 && ENDS_LIKE_VERB.test(low));
  };
  let start = words.findIndex(marked);
  let end = start + 1;
  if (start < 0) {
    start = words.findIndex((_, i) => isVerb(i));
    if (start < 0) return null;
    end = start + 1;
    while (isVerb(end)) end++;
  }
  while (start > 0 && BEFORE.has(words[start - 1].toLowerCase())) start--;
  return [start, end];
}

function clause(words, order) {
  let head = 0;
  while (head < words.length - 1 && OPENERS.has(words[head].toLowerCase())) head++;
  const rest = words.slice(head);
  const found = verbIn(rest);
  if (!found) return words;
  const part = { s: rest.slice(0, found[0]), v: rest.slice(...found), o: rest.slice(found[1]) };
  return [...words.slice(0, head), ...[...order].flatMap((k) => part[k])];
}

// keep: frases que têm um sinal só e não podem ser separadas.
export function reorder(phrase, order, keep = []) {
  const text = String(phrase);
  if (!order || !ORDERS[order]) return unmark(text);
  const whole = keep.filter((k) => k.includes(' ')).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const atom = new RegExp([String.raw`\*[^*]+\*`, String.raw`\[[^[\]]+\]`, ...whole.sort((a, b) => b.length - a.length).map((k) => `(?<![\\p{L}])${k}(?![\\p{L}])`), String.raw`[^\s.,!?;:…]+`, String.raw`[.,!?;:…]+`].join('|'), 'giu');
  let out = '';
  let words = [];
  const flush = (punct = '') => {
    if (words.length) out += `${out ? ' ' : ''}${clause(words, order).join(' ')}`;
    words = [];
    out += punct;
  };
  for (const [token] of text.matchAll(atom)) {
    if (/^[.,!?;:…]+$/.test(token)) flush(token);
    else words.push(token);
  }
  flush();
  return unmark(out);
}
