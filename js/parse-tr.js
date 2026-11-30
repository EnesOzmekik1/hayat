// Kural tabanlı Türkçe doğal dil ayrıştırıcı. (ISTERLER 8.1)
// Yöntem: metnin küçük harfli kopyasında tanınan parçalar (tarih, saat, tekrar…) boşlukla silinir;
// geriye kalan özgün harfler başlık olur. Emin olunmayan alan boş bırakılır, önizlemede kullanıcı doldurur.
import { gunEkle, haftaGunu, haftaBasi, pad, saat, dk } from './date.js';

const H = 'a-zçğıöşüâîû';                       // Türkçe harfler (\b Türkçe harfleri tanımaz)
const ONCE = `(?<![${H}\\d])`;
const SONRA = `(?![${H}])`;
const GUN_ADI = [['pazartesi', 1], ['cumartesi', 6], ['çarşamba', 3], ['perşembe', 4], ['pazar', 7], ['salı', 2], ['cuma', 5]];
const GUN_KISA = [['pzt', 1], ['sal', 2], ['çar', 3], ['per', 4], ['cum', 5], ['cmt', 6], ['paz', 7]];
const GUN_EK = `(?:'?(?:ları|leri|ya|ye|yı|yi|da|de|ta|te|dan|den|nın|nin|ın|in|ı|i|ki))?`;
const GUN = `(?:(?:${GUN_ADI.map((g) => g[0]).join('|')})${GUN_EK}|(?:${GUN_KISA.map((g) => g[0]).join('|')})\\.?)${SONRA}`;
const AY = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const AY_KISA = ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'];
const SAYI = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
export const DILIMLER = { sabah: ['06:00', '12:00'], öğle: ['12:00', '14:00'], 'öğleden sonra': ['12:00', '18:00'], akşam: ['18:00', '22:00'], gece: ['22:00', '24:00'] };
const DOLGU = new Set(['saat', 'her', 'bu', 'de', 'da', 'te', 'ta', 've', 'günü']);

const gunNo = (s) => {
  for (const [ad, n] of GUN_ADI) if (s.startsWith(ad)) return n;
  for (const [ad, n] of GUN_KISA) if (s.startsWith(ad)) return n;
};
const sonrakiGun = (bugun, g) => gunEkle(bugun, (g - haftaGunu(bugun) + 7) % 7);

/**
 * ayristir(metin, {bugun, kelimeler}) →
 * {tur: 'etkinlik'|'gorev'|'soru', baslik, tarih?, baslangic?, bitis?, tekrar?, kategoriId?, pencere?, guven}
 */
