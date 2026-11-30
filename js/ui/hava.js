// Hava şeridi ve ayrıntı paneli. İstek yalnızca açılışta ve dokununca. (ISTERLER 9.2)
import { h, svg } from './dom.js';
import { getir } from '../weather/provider.js';
import { kaydet as depola } from '../store.js';
import { GUN_KISA, haftaGunu, simdi } from '../date.js';

const IK = {
  gunes: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  azbulut: '<path d="M9 4.5v1.2M4.6 6.3l.9.9M3 10.5h1.2M13.4 7.2l.9-.9"/><path d="M6.3 11.5a3.2 3.2 0 015.6-2.9"/><path d="M8.5 19h9a3.5 3.5 0 000-7 5 5 0 00-9.6 1.6A2.7 2.7 0 008.5 19z"/>',
  bulut: '<path d="M7 18.5h10.5a4 4 0 000-8 6 6 0 00-11.4 2A3 3 0 007 18.5z"/>',
  yagmur: '<path d="M7 14.5h10.5a4 4 0 000-8 6 6 0 00-11.4 2A3 3 0 007 14.5z"/><path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5"/>',
  kar: '<path d="M7 14.5h10.5a4 4 0 000-8 6 6 0 00-11.4 2A3 3 0 007 14.5z"/><path d="M8 18v.01M12 19v.01M16 18v.01M10 21v.01M14 21v.01" stroke-width="2.6"/>',
  simsek: '<path d="M7 14.5h10.5a4 4 0 000-8 6 6 0 00-11.4 2A3 3 0 007 14.5z"/><path d="M12.5 15l-2 3.5h3l-2 3.5"/>',
  sis: '<path d="M4 9h16M6 13h12M4 17h16"/>',
  ruzgar: '<path d="M3 9h11a2.5 2.5 0 10-2.5-2.5M3 13h15a2.5 2.5 0 11-2.5 2.5M3 17h7"/>',
};
export const havaIkon = (ad) => svg(IK[ad] || IK.bulut, 'hava-ikon');

const saatTR = (iso) => (iso ? new Date(iso).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }) : '');
const derece = (x) => (x == null ? '–' : `${Math.round(x)}°`);
const YON = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
const yon = (d) => (d == null ? '' : YON[Math.round(d / 45) % 8]);
const KAYNAK = { mgm: 'MGM', openmeteo: 'Open-Meteo' };

let durum = { yukleniyor: false, hata: null };

export const sonHava = (ctx) => ctx.db.hava?.sonCekim || null;

export async function havaYenile(ctx) {
  if (durum.yukleniyor) return;
  durum = { yukleniyor: true, hata: null }; serit(ctx);
  try {
    const r = await getir(ctx.db.ayarlar, { onceki: sonHava(ctx) });
    if (r.hata) durum.hata = 'Çevrimdışı · son veri gösteriliyor';
    else ctx.db.hava = { sonCekim: r };
    try { depola(ctx.db); } catch {}
  } catch (e) { durum.hata = 'Hava alınamadı'; }
  durum.yukleniyor = false;
  serit(ctx);
}

// Yalnızca şeridi yenile: tüm ekranı çizmek sekreter kutusundaki yazıyı silerdi.
const serit = (ctx) => document.getElementById('hava-serit')?.replaceWith(havaSeridi(ctx));

