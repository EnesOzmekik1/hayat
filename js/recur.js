// Tekrar kuralları → tarih aralığındaki somut örnekler. (ISTERLER 7)
import { gunEkle, haftaGunu } from './date.js';

/**
 * ornekler(etkinlikler, bas, bit): [bas, bit] aralığındaki (ikisi dahil) örnekler, tarih+saate göre sıralı.
 * Örnek: {etkinlikId, tarih, baslangic, bitis, tumGun, baslik, kategoriId, konum, not, tekrarli, yapildi, kaydirildi}
 */
export function ornekler(etkinlikler, bas, bit) {
  const out = [];
  for (const e of etkinlikler) {
    if (e.deleted) continue;
    const ekle = (tarih) => {
      const ist = e.istisnalar?.[tarih];
      if (ist?.iptal) return;
      out.push({
        etkinlikId: e.id, tarih, tumGun: !!e.tumGun,
        baslangic: ist?.baslangic ?? e.baslangic, bitis: ist?.bitis ?? e.bitis,
        baslik: e.baslik, kategoriId: e.kategoriId, konum: e.konum, not: e.not,
        tekrarli: !!e.tekrar, kaydirildi: !!ist, yapildi: !!e.tamamlananlar?.includes(tarih),
      });
    };
    if (!e.tekrar) { if (e.tarih >= bas && e.tarih <= bit) ekle(e.tarih); continue; }
    const son = e.tekrar.bitisTarihi && e.tekrar.bitisTarihi < bit ? e.tekrar.bitisTarihi : bit;
    for (let d = e.tarih > bas ? e.tarih : bas; d <= son; d = gunEkle(d, 1))
      if (e.tekrar.gunler.includes(haftaGunu(d))) ekle(d);
  }
  return out.sort((a, b) => a.tarih.localeCompare(b.tarih) || (b.tumGun - a.tumGun) || (a.baslangic || '').localeCompare(b.baslangic || ''));
}

export const gununOrnekleri = (etkinlikler, tarih) => ornekler(etkinlikler, tarih, tarih);
