// Ayarlar: konum, hava, kategoriler, sekreter kelimeleri, eşitleme, takvim, sürüm. (ISTERLER 6.6, 10, 11)
import { h, svg, IKON } from './dom.js';
import { canli, yaz, sil, ayarYaz } from '../store.js';
import { birlestir, dosyaAdi, disaAktarim } from '../sync.js';
import { icsOlustur, damga } from '../ics.js';
import { saatMi } from '../date.js';
import { dosyaPaylas } from './ekle.js';
import { havaYenile } from './hava.js';

const RENKLER = ['#007aff', '#af52de', '#34c759', '#ff2d55', '#ff9500', '#8e8e93', '#5ac8fa', '#ffcc00', '#a2845e', '#ff3b30'];
const hucre = (etiket, ...ic) => h('label.hucre', {}, h('span', {}, etiket), ...ic);

export function ciz(ctx) {
  const A = ctx.db.ayarlar;
  const alan = (yol, attrs = {}, donustur = (v) => v) => h('input', { value: yol.split('.').reduce((o, k) => o?.[k], A) ?? '', ...attrs, onchange: (e) => {
    const v = donustur(e.target.value);
    if (v === undefined) { ctx.toast('Geçersiz değer'); return ctx.ciz(); }
    const [a, b] = yol.split('.');
    ayarYaz(ctx.db, b ? { [a]: { ...A[a], [b]: v } } : { [a]: v }); ctx.kaydet();
  } });
  const sayi = (v) => (v === '' || isNaN(Number(v)) ? undefined : Number(v));
  const saatD = (v) => (saatMi(v) ? v : undefined);

  return h('div.sayfa', {},
    h('header.buyuk', {}, h('div', {}, h('p.ust', {}, 'Hayat'), h('h1', {}, 'Ayarlar')),
      h('div.gezgin', {}, h('button.metin', { onclick: () => ctx.git('bugun') }, 'Bitti'))),

    h('h3.gb', {}, 'Konum ve hava'),
    h('div.grup', {},
      hucre('Konum adı', alan('konum.ad')),
      hucre('İl', alan('konum.il')), hucre('İlçe', alan('konum.ilce')),
      hucre('Enlem', alan('konum.lat', { inputmode: 'decimal' }, sayi)), hucre('Boylam', alan('konum.lon', { inputmode: 'decimal' }, sayi)),
      hucre('Hava kaynağı', h('select', { onchange: (e) => { ayarYaz(ctx.db, { havaKaynagi: e.target.value }); ctx.kaydet(); havaYenile(ctx, true); } },
        [['mgm', 'MGM (yedek Open-Meteo)'], ['openmeteo', 'Yalnızca Open-Meteo']].map(([v, ad]) => h('option', { value: v, selected: A.havaKaynagi === v }, ad)))),
      hucre('Worker adresi', alan('workerUrl', { placeholder: 'https://hayat-mgm….workers.dev', inputmode: 'url', autocapitalize: 'off' }, (v) => {
        v = v.trim().replace(/\/+$/, ''); return v === '' || /^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(v) ? v : undefined;
      }))),
    h('p.dipnot', {}, 'MGM verisi Cloudflare Worker üzerinden gelir. Worker adresi boşsa ya da MGM’ye ulaşılamazsa Open-Meteo kullanılır.'),

    h('h3.gb', {}, 'Plan'),
    h('div.grup', {},
      hucre('Varsayılan süre (dk)', alan('varsayilanSureDk', { type: 'number', inputmode: 'numeric', min: 5, step: 5 }, (v) => (sayi(v) >= 5 ? sayi(v) : undefined))),
      hucre('Gün başı', alan('gunBasi', { type: 'time' }, saatD)),
      hucre('Gün sonu', alan('gunSonu', { placeholder: '24:00' }, saatD))),

    h('h3.gb', {}, 'Kategoriler'),
    h('div.grup', {}, canli(ctx.db.kategoriler).map((k) => h('button.hucre', { type: 'button', onclick: () => kategoriFormu(ctx, k) },
      h('i.nokta', { css: { '--k': k.renk } }), h('span', {}, k.ad), h('span.sag.ikincil', {}, (A.anahtarKelimeler[k.id] || []).slice(0, 3).join(', ')))),
    h('button.hucre.link', { type: 'button', onclick: () => kategoriFormu(ctx, { ad: '', renk: RENKLER[6] }) }, 'Kategori ekle')),
    h('p.dipnot', {}, 'Anahtar kelimeler sekreterin kategoriyi tahmin etmesi içindir (ör. “salsa” → Dans).'),

    h('h3.gb', {}, 'Eşitleme ve yedek'),
    h('div.grup', {},
      h('button.hucre.link', { type: 'button', onclick: () => disaAktar(ctx) }, 'Dışa aktar (JSON)'),
      h('label.hucre.link', {}, 'İçe aktar ve birleştir', h('input.gizli', { type: 'file', accept: 'application/json,.json', onchange: (e) => iceAktar(ctx, e.target) })),
      h('button.hucre.link', { type: 'button', onclick: () => takvimeAktar(ctx) }, 'Rutinleri Takvim’e aktar (.ics)')),
    h('p.dipnot', {}, ctx.db.ayarlar.sonEsitleme ? `Son içe aktarma: ${new Date(ctx.db.ayarlar.sonEsitleme).toLocaleString('tr-TR')}. ` : '',
      'Dosyayı AirDrop ya da iCloud Drive ile öbür cihaza gönder, orada “İçe aktar” de. Kayıtlar birleşir, daha yeni olan kazanır.'),

    h('p.dipnot.ortala', {}, `Hayat 1.0 · veriler yalnızca bu cihazda`));
}

