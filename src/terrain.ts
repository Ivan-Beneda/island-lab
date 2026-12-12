export type Config = {
  seed: number;
  size: number;
  shape: number;
  rough: number;
  sea: number;
  erosion: number;
  climate: number;
};
export const defaults: Config = {
  seed: 427,
  size: 129,
  shape: 0,
  rough: 61,
  sea: 36,
  erosion: 6,
  climate: 0,
};
export function config(value: unknown): Config {
  if (!value || typeof value !== 'object') throw Error('format');
  const v = value as Config;
  const range = (n: number, min: number, max: number) =>
    Number.isInteger(n) && n >= min && n <= max;
  if (
    !range(v.seed, 0, 999999) ||
    ![65, 129, 257].includes(v.size) ||
    !range(v.shape, 0, 2) ||
    !range(v.rough, 0, 100) ||
    !range(v.sea, 18, 70) ||
    !range(v.erosion, 0, 48) ||
    !range(v.climate, 0, 2)
  )
    throw Error('range');
  return {
    seed: v.seed,
    size: v.size,
    shape: v.shape,
    rough: v.rough,
    sea: v.sea,
    erosion: v.erosion,
    climate: v.climate,
  };
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function hash(x: number, z: number, seed: number) {
  let v = Math.imul(x, 0x69772d31) ^ Math.imul(z, 0x1b873593) ^ Math.imul(seed, 0x165667b1);
  v = Math.imul(v ^ (v >>> 15), 0x85ebca6b);
  v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, z: number, seed: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    fx = x - i,
    fz = z - j;
  const m = fx * fx * (3 - 2 * fx),
    n = fz * fz * (3 - 2 * fz);
  const l = hash(i, j, seed) * (1 - m) + hash(i + 1, j, seed) * m;
  const r = hash(i, j + 1, seed) * (1 - m) + hash(i + 1, j + 1, seed) * m;
  return (l * (1 - n) + r * n) * 2 - 1;
}
export function terrain(options: Config) {
  const { seed, size: n, shape, rough, erosion } = config(options);
  const values = new Float64Array(n * n);
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const u = (x / (n - 1)) * 2 - 1,
        v = (z / (n - 1)) * 2 - 1;
      const a = u + 0.14 * noise(u * 2, v * 2, seed + 7),
        b = v + 0.14 * noise(u * 2, v * 2, seed + 3);
      const dist = Math.hypot(a * 0.94, b * 1.03);
      const fall = clamp((1 - Math.max(Math.abs(u), Math.abs(v))) * 6);
      let f = 1.98,
        amplitude = 0.25,
        sum = 0;
      for (let i = 0; i < 6; i++) {
        const h = noise(a * f, b * f, seed + 21 * i);
        sum += amplitude * h;
        amplitude *= 0.34 + rough * 0.0033;
        f *= 2.02;
      }
      const ridge = (1 - Math.abs(noise(a * 3.2, b * 3.2, seed + 198))) ** 3;
      const hills =
        shape === 0
          ? 0.81 - 0.74 * dist
          : shape === 1
            ? 0.585 - 1.6 * Math.abs(dist - 0.56)
            : 0.46 - 0.43 * dist + 0.25 * noise(a * 3.3, b * 3.3, seed + 19);
      const base = hills + sum + ridge * (0.04 + rough * 0.0022);
      values[z * n + x] = clamp(0.05 + fall * (base - 0.05));
    }
  erode(values, n, erosion);
  return values;
}
/** Each edge transports only material above the talus threshold. The flux
 * is antisymmetric and applied simultaneously so interior mass is conserved. */
export function erode(heights: Float64Array, n: number, iterations: number) {
  if (
    heights.length !== n * n ||
    !Number.isInteger(n) ||
    n < 2 ||
    n > 257 ||
    !Number.isInteger(iterations) ||
    iterations < 0 ||
    iterations > 48
  )
    throw Error('dimensions');
  const deltas = new Float64Array(heights.length),
    threshold = 3.1 / (n - 1);
  function send(i: number, j: number) {
    const diff = heights[i] - heights[j],
      move = 0.19 * Math.sign(diff) * Math.max(0, Math.abs(diff) - threshold);
    deltas[i] -= move;
    deltas[j] += move;
  }
  for (let pass = 0; pass < iterations; pass++) {
    deltas.fill(0);
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const i = z * n + x;
        if (x + 1 < n) send(i, i + 1);
        if (z + 1 < n) send(i, i + n);
      }
    for (let i = 0; i < heights.length; i++) heights[i] += deltas[i];
  }
}
export function inspect(values: Float64Array, opts: Config) {
  const n = opts.size;
  if (values.length !== n * n) throw Error('size');
  const sea = opts.sea / 100;
  let area = 0,
    high = 0,
    shore = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v > sea) area++;
    high = Math.max(high, v);
    if (i % n && v > sea !== values[i - 1] > sea) shore++;
    if (i >= n && v > sea !== values[i - n] > sea) shore++;
  }
  return {
    land: (area / values.length) * 100,
    peak: Math.max(0, (high - sea) * 420),
    coast: (shore / (n - 1)) * 1200,
    faces: (n - 1) ** 2 * 2,
  };
}
/** 16-bit unsigned, little endian, rows run north to south. */
export function raw(values: Float64Array) {
  const data = new Uint8Array(values.length * 2),
    view = new DataView(data.buffer);
  for (let i = 0; i < values.length; i++)
    view.setUint16(i * 2, Math.round(clamp(values[i]) * 65535), true);
  return data;
}
export function obj(values: Float64Array, opts: Config) {
  const n = opts.size;
  if (values.length !== n * n) throw Error('size');
  const lines = ['# Island Lab / metres / +Y up / sea at 0', 'o island'];
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++)
      lines.push(
        'v ' +
          ((x / (n - 1)) * 1200 - 600).toFixed(4) +
          ' ' +
          ((values[z * n + x] - opts.sea / 100) * 420).toFixed(4) +
          ' ' +
          ((z / (n - 1)) * 1200 - 600).toFixed(4)
      );
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++)
      lines.push('vt ' + (x / (n - 1)).toFixed(6) + ' ' + (1 - z / (n - 1)).toFixed(6));
  for (let z = 0; z < n - 1; z++)
    for (let x = 0; x < n - 1; x++) {
      const a = 1 + z * n + x,
        b = a + 1,
        c = a + n,
        d = c + 1;
      for (const tri of [
        [a, c, b],
        [b, c, d],
      ])
        lines.push('f ' + tri.map((i) => i + '/' + i).join(' '));
    }
  return lines.join('\n') + '\n';
}
