import test from 'node:test';
import assert from 'node:assert/strict';
import { ayristir } from '../js/parse-tr.js';
import { varsayilanAyarlar } from '../js/model.js';

const bugun = '2026-11-30'; // Pazartesi
const p = (s) => ayristir(s, { bugun, kelimeler: varsayilanAyarlar().anahtarKelimeler });

test("cuma 20:00 Ahmet'le yemek", () => {
  const r = p("cuma 20:00 Ahmet'le yemek");
  assert.equal(r.tur, 'etkinlik'); assert.equal(r.tarih, '2026-12-04'); assert.equal(r.baslangic, '20:00');
  assert.equal(r.bitis, undefined); assert.equal(r.baslik, "Ahmet'le yemek");
});
test("yarın akşam 7'de sinema", () => {
  const r = p("yarın akşam 7'de sinema");
  assert.deepEqual([r.tur, r.tarih, r.baslangic, r.baslik], ['etkinlik', '2026-12-01', '19:00', 'Sinema']);
});
test('bugün 14.30-16 toplantı (ayraçlar)', () => {
  const r = p('bugün 14.30-16 toplantı');
  assert.deepEqual([r.tarih, r.baslangic, r.bitis, r.baslik, r.kategoriId], ['2026-11-30', '14:30', '16:00', 'Toplantı', 'kariyer']);
  assert.deepEqual([p('bugün 14:30 ile 16 toplantı').bitis, p("bugün 14'ten 16'ya toplantı").bitis], ['16:00', '16:00']);
});
test('her salı perşembe 19-21 dans', () => {
  const r = p('her salı perşembe 19-21 dans');
  assert.deepEqual(r.tekrar, { tur: 'haftalik', gunler: [2, 4] });
  assert.deepEqual([r.tur, r.baslangic, r.bitis, r.baslik, r.kategoriId, r.tarih], ['etkinlik', '19:00', '21:00', 'Dans', 'dans', '2026-12-01']);
});
test('3 aralık saat 10 sınav', () => {
  const r = p('3 aralık saat 10 sınav');
  assert.deepEqual([r.tarih, r.baslangic, r.baslik, r.kategoriId], ['2026-12-03', '10:00', 'Sınav', 'akademik']);
});
test('haftaya pazartesi rapor teslim → görev', () => {
  const r = p('haftaya pazartesi rapor teslim');
  assert.deepEqual([r.tur, r.tarih, r.baslik], ['gorev', '2026-12-07', 'Rapor teslim']);
});
test('müsaitlik soruları', () => {
  const a = p('cumartesi boş muyum');
  assert.deepEqual([a.tur, a.tarih], ['soru', '2026-12-05']);
  const b = p('perşembe akşam müsait miyim');
  assert.deepEqual([b.tur, b.tarih, b.pencere.bas, b.pencere.bit], ['soru', '2026-12-03', '18:00', '22:00']);
  assert.equal(p('yarın 15:00 boş muyum?').baslangic, '15:00');
});
test("2 gün sonra 9'da dişçi", () => {
  const r = p("2 gün sonra 9'da dişçi");
  assert.deepEqual([r.tarih, r.baslangic, r.baslik], ['2026-12-02', '09:00', 'Dişçi']);
});
test('ekler, kısaltmalar, büyük harf', () => {
  assert.equal(p("Cuma'ya 18:00 PARTİ").tarih, '2026-12-04');
  assert.equal(p("Cuma'ya 18:00 PARTİ").baslik, 'PARTİ');
  assert.deepEqual(p('salıları 19-21 salsa').tekrar.gunler, [2]);
  assert.equal(p('per 10:00 lab').tarih, '2026-12-03');
  assert.equal(p('İzmir yolculuğu yarın').tarih, '2026-12-01');
  assert.equal(p('salon 18:00').baslik, 'Salon');
  assert.equal(p('salon 18:00').kategoriId, 'spor');
  assert.equal(p('pazarlama toplantısı yarın 10:00').baslik, 'Pazarlama toplantısı');
});
test('saat yok, tarih var → görev; hiçbiri yok → tarihsiz görev', () => {
  assert.deepEqual([p('yarın fatura öde').tur, p('yarın fatura öde').tarih], ['gorev', '2026-12-01']);
  const r = p('kitap oku');
  assert.deepEqual([r.tur, r.tarih], ['gorev', undefined]);
});
test('dilimler, geçmiş tarih gelecek yıla', () => {
  assert.equal(p('öğleden sonra 3te kahve').baslangic, '15:00');
  assert.equal(p('sabah 8:30 koşu').baslangic, '08:30');
  assert.equal(p("öğle 1'de yemek").baslangic, '13:00');
  assert.equal(p('5 ocak sınav').tarih, '2027-01-05');
  assert.equal(p('5/1/2027 sınav').tarih, '2027-01-05');
  assert.equal(p('akşam 7-9 sinema').bitis, '21:00');
});
