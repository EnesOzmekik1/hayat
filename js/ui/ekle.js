// Ekle/Düzenle panelleri, etkinlik ayrıntısı ve sekreter giriş kutusu. (ISTERLER 6.5, 8)
import { h, svg, IKON } from './dom.js';
import { yaz, sil, canli } from '../store.js';
import { etkinlikHatalari, gorevHatalari } from '../model.js';
import { ornekler } from '../recur.js';
import { cakisanlar } from '../slots.js';
import { gunEkle, uzunTarih, GUN_KISA, dk, saat } from '../date.js';
import { ayristir, varsayilanBitis } from '../parse-tr.js';
import { musaitlik } from '../secretary.js';
import { icsOlustur, damga } from '../ics.js';

const yedek = (ctx) => structuredClone(ctx.db);
const geriAlFn = (ctx, s) => () => { ctx.db = s; ctx.kaydet(); };
export const kategori = (ctx, id) => ctx.db.kategoriler.find((k) => k.id === id) || { ad: '', renk: '#8e8e93' };

/** Dosyayı iOS paylaşım menüsüyle paylaşır; yoksa indirir. */
export async function dosyaPaylas(ctx, icerik, ad, tip) {
  const file = new File([icerik], ad, { type: tip });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: ad }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: ad });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

const hucre = (etiket, ...icerik) => h('label.hucre', {}, h('span', {}, etiket), ...icerik);
const anahtar = (deger, onchange) => h('input.anahtar', { type: 'checkbox', checked: !!deger, onchange });

function kategoriSecici(ctx, secili, onSec) {
  const kutu = h('div.cipler', { role: 'radiogroup', 'aria-label': 'Kategori' });
  const ciz = () => kutu.replaceChildren(...canli(ctx.db.kategoriler).map((k) =>
    h('button.cip', { type: 'button', role: 'radio', 'aria-checked': String(k.id === secili), css: { '--k': k.renk }, onclick: () => { secili = k.id; onSec(k.id); ciz(); } }, k.ad)));
  ciz();
  return kutu;
}

/**
 * Etkinlik formu. deger: etkinlik alanları (id varsa düzenleme). ornekTarih: tekrarlı etkinliğin dokunulan örneği.
 */
