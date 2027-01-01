// Separa o texto comum (letras e números que já conhecemos) dos símbolos, e usa o texto como legenda.
const SIZE = 16;

// O desenho de uma caixa numa grade fixa, sem perder a proporção.
export function shape(mask, width, [x0, y0, x1, y1]) {
  const grid = new Float32Array(SIZE * SIZE);
  const side = Math.max(x1 - x0, y1 - y0);
  const [ox, oy] = [(x0 + x1 - side) / 2, (y0 + y1 - side) / 2];
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    let sum = 0;
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
      const x = Math.floor(ox + (i + (a + 0.5) / 4) * side / SIZE);
      const y = Math.floor(oy + (j + (b + 0.5) / 4) * side / SIZE);
      if (x >= x0 && x < x1 && y >= y0 && y < y1) sum += mask[y * width + x];
    }
    grid[j * SIZE + i] = sum / 16;
  }
  // Um leve borrão tolera traços deslocados em um ponto.
  const soft = grid.map((v, k) => {
    const [i, j] = [k % SIZE, Math.floor(k / SIZE)];
    let near = v * 4;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) near += i + dx >= 0 && i + dx < SIZE && j + dy >= 0 && j + dy < SIZE ? grid[(j + dy) * SIZE + i + dx] : 0;
    return near / 8;
  });
  return { grid: soft, aspect: (x1 - x0) / (y1 - y0) };
}
// Qual letra ou número conhecido mais se parece, e quanto (0 a 1).
export function match(found, known) {
  let best = { char: '', score: 0 };
  for (const k of known) {
    let dot = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i < found.grid.length; i++) { dot += found.grid[i] * k.grid[i]; a += found.grid[i] ** 2; b += k.grid[i] ** 2; }
    const score = (dot / Math.sqrt(a * b || 1)) * (1 - Math.min(0.3, Math.abs(Math.log(found.aspect / k.aspect)) * 0.25));
    if (score > best.score) best = { char: k.char, score };
  }
  return best;
}

const height = (b) => b[3] - b[1];
const middle = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
// Onde o símbolo fica em relação à legenda: acima, abaixo, à esquerda ou à direita.
const SIDES = { acima: [1, -1], abaixo: [1, 1], esquerda: [0, -1], direita: [0, 1] };
function neighbour(label, others, [axis, way]) {
  const cross = 1 - axis;
  let best = null;
  for (const o of others) {
    const overlap = Math.min(label.box[cross + 2], o.box[cross + 2]) - Math.max(label.box[cross], o.box[cross]);
    if (overlap <= 0) continue;
    const gap = way > 0 ? o.box[axis] - label.box[axis + 2] : label.box[axis] - o.box[axis + 2];
    if (gap < -2 || gap > height(label.box) * 6) continue;
    if (!best || gap < best.gap) best = { item: o, gap };
  }
  return best;
}
// Legendas numa mesma fileira seguem o alfabeto: a maioria diz qual é a letra das que foram mal lidas.
function inOrder(labels, sequence) {
  // Números aparecem como 0–9 ou como 1–9 e o zero no fim.
  const list = [...sequence];
  const orders = list[0] === '0' ? [list, [...list.slice(1, 10), '0', ...list.slice(10)]] : [list];
  const usual = median(labels.map((l) => height(l.box)));
  for (const axis of [1, 0]) {
    const rows = [];
    for (const l of [...labels].sort((a, b) => middle(a.box)[axis] - middle(b.box)[axis])) {
      const row = rows.at(-1);
      if (row && middle(l.box)[axis] - middle(row.at(-1).box)[axis] < usual * 0.6) row.push(l); else rows.push([l]);
    }
    for (const row of rows.filter((r) => r.length >= 4)) {
      row.sort((a, b) => middle(a.box)[1 - axis] - middle(b.box)[1 - axis]);
      const votes = new Map();
      orders.forEach((order, n) => row.forEach((l, i) => {
        const at = order.indexOf(l.read);
        if (at >= 0) votes.set(`${n}|${at - i}`, (votes.get(`${n}|${at - i}`) ?? 0) + 1);
      }));
      const [key, count] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
      if (count < Math.max(3, row.length * 0.5)) continue;
      const [order, start] = [orders[Number(key.split('|')[0])], Number(key.split('|')[1])];
      // Letra bem lida, única e em ordem fica como está: há tabelas que pulam letras.
      const sure = (l, i) => {
        const at = order.indexOf(l.read);
        const before = i ? order.indexOf(row[i - 1].char) : -1;
        return l.item.score >= 0.8 && at > before && Math.abs(at - (start + i)) <= 2 && row.filter((o) => o.read === l.read).length === 1;
      };
      row.forEach((l, i) => { if (!sure(l, i) && order[start + i]) l.char = order[start + i]; });
    }
  }
}

