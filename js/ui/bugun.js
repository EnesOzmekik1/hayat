// Bugün ekranı: hava şeridi, sekreter, sabah özeti, zaman çizgisi, görevler, hedefler. (ISTERLER 6.1)
import { h, svg, IKON } from './dom.js';
import { ornekler } from '../recur.js';
import { bosAraliklar } from '../slots.js';
import { canli, yaz } from '../store.js';
import { gunEkle, uzunTarih, dk, saat, sureMetni } from '../date.js';
import { sabahOzeti, planOner } from '../secretary.js';
import { ilerleme } from '../hedef.js';
import { sekreterKutusu, etkinlikFormu, etkinlikDetay, yapildiDegistir, gorevFormu, kategori } from './ekle.js';
import { havaSeridi, havaYenile, sonHava } from './hava.js';

export function havaBaslat(ctx) { havaYenile(ctx); }

export function ciz(ctx) {
  const { tarih: bugun, dk: simdiDk } = ctx.simdi();
  const gun = ctx.durum.gun, buGun = gun === bugun;
  const orn = ornekler(canli(ctx.db.etkinlikler), gun, gun);

  const baslik = h('header.buyuk', {},
    h('div', {}, h('p.ust', {}, buGun ? 'Bugün' : gun < bugun ? 'Geçmiş' : 'İleride'), h('h1', {}, uzunTarih(gun))),
    h('div.gezgin', {},
      h('button', { 'aria-label': 'Önceki gün', onclick: () => ctx.git('bugun', { gun: gunEkle(gun, -1) }) }, svg(IKON.geri)),
      !buGun && h('button.metin', { onclick: () => ctx.git('bugun', { gun: bugun }) }, 'Bugün'),
      h('button', { 'aria-label': 'Sonraki gün', onclick: () => ctx.git('bugun', { gun: gunEkle(gun, 1) }) }, svg(IKON.ileri)),
      h('button', { 'aria-label': 'Ayarlar', onclick: () => ctx.git('ayarlar') }, svg(IKON.ayar))));

  // Sabah özeti: günün ilk açılışında; kapatılınca o gün bir daha gösterilmez
  let ozet = null;
  if (buGun && ctx.db.ozetGun !== bugun) {
    const satirlar = sabahOzeti(ctx.db, { bugun, simdiDk, hava: sonHava(ctx) });
    ozet = h('section.ozet', {}, h('div.ozet-bas', {}, h('b', {}, simdiDk < 720 ? 'Günaydın' : 'Günün özeti'),
      h('button', { 'aria-label': 'Özeti kapat', onclick: () => { ctx.db.ozetGun = bugun; ctx.kaydet(); } }, svg(IKON.kapat))),
    h('ul', {}, satirlar.map((s) => h('li', {}, s))));
  }

  return h('div.sayfa', {}, baslik, havaSeridi(ctx), sekreterKutusu(ctx), ozet,
    zamanCizgisi(ctx, orn, gun, buGun ? simdiDk : null),
    gorevler(ctx, gun, bugun, simdiDk),
    buGun && hedefOzet(ctx, bugun),
    buGun && ctx.db.ozetGun === bugun && h('button.kucuk-link', { onclick: () => { ctx.db.ozetGun = null; ctx.kaydet(); } }, 'Günün özetini göster'));
}

function zamanCizgisi(ctx, orn, gun, simdiDk) {
  const A = ctx.db.ayarlar;
  const tumGun = orn.filter((o) => o.tumGun), saatli = orn.filter((o) => !o.tumGun);
  const ogeler = [
    ...saatli.map((o) => ({ t: dk(o.baslangic), tur: 'blok', o })),
    ...bosAraliklar(orn, A.gunBasi, A.gunSonu, 15).map((b) => ({ t: dk(b.bas), tur: 'bos', b })),
  ].sort((a, b) => a.t - b.t || (a.tur === 'blok' ? -1 : 1));
  const liste = h('div.cizgi');
  let kondu = simdiDk == null;
  for (const x of ogeler) {
    if (!kondu && x.t > simdiDk) { liste.append(simdiCizgisi(simdiDk)); kondu = true; }
    if (x.tur === 'blok') { liste.append(blok(ctx, x.o, simdiDk)); continue; }
    const a = dk(x.b.bas), b = dk(x.b.bit);
    if (!kondu && simdiDk > a && simdiDk < b) {   // şu an bu boşluğun içinde: ikiye böl
      if (simdiDk - a >= 15) liste.append(bosKutu(ctx, gun, x.b.bas, saat(simdiDk)));
      liste.append(simdiCizgisi(simdiDk)); kondu = true;
      const s = Math.ceil(simdiDk / 5) * 5;
      if (b - s >= 15) liste.append(bosKutu(ctx, gun, saat(s), x.b.bit));
    } else liste.append(bosKutu(ctx, gun, x.b.bas, x.b.bit));
  }
  if (!kondu) liste.append(simdiCizgisi(simdiDk));
  return h('section', {}, tumGun.length && h('div.tumgun', {}, tumGun.map((o) => blok(ctx, o))), liste);
}

const simdiCizgisi = (d) => h('div.simdi', { 'aria-label': 'Şu an ' + saat(d) }, h('span', {}, saat(d)));