export function etkinlikFormu(ctx, deger = {}, { ornekTarih, baslik = deger.id ? 'Düzenle' : 'Yeni etkinlik', onKayit } = {}) {
  const A = ctx.db.ayarlar;
  const e = { kategoriId: 'kisisel', tumGun: false, ...structuredClone(deger) };
  if (!e.tarih) e.tarih = ctx.simdi().tarih;
  if (!e.tumGun && !e.baslangic) { const s = Math.min(23 * 60, Math.ceil(ctx.simdi().dk / 30) * 30 + 30); e.baslangic = saat(s); }
  if (!e.tumGun && !e.bitis) e.bitis = varsayilanBitis(e.baslangic, A.varsayilanSureDk);
  if (ornekTarih && e.istisnalar?.[ornekTarih]?.baslangic) Object.assign(e, { baslangic: e.istisnalar[ornekTarih].baslangic, bitis: e.istisnalar[ornekTarih].bitis });
  const ilk = structuredClone(e);
  let onayli = false;

  const uyari = h('div.uyari', { hidden: true, 'aria-live': 'polite' });
  const oneriler = h('div.cipler', { hidden: true });
  const kaydetBtn = { metin: 'Kaydet', fn: () => kaydet() };

  const inp = (alan, attrs = {}) => h('input', { value: e[alan] ?? '', oninput: (ev) => { e[alan] = ev.target.value; kontrol(); }, ...attrs });
  const saatSatirlari = h('div', {}, hucre('Başlangıç', inp('baslangic', { type: 'time' })), hucre('Bitiş', inp('bitis', { type: 'time' })));
  const gunCipleri = h('div.cipler.gunler', {}, GUN_KISA.map((g, i) => h('button.cip', { type: 'button', 'aria-pressed': String(!!e.tekrar?.gunler.includes(i + 1)), onclick: (ev) => {
    const gl = new Set(e.tekrar.gunler); gl.has(i + 1) ? gl.delete(i + 1) : gl.add(i + 1);
    e.tekrar.gunler = [...gl].sort(); ev.currentTarget.setAttribute('aria-pressed', String(gl.has(i + 1))); kontrol();
  } }, g)));
  const tekrarAlani = h('div', {}, gunCipleri, hucre('Tekrar bitişi', h('input', { type: 'date', value: e.tekrar?.bitisTarihi || '', oninput: (ev) => { e.tekrar.bitisTarihi = ev.target.value || undefined; } })));
  const gorunurluk = () => { saatSatirlari.hidden = e.tumGun; tekrarAlani.hidden = !e.tekrar; };

  function kontrol() {
    onayli = false; kaydetBtn.metin = 'Kaydet';
    const sag = document.querySelector('#panel .cubuk .kalin'); if (sag) sag.textContent = 'Kaydet';
    uyari.hidden = true; oneriler.hidden = true;
    if (e.tumGun || etkinlikHatalari({ ...e, baslik: e.baslik || 'x' }).length) return;
    const tarihler = e.tekrar ? ornekler([{ ...e, id: '_', deleted: false }], e.tarih, gunEkle(e.tarih, 56)).map((o) => o.tarih) : [e.tarih];
    const orn = ornekler(canli(ctx.db.etkinlikler), e.tarih, gunEkle(e.tarih, 56));
    const cak = tarihler.flatMap((t) => cakisanlar(orn, t, e.baslangic, e.bitis, e.id));
    if (!cak.length) { uyari.hidden = false; uyari.className = 'uyari iyi'; uyari.textContent = 'Boşsun, çakışma yok.'; return; }
    uyari.hidden = false; uyari.className = 'uyari';
    uyari.textContent = 'Çakışma: ' + [...new Set(cak.map((o) => `${e.tekrar ? uzunTarih(o.tarih).split(' ').slice(0, 2).join(' ') + ' ' : ''}${o.baslangic}–${o.bitis} ${o.baslik}`))].slice(0, 3).join(', ');
    if (!e.tekrar) {
      const m = musaitlik(ctx.db, { tarih: e.tarih, baslangic: e.baslangic, bitis: e.bitis, haricId: e.id }, { bugun: ctx.simdi().tarih, simdiDk: ctx.simdi().dk });
      if (m.oneriler.length) oneriler.replaceChildren(h('span.ipucu', {}, 'Boş saatler:'), ...m.oneriler.map((o) => h('button.cip', { type: 'button', onclick: () => {
        Object.assign(e, { tarih: o.tarih, baslangic: o.bas, bitis: o.bit }); yenidenCiz();
      } }, `${o.tarih === e.tarih ? '' : uzunTarih(o.tarih).split(' ').slice(0, 2).join(' ') + ' '}${o.bas}–${o.bit}`)));
      oneriler.hidden = !m.oneriler.length;
    }
  }

  function kaydet(kapsam) {
    const hatalar = etkinlikHatalari(e);
    if (hatalar.length) return ctx.toast(hatalar[0]);
    if (!uyari.hidden && uyari.className === 'uyari' && !onayli) {
      onayli = true; const sag = document.querySelector('#panel .cubuk .kalin'); if (sag) sag.textContent = 'Yine de kaydet';
      return ctx.toast('Çakışma var. Yine de kaydetmek için tekrar dokun.');
    }
    // Tekrarlı etkinliğin bir örneği düzenleniyorsa: yalnızca bu / tümü
    if (e.id && ilk.tekrar && ornekTarih && !kapsam) {
      const yalnizSaat = e.baslik === ilk.baslik && e.kategoriId === ilk.kategoriId && e.tarih === ilk.tarih && !e.tumGun && JSON.stringify(e.tekrar) === JSON.stringify(ilk.tekrar);
      return secim(ctx, 'Tekrarlanan etkinlik', [
        yalnizSaat && { metin: `Yalnızca bu (${uzunTarih(ornekTarih)})`, fn: () => kaydet('bu') },
        { metin: 'Tüm tekrarlar', fn: () => kaydet('tumu') },
      ], !yalnizSaat ? 'Başlık, kategori veya tekrar değiştiği için yalnızca tümüne uygulanabilir.' : '');
    }
    const s = yedek(ctx);
    if (kapsam === 'bu') {
      const orj = ctx.db.etkinlikler.find((x) => x.id === e.id);
      yaz(ctx.db, 'etkinlikler', { id: e.id, istisnalar: { ...(orj.istisnalar || {}), [ornekTarih]: { baslangic: e.baslangic, bitis: e.bitis } } });
    } else {
      const k = { ...e, baslik: e.baslik.trim() };
      if (k.tumGun) { delete k.baslangic; delete k.bitis; }
      if (!k.tekrar) delete k.istisnalar;
      const kayit = yaz(ctx.db, 'etkinlikler', k);
      onKayit?.(kayit);
    }
    ctx.panel.kapat(); ctx.kaydet();
    ctx.toast(e.id ? 'Güncellendi' : 'Eklendi', geriAlFn(ctx, s));
  }

  function govde() {
    const tarihEtiket = e.tekrar ? 'Başlangıç tarihi' : 'Tarih';
    return [
      h('div.grup', {}, h('input.baslik', { placeholder: 'Başlık', value: e.baslik || '', autocomplete: 'off', oninput: (ev) => { e.baslik = ev.target.value; } })),
      h('h3.gb', {}, 'Kategori'), kategoriSecici(ctx, e.kategoriId, (id) => { e.kategoriId = id; }),
      h('div.grup', {},
        hucre('Tüm gün', anahtar(e.tumGun, (ev) => { e.tumGun = ev.target.checked; if (!e.tumGun && !e.baslangic) { e.baslangic = '09:00'; e.bitis = varsayilanBitis('09:00', A.varsayilanSureDk); } gorunurluk(); kontrol(); })),
        hucre(tarihEtiket, inp('tarih', { type: 'date', required: true })),
        saatSatirlari),
      uyari, oneriler,
      h('div.grup', {},
        hucre(h('span.ikonlu', {}, svg(IKON.tekrar), 'Her hafta tekrarla'), anahtar(!!e.tekrar, (ev) => {
          e.tekrar = ev.target.checked ? { tur: 'haftalik', gunler: [Number(new Date(e.tarih + 'T12:00').getDay() || 7)] } : undefined;
          yenidenCiz();
        })),
        tekrarAlani),
      h('div.grup', {},
        hucre('Konum', inp('konum', { placeholder: 'İsteğe bağlı' })),
        h('textarea.not', { placeholder: 'Not', rows: 3, oninput: (ev) => { e.not = ev.target.value; } }, e.not || '')),
      e.id && h('div.grup', {}, h('button.hucre.tehlike', { type: 'button', onclick: () => silSor(ctx, ctx.db.etkinlikler.find((x) => x.id === e.id), ornekTarih) }, 'Sil')),
    ];
  }
  function yenidenCiz() {
    ctx.panel.ac({ baslik, govde: govde(), sag: kaydetBtn });
    gorunurluk(); kontrol();
  }
  yenidenCiz();
  if (!e.baslik) setTimeout(() => document.querySelector('#panel input.baslik')?.focus(), 50);
}

