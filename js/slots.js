// Boş aralık ve çakışma hesapları. Tüm gün etkinlikleri saatleri doldurmaz (takvimdeki gibi). (ISTERLER 7)
import { dk, saat } from './date.js';

const saatli = (o) => !o.tumGun && o.baslangic && o.bitis;

/** Bir günün örneklerinden boş aralıklar: [{bas, bit, sureDk}] ('HH:mm'). */
export function bosAraliklar(gun, gunBasi = '07:00', gunSonu = '24:00', minDk = 30) {
  const bloklar = gun.filter(saatli).map((o) => [dk(o.baslangic), dk(o.bitis)]).sort((a, b) => a[0] - b[0]);
  const out = [], son = dk(gunSonu);
  let imlec = dk(gunBasi);
  const ekle = (a, b) => { if (b - a >= minDk) out.push({ bas: saat(a), bit: saat(b), sureDk: b - a }); };
  for (const [a, b] of bloklar) {
    if (a > imlec) ekle(imlec, Math.min(a, son));
    imlec = Math.max(imlec, b);
    if (imlec >= son) break;
  }
  if (imlec < son) ekle(imlec, son);
  return out;
}

/** Çakışan örnekler. Uç uca değen bloklar çakışma sayılmaz. haricId: düzenlenen etkinliğin kendisi. */
export function cakisanlar(orn, tarih, bas, bit, haricId) {
  const a = dk(bas), b = dk(bit);
  return orn.filter((o) => o.tarih === tarih && saatli(o) && o.etkinlikId !== haricId && dk(o.baslangic) < b && a < dk(o.bitis));
}

/**
 * Süreye uyan en yakın boş aralıklar. tarihler: sırayla bakılacak günler; enErkenDk: ilk gün için alt sınır (şu an).
 * pencere: {bas, bit} verilirse yalnızca o saat penceresine bakılır (ör. 'akşam'). → [{tarih, bas, bit}]
 */
export function enYakinBoslar(orn, tarihler, sureDk, { adet = 3, enErkenDk = 0, pencere, gunBasi = '07:00', gunSonu = '24:00' } = {}) {
  const out = [];
  for (const [i, t] of tarihler.entries()) {
    const gb = Math.max(dk(pencere?.bas ?? gunBasi), i === 0 ? enErkenDk : 0);
    const gs = dk(pencere?.bit ?? gunSonu);
    if (gb >= gs) continue;
    for (const s of bosAraliklar(orn.filter((o) => o.tarih === t), saat(gb), saat(gs), sureDk)) {
      out.push({ tarih: t, bas: s.bas, bit: saat(dk(s.bas) + sureDk) });
      if (out.length >= adet) return out;
    }
  }
  return out;
}
