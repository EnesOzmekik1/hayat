import test from 'node:test';
import assert from 'node:assert/strict';
import { ornekler } from '../js/recur.js';
import { bosAraliklar, cakisanlar } from '../js/slots.js';
import { haftaGunu, gunEkle, simdi, saatMi } from '../js/date.js';
import { yeniKok, etkinlikHatalari } from '../js/model.js';
import { goc, yaz, sil } from '../js/store.js';
import { ilerleme } from '../js/hedef.js';

const E = (o) => ({ id: o.id || 'e' + Math.random(), deleted: false, kategoriId: 'spor', ...o });

test('tarih yardımcıları', () => {
  assert.equal(haftaGunu('2026-11-30'), 1);
  assert.equal(haftaGunu('2026-12-06'), 7);
  assert.equal(gunEkle('2026-12-31', 1), '2027-01-01');
  assert.equal(gunEkle('2028-02-28', 1), '2028-02-29');
  assert.deepEqual(simdi(new Date('2026-11-30T21:30:00Z')), { tarih: '2026-12-01', dk: 30 });
  assert.ok(saatMi('24:00') && !saatMi('24:30') && !saatMi('7:00'));
});

test('recur: haftalık örnekler, istisna, bitiş, tamamlanan', () => {
  const dans = E({ id: 'd', baslik: 'Dans', tarih: '2026-11-30', baslangic: '19:00', bitis: '21:00',
    tekrar: { tur: 'haftalik', gunler: [2, 4], bitisTarihi: '2026-12-10' },
    istisnalar: { '2026-12-03': { iptal: true }, '2026-12-08': { baslangic: '20:00', bitis: '22:00' } }, tamamlananlar: ['2026-12-01'] });
  const o = ornekler([dans], '2026-11-30', '2026-12-31');
  assert.deepEqual(o.map((x) => x.tarih), ['2026-12-01', '2026-12-08', '2026-12-10']);
  assert.equal(o[0].yapildi, true);
  assert.equal(o[1].baslangic, '20:00');
  assert.equal(o[1].kaydirildi, true);
});

test('recur: tekrar başlangıçtan önce örnek üretmez; silinen ve aralık dışı hariç', () => {
  const a = E({ baslik: 'A', tarih: '2026-12-02', baslangic: '10:00', bitis: '11:00', tekrar: { tur: 'haftalik', gunler: [1, 3] } });
  const b = E({ baslik: 'B', tarih: '2026-12-01', baslangic: '10:00', bitis: '11:00', deleted: true });
  const c = E({ baslik: 'C', tarih: '2027-01-01', baslangic: '10:00', bitis: '11:00' });
  assert.deepEqual(ornekler([a, b, c], '2026-11-30', '2026-12-08').map((x) => x.tarih), ['2026-12-02', '2026-12-07']);
});

test('slots: boş aralıklar, uç uca değme, tüm gün', () => {
  const gun = ornekler([
    E({ tarih: '2026-12-01', baslangic: '09:00', bitis: '12:00', baslik: 'Ders' }),
    E({ tarih: '2026-12-01', baslangic: '12:00', bitis: '12:20', baslik: 'Kısa' }),
    E({ tarih: '2026-12-01', baslangic: '19:00', bitis: '21:00', baslik: 'Dans' }),
    E({ tarih: '2026-12-01', tumGun: true, baslik: 'Tatil' }),
  ], '2026-12-01', '2026-12-01');
  assert.deepEqual(bosAraliklar(gun), [
    { bas: '07:00', bit: '09:00', sureDk: 120 }, { bas: '12:20', bit: '19:00', sureDk: 400 }, { bas: '21:00', bit: '24:00', sureDk: 180 }]);
  assert.equal(cakisanlar(gun, '2026-12-01', '21:00', '22:00').length, 0);
  assert.equal(cakisanlar(gun, '2026-12-01', '18:00', '19:00').length, 0);
  assert.equal(cakisanlar(gun, '2026-12-01', '18:30', '19:30')[0].baslik, 'Dans');
  assert.deepEqual(bosAraliklar([], '07:00', '24:00', 30), [{ bas: '07:00', bit: '24:00', sureDk: 1020 }]);
});

test('model doğrulama', () => {
  assert.deepEqual(etkinlikHatalari({ baslik: 'x', tarih: '2026-12-01', baslangic: '10:00', bitis: '11:00' }), []);
  assert.ok(etkinlikHatalari({ baslik: 'x', tarih: '2026-12-01', baslangic: '22:00', bitis: '01:00' }).length);
  assert.ok(etkinlikHatalari({ baslik: '', tarih: '2026-02-30', tumGun: true }).length === 2);
});

test('store: yaz/sil/göç', () => {
  const db = yeniKok();
  const e = yaz(db, 'etkinlikler', { baslik: 'X', tarih: '2026-12-01', tumGun: true });
  assert.ok(e.id && e.createdAt && e.deleted === false);
  sil(db, 'etkinlikler', e.id);
  assert.equal(db.etkinlikler.length, 1);
  assert.equal(db.etkinlikler[0].deleted, true);
  const g = goc({ app: 'hayat', v: 1, etkinlikler: [e], ayarlar: { workerUrl: 'x', gunBasi: '08:00', updatedAt: '2026-12-01' } });
  assert.equal(g.kategoriler.length, 6);
  assert.equal(g.ayarlar.workerUrl, 'x');
  assert.equal(g.ayarlar.gunBasi, '08:00');
  // Dokunulmamış eski ayarlar yeni varsayılanları alır
  const eski = goc({ app: 'hayat', v: 1, ayarlar: { gunBasi: '07:00', workerUrl: '', updatedAt: '2026-01-01T00:00:00.000Z' } });
  assert.equal(eski.ayarlar.gunBasi, '00:00');
  assert.match(eski.ayarlar.workerUrl, /workers\.dev/);
  assert.throws(() => goc({ app: 'finans', v: 2 }));
  assert.throws(() => goc({ app: 'hayat', v: 99 }));
});

test('hedef: sayı türü yapılan örnekleri sayar', () => {
  const spor = E({ tarih: '2026-12-01', baslangic: '07:00', bitis: '08:00', tekrar: { tur: 'haftalik', gunler: [2, 4] }, tamamlananlar: ['2026-12-01', '2026-12-03', '2027-01-05'] });
  const p = ilerleme({ tur: 'sayi', ay: '2026-12', kategoriId: 'spor', hedefSayi: 16, elleSayi: 1 }, [spor]);
  assert.deepEqual({ sayi: p.sayi, bitti: p.bitti }, { sayi: 3, bitti: false });
});