/** Basit seçim paneli (iOS işlem sayfası gibi). */
export function secim(ctx, baslik, secenekler, aciklama = '') {
  ctx.panel.ac({ baslik, sol: { metin: 'Vazgeç', fn: ctx.panel.kapat }, govde: [
    aciklama && h('p.dipnot', {}, aciklama),
    h('div.grup', {}, secenekler.filter(Boolean).map((s) => h('button.hucre.link' + (s.tehlike ? '.tehlike' : ''), { type: 'button', onclick: s.fn }, s.metin))),
  ] });
}

export function silSor(ctx, e, ornekTarih) {
  const s = yedek(ctx);
  const bitti = (m) => { ctx.panel.kapat(); ctx.kaydet(); ctx.toast(m, geriAlFn(ctx, s)); };
  if (e.tekrar && ornekTarih) {
    return secim(ctx, 'Sil', [
      { metin: `Yalnızca bu (${uzunTarih(ornekTarih)})`, tehlike: true, fn: () => {
        yaz(ctx.db, 'etkinlikler', { id: e.id, istisnalar: { ...(e.istisnalar || {}), [ornekTarih]: { iptal: true } } }); bitti('Bu tekrar iptal edildi');
      } },
      { metin: 'Bundan sonrakiler', tehlike: true, fn: () => {
        if (ornekTarih <= e.tarih) sil(ctx.db, 'etkinlikler', e.id);
        else yaz(ctx.db, 'etkinlikler', { id: e.id, tekrar: { ...e.tekrar, bitisTarihi: gunEkle(ornekTarih, -1) } });
        bitti('Sonraki tekrarlar silindi');
      } },
      { metin: 'Tüm tekrarlar', tehlike: true, fn: () => { sil(ctx.db, 'etkinlikler', e.id); bitti('Silindi'); } },
    ]);
  }
  sil(ctx.db, 'etkinlikler', e.id); bitti('Silindi');
}

