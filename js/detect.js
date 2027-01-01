// Acha sinais numa imagem de alfabeto ou de números, qualquer que seja. Só contas, sem tela.

// Claro e escuro são separados pelo limiar de Otsu; o traço é o lado com menos pontos.
export function inkOf(rgba, width, height) {
  const gray = new Uint8Array(width * height);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (rgba[i * 4] * 3 + rgba[i * 4 + 1] * 6 + rgba[i * 4 + 2]) / 10;
    hist[gray[i]]++;
  }
  const total = hist.reduce((s, n, v) => s + n * v, 0);
  let best = 0;
  let cut = 127;
  let first = 127;
  let count = 0;
  let sum = 0;
  for (let t = 0; t < 255; t++) {
    count += hist[t];
    sum += hist[t] * t;
    if (!count || count === gray.length) continue;
    const gap = sum / count - (total - sum) / (gray.length - count);
    const score = count * (gray.length - count) * gap * gap;
    // Numa imagem de dois tons muitos limiares empatam: vale o do meio, longe das duas cores.
    if (score > best) { best = score; first = t; cut = t; } else if (score === best) cut = (first + t) >> 1;
  }
  const darkCount = hist.slice(0, cut + 1).reduce((a, b) => a + b, 0);
  const dark = darkCount > gray.length / 2; // fundo escuro
  return { mask: gray.map((v) => ((v > cut) === dark ? 1 : 0)), dark, cut };
}

// Manchas ligadas, como caixas [x0, y0, x1, y1].
export function blobs(mask, width, height) {
  const seen = new Uint8Array(mask.length);
  const out = [];
  const stack = [];
  const smallest = Math.max(4, Math.round(width * height / 80000));
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let [x0, y0, x1, y1, n] = [width, height, 0, 0, 0];
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop();
      const x = at % width;
      const y = (at - x) / width;
      n++;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const [nx, ny] = [x + dx, y + dy];
        const next = ny * width + nx;
        if (nx >= 0 && ny >= 0 && nx < width && ny < height && mask[next] && !seen[next]) { seen[next] = 1; stack.push(next); }
      }
    }
    // Molduras, faixas e sujeira ficam de fora.
    const frame = x1 - x0 > width * 0.4 || y1 - y0 > height * 0.4;
    if (n >= smallest && !frame) out.push([x0, y0, x1, y1]);
  }
  return out;
}

const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const tall = (b) => b[3] - b[1];
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;

// Junta as manchas em linhas, e em cada linha os pedaços de um mesmo sinal.
export function arrange(list) {
  const usual = quantile(list.map(tall), 0.75);
  // Tracinhos soltos (como o de “-A”) não são sinais nem pedaços deles.
  list = list.filter((b) => !(tall(b) <= usual * 0.15 && b[2] - b[0] <= usual * 0.55 && b[2] - b[0] > tall(b) * 2));
  const lines = [];
  for (const b of list.filter((x) => tall(x) >= usual * 0.55).sort((a, b) => a[1] + a[3] - b[1] - b[3])) {
    const line = lines.find((l) => Math.min(l.y1, b[3]) - Math.max(l.y0, b[1]) > 0.5 * Math.min(l.y1 - l.y0, tall(b)));
    if (line) { line.items.push(b); line.y0 = Math.min(line.y0, b[1]); line.y1 = Math.max(line.y1, b[3]); } else lines.push({ y0: b[1], y1: b[3], items: [b] });
  }
  // Pontos e acentos vão para a linha mais próxima.
  const loose = [];
  for (const b of list.filter((x) => tall(x) < usual * 0.55)) {
    const away = (l) => Math.max(l.y0 - b[3], b[1] - l.y1, 0);
    const near = [...lines].sort((a, c) => away(a) - away(c))[0];
    if (near && away(near) < (near.y1 - near.y0) * 0.2) near.items.push(b); else loose.push(b);
  }
  for (const b of loose) {
    const line = lines.find((l) => l.small && Math.min(l.y1, b[3]) > Math.max(l.y0, b[1]));
    if (line) { line.items.push(b); line.y0 = Math.min(line.y0, b[1]); line.y1 = Math.max(line.y1, b[3]); } else lines.push({ y0: b[1], y1: b[3], items: [b], small: true });
  }
  return lines.sort((a, b) => a.y0 - b.y0).map((l) => {
    const sorted = l.items.sort((a, b) => a[0] - b[0]);
    const overlap = (a, b) => Math.min(a[2], b[2]) - b[0];
    const first = [];
    for (const b of sorted) {
      const last = first.at(-1);
      if (last && overlap(last, b) > -2) first[first.length - 1] = union(last, b); else first.push(b);
    }
    // Um vão bem menor que o normal da linha é um pedaço do mesmo sinal.
    const gaps = first.slice(1).map((b, i) => b[0] - first[i][2]);
    const limit = quantile(gaps, 0.75) * 0.4;
    const items = [];
    for (const b of first) {
      const last = items.at(-1);
      if (last && b[0] - last[2] < limit) items[items.length - 1] = union(last, b); else items.push(b);
    }
    return items;
  });
}

// As linhas achadas e quais parecem ser de sinais (e não legenda ou título).
export function detect(rgba, width, height) {
  const { mask, dark, cut } = inkOf(rgba, width, height);
  const lines = arrange(blobs(mask, width, height));
  const heights = lines.map((l) => quantile(l.map(tall), 0.5));
  const usual = quantile(lines.flatMap((l, i) => l.map(() => heights[i])), 0.75);
  return { dark, cut, mask, lines: lines.map((items, i) => ({ items, use: items.length > 1 && heights[i] >= usual * 0.72 && heights[i] <= usual * 1.8 })) };
}

// Distribui o alfabeto (ou os algarismos) pelos sinais, na ordem de leitura.
export function fill(count, sequence) {
  return Array.from({ length: count }, (_, i) => sequence[i] ?? '');
}
// Ao corrigir um sinal, os seguintes continuam a partir dele. Vazio pula este e puxa os outros.
export function retype(letters, index, value, sequence) {
  const old = letters[index];
  const out = letters.slice(0, index);
  out.push(value);
  let next = value ? sequence.indexOf(value) + 1 : sequence.indexOf(old);
  if (next < 0 || (value && !sequence.includes(value))) return [...out, ...letters.slice(index + 1)];
  while (out.length < letters.length) out.push(sequence[next++] ?? '');
  return out;
}
