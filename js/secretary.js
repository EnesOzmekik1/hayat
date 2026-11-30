// "Özel sekreter": müsaitlik cevabı, sabah özeti, plan önerisi. Kural tabanlı. (ISTERLER 8.2–8.4)
import { ornekler } from './recur.js';
import { bosAraliklar, cakisanlar } from './slots.js';
import { gunEkle, dk, saat, sureMetni, uzunTarih, haftaBasi } from './date.js';
import { geridekiler, kalanGun } from './hedef.js';
import { canli } from './store.js';

const katAdi = (db, id) => db.kategoriler.find((k) => k.id === id)?.ad || '';
const blokMetni = (db, o) => `${o.baslangic}–${o.bitis} ${o.baslik}`;

/**
 * Bir zaman aralığı için müsaitlik. istek: {tarih, baslangic?, bitis?, pencere?}
 * → {bos, metin, cakisan:[örnek], oneriler:[{tarih, bas, bit}]}
 * Saat yoksa pencere (ör. akşam) ya da tüm gün kontrol edilir. Doluysa aynı gün + 2 gün içinde
 * istenen süreye uyan, istenen saate en yakın 3 boş aralık önerilir.
 */
export function musaitlik(db, istek, { bugun, simdiDk = 0 } = {}) {
  const A = db.ayarlar, sure = A.varsayilanSureDk || 60;
  const bas = istek.baslangic || istek.pencere?.bas || A.gunBasi;
  const bit = istek.bitis || (istek.baslangic ? saat(Math.min(1440, dk(bas) + sure)) : istek.pencere?.bit || A.gunSonu);
  const gunler = [0, 1, 2].map((i) => gunEkle(istek.tarih, i));
  const orn = ornekler(canli(db.etkinlikler), gunler[0], gunler[2]);
  const cak = cakisanlar(orn, istek.tarih, bas, bit, istek.haricId);
  const aralik = istek.baslangic ? `${bas}–${bit}` : istek.pencere ? `${istek.pencere.ad} (${bas}–${bit})` : 'gün boyu';
  if (!cak.length) return { bos: true, metin: `${uzunTarih(istek.tarih)}, ${aralik}: Boşsun.`, cakisan: [], oneriler: [] };

  const istenenSure = istek.baslangic ? dk(bit) - dk(bas) : sure;
  const hedef = dk(bas), aday = [];
  gunler.forEach((t, i) => {
    const alt = t === bugun ? Math.max(simdiDk, dk(A.gunBasi)) : dk(A.gunBasi);
    const gb = istek.pencere && !istek.baslangic ? Math.max(alt, dk(istek.pencere.bas)) : alt;
    const gs = istek.pencere && !istek.baslangic ? dk(istek.pencere.bit) : dk(A.gunSonu);
    if (t < bugun || gb >= gs) return;
    for (const s of bosAraliklar(orn.filter((o) => o.tarih === t), saat(gb), saat(gs), istenenSure)) {
      // Boşluğun içinde istenen saate en yakın başlangıç
      const b = Math.min(Math.max(hedef, dk(s.bas)), dk(s.bit) - istenenSure);
      aday.push({ tarih: t, bas: saat(b), bit: saat(b + istenenSure), uzaklik: i * 1440 + Math.abs(b - hedef) });
    }
  });
  const oneriler = aday.sort((a, b) => a.uzaklik - b.uzaklik).slice(0, 3)
    .sort((a, b) => a.tarih.localeCompare(b.tarih) || a.bas.localeCompare(b.bas)).map(({ uzaklik, ...x }) => x);
  return { bos: false, metin: `Doluysun: ${cak.map((o) => `${o.baslangic}–${o.bitis} ${o.baslik}`).join(', ')}`, cakisan: cak, oneriler };
}

/**
 * Sabah özeti satırları. hava: provider sonucu (isteğe bağlı) — etkinlik saatinde yağış/kar
 * olasılığı ≥ %50 ya da sıcaklık ≤ 0 °C ise uyarı.
 */