export function yapildiDegistir(ctx, o) {
  const e = ctx.db.etkinlikler.find((x) => x.id === o.etkinlikId);
  const l = new Set(e.tamamlananlar || []);
  l.has(o.tarih) ? l.delete(o.tarih) : l.add(o.tarih);
  yaz(ctx.db, 'etkinlikler', { id: e.id, tamamlananlar: [...l].sort() });
  ctx.kaydet();
}

/** Bir örneğin ayrıntısı. */
export function etkinlikDetay(ctx, o) {
  const e = ctx.db.etkinlikler.find((x) => x.id === o.etkinlikId);
  const k = kategori(ctx, e.kategoriId);
  ctx.panel.ac({ baslik: '', sag: { metin: 'Düzenle', fn: () => etkinlikFormu(ctx, e, { ornekTarih: o.tarih }) }, govde: [
    h('div.detay', { css: { '--k': k.renk } },
      h('h2', {}, e.baslik),
      h('p', {}, uzunTarih(o.tarih) + (o.tumGun ? ' · tüm gün' : ` · ${o.baslangic}–${o.bitis}`)),
      h('p.ikincil', {}, k.ad + (e.tekrar ? ' · her hafta ' + e.tekrar.gunler.map((g) => GUN_KISA[g - 1]).join(', ') : '') + (o.kaydirildi ? ' · bu hafta saati değişti' : '')),
      e.konum && h('p.ikincil.ikonlu', {}, svg(IKON.konum), e.konum),
      e.not && h('p.not-metin', {}, e.not)),
    h('div.grup', {},
      h('button.hucre.link', { type: 'button', onclick: () => { yapildiDegistir(ctx, o); ctx.panel.kapat(); } }, o.yapildi ? 'Yapılmadı olarak işaretle' : 'Yapıldı olarak işaretle'),
      h('button.hucre.link', { type: 'button', onclick: async () => {
        const ics = icsOlustur([e], { stamp: damga() });
        if (await dosyaPaylas(ctx, ics, 'hayat-etkinlik.ics', 'text/calendar')) ctx.toast("Listeden Takvim'i seçin");
      } }, 'Takvime ekle')),
    h('div.grup', {}, h('button.hucre.tehlike', { type: 'button', onclick: () => silSor(ctx, e, o.tarih) }, 'Sil')),
  ] });
}

/** Görev formu. */
export function gorevFormu(ctx, deger = {}) {
  const g = { bitti: false, ...structuredClone(deger) };
  const tarihInp = h('input', { type: 'date', value: g.tarih || '', oninput: (ev) => { g.tarih = ev.target.value || undefined; } });
  const kaydet = () => {
    if (g.sureDk === '' || g.sureDk == null) delete g.sureDk; else g.sureDk = Number(g.sureDk);
    const hata = gorevHatalari(g);
    if (hata.length) return ctx.toast(hata[0]);
    const s = yedek(ctx);
    yaz(ctx.db, 'gorevler', { ...g, baslik: g.baslik.trim() });
    ctx.panel.kapat(); ctx.kaydet(); ctx.toast(g.id ? 'Görev güncellendi' : 'Görev eklendi', geriAlFn(ctx, s));
  };
  ctx.panel.ac({ baslik: g.id ? 'Görev' : 'Yeni görev', sag: { metin: 'Kaydet', fn: kaydet }, govde: [
    h('div.grup', {}, h('input.baslik', { placeholder: 'Görev', value: g.baslik || '', oninput: (ev) => { g.baslik = ev.target.value; } })),
    h('div.grup', {},
      hucre('Tarih', tarihInp),
      hucre('Süre (dk)', h('input', { type: 'number', inputmode: 'numeric', min: 5, step: 5, placeholder: 'Plan önerisi için', value: g.sureDk ?? '', oninput: (ev) => { g.sureDk = ev.target.value; } }))),
    h('p.dipnot', {}, 'Tarihsiz bırakılabilir. Süre girilirse sekreter görevi haftanın boş saatlerine yerleştirmeyi önerir.'),
    h('h3.gb', {}, 'Kategori'), kategoriSecici(ctx, g.kategoriId, (id) => { g.kategoriId = id; }),
    g.id && h('div.grup', {}, h('button.hucre.tehlike', { type: 'button', onclick: () => {
      const s = yedek(ctx); sil(ctx.db, 'gorevler', g.id); ctx.panel.kapat(); ctx.kaydet(); ctx.toast('Görev silindi', geriAlFn(ctx, s));
    } }, 'Sil')),
  ] });
  if (!g.baslik) setTimeout(() => document.querySelector('#panel input.baslik')?.focus(), 50);
}