export function ayristir(metin, { bugun, kelimeler = {} } = {}) {
  const orj = String(metin).trim().replace(/\s+/g, ' ');
  let w = orj.toLocaleLowerCase('tr');
  if (w.length !== orj.length) w = orj.toLowerCase();          // güvenlik: hizalama bozulmasın
  const r = { tur: null, baslik: '', guven: 1 };
  const al = (re, fn) => { w = w.replace(re, (...a) => (fn(...a.slice(0, -2)) === false ? a[0] : ' '.repeat(a[0].length))); };

  // Soru
  let soru = false;
  al(new RegExp(`${ONCE}(boş|müsait|uygun|dolu)\\s*(mu|mü|mı|mi|muyum|müyüm|mıyım|miyim)(\\s*y?(?:ım|im|um|üm))?${SONRA}`, 'g'), () => { soru = true; });
  al(/\?+\s*$/, () => { soru = true; });

  // Tarih: göreli
  let tarih;
  al(new RegExp(`${ONCE}(\\d+|${Object.keys(SAYI).join('|')})\\s+(gün|hafta)\\s+sonra(ya|ki)?${SONRA}`, 'g'), (_, n, b) => {
    tarih = gunEkle(bugun, (SAYI[n] ?? Number(n)) * (b === 'hafta' ? 7 : 1));
  });
  al(new RegExp(`${ONCE}(bugün|yarın|öbür\\s?gün|ertesi\\s?gün)(?:'?(?:e|a|ye|ya|kü|ki|de|da))?${SONRA}`, 'g'), (m) => {
    tarih = gunEkle(bugun, m.startsWith('bugün') ? 0 : m.startsWith('yarın') ? 1 : 2);
  });

  // Tekrar ve gün adları
  let tekrar, haftaya = false;
  al(new RegExp(`${ONCE}(haftaya|gelecek hafta|önümüzdeki hafta)${SONRA}`, 'g'), () => { haftaya = true; });
  al(new RegExp(`${ONCE}her\\s+(gün|hafta\\s?içi|hafta\\s?sonu)${SONRA}`, 'g'), (_, k) => {
    tekrar = { tur: 'haftalik', gunler: k === 'gün' ? [1, 2, 3, 4, 5, 6, 7] : k.endsWith('içi') ? [1, 2, 3, 4, 5] : [6, 7] };
  });
  al(new RegExp(`${ONCE}(her\\s+)?${GUN}(?:\\s*(?:,|ve)?\\s*${GUN})*`, 'g'), (m, her) => {
    const gunler = [...m.matchAll(new RegExp(`${ONCE}${GUN}`, 'g'))].map((x) => gunNo(x[0]));
    if (tekrar || tarih) return false;
    if (her || /(ları|leri)$/.test(m.trim().split(/[\s,]+/).pop())) tekrar = { tur: 'haftalik', gunler: [...new Set(gunler)].sort() };
    else tarih = haftaya ? gunEkle(haftaBasi(bugun), 6 + gunler[0]) : sonrakiGun(bugun, gunler[0]);
  });
  if (haftaya && !tarih && !tekrar) tarih = gunEkle(bugun, 7);

  // Tarih: mutlak
  const mutlak = (g, a, y) => {
    if (!(a >= 1 && a <= 12 && g >= 1 && g <= 31)) return false;
    let yil = y ? Number(y.length === 2 ? '20' + y : y) : Number(bugun.slice(0, 4));
    const t = `${yil}-${pad(a)}-${pad(g)}`;
    if (gunEkle(t, 0) !== t) return false;
    tarih = !y && t < bugun ? `${yil + 1}-${pad(a)}-${pad(g)}` : t;
  };
  al(new RegExp(`${ONCE}(\\d{1,2})\\s*(${AY.join('|')}|${AY_KISA.join('|')})(?:'?[${H}]{1,4})?(?:\\s+(\\d{4}))?${SONRA}`, 'g'), (_, g, a, y) => {
    const i = AY.indexOf(a) >= 0 ? AY.indexOf(a) : AY_KISA.indexOf(a);
    return tarih ? false : mutlak(Number(g), i + 1, y);
  });
  al(/(?<![\d.:])(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{2,4}))?|\.(\d{1,2})\.(\d{4}))(?![\d])/g, (_, g, a1, y1, a2, y2) =>
    tarih ? false : mutlak(Number(g), Number(a1 || a2), y1 || y2));

  // Gün dilimi (akşam, sabah…)
  let dilim;
  al(new RegExp(`${ONCE}(öğleden sonra|sabah|öğlen?|akşam|gece)(?:ları|leri|ı|i|leyin|in|ın)?${SONRA}`, 'g'), (_, d) => {
    if (dilim) return false;
    dilim = d.startsWith('öğlen') && d !== 'öğleden sonra' ? 'öğle' : d;
  });

  // Saat
  const ayarla = (h, m) => {
    if (h > 24 || m > 59 || (h === 24 && m)) return null;
    if (h >= 1 && h <= 11 && ['akşam', 'öğleden sonra', 'gece'].includes(dilim)) h += 12;
    else if (h >= 1 && h <= 5 && dilim === 'öğle') h += 12;
    return h * 60 + m;
  };
  let bas, bit;
  const ARALIK = [
    /(?<![\d.:])(?:saat\s+)?(\d{1,2})(?:[.:](\d{2}))?\s*(?:-|–|ile|ila)\s*(\d{1,2})(?:[.:](\d{2}))?(?:'?(?:e|a|ye|ya|de|da|te|ta|arası|arasında))?(?![\d])/g,
    /(?<![\d.:])(?:saat\s+)?(\d{1,2})(?:[.:](\d{2}))?'?(?:den|dan|ten|tan)\s+(\d{1,2})(?:[.:](\d{2}))?'?(?:e|a|ye|ya)(?:\s+kadar)?(?![\d])/g,
  ];
  for (const re of ARALIK) al(re, (_, h1, m1, h2, m2) => {
    if (bas != null) return false;
    const a = ayarla(Number(h1), Number(m1 || 0)); let b = ayarla(Number(h2), Number(m2 || 0));
    if (a == null || b == null) return false;
    if (b <= a && b + 720 > a && b < 720) b += 720;          // '11-1' → 11:00–13:00
    if (b <= a) return false;
    bas = a; bit = b;
  });
  const TEK = [
    /(?<![\d.:])(?:saat\s+)?(\d{1,2})[.:](\d{2})(?:'?[a-zçğıöşü]{1,3})?(?![\d])/g,
    new RegExp(`${ONCE}saat\\s+(\\d{1,2})(?:'?[${H}]{1,3})?(?![\\d])`, 'g'),
    new RegExp(`(?<![\\d.:])(\\d{1,2})'?(?:de|da|te|ta)${SONRA}`, 'g'),
  ];
  for (const re of TEK) al(re, (_, h, m) => {
    if (bas != null) return false;
    const a = ayarla(Number(h), Number(m || 0));
    if (a == null || a >= 1440) return false;
    bas = a;
  });

  // Başlık: silinmeyen özgün harfler
  let baslik = [...orj].map((c, i) => (w[i] === ' ' && c !== ' ' ? ' ' : c)).join('')
    .split(' ').filter((t) => t && !DOLGU.has(t.toLocaleLowerCase('tr'))).join(' ')
    .replace(/^[\s,.;:\-–]+|[\s,.;:\-–]+$/g, '');
  if (baslik) baslik = baslik[0].toLocaleUpperCase('tr') + baslik.slice(1);
  r.baslik = baslik;

  // Kategori: anahtar kelimenin başladığı ilk kelime (ekler için 'dansa', 'sınavı')
  const kelimelerKucuk = baslik.toLocaleLowerCase('tr').split(/[^a-zçğıöşüâîû]+/).filter(Boolean);
  for (const [kat, liste] of Object.entries(kelimeler))
    if (kelimelerKucuk.some((k) => liste.some((a) => k.startsWith(a.toLocaleLowerCase('tr'))))) { r.kategoriId = kat; break; }

  if (tekrar) { r.tekrar = tekrar; tarih = tarih || tekrar.gunler.map((g) => sonrakiGun(bugun, g)).sort()[0]; }
  if (bas != null) r.baslangic = saat(bas);
  if (bit != null) r.bitis = saat(bit);
  if (dilim) r.pencere = { bas: DILIMLER[dilim][0], bit: DILIMLER[dilim][1], ad: dilim };

  if (soru) { r.tur = 'soru'; r.tarih = tarih || bugun; return r; }
  if (bas != null || dilim || tekrar) {
    r.tur = 'etkinlik'; r.tarih = tarih || bugun;
    if (bas == null) r.guven = 0.5;
  } else {
    r.tur = 'gorev'; if (tarih) r.tarih = tarih;
  }
  if (!baslik) r.guven = Math.min(r.guven, 0.3);
  return r;
}

/** Varsayılan süreyle bitiş saati (gece yarısını geçmez). */
export const varsayilanBitis = (bas, sureDk = 60) => saat(Math.min(1440, dk(bas) + sureDk));
