import test from 'node:test';
import assert from 'node:assert/strict';
import { yeniKok } from '../js/model.js';
import { yaz, sil } from '../js/store.js';
import { musaitlik, sabahOzeti, planOner, havaUyarilari } from '../js/secretary.js';
import { birlestir } from '../js/sync.js';
import { icsOlustur, katla } from '../js/ics.js';
import { ayristir } from '../js/parse-tr.js';

const bugun = '2026-11-30';
function ornekDb() {
  const db = yeniKok();
  db.ayarlar.gunBasi = '07:00';
  yaz(db, 'etkinlikler', { baslik: 'Dans', kategoriId: 'dans', tarih: '2026-11-30', baslangic: '19:00', bitis: '21:00', tekrar: { tur: 'haftalik', gunler: [2, 4] } });
  yaz(db, 'etkinlikler', { baslik: 'Ders', kategoriId: 'akademik', tarih: '2026-12-03', baslangic: '09:00', bitis: '17:00' });
  return db;
}

test('müsaitlik: perşembe akşam dolu, öneri verir', () => {
  const db = ornekDb();
  const q = ayristir('perşembe akşam müsait miyim', { bugun });
  const r = musaitlik(db, q, { bugun, simdiDk: 600 });
  assert.equal(r.bos, false);
  assert.match(r.metin, /Doluysun: 19:00–21:00 Dans/);
  assert.equal(r.oneriler.length, 3);
  assert.deepEqual(r.oneriler[0], { tarih: '2026-12-03', bas: '18:00', bit: '19:00' });
});
test('müsaitlik: boş ve saatli', () => {
  const db = ornekDb();
  assert.equal(musaitlik(db, { tarih: '2026-12-05' }, { bugun }).bos, true);
  const r = musaitlik(db, { tarih: '2026-12-01', baslangic: '20:00', bitis: '21:00' }, { bugun });
  assert.equal(r.bos, false);
  assert.deepEqual(r.oneriler.slice(0, 2), [{ tarih: '2026-12-01', bas: '18:00', bit: '19:00' }, { tarih: '2026-12-01', bas: '21:00', bit: '22:00' }]);
  assert.ok(r.oneriler.every((o) => !(o.tarih === '2026-12-01' && o.bas < '21:00' && o.bit > '19:00')));
});
test('sabah özeti ve hava uyarısı', () => {
  const db = ornekDb();
  yaz(db, 'gorevler', { baslik: 'Rapor', tarih: '2026-11-29', bitti: false });
  yaz(db, 'hedefler', { baslik: 'Dans', ay: '2026-11', kategoriId: 'dans', tur: 'sayi', hedefSayi: 16 });
  const s = sabahOzeti(db, { bugun: '2026-12-01', simdiDk: 420 });
  assert.match(s[0], /Bugün 1 etkinlik; ilki 19:00 Dans/);
  assert.match(s.join('\n'), /1 gecikmiş/);
  const h = { saatlik: [{ bas: '2026-12-01T18:00:00+03:00', bit: '2026-12-01T21:00:00+03:00', sicaklik: 1, hadiseMetin: 'Kar yağışlı' }] };
  assert.deepEqual(havaUyarilari([{ baslangic: '19:00', baslik: 'Spor' }], h, '2026-12-01'), ['19:00 Spor: kar bekleniyor.']);
  const h2 = { saatlik: [{ bas: '2026-12-01T18:00:00+03:00', bit: '2026-12-01T21:00:00+03:00', sicaklik: -2, hadiseMetin: 'Açık' }] };
  assert.match(havaUyarilari([{ baslangic: '19:00', baslik: 'Spor' }], h2, '2026-12-01')[0], /don/);
});
test('plan önerisi çakışmasız', () => {
  const db = ornekDb();
  yaz(db, 'gorevler', { baslik: 'Uzun iş', sureDk: 600, bitti: false });
  yaz(db, 'gorevler', { baslik: 'Kısa', sureDk: 60, tarih: '2026-11-28', bitti: false });
  const p = planOner(db, { bugun: '2026-12-01', simdiDk: 18 * 60 + 10 });
  assert.equal(p[0].gorev.baslik, 'Kısa');
  assert.deepEqual([p[0].tarih, p[0].bas], ['2026-12-01', '21:00']);
  assert.deepEqual([p[1].tarih, p[1].bas, p[1].bit], ['2026-12-02', '07:00', '17:00']);
});
test('birleştirme: ekleme, yeni kazanır, silme, idempotent', () => {
  const a = ornekDb();
  const b = structuredClone(a);
  const x = yaz(b, 'gorevler', { baslik: 'Yeni' });
  b.etkinlikler[0] = { ...b.etkinlikler[0], baslik: 'Salsa', updatedAt: '2099-01-01T00:00:00.000Z' };
  b.etkinlikler[1] = { ...b.etkinlikler[1], deleted: true, updatedAt: '2099-01-01T00:00:00.000Z' };
  a.etkinlikler.push({ id: 'yerel', baslik: 'Yerel', tarih: bugun, tumGun: true, updatedAt: '2026-01-01', deleted: false });
  const r = birlestir(a, b);
  assert.deepEqual(r.ozet, { eklendi: 1, guncellendi: 1, silindi: 1 });
  assert.equal(r.db.etkinlikler[0].baslik, 'Salsa');
  assert.ok(r.db.etkinlikler.some((e) => e.id === 'yerel'));
  assert.ok(r.db.gorevler.some((g) => g.id === x.id));
  const r2 = birlestir(r.db, b);
  assert.deepEqual(r2.ozet, { eklendi: 0, guncellendi: 0, silindi: 0 });
  assert.deepEqual(r2.db, r.db);
  // Eski veri yeniyi ezmez
  const eski = structuredClone(r.db); eski.etkinlikler[0] = { ...eski.etkinlikler[0], baslik: 'Eski', updatedAt: '2000-01-01' };
  assert.equal(birlestir(r.db, eski).db.etkinlikler[0].baslik, 'Salsa');
  assert.throws(() => birlestir(a, { app: 'baska' }));
});
test('.ics: haftalık RRULE, TZID, alarm, katlama', () => {
  const db = ornekDb();
  sil(db, 'etkinlikler', db.etkinlikler[1].id);
  db.etkinlikler[0].istisnalar = { '2026-12-03': { iptal: true } };
  const s = icsOlustur(db.etkinlikler, { stamp: '20261130T090000Z' });
  assert.match(s, /RRULE:FREQ=WEEKLY;BYDAY=TU,TH\r\n/);
  assert.match(s, /DTSTART;TZID=Europe\/Istanbul:20261130T190000/);
  assert.match(s, /EXDATE;TZID=Europe\/Istanbul:20261203T190000/);
  assert.match(s, /TRIGGER:-PT30M/);
  assert.equal((s.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(s.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.equal(katla('x'.repeat(80)).split('\r\n ').length, 2);
});
