// Cihazlar arası eşitleme: JSON dosyası, id + updatedAt ile birleştirme. (ISTERLER 10)
import { goc, KOLEKSIYONLAR } from './store.js';
import { pad } from './date.js';

/**
 * birlestir(mevcut, gelen) → {db, ozet:{eklendi, guncellendi, silindi}}. Girdiler değiştirilmez.
 * Yalnız gelende olan eklenir; iki tarafta olanda updatedAt daha yeni olan kazanır (silme işareti dahil).
 */
export function birlestir(mevcut, gelenHam) {
  const gelen = goc(gelenHam);
  const db = structuredClone(mevcut), ozet = { eklendi: 0, guncellendi: 0, silindi: 0 };
  for (const k of KOLEKSIYONLAR) {
    const idx = new Map(db[k].map((x, i) => [x.id, i]));
    for (const g of gelen[k]) {
      if (!g?.id) continue;
      const i = idx.get(g.id);
      if (i == null) { db[k].push(g); idx.set(g.id, db[k].length - 1); if (!g.deleted) ozet.eklendi++; continue; }
      const m = db[k][i];
      if ((g.updatedAt || '') > (m.updatedAt || '')) {
        db[k][i] = g;
        if (g.deleted && !m.deleted) ozet.silindi++; else ozet.guncellendi++;
      }
    }
  }
  if ((gelen.ayarlar.updatedAt || '') > (db.ayarlar.updatedAt || '')) db.ayarlar = gelen.ayarlar;
  return { db, ozet };
}

export function dosyaAdi(d = new Date()) {
  return `hayat-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
}

/** Dışa aktarılacak nesne (hava önbelleği dahil edilmez). */
export const disaAktarim = (db) => ({ ...db, hava: { sonCekim: null } });