export function sabahOzeti(db, { bugun, simdiDk = 0, hava } = {}) {
  const A = db.ayarlar, satirlar = [];
  const orn = ornekler(canli(db.etkinlikler), bugun, bugun);
  const saatli = orn.filter((o) => !o.tumGun);
  if (!orn.length) satirlar.push('Bugün takviminde etkinlik yok.');
  else {
    const ilk = saatli.find((o) => dk(o.bitis) > simdiDk) || saatli[0];
    satirlar.push(`Bugün ${orn.length} etkinlik` + (ilk ? `; ${dk(ilk.baslangic) >= simdiDk ? 'ilki' : 'sıradaki'} ${ilk.baslangic} ${ilk.baslik}.` : '.'));
  }
  const bos = bosAraliklar(orn, A.gunBasi, A.gunSonu, 30).reduce((t, s) => t + s.sureDk, 0);
  satirlar.push(`Toplam boş süre: ${sureMetni(bos)}.`);
  const gorev = canli(db.gorevler).filter((g) => !g.bitti && g.tarih && g.tarih <= bugun);
  const geciken = gorev.filter((g) => g.tarih < bugun).length;
  if (gorev.length) satirlar.push(`Görevler: ${gorev.length - geciken} bugün${geciken ? `, ${geciken} gecikmiş` : ''} (${gorev.slice(0, 3).map((g) => g.baslik).join(', ')}).`);
  const kalan = kalanGun(bugun);
  for (const x of geridekiler(db.hedefler, db.etkinlikler, bugun))
    satirlar.push(`${x.h.baslik}: ${x.sayi}/${x.hedef}, ayın bitmesine ${kalan} gün.`);
  if (hava) for (const u of havaUyarilari(saatli, hava, bugun)) satirlar.push(u);
  return satirlar;
}

const YAGISLI = /yağmur|sağanak|kar|sulu|dolu|fırtına|çisenti/i;
/** Bugünkü saatli etkinlikler için hava uyarıları. */
export function havaUyarilari(saatli, hava, bugun) {
  const out = [];
  for (const o of saatli) {
    const t = Date.parse(`${bugun}T${o.baslangic}:00+03:00`);
    const d = hava.saatlik?.find((s) => Date.parse(s.bas) <= t && t < Date.parse(s.bit));
    if (!d) continue;
    const kar = /kar/i.test(d.hadiseMetin || '');
    if (YAGISLI.test(d.hadiseMetin || '') || (d.yagisOlasilik ?? 0) >= 50) out.push(`${o.baslangic} ${o.baslik}: ${kar ? 'kar' : 'yağış'} bekleniyor.`);
    else if (d.sicaklik <= 0) out.push(`${o.baslangic} ${o.baslik}: ${Math.round(d.sicaklik)} °C, don var.`);
  }
  return out;
}

/**
 * Plan önerisi: süresi girilmiş, tarihsiz veya gecikmiş görevleri bu haftanın boş aralıklarına
 * açgözlü yöntemle yerleştirir. → [{gorev, tarih, bas, bit}]. Hiçbir şey kaydedilmez.
 */
export function planOner(db, { bugun, simdiDk = 0 } = {}) {
  const A = db.ayarlar;
  const gorevler = canli(db.gorevler).filter((g) => !g.bitti && g.sureDk > 0 && (!g.tarih || g.tarih < bugun))
    .sort((a, b) => (a.tarih ? 0 : 1) - (b.tarih ? 0 : 1) || (a.tarih || '').localeCompare(b.tarih || '') || a.createdAt.localeCompare(b.createdAt));
  const son = gunEkle(haftaBasi(bugun), 6);
  const dolu = ornekler(canli(db.etkinlikler), bugun, son).filter((o) => !o.tumGun);
  const out = [];
  for (const g of gorevler) {
    for (let t = bugun; t <= son; t = gunEkle(t, 1)) {
      const gb = t === bugun ? Math.max(dk(A.gunBasi), Math.ceil(simdiDk / 15) * 15) : dk(A.gunBasi);
      if (gb >= dk(A.gunSonu)) continue;
      const s = bosAraliklar(dolu.filter((o) => o.tarih === t), saat(gb), A.gunSonu, g.sureDk)[0];
      if (!s) continue;
      const yer = { gorev: g, tarih: t, bas: s.bas, bit: saat(dk(s.bas) + g.sureDk) };
      out.push(yer);
      dolu.push({ tarih: t, baslangic: yer.bas, bitis: yer.bit });
      break;
    }
  }
  return out;
}

export { katAdi, blokMetni };