function kategoriFormu(ctx, k) {
  const x = { ...k }, A = ctx.db.ayarlar;
  let kelimeler = (A.anahtarKelimeler[x.id] || []).join(', ');
  const renkler = h('div.cipler', {}, RENKLER.map((r) => h('button.renk', { type: 'button', 'aria-label': r, 'aria-pressed': String(r === x.renk), css: { '--k': r }, onclick: (e) => {
    x.renk = r; for (const b of renkler.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
  } })));
  const kaydet = () => {
    if (!x.ad?.trim()) return ctx.toast('Ad gerekli');
    const kayit = yaz(ctx.db, 'kategoriler', { ...x, ad: x.ad.trim(), ikon: x.ikon || 'kisi' });
    ayarYaz(ctx.db, { anahtarKelimeler: { ...A.anahtarKelimeler, [kayit.id]: kelimeler.split(',').map((s) => s.trim().toLocaleLowerCase('tr')).filter(Boolean) } });
    ctx.panel.kapat(); ctx.kaydet();
  };
  ctx.panel.ac({ baslik: x.id ? 'Kategori' : 'Yeni kategori', sag: { metin: 'Kaydet', fn: kaydet }, govde: [
    h('div.grup', {}, h('input.baslik', { placeholder: 'Ad', value: x.ad, oninput: (e) => { x.ad = e.target.value; } })),
    h('h3.gb', {}, 'Renk'), renkler,
    h('h3.gb', {}, 'Anahtar kelimeler'),
    h('div.grup', {}, h('textarea.not', { rows: 2, placeholder: 'virgülle: spor, antrenman, salon', oninput: (e) => { kelimeler = e.target.value; } }, kelimeler)),
    x.id && h('div.grup', {}, h('button.hucre.tehlike', { type: 'button', onclick: () => {
      if (canli(ctx.db.etkinlikler).some((e) => e.kategoriId === x.id)) return ctx.toast('Bu kategoride etkinlik var; önce onları taşı');
      sil(ctx.db, 'kategoriler', x.id); ctx.panel.kapat(); ctx.kaydet();
    } }, 'Sil')),
  ] });
}

async function disaAktar(ctx) {
  const ok = await dosyaPaylas(ctx, JSON.stringify(disaAktarim(ctx.db), null, 1), dosyaAdi(), 'application/json');
  if (ok) ctx.toast('Dışa aktarıldı');
}

async function iceAktar(ctx, input) {
  const f = input.files?.[0]; input.value = '';
  if (!f) return;
  try {
    const gelen = JSON.parse(await f.text());
    const once = structuredClone(ctx.db);
    const { db, ozet } = birlestir(ctx.db, gelen);
    db.ayarlar.sonEsitleme = new Date().toISOString();
    ctx.db = db; ctx.kaydet();
    ctx.toast(`${ozet.eklendi} eklendi, ${ozet.guncellendi} güncellendi, ${ozet.silindi} silindi`, () => { ctx.db = once; ctx.kaydet(); });
  } catch (e) { ctx.toast('İçe aktarılamadı: ' + e.message); }
}

async function takvimeAktar(ctx) {
  const ev = canli(ctx.db.etkinlikler).filter((e) => e.tekrar && (!e.tekrar.bitisTarihi || e.tekrar.bitisTarihi >= ctx.simdi().tarih));
  if (!ev.length) return ctx.toast('Aktarılacak tekrarlı etkinlik yok');
  if (await dosyaPaylas(ctx, icsOlustur(ev, { stamp: damga(), ad: 'Hayat rutinleri' }), 'hayat-rutinler.ics', 'text/calendar'))
    ctx.toast(`${ev.length} rutin hazır: listeden Takvim’i seçin`);
}

export { svg, IKON };
