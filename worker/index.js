// hayat-mgm: yalnızca MGM'nin 4 ucunu aktaran, önbellekli, gizli anahtarsız Cloudflare Worker. (ISTERLER 9.3)
const MGM = 'https://servis.mgm.gov.tr/web';
const YOLLAR = {
  '/mgm/merkez': { hedef: '/merkezler', param: { il: 'harf', ilce: 'harf' }, sn: 86400 },
  '/mgm/sondurum': { hedef: '/sondurumlar', param: { merkezid: 'rakam' }, sn: 300 },
  '/mgm/saatlik': { hedef: '/tahminler/saatlik', param: { istno: 'rakam' }, sn: 900 },
  '/mgm/gunluk': { hedef: '/tahminler/gunluk', param: { istno: 'rakam' }, sn: 3600 },
};
const KURAL = { rakam: /^\d{1,8}$/, harf: /^[A-Za-zÇĞİÖŞÜçğıöşü .-]{1,40}$/ };

export function izinliKaynak(origin) {
  return origin === 'https://enesozmekik1.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
}

/** İstek yolunu doğrular; geçerliyse MGM adresini döner, değilse null. */
export function hedefAdres(url) {
  const y = YOLLAR[url.pathname];
  if (!y) return null;
  const q = new URLSearchParams();
  for (const [k, tur] of Object.entries(y.param)) {
    const v = url.searchParams.get(k);
    if (v == null || !KURAL[tur].test(v)) return null;
    q.set(k, v);
  }
  if ([...url.searchParams.keys()].some((k) => !(k in y.param))) return null;
  return { adres: `${MGM}${y.hedef}?${q}`, sn: y.sn };
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    const cors = izinliKaynak(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
    if (req.method !== 'GET') return new Response('Yöntem desteklenmiyor', { status: 405 });
    const h = hedefAdres(url);
    if (!h) return new Response('Bulunamadı', { status: 404 });

    const cache = caches.default, anahtar = new Request(h.adres);
    let r = await cache.match(anahtar);
    if (!r) {
      // [Varsayım] MGM servisi Origin başlığı olmadan cevap vermeyebilir; sitenin kendi kaynağı gönderilir.
      const m = await fetch(h.adres, { headers: { Origin: 'https://www.mgm.gov.tr', Referer: 'https://www.mgm.gov.tr/', Accept: 'application/json' } });
      if (!m.ok) return new Response('MGM hatası ' + m.status, { status: 502, headers: cors });
      r = new Response(await m.text(), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${h.sn}`, 'X-Cekim': new Date().toISOString() } });
      ctx.waitUntil(cache.put(anahtar, r.clone()));
    }
    const out = new Response(r.body, r);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    out.headers.set('Access-Control-Expose-Headers', 'X-Cekim');
    return out;
  },
};
