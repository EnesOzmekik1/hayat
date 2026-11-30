// Veri modeli: varsayılanlar, yeni kayıt, doğrulama. (ISTERLER bölüm 5)
import { tarihMi, saatMi, dk } from './date.js';

export const SEMA = 1;
export const yeniId = () => globalThis.crypto.randomUUID();
export const zaman = () => new Date().toISOString();

const KAT = [
  ['akademik', 'Akademik', '#007aff', 'kitap'],
  ['kariyer', 'Kariyer', '#af52de', 'canta'],
  ['spor', 'Spor', '#34c759', 'kosu'],
  ['dans', 'Dans', '#ff2d55', 'nota'],
  ['sosyal', 'Sosyal', '#ff9500', 'kisiler'],
  ['kisisel', 'Kişisel', '#8e8e93', 'kisi'],
];
// Sabit id'ler: iki cihazda ayrı kurulan varsayılan kategoriler eşitlemede çiftlenmesin.
export const varsayilanKategoriler = (t = '2026-01-01T00:00:00.000Z') =>
  KAT.map(([id, ad, renk, ikon]) => ({ id, ad, renk, ikon, createdAt: t, updatedAt: t, deleted: false }));

export const ILK_ZAMAN = '2026-01-01T00:00:00.000Z';
export const varsayilanAyarlar = (t = ILK_ZAMAN) => ({
  konum: { ad: 'Ankara / Çankaya', lat: 39.92, lon: 32.85, il: 'Ankara', ilce: 'Çankaya' },
  havaKaynagi: 'mgm', workerUrl: 'https://hayat-mgm.nezih-solarson.workers.dev', varsayilanSureDk: 60, gunBasi: '00:00', gunSonu: '24:00',
  anahtarKelimeler: {
    spor: ['spor', 'antrenman', 'salon', 'fitness', 'koşu', 'yüzme'],
    dans: ['dans', 'salsa', 'bachata', 'kizomba', 'tango'],
    akademik: ['ders', 'sınav', 'ödev', 'lab', 'vize', 'final', 'proje', 'quiz'],
    kariyer: ['staj', 'iş', 'toplantı', 'mülakat', 'eğitim'],
  },
  updatedAt: t,
});

export const yeniKok = () => ({
  app: 'hayat', v: SEMA, kategoriler: varsayilanKategoriler(), etkinlikler: [], gorevler: [], hedefler: [],
  ayarlar: varsayilanAyarlar(), hava: { sonCekim: null }, ozetGun: null,
});

/** Etkinlik doğrulama: hata metni listesi (boşsa geçerli). */
export function etkinlikHatalari(e) {
  const h = [];
  if (!e.baslik || !String(e.baslik).trim()) h.push('Başlık gerekli');
  if (!tarihMi(e.tarih)) h.push('Tarih geçersiz');
  if (!e.tumGun) {
    if (!saatMi(e.baslangic) || !saatMi(e.bitis)) h.push('Saat geçersiz');
    else if (dk(e.bitis) <= dk(e.baslangic)) h.push('Bitiş başlangıçtan sonra olmalı');
  }
  if (e.tekrar) {
    if (e.tekrar.tur !== 'haftalik' || !Array.isArray(e.tekrar.gunler) || !e.tekrar.gunler.length || e.tekrar.gunler.some((g) => !(g >= 1 && g <= 7)))
      h.push('Tekrar günleri seçilmeli');
    if (e.tekrar.bitisTarihi && (!tarihMi(e.tekrar.bitisTarihi) || e.tekrar.bitisTarihi < e.tarih)) h.push('Tekrar bitişi geçersiz');
  }
  return h;
}

export function gorevHatalari(g) {
  const h = [];
  if (!g.baslik || !String(g.baslik).trim()) h.push('Başlık gerekli');
  if (g.tarih && !tarihMi(g.tarih)) h.push('Tarih geçersiz');
  if (g.sureDk != null && !(g.sureDk > 0)) h.push('Süre geçersiz');
  return h;
}

export function hedefHatalari(x) {
  const h = [];
  if (!x.baslik || !String(x.baslik).trim()) h.push('Başlık gerekli');
  if (!/^\d{4}-\d{2}$/.test(x.ay || '')) h.push('Ay geçersiz');
  if (x.tur === 'sayi' && !(x.hedefSayi > 0)) h.push('Hedef sayı gerekli');
  return h;
}