// “10”, “100”… chegam como algarismos soltos: um 1 seguido de zeros bem juntos é um número só.
function joinTens(items) {
  const used = new Set();
  const out = [];
  for (const one of [...items].sort((a, b) => a.box[0] - b.box[0])) {
    if (used.has(one)) continue;
    let whole = one;
    if (one.char === '1' && one.score >= 0.6) {
      const tall = height(one.box);
      for (;;) {
        const next = items.find((o) => !used.has(o) && o !== one && o.char.toLowerCase().replace('o', '0') === '0' && o.score >= 0.6
          && Math.abs(height(o.box) - tall) < tall * 0.25 && Math.abs(middle(o.box)[1] - middle(whole.box)[1]) < tall * 0.3
          && o.box[0] - whole.box[2] >= -2 && o.box[0] - whole.box[2] < tall * 0.35);
        if (!next || whole.char.length > 4) break;
        used.add(next);
        const [a, b] = [whole.box, next.box];
        whole = { box: [a[0], Math.min(a[1], b[1]), b[2], Math.max(a[3], b[3])], char: `${whole.char}0`, score: Math.min(whole.score, next.score) };
      }
    }
    out.push(whole);
  }
  return out;
}

// items: manchas soltas [{ box, char, score }]; merge junta as que sobram em sinais inteiros. Devolve { symbols: [{ box, char }], rest } ou null se não houver legenda.
export function byLabels(found, sequence, merge = (boxes) => boxes) {
  const items = sequence.includes('10') ? joinTens(found) : found;
  // Letras minúsculas variam muito de altura; números, quase nada. Tenta os dois e fica com o que acha mais.
  const tries = [[0.85, 1.18], [0.7, 1.45]].map((window) => attempt(items, sequence, merge, window)).filter(Boolean);
  const count = (r) => new Set(r.symbols.map((s) => s.char)).size;
  return tries.sort((a, b) => count(b) - count(a))[0] ?? null;
}
function attempt(items, sequence, merge, [low, high]) {
  const readable = items.filter((i) => sequence.includes(i.char.toLowerCase()) && i.score >= 0.8);
  // Legendas têm a mesma letra de imprensa: ficam todas perto de uma mesma altura.
  let group = [];
  let variety = 0;
  for (const one of readable) {
    const h = height(one.box);
    const same = readable.filter((i) => height(i.box) >= h * low && height(i.box) <= h * high);
    const distinct = new Set(same.map((i) => i.char.toLowerCase())).size;
    // No empate, vale a letra menor: legenda costuma ser menor que o símbolo.
    if (distinct > variety || (distinct === variety && h < height(group[0].box))) { group = same; variety = distinct; }
  }
  // Nos números bastam os algarismos: 10, 100 e os outros são um extra.
  if (variety < [...sequence].filter((c) => c.length === 1).length * 0.5) return null;
  const usual = median(group.map((i) => height(i.box)));
  const rows = group.map((i) => middle(i.box)[1]);
  const labels = items.filter((i) => group.includes(i) || (i.score >= 0.6 && height(i.box) >= usual * low && height(i.box) <= usual * high
    && rows.some((y) => Math.abs(y - middle(i.box)[1]) < usual * 0.35)))
    .map((i) => ({ item: i, box: i.box, read: i.char.toLowerCase(), char: i.char.toLowerCase() }));
  inOrder(labels, sequence);
  const used = new Set(labels.map((l) => l.item));
  const others = merge(items.filter((i) => !used.has(i)).map((i) => i.box)).filter((b) => Math.max(height(b), b[2] - b[0]) >= usual * 0.6).map((box) => ({ box }));
  let best = null;
  for (const [name, side] of Object.entries(SIDES)) {
    const pairs = labels.map((l) => ({ label: l, near: neighbour(l, others, side) })).filter((p) => p.near);
    if (!pairs.length) continue;
    const gaps = pairs.map((p) => p.near.gap);
    const typical = median(gaps);
    const spread = median(gaps.map((g) => Math.abs(g - typical)));
    const unique = new Set(pairs.map((p) => p.near.item)).size;
    // O lado certo acha um símbolo para quase toda legenda, maior que ela e sempre à mesma distância.
    const bigger = pairs.filter((p) => height(p.near.item.box) >= usual * 1.15).length;
    const score = unique * 3 + bigger - (spread + typical * 0.3) / usual * 3;
    if (!best || score > best.score) best = { name, score, pairs };
  }
  if (!best) return null;
  const taken = new Map();
  for (const { label, near } of best.pairs) {
    const old = taken.get(near.item);
    if (!old || near.gap < old.gap) taken.set(near.item, { char: label.char, gap: near.gap });
  }
  const symbols = [...taken].map(([item, { char }]) => ({ box: item.box, char })).sort((a, b) => sequence.indexOf(a.char) - sequence.indexOf(b.char));
  return { side: best.name, symbols, rest: others.filter((o) => !taken.has(o)) };
}

