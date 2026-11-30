// Veri okuma/yazma. localStorage'a yalnızca bu modül dokunur. (ISTERLER 3, 5)
import { SEMA, yeniKok, yeniId, zaman, varsayilanKategoriler, varsayilanAyarlar, ILK_ZAMAN } from './model.js';

export const ANAHTAR = 'hayat.v1';
export const KOLEKSIYONLAR = ['kategoriler', 'etkinlikler', 'gorevler', 'hedefler'];

/** Eski/eksik şemayı güncel şemaya taşır. Bilinmeyen veya bozuk nesnede hata fırlatır. */
export function goc(x) {
  if (!x || typeof x !== 'object' || x.app !== 'hayat') throw new Error('Bu bir Hayat dosyası değil');
  if (!(x.v >= 1)) throw new Error('Şema sürümü okunamadı');
  if (x.v > SEMA) throw new Error('Dosya daha yeni bir sürümden; önce uygulamayı güncelleyin');
  const k = yeniKok();
  const out = { ...k, ...x, v: SEMA };
  for (const c of KOLEKSIYONLAR) out[c] = Array.isArray(x[c]) ? x[c] : k[c];
  if (!out.kategoriler.length) out.kategoriler = varsayilanKategoriler();
  // Kullanıcı ayarlara hiç dokunmadıysa (updatedAt ilk değer) yeni varsayılanlar geçerli olur (ör. gün 00:00'da başlar, Worker adresi).
  const dokunulmamis = !x.ayarlar || x.ayarlar.updatedAt === ILK_ZAMAN;
  out.ayarlar = dokunulmamis ? { ...varsayilanAyarlar(), ...(x.ayarlar?.konum ? { konum: x.ayarlar.konum } : {}) } : { ...varsayilanAyarlar(), ...x.ayarlar };
  out.ayarlar.anahtarKelimeler = { ...varsayilanAyarlar().anahtarKelimeler, ...(x.ayarlar?.anahtarKelimeler || {}) };
  out.hava = x.hava || { sonCekim: null };
  return out;
}

export function yukle(ls = globalThis.localStorage) {
  try { const s = ls.getItem(ANAHTAR); return s ? goc(JSON.parse(s)) : yeniKok(); }
  catch (e) { console.error(e); return yeniKok(); }
}

export function kaydet(db, ls = globalThis.localStorage) { ls.setItem(ANAHTAR, JSON.stringify(db)); }

/** Kayıt ekler veya günceller (id, createdAt, updatedAt doldurulur). db'yi yerinde değiştirir, kaydı döner. */
export function yaz(db, kol, kayit) {
  const t = zaman(), liste = db[kol];
  const i = kayit.id ? liste.findIndex((x) => x.id === kayit.id) : -1;
  const yeni = i >= 0 ? { ...liste[i], ...kayit, updatedAt: t } : { deleted: false, ...kayit, id: kayit.id || yeniId(), createdAt: t, updatedAt: t };
  if (i >= 0) liste[i] = yeni; else liste.push(yeni);
  return yeni;
}

/** Silme işareti (eşitleme için kayıt silinmez). */
export const sil = (db, kol, id) => yaz(db, kol, { id, deleted: true });
export const canli = (liste) => liste.filter((x) => !x.deleted);
export const ayarYaz = (db, degisim) => { db.ayarlar = { ...db.ayarlar, ...degisim, updatedAt: zaman() }; };
