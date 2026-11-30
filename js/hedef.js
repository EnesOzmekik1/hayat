// Aylık hedef ilerlemesi. (ISTERLER 5 — Hedef)
import { ornekler } from './recur.js';
import { aySonu, gunFarki } from './date.js';

/** {sayi, hedef, oran, bitti} — 'sayi' türünde: o ay aynı kategoride "yapıldı" işaretli örnekler + elleSayi. */
export function ilerleme(h, etkinlikler) {
  if (h.tur !== 'sayi') return { sayi: h.bitti ? 1 : 0, hedef: 1, oran: h.bitti ? 1 : 0, bitti: !!h.bitti };
  const yapilan = ornekler(etkinlikler, h.ay + '-01', aySonu(h.ay)).filter((o) => o.yapildi && o.kategoriId === h.kategoriId).length;
  const sayi = yapilan + (Number(h.elleSayi) || 0);
  return { sayi, hedef: h.hedefSayi, oran: Math.min(1, sayi / h.hedefSayi), bitti: sayi >= h.hedefSayi };
}

/** Ay sonuna kalan gün (bugün dahil değil). */
export const kalanGun = (bugun) => gunFarki(bugun, aySonu(bugun.slice(0, 7)));

/** Geride kalan sayı hedefleri: beklenen doğrusal ilerlemenin altında olanlar. */
export function geridekiler(hedefler, etkinlikler, bugun) {
  const ay = bugun.slice(0, 7), toplam = Number(aySonu(ay).slice(8)), gecen = Number(bugun.slice(8));
  return hedefler.filter((h) => !h.deleted && h.ay === ay && h.tur === 'sayi')
    .map((h) => ({ h, ...ilerleme(h, etkinlikler) }))
    .filter((x) => !x.bitti && x.sayi < (x.hedef * gecen) / toplam);
}