// Legendas de uma ou mais letras (“ka”, “shi”): junta as vizinhas e liga cada uma ao símbolo mais perto.
export function byCaptions(items, merge = (boxes) => boxes) {
  const readable = items.filter((i) => /^[a-z]$/i.test(i.char) && i.score >= 0.75);
  if (readable.length < 2) return null;
  const usual = median(readable.map((i) => height(i.box)));
  // O pingo do “i” e do “j” é uma mancha à parte: sem ele, o “i” seria lido como “l”.
  const dots = new Set();
  const letters = readable.filter((i) => height(i.box) >= usual * 0.5 && height(i.box) <= usual * 1.6).map((one) => {
    const dot = items.find((d) => d !== one && height(d.box) < usual * 0.35 && d.box[2] - d.box[0] < usual * 0.35
      && d.box[0] < one.box[2] + 2 && d.box[2] > one.box[0] - 2 && d.box[3] <= one.box[1] && one.box[1] - d.box[3] < usual * 0.4);
    if (!dot || !'ijl1'.includes(one.char.toLowerCase())) return one;
    dots.add(dot);
    return { ...one, was: one, char: one.char.toLowerCase() === 'j' ? 'j' : 'i', box: [one.box[0], dot.box[1], one.box[2], one.box[3]] };
  });
  const words = [];
  for (const one of [...letters].sort((a, b) => a.box[0] - b.box[0])) {
    const word = words.find((w) => Math.abs(middle(w.box)[1] - middle(one.box)[1]) < usual * 0.5 && one.box[0] - w.box[2] >= -2 && one.box[0] - w.box[2] < usual * 0.45);
    if (!word) { words.push({ box: one.box, text: one.char.toLowerCase() }); continue; }
    word.text += one.char.toLowerCase();
    word.box = [word.box[0], Math.min(word.box[1], one.box[1]), one.box[2], Math.max(word.box[3], one.box[3])];
  }
  const used = new Set([...letters.map((l) => l.was ?? l), ...dots]);
  const others = merge(items.filter((i) => !used.has(i)).map((i) => i.box)).filter((b) => Math.max(height(b), b[2] - b[0]) >= usual * 1.15).map((box) => ({ box }));
  let best = null;
  for (const [name, side] of Object.entries(SIDES)) {
    const pairs = words.map((w) => ({ word: w, near: neighbour(w, others, side) })).filter((p) => p.near);
    if (!pairs.length) continue;
    const gaps = pairs.map((p) => p.near.gap);
    const typical = median(gaps);
    const spread = median(gaps.map((g) => Math.abs(g - typical)));
    const score = new Set(pairs.map((p) => p.near.item)).size * 3 - (spread + typical * 0.3) / usual * 3;
    if (!best || score > best.score) best = { name, score, pairs };
  }
  if (!best) return null;
  const taken = new Map();
  for (const { word, near } of best.pairs) {
    const old = taken.get(near.item);
    if (!old || near.gap < old.gap) taken.set(near.item, { char: word.text, gap: near.gap, at: word.box });
  }
  const symbols = [...taken].map(([item, { char, at }]) => ({ box: item.box, char, at }))
    .sort((a, b) => (Math.abs(a.at[1] - b.at[1]) < usual ? a.at[0] - b.at[0] : a.at[1] - b.at[1])).map(({ box, char }) => ({ box, char }));
  return { side: best.name, symbols, rest: others.filter((o) => !taken.has(o)) };
}
