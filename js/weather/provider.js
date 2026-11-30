// Ortak hava arayüzü: önce MGM (8 sn), olmazsa Open-Meteo; son başarılı sonuç saklanır. (ISTERLER 9.1)
import { mgmGetir } from './mgm.js';
import { omGetir } from './openmeteo.js';

const SURE = 8000;

async function zamanli(fn) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), SURE);
  try { return await fn(c.signal); } finally { clearTimeout(t); }
}

/**
 * getir(ayarlar, {onceki, fetchFn}) → sonuç; sonuçta `yedek: true` ise Open-Meteo'ya düşülmüştür,
 * `hata` doluysa iki kaynak da başarısız olmuş ve `onceki` (son başarılı) döndürülmüştür.
 */
export async function getir(ayarlar, { onceki, fetchFn = (...a) => fetch(...a) } = {}) {
  const konum = ayarlar.konum;
  let mgmHata = null;
  if (ayarlar.havaKaynagi !== 'openmeteo' && ayarlar.workerUrl) {
    try { return await zamanli((signal) => mgmGetir(konum, ayarlar.workerUrl, { fetchFn, signal, istasyon: onceki?.istasyon })); }
    catch (e) { mgmHata = e; }
  }
  try {
    const r = await zamanli((signal) => omGetir(konum, { fetchFn, signal }));
    return { ...r, yedek: ayarlar.havaKaynagi !== 'openmeteo', mgmHata: mgmHata?.message || (ayarlar.havaKaynagi !== 'openmeteo' ? 'Worker adresi girilmedi' : null), istasyon: onceki?.istasyon };
  } catch (e) {
    if (onceki) return { ...onceki, hata: e.message };
    throw e;
  }
}