function blok(ctx, o, simdiDk) {
  const k = kategori(ctx, o.kategoriId);
  const gecti = simdiDk != null && !o.tumGun && dk(o.bitis) <= simdiDk;
  return h('div.blok' + (o.yapildi ? '.yapildi' : '') + (gecti ? '.gecti' : ''), { css: { '--k': k.renk } },
    h('button.blok-ana', { onclick: () => etkinlikDetay(ctx, o) },
      h('span.saat', {}, o.tumGun ? 'Tüm gün' : `${o.baslangic}–${o.bitis}`),
      h('b', {}, o.baslik),
      h('span.alt', {}, [k.ad, o.konum, o.tekrarli && 'her hafta'].filter(Boolean).join(' · '))),
    h('button.tik', { 'aria-label': o.yapildi ? 'Yapılmadı' : 'Yapıldı', 'aria-pressed': String(o.yapildi), onclick: () => yapildiDegistir(ctx, o) }, svg(IKON.tik)));
}

function bosKutu(ctx, gun, bas, bit) {
  return h('button.bos', { onclick: () => etkinlikFormu(ctx, { tarih: gun, baslangic: bas, bitis: saat(Math.min(dk(bit), dk(bas) + ctx.db.ayarlar.varsayilanSureDk)) }) },
    h('span', {}, `${bas}–${bit}`), h('span', {}, 'Boş · ' + sureMetni(dk(bit) - dk(bas))));
}

function gorevler(ctx, gun, bugun, simdiDk) {
  const hepsi = canli(ctx.db.gorevler);
  const gunun = hepsi.filter((g) => g.tarih === gun || (gun === bugun && g.tarih && g.tarih < bugun && !g.bitti));
  const tarihsiz = gun === bugun ? hepsi.filter((g) => !g.tarih && !g.bitti) : [];
  const satir = (g) => h('div.gorev' + (g.bitti ? '.bitti' : ''), {},
    h('button.kutu', { 'aria-label': g.bitti ? 'Geri al' : 'Bitti', 'aria-pressed': String(!!g.bitti), onclick: () => { yaz(ctx.db, 'gorevler', { id: g.id, bitti: !g.bitti }); ctx.kaydet(); } }, svg(IKON.tik)),
    h('button.gorev-ad', { onclick: () => gorevFormu(ctx, g) }, g.baslik,
      h('span.alt', {}, [g.tarih && g.tarih < gun && 'gecikmiş · ' + uzunTarih(g.tarih).split(' ').slice(0, 2).join(' '), g.sureDk && sureMetni(g.sureDk)].filter(Boolean).join(' · '))));
  const plan = gun === bugun ? planOner(ctx.db, { bugun, simdiDk }) : [];
  return h('section', {},
    h('div.bolum-bas', {}, h('h3.gb', {}, 'Görevler'), h('button.metin', { onclick: () => gorevFormu(ctx, { tarih: gun }) }, 'Ekle')),
    h('div.grup', {}, gunun.length ? gunun.sort((a, b) => a.bitti - b.bitti).map(satir) : h('p.bos-metin', {}, 'Bu gün için görev yok.')),
    tarihsiz.length && h('h3.gb', {}, 'Tarihsiz'),
    tarihsiz.length && h('div.grup', {}, tarihsiz.map(satir)),
    plan.length && h('button.oneri-dugme', { onclick: () => planPaneli(ctx, plan) }, `Sekreter: ${plan.length} görevi bu haftaya yerleştir`));
}

function planPaneli(ctx, plan) {
  const secili = new Set(plan.map((_, i) => i));
  const uygula = () => {
    const s = structuredClone(ctx.db);
    for (const [i, p] of plan.entries()) {
      if (!secili.has(i)) continue;
      yaz(ctx.db, 'etkinlikler', { baslik: p.gorev.baslik, kategoriId: p.gorev.kategoriId || 'kisisel', tarih: p.tarih, baslangic: p.bas, bitis: p.bit, not: 'Plan önerisi' });
      yaz(ctx.db, 'gorevler', { id: p.gorev.id, tarih: p.tarih });
    }
    ctx.panel.kapat(); ctx.kaydet();
    ctx.toast(`${secili.size} görev takvime yerleşti`, () => { ctx.db = s; ctx.kaydet(); });
  };
  ctx.panel.ac({ baslik: 'Plan önerisi', sag: { metin: 'Ekle', fn: uygula }, govde: [
    h('p.dipnot', {}, 'Süresi girilmiş, tarihsiz veya gecikmiş görevler bu haftanın boş saatlerine yerleştirildi. İstemediklerinin işaretini kaldır.'),
    h('div.grup', {}, plan.map((p, i) => h('label.hucre', {},
      h('span.yigin', {}, h('b', {}, p.gorev.baslik), h('span.alt', {}, `${uzunTarih(p.tarih)} · ${p.bas}–${p.bit}`)),
      h('input.anahtar', { type: 'checkbox', checked: true, onchange: (ev) => (ev.target.checked ? secili.add(i) : secili.delete(i)) })))),
  ] });
}

function hedefOzet(ctx, bugun) {
  const hs = canli(ctx.db.hedefler).filter((x) => x.ay === bugun.slice(0, 7));
  if (!hs.length) return null;
  return h('section', {},
    h('div.bolum-bas', {}, h('h3.gb', {}, 'Bu ayın hedefleri'), h('button.metin', { onclick: () => ctx.git('hedefler') }, 'Tümü')),
    h('div.grup.dolgu', {}, hs.slice(0, 4).map((x) => {
      const p = ilerleme(x, ctx.db.etkinlikler), k = kategori(ctx, x.kategoriId);
      return h('div.mini-hedef', { css: { '--k': k.renk, '--oran': String(p.oran) } },
        h('span', {}, x.baslik), h('span.sayi', {}, x.tur === 'sayi' ? `${p.sayi}/${p.hedef}` : p.bitti ? 'Tamam' : '—'),
        h('div.ilerleme', {}, h('i')));
    })));
}
