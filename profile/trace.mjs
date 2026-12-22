import sharp from 'sharp';

export async function tracePortrait(path) {
  const { data, info: { width, height } } = await sharp(path)
    .rotate().resize({ width: 360, height: 360, fit: 'inside' }).ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true });
  const length = width * height;
  const background = new Uint8Array(length);
  const queue = [];
  function enqueue(x, y) {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const index = y * width + x;
    if (background[index]) return;
    const [r, g, b, a] = data.subarray(index * 4, index * 4 + 4);
    if (a > 110 && (Math.min(r, g, b) < 211 || Math.max(r, g, b) - Math.min(r, g, b) > 34)) return;
    background[index] = 1;
    queue.push(index);
  }
  for (let x = 0; x < width; x++) { enqueue(x, 0); enqueue(x, height - 1); }
  for (let y = 0; y < height; y++) { enqueue(0, y); enqueue(width - 1, y); }
  for (let i = 0; i < queue.length; i++) {
    const index = queue[i];
    const x = index % width, y = Math.floor(index / width);
    enqueue(x - 1, y); enqueue(x + 1, y); enqueue(x, y - 1); enqueue(x, y + 1);
  }
  const gray = await sharp(data, { raw: { width, height, channels: 4 } })
    .removeAlpha().greyscale().blur(1.15).raw().toBuffer();
  const subject = background.map(value => 1 - value);
  const dark = subject.map((value, index) => value && gray[index] < 92 ? 1 : 0);
  const lips = subject.map((value, index) => value && data[index * 4] - data[index * 4 + 1] > 76 ? 1 : 0);
  const paths = [subject, dark, lips].flatMap((mask, index) => contours(mask, width, height)
    .filter(points => points.length > (index === 0 ? 35 : 18))
    .sort((a, b) => b.length - a.length).slice(0, [2, 16, 4][index]));
  const scale = 380 / Math.max(width, height);
  const xOffset = (420 - width * scale) / 2;
  const yOffset = (390 - height * scale) / 2;
  const coord = ([x, y]) => `${(x * scale + xOffset).toFixed(1)} ${(y * scale + yOffset).toFixed(1)}`;
  return paths.sort((a, b) => a[0][1] - b[0][1]).map(points => {
    const simplified = simplify(points, 1.8);
    const curves = simplified.slice(1).map((point, i) => {
      const previous = simplified[i];
      return `Q${coord(previous)} ${coord([(previous[0] + point[0]) / 2, (previous[1] + point[1]) / 2])}`;
    });
    return `M${coord(simplified[0])} ${curves.join(' ')} L${coord(simplified.at(-1))}`;
  });
}

function simplify(points, threshold) {
  const first = points[0], last = points.at(-1);
  const dx = last[0] - first[0], dy = last[1] - first[1];
  const denominator = dx * dx + dy * dy;
  let largest = threshold, split = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const offsetX = x - first[0], offsetY = y - first[1];
    const t = denominator ? Math.max(0, Math.min(1, (offsetX * dx + offsetY * dy) / denominator)) : 0;
    const distance = Math.hypot(offsetX - dx * t, offsetY - dy * t);
    if (distance > largest) { largest = distance; split = i; }
  }
  if (!split) return [first, last];
  return [...simplify(points.slice(0, split + 1), threshold).slice(0, -1), ...simplify(points.slice(split), threshold)];
}

function contours(mask, width, height) {
  const adjacency = new Map();
  const add = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    adjacency.get(a).add(b);
  };
  const stride = width * 2;
  const pairs = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[0, 2]], [[0, 1], [2, 3]], [[1, 2]], [[1, 3]], [[0, 1]], [[0, 3]], []];
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      const k = mask[i] + 2 * mask[i + 1] + 4 * mask[i + width + 1] + 8 * mask[i + width];
      const a = y * 2 * stride + x * 2;
      const edges = [a + 1, a + stride + 2, a + stride * 2 + 1, a + stride];
      for (const [from, to] of pairs[k]) { add(edges[from], edges[to]); add(edges[to], edges[from]); }
    }
  }
  const paths = [];
  const starts = [...adjacency.keys()].sort((a,b) => adjacency.get(a).size - adjacency.get(b).size);
  for (const start of starts) {
    while (adjacency.get(start).size) {
      const path = [start];
      let point = start;
      while (adjacency.get(point).size) {
        const next = adjacency.get(point).values().next().value;
        adjacency.get(point).delete(next);
        adjacency.get(next).delete(point);
        path.push(next);
        point = next;
      }
      paths.push(path.map(value => [(value % stride) / 2, Math.floor(value / stride) / 2]));
    }
  }
  return paths;
}
