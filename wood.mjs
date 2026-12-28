// Bake grain into one small asset so no filters run during gameplay.
import sharp from "sharp";
let seed = 347;
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
}
const n = 384;
const field = Array.from({ length: n * n }, noise);
function grain(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y);
  const at = (a, b) => field[((b + n) % n) * n + ((a + n) % n)];
  const mix = (a, b, k) => a + (b - a) * k;
  return mix(
    mix(at(i, j), at(i + 1, j), x - i),
    mix(at(i, j + 1), at(i + 1, j + 1), x - i),
    y - j,
  );
}
const pixels = Buffer.alloc(n * n * 3);
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const h =
      y + x * 0.025 + 4 * grain(x / 180, y / 75) + grain(x / 80, y / 20);
    const v =
      grain(x / 160, h / 16) * 10 +
      grain(x / 60, h / 3) * 10 +
      grain(x / 21, h / 1.5) * 11 +
      noise() * 13 +
      grain(x / 3, h / 2) * 7;
    const tone = v + 10 - (24 * y) / n;
    const rgb = [244 + tone * 0.65, 206 + tone, 149 + tone * 1.25];
    rgb.forEach(
      (c, i) => (pixels[(y * n + x) * 3 + i] = Math.max(0, Math.min(255, c))),
    );
  }
await sharp(pixels, { raw: { width: n, height: n, channels: 3 } })
  .webp({ quality: 92 })
  .toFile("docs/maple.webp");