/** Bugün ekranı üstündeki şerit. */
export function havaSeridi(ctx) {
  const w = sonHava(ctx);
  if (!w) return h('button.hava-serit', { id: 'hava-serit', onclick: () => havaYenile(ctx) }, durum.yukleniyor ? 'Hava durumu alınıyor…' : durum.hata || 'Hava durumu için dokun');
  // MGM'nin günlük tahmini yarından başlar; bugünün en düşük/yüksek değeri bugünkü 3 saatlik dilimlerden
  const g0 = w.gunluk?.[0], gun = simdi().tarih;
  const bugunSaat = (w.saatlik || []).filter((x) => simdi(new Date(x.bas)).tarih === gun && x.sicaklik != null).map((x) => x.sicaklik);
  const bugun = w.bugun || (g0 && g0.tarih?.slice(0, 10) === gun ? g0 : null) || (bugunSaat.length ? { enDusuk: Math.min(...bugunSaat), enYuksek: Math.max(...bugunSaat) } : null);
  const yakin = w.saatlik?.find((s) => Date.parse(s.bit) > Date.now());
  return h('button.hava-serit', { id: 'hava-serit', onclick: () => { havaDetay(ctx); havaYenile(ctx); }, 'aria-label': 'Hava durumu ayrıntısı' },
    havaIkon(w.simdi.ikon),
    h('b.hava-derece', {}, derece(w.simdi.sicaklik)),
    h('span.yigin', {},
      h('span', {}, w.simdi.hadiseMetin || yakin?.hadiseMetin || ''),
      h('span.alt', {}, [bugun && `En düşük ${derece(bugun.enDusuk)} · En yüksek ${derece(bugun.enYuksek)}`, w.simdi.yagisMm ? `${w.simdi.yagisMm} mm` : null, yakin?.yagisOlasilik != null && `Yağış %${yakin.yagisOlasilik}`].filter(Boolean).join(' · '))),
    h('span.hava-kaynak', {}, durum.yukleniyor ? '…' : (w.yedek ? 'Yedek: ' : '') + KAYNAK[w.kaynak], h('br'), saatTR(w.veriZamani || w.cekimZamani)),
    durum.hata && h('span.hava-uyari', {}, durum.hata));
}

/** Ayrıntı paneli: şu an, 3 saatlik, 5 günlük. */
export function havaDetay(ctx) {
  const w = sonHava(ctx);
  if (!w) return;
  const s = w.simdi;
  ctx.panel.ac({ baslik: `Hava · ${ctx.db.ayarlar.konum.ad}`, govde: [
    h('div.hava-simdi', {}, havaIkon(s.ikon), h('b', {}, derece(s.sicaklik)), h('span', {}, s.hadiseMetin)),
    h('div.grup.izgara2', {},
      [['Yağış', s.yagisMm != null ? `${s.yagisMm} mm` : '–'], ['Nem', s.nem != null ? `%${s.nem}` : '–'],
        ['Rüzgâr', s.ruzgarHiz != null ? `${yon(s.ruzgarYon)} ${Math.round(s.ruzgarHiz)} km/sa` : '–'], ['Basınç', s.basinc != null ? `${Math.round(s.basinc)} hPa` : '–']]
        .map(([a, b]) => h('div', {}, h('span.ikincil', {}, a), h('b', {}, b)))),
    h('h3.gb', {}, '3 saatlik tahmin'),
    h('div.yatay', {}, (w.saatlik || []).filter((x) => Date.parse(x.bit) > Date.now()).map((x) => h('div.saat-kart', {},
      h('span.ikincil', {}, `${saatTR(x.bas)}–${saatTR(x.bit)}`), havaIkon(x.ikon), h('b', {}, derece(x.sicaklik)),
      h('span', {}, `His ${derece(x.hissedilen)}`), h('span.ikincil', {}, x.hadiseMetin),
      h('span.ikincil', {}, `Nem %${x.nem ?? '–'}`), h('span.ikincil', {}, `${yon(x.ruzgarYon)} ${x.ruzgarHiz ?? '–'}/${x.ruzgarMaks ?? '–'} km/sa`),
      x.yagisOlasilik != null && h('span.ikincil', {}, `Yağış %${x.yagisOlasilik}`)))),
    h('h3.gb', {}, '5 günlük tahmin'),
    h('div.grup', {}, (w.gunluk || []).map((g) => h('div.hucre.gun-satir', {},
      h('span.gun-ad', {}, GUN_KISA[haftaGunu(g.tarih.slice(0, 10)) - 1]), havaIkon(g.ikon),
      h('span.yigin', {}, h('span', {}, g.hadiseMetin), h('span.alt', {}, `Nem %${g.nemMin ?? '–'}–${g.nemMaks ?? '–'} · ${yon(g.ruzgarYon)} ${g.ruzgarHiz ?? '–'} km/sa`)),
      h('span.sag', {}, h('span.ikincil', {}, derece(g.enDusuk)), ' ', h('b', {}, derece(g.enYuksek)))))),
    h('p.dipnot', {}, `Kaynak: ${KAYNAK[w.kaynak]}${w.yedek ? ` (MGM’ye ulaşılamadı: ${w.mgmHata})` : ''}. Veri zamanı ${saatTR(w.veriZamani || w.cekimZamani)}.`,
      w.kaynak === 'openmeteo' ? ' Hissedilen sıcaklık formülü MGM’den farklıdır.' : ''),
  ] });
}
