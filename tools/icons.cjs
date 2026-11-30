/* Uygulama ikonlarını kütüphanesiz üretir (PNG kodlayıcı + 4x4 süper örnekleme).
   Çalıştır: node tools/icons.cjs  → icons/ klasörüne yazar. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');


// CRC32 (PNG parçaları için)
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bit, RGB
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Çizim: düz mavi zemin, beyaz takvim sayfası, üstte kırmızı şerit, içinde kategori renklerinde üç blok.
const BG = [0, 122, 255], W = [255, 255, 255], RED = [255, 59, 48];
const BARS = [[[52, 199, 89], 0.30, 0.62], [[255, 45, 85], 0.44, 0.78], [[175, 82, 222], 0.30, 0.55]];
function rrect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function color(u, v, s) { // u,v ∈ [0,1]; s: içerik ölçeği (maskable için küçük)
  const m = (1 - s) / 2, x = (u - m) / s, y = (v - m) / s;
  if (!rrect(x, y, 0.18, 0.2, 0.82, 0.84, 0.08)) return BG;
  if (y < 0.36) return RED;
  for (const [i, [c, a, b]] of BARS.entries()) {
    const y0 = 0.45 + i * 0.12;
    if (rrect(x, y, a, y0, b, y0 + 0.07, 0.02)) return c;
  }
  return W;
}
function render(size, s) {
  const out = Buffer.alloc(size * size * 3), N = 4;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const acc = [0, 0, 0];
    for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
      const c = color((px + (sx + 0.5) / N) / size, (py + (sy + 0.5) / N) / size, s);
      for (let k = 0; k < 3; k++) acc[k] += c[k];
    }
    for (let k = 0; k < 3; k++) out[(py * size + px) * 3 + k] = Math.round(acc[k] / (N * N));
  }
  return png(size, out);
}
const dir = path.join(__dirname, '..', 'icons');
for (const [name, size, s] of [['apple-touch-icon.png', 180, 1], ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['maskable-512.png', 512, 0.8]])
  fs.writeFileSync(path.join(dir, name), render(size, s));
console.log('ikonlar yazıldı');
