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

// Çizim: 24 saatlik "gün halkası". Beyaz zemin, kategori renklerinde dilimler (dans, spor, akademik, kariyer, sosyal),
// aralarında boşluklar (boş saatler), ortada koyu göbek ve saat ibresi. Emoji/gradyan yok.
const BG = [255, 255, 255], INK = [28, 28, 30];
const RENK = [[0, 122, 255], [52, 199, 89], [175, 82, 222], [255, 149, 0], [255, 45, 85], [90, 200, 250]];
const DILIM = RENK.map((c, i) => [i * 4 + 0.25, i * 4 + 3.75, c]); // 6 dilim × 4 saat, aralarda ince boşluk
function color(u, v, s) {
  const m = (1 - s) / 2, x = (u - m) / s - 0.5, y = (v - m) / s - 0.5;
  const r = Math.hypot(x, y);
  // saat: 0 yukarıda, saat yönünde
  const saat = ((Math.atan2(x, -y) / (2 * Math.PI)) * 24 + 24) % 24;
  if (r >= 0.235 && r <= 0.34) {
    for (const [a, b, c] of DILIM) if (saat >= a && saat <= b) return c;
    return BG;
  }
  if (r <= 0.045) return INK;
  // İbre: saat 10 yönüne uzanan kalın çizgi
  const ac = (10 / 24) * 2 * Math.PI, dx = Math.sin(ac), dy = -Math.cos(ac);
  const t = x * dx + y * dy, d = Math.abs(x * dy - y * dx);
  if (t > 0 && t < 0.17 && d < 0.024) return INK;
  return BG;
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
