// Hedefler ekranı: ay seçici, kartlar, ilerleme, ay sonunda taşıma. (ISTERLER 5, 6.4)
import { h, svg, IKON } from './dom.js';
import { canli, yaz, sil } from '../store.js';
import { hedefHatalari } from '../model.js';
import { ilerleme, kalanGun } from '../hedef.js';
import { ayMetni, ayKaydir } from '../date.js';
import { kategori } from './ekle.js';

export function ciz(ctx) {
  const ay = ctx.durum.hedefAy, bugun = ctx.simdi().tarih, buAy = bugun.slice(0, 7);
  const hs = canli(ctx.db.hedefler).filter((x) => x.ay === ay);
  const git = (n) => ctx.git('hedefler', { hedefAy: ayKaydir(ay, n) });
  // Geçen aydan bitmemiş, sorulmamış hedefler
  const onceki = ay === buAy ? canli(ctx.db.hedefler).filter((x) => x.ay === ayKaydir(buAy, -1) && !x.tasimaSoruldu && !ilerleme(x, ctx.db.etkinlikler).bitti) : [];

  return h('div.sayfa', {},
    h('header.buyuk', {}, h('div', {}, h('p.ust', {}, 'Hedefler'), h('h1', {}, ayMetni(ay))),
      h('div.gezgin', {},
        h('button', { 'aria-label': 'Önceki ay', onclick: () => git(-1) }, svg(IKON.geri)),
        h('button', { 'aria-label': 'Sonraki ay', onclick: () => git(1) }, svg(IKON.ileri)))),
    onceki.length && h('div.ozet', {}, h('b', {}, `Geçen aydan ${onceki.length} hedef bitmedi`),
      h('p', {}, onceki.map((x) => x.baslik).join(', ') + '. Bu aya taşınsın mı?'),
      h('div.satir', {},
        h('button.metin.kalin', { onclick: () => {
          for (const x of onceki) {
            yaz(ctx.db, 'hedefler', { id: x.id, tasimaSoruldu: true });
            const { id, createdAt, updatedAt, elleSayi, bitti, tasimaSoruldu, ...kopya } = x;
            yaz(ctx.db, 'hedefler', { ...kopya, ay: buAy });
          }
          ctx.kaydet(); ctx.toast('Hedefler bu aya taşındı');
        } }, 'Taşı'),
        h('button.metin', { onclick: () => { for (const x of onceki) yaz(ctx.db, 'hedefler', { id: x.id, tasimaSoruldu: true }); ctx.kaydet(); } }, 'Hayır'))),
    ay === buAy && h('p.dipnot', {}, `Ayın bitmesine ${kalanGun(bugun)} gün.`),
    hs.length ? h('div.kartlar', {}, hs.map((x) => kart(ctx, x))) : h('p.bos-metin.ortala', {}, 'Bu ay için hedef yok.'),
    h('button.oneri-dugme', { onclick: () => hedefFormu(ctx, { ay, tur: 'sayi', kategoriId: 'spor' }) }, 'Hedef ekle'),
    h('p.dipnot', {}, 'Sayı hedefleri, aynı kategoride “yapıldı” işaretlediğin etkinliklerden kendiliğinden sayılır.'));
}

function kart(ctx, x) {
  const p = ilerleme(x, ctx.db.etkinlikler), k = kategori(ctx, x.kategoriId);
  return h('div.hedef-kart' + (p.bitti ? '.bitti' : ''), { css: { '--k': k.renk, '--oran': String(p.oran) } },
    h('button.hedef-ana', { onclick: () => hedefFormu(ctx, x) }, h('span.ikincil', {}, k.ad), h('b', {}, x.baslik),
      x.tur === 'sayi' && h('span.buyuk-sayi', {}, `${p.sayi}`, h('small', {}, ` / ${p.hedef}`))),
    x.tur === 'sayi'
      ? h('div.satir', {}, h('div.ilerleme', {}, h('i')),
        h('button.adim', { 'aria-label': 'Elle bir azalt', onclick: () => { yaz(ctx.db, 'hedefler', { id: x.id, elleSayi: (Number(x.elleSayi) || 0) - 1 }); ctx.kaydet(); } }, '−'),
        h('button.adim', { 'aria-label': 'Elle bir ekle', onclick: () => { yaz(ctx.db, 'hedefler', { id: x.id, elleSayi: (Number(x.elleSayi) || 0) + 1 }); ctx.kaydet(); } }, '+'))
      : h('button.tamam' + (x.bitti ? '.secili' : ''), { 'aria-pressed': String(!!x.bitti), onclick: () => { yaz(ctx.db, 'hedefler', { id: x.id, bitti: !x.bitti }); ctx.kaydet(); } }, svg(IKON.tik), x.bitti ? 'Tamamlandı' : 'Tamamla'));
}

function hedefFormu(ctx, deger) {
  const x = { ...deger };
  const sayiAlani = h('label.hucre', {}, h('span', {}, 'Hedef sayı'), h('input', { type: 'number', inputmode: 'numeric', min: 1, value: x.hedefSayi ?? '', oninput: (e) => { x.hedefSayi = Number(e.target.value); } }));
  sayiAlani.hidden = x.tur !== 'sayi';
  const kaydet = () => {
    const hata = hedefHatalari(x);
    if (hata.length) return ctx.toast(hata[0]);
    yaz(ctx.db, 'hedefler', { ...x, baslik: x.baslik.trim() }); ctx.panel.kapat(); ctx.kaydet();
  };
  ctx.panel.ac({ baslik: x.id ? 'Hedef' : 'Yeni hedef', sag: { metin: 'Kaydet', fn: kaydet }, govde: [
    h('div.grup', {}, h('input.baslik', { placeholder: 'Ör. Ayda 16 antrenman', value: x.baslik || '', oninput: (e) => { x.baslik = e.target.value; } })),
    h('div.segment', {}, [['sayi', 'Sayı'], ['tamamla', 'Tamamla']].map(([t, ad]) => h('button', { type: 'button', 'aria-pressed': String(x.tur === t), onclick: (e) => {
      x.tur = t; sayiAlani.hidden = t !== 'sayi';
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    } }, ad))),
    h('div.grup', {}, sayiAlani,
      h('label.hucre', {}, h('span', {}, 'Ay'), h('input', { type: 'month', value: x.ay, oninput: (e) => { x.ay = e.target.value; } }))),
    h('h3.gb', {}, 'Kategori'),
    h('div.cipler', {}, canli(ctx.db.kategoriler).map((k) => h('button.cip', { type: 'button', role: 'radio', 'aria-checked': String(k.id === x.kategoriId), css: { '--k': k.renk }, onclick: (e) => {
      x.kategoriId = k.id; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-checked', String(b === e.currentTarget));
    } }, k.ad))),
    x.id && h('div.grup', {}, h('button.hucre.tehlike', { type: 'button', onclick: () => { sil(ctx.db, 'hedefler', x.id); ctx.panel.kapat(); ctx.kaydet(); } }, 'Sil')),
  ] });
}
