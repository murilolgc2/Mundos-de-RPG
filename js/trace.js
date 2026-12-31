// Redesenha um símbolo como contorno liso (caminho SVG) a partir da quantidade de tinta em cada ponto.

// Contornos onde a tinta vale meio (marching squares), com a posição entre os pontos.
export function contours(ink, width, height) {
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : ink[y * width + x]);
  const points = new Map();
  const next = new Map();
  // Cada lado de célula é um nome; o ponto fica onde a tinta passa de meio.
  const edge = (x, y, down) => {
    const key = `${x},${y},${down}`;
    if (!points.has(key)) {
      const [a, b] = [at(x, y), down ? at(x, y + 1) : at(x + 1, y)];
      const t = (0.5 - a) / (b - a);
      points.set(key, down ? [x, y + t] : [x + t, y]);
    }
    return key;
  };
  for (let y = -1; y < height; y++) for (let x = -1; x < width; x++) {
    const c = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)].map((v) => v > 0.5);
    const sides = [() => edge(x, y, 0), () => edge(x + 1, y, 1), () => edge(x, y + 1, 0), () => edge(x, y, 1)];
    // Andando em volta da célula, o contorno entra onde a tinta começa e sai onde ela acaba.
    for (let i = 0; i < 4; i++) {
      if (c[i] || !c[(i + 1) % 4]) continue;
      let j = (i + 1) % 4;
      while (c[(j + 1) % 4]) j = (j + 1) % 4;
      next.set(sides[i](), sides[j]());
    }
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value;
    const loop = [];
    let key = start;
    do {
      loop.push(points.get(key));
      const to = next.get(key);
      next.delete(key);
      key = to;
    } while (key && key !== start);
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

// Tira os pontos que quase não mudam o traço (Ramer–Douglas–Peucker).
function thin(points, slack) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const off = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length;
    if (off > far) { far = off; index = i; }
  }
  if (far <= slack) return [a, b];
  return [...thin(points.slice(0, index + 1), slack).slice(0, -1), ...thin(points.slice(index), slack)];
}
const simplify = (loop, slack) => {
  // O contorno é fechado: parte no ponto mais longe do primeiro e simplifica as duas metades.
  let far = 0;
  loop.forEach((p, i) => { if (Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) > Math.hypot(loop[far][0] - loop[0][0], loop[far][1] - loop[0][1])) far = i; });
  return [...thin(loop.slice(0, far + 1), slack).slice(0, -1), ...thin([...loop.slice(far), loop[0]], slack).slice(0, -1)];
};

// Curvas passam pelo meio dos lados; bicos continuam bicos.
function path(loop, scale) {
  const n = loop.length;
  const show = ([x, y]) => `${Math.round(x * scale)} ${Math.round(y * scale)}`;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sharp = loop.map((p, i) => {
    const [a, b] = [loop[(i + n - 1) % n], loop[(i + 1) % n]];
    const [u, v] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]];
    return (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1) < 0.5;
  });
  let d = `M${show(sharp[0] ? loop[0] : mid(loop[n - 1], loop[0]))}`;
  for (let i = 0; i < n; i++) {
    const [p, b] = [loop[i], loop[(i + 1) % n]];
    d += sharp[i] ? `L${show(p)}L${show(mid(p, b))}` : `Q${show(p)} ${show(mid(p, b))}`;
  }
  return `${d}Z`;
}

// ink: valores de 0 a 1. O desenho sai numa altura de "tall" unidades.
export function trace(ink, width, height, tall = 200) {
  const scale = tall / height;
  const least = Math.max(4, height * height * 0.0004);
  return contours(ink, width, height)
    .filter((loop) => Math.abs(loop.reduce((s, p, i) => s + p[0] * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * p[1], 0)) / 2 > least)
    .map((loop) => simplify(loop, height / 110))
    .filter((loop) => loop.length > 2)
    .map((loop) => path(loop, scale))
    .join('');
}