/** Sekreter giriş kutusu: yazı/dikte → önizleme. */
export function sekreterKutusu(ctx) {
  const inp = h('input', { type: 'text', enterkeyhint: 'send', autocomplete: 'off', placeholder: "Sekreter: “cuma 20:00 yemek”, “perşembe akşam boş muyum”", 'aria-label': 'Sekretere yaz' });
  const gonder = (ev) => {
    ev.preventDefault();
    const metin = inp.value.trim(); if (!metin) return;
    if (sekreterIsle(ctx, metin)) inp.value = '';
  };
  return h('form.sekreter', { onsubmit: gonder }, inp, h('button', { type: 'submit', 'aria-label': 'Gönder' }, svg(IKON.gonder)));
}

export function sekreterIsle(ctx, metin) {
  const { tarih: bugun, dk: simdiDk } = ctx.simdi();
  const p = ayristir(metin, { bugun, kelimeler: ctx.db.ayarlar.anahtarKelimeler });
  if (p.tur === 'soru') { musaitlikPaneli(ctx, p, metin); return true; }
  if (p.tur === 'gorev') { gorevFormu(ctx, { baslik: p.baslik, tarih: p.tarih, kategoriId: p.kategoriId }); return true; }
  const e = { baslik: p.baslik, tarih: p.tarih, kategoriId: p.kategoriId || 'kisisel', tekrar: p.tekrar };
  if (p.baslangic) Object.assign(e, { baslangic: p.baslangic, bitis: p.bitis || varsayilanBitis(p.baslangic, ctx.db.ayarlar.varsayilanSureDk) });
  else if (p.pencere) Object.assign(e, { baslangic: p.pencere.bas, bitis: varsayilanBitis(p.pencere.bas, ctx.db.ayarlar.varsayilanSureDk) });
  etkinlikFormu(ctx, e, { baslik: 'Önizleme' });
  if (!p.baslangic) ctx.toast('Saat anlaşılamadı; lütfen kontrol et.');
  return true;
}

function musaitlikPaneli(ctx, p, metin) {
  const { tarih: bugun, dk: simdiDk } = ctx.simdi();
  const m = musaitlik(ctx.db, p, { bugun, simdiDk });
  ctx.panel.ac({ baslik: 'Müsaitlik', govde: [
    h('p.dipnot', {}, `“${metin}”`),
    h('div.cevap' + (m.bos ? '.bos' : '.dolu'), {}, m.bos ? h('b', {}, 'Boşsun') : h('b', {}, 'Doluysun'), h('p', {}, m.metin.replace(/^Doluysun: /, ''))),
    m.oneriler.length && h('h3.gb', {}, 'En yakın boş saatler'),
    m.oneriler.length && h('div.grup', {}, m.oneriler.map((o) => h('button.hucre.link', { type: 'button', onclick: () =>
      etkinlikFormu(ctx, { baslik: p.baslik || '', tarih: o.tarih, baslangic: o.bas, bitis: o.bit }) }, `${uzunTarih(o.tarih)} · ${o.bas}–${o.bit}`))),
    m.bos && h('div.grup', {}, h('button.hucre.link', { type: 'button', onclick: () => {
      const bas = p.baslangic || p.pencere?.bas || '09:00';
      etkinlikFormu(ctx, { baslik: p.baslik || '', tarih: p.tarih, baslangic: bas, bitis: p.bitis || saat(Math.min(1440, dk(bas) + ctx.db.ayarlar.varsayilanSureDk)) });
    } }, 'Bu saate etkinlik ekle')),
  ] });
}
