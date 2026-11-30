// Hafta ekranı: 7 sütun, saat ekseni, kaydırma ile hafta değişir. (ISTERLER 6.2)
import { h, svg, IKON } from './dom.js';
import { ornekler } from '../recur.js';
import { canli } from '../store.js';
import { gunEkle, GUN_KISA, dk, AYLAR, haftaBasi } from '../date.js';
import { etkinlikDetay, etkinlikFormu, kategori } from './ekle.js';

const PX = 44; // bir saatin yüksekliği

export function ciz(ctx) {
  const bas = ctx.durum.hafta, bit = gunEkle(bas, 6), { tarih: bugun, dk: simdiDk } = ctx.simdi();
  const orn = ornekler(canli(ctx.db.etkinlikler), bas, bit);
  const saatli = orn.filter((o) => !o.tumGun);
  const A = ctx.db.ayarlar;
  const ilk = Math.floor(Math.min(dk(A.gunBasi), ...saatli.map((o) => dk(o.baslangic))) / 60);
  const son = Math.ceil(Math.max(dk(A.gunSonu), ...saatli.map((o) => dk(o.bitis))) / 60);
  const gunler = [...Array(7)].map((_, i) => gunEkle(bas, i));
  const git = (n) => ctx.git('hafta', { hafta: gunEkle(bas, 7 * n) });
  const ayAdi = (d) => AYLAR[Number(d.slice(5, 7)) - 1];
  const aralik = bas.slice(5, 7) === bit.slice(5, 7) ? `${Number(bas.slice(8))}–${Number(bit.slice(8))} ${ayAdi(bas)}` : `${Number(bas.slice(8))} ${ayAdi(bas)} – ${Number(bit.slice(8))} ${ayAdi(bit)}`;

  const izgara = h('div.hafta-izgara', { css: { '--yuk': `${(son - ilk) * PX}px` } },
    h('div.saatler', {}, [...Array(son - ilk)].map((_, i) => h('span', { css: { '--y': `${i * PX}px` } }, String(ilk + i).padStart(2, '0')))),
    gunler.map((d) => h('div.sutun' + (d === bugun ? '.bugun' : ''), {
      onclick: (ev) => {
        if (ev.target !== ev.currentTarget) return;
        const m = Math.floor((ev.offsetY / PX) * 2) * 30 + ilk * 60;
        etkinlikFormu(ctx, { tarih: d, baslangic: saat2(m), bitis: saat2(Math.min(1440, m + A.varsayilanSureDk)) });
      },
    },
    seritle(saatli.filter((o) => o.tarih === d)).map(({ o, serit, toplam }) => {
      const k = kategori(ctx, o.kategoriId), y = (dk(o.baslangic) / 60 - ilk) * PX, hh = ((dk(o.bitis) - dk(o.baslangic)) / 60) * PX;
      return h('button.hblok' + (o.yapildi ? '.yapildi' : ''), { css: { '--k': k.renk, '--y': `${y}px`, '--h': `${Math.max(hh, 18)}px`, '--sol': `${(serit / toplam) * 100}%`, '--gen': `${100 / toplam}%` }, onclick: () => etkinlikDetay(ctx, o), 'aria-label': `${o.baslangic} ${o.baslik}` },
        h('b', {}, o.baslik), hh >= 34 && h('span', {}, o.baslangic));
    }),
    d === bugun && simdiDk / 60 >= ilk && simdiDk / 60 <= son && h('i.simdi-hat', { css: { '--y': `${(simdiDk / 60 - ilk) * PX}px` } }))));

  // Kaydırma: sola/sağa
  let x0 = null, y0 = null;
  const kap = h('div.hafta-kap', {
    ontouchstart: (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; },
    ontouchend: (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) git(dx < 0 ? 1 : -1);
    },
  },
  h('div.hafta-bas', {}, h('span'), gunler.map((d) => h('button' + (d === bugun ? '.bugun' : ''), { onclick: () => ctx.git('bugun', { gun: d }) },
    h('span', {}, GUN_KISA[gunler.indexOf(d)]), h('b', {}, Number(d.slice(8)))))),
  h('div.hafta-tumgun', {}, h('span'), gunler.map((d) => h('div', {}, orn.filter((o) => o.tumGun && o.tarih === d).map((o) =>
    h('button.tblok', { css: { '--k': kategori(ctx, o.kategoriId).renk }, onclick: () => etkinlikDetay(ctx, o) }, o.baslik))))),
  izgara);

  // 24 saatlik ızgara uzun: açılışta şu anki saatin (bugün yoksa 07:00) biraz üstüne kaydır
  requestAnimationFrame(() => {
    if (window.scrollY > 0 || !izgara.isConnected) return;
    const hedef = (bugun >= bas && bugun <= bit ? Math.max(0, simdiDk / 60 - 1.5) : 7) - ilk;
    window.scrollTo(0, Math.max(0, izgara.getBoundingClientRect().top + hedef * PX - 120));
  });
  return h('div.sayfa', {},
    h('header.buyuk', {}, h('div', {}, h('p.ust', {}, 'Hafta'), h('h1', {}, aralik)),
      h('div.gezgin', {},
        h('button', { 'aria-label': 'Önceki hafta', onclick: () => git(-1) }, svg(IKON.geri)),
        bas !== haftaBasi(bugun) && h('button.metin', { onclick: () => ctx.git('hafta', { hafta: haftaBasi(bugun) }) }, 'Bu hafta'),
        h('button', { 'aria-label': 'Sonraki hafta', onclick: () => git(1) }, svg(IKON.ileri)))),
    kap);
}

/** Çakışan blokları yan yana şeritlere dağıtır: [{o, serit, toplam}] */
function seritle(liste) {
  const out = [];
  let grup = [], grupSon = -1;
  const kapat = () => { const n = Math.max(...grup.map((x) => x.serit)) + 1; for (const x of grup) x.toplam = n; grup = []; };
  for (const o of liste.sort((a, b) => dk(a.baslangic) - dk(b.baslangic))) {
    if (grup.length && dk(o.baslangic) >= grupSon) kapat();
    const dolu = new Set(grup.filter((x) => dk(x.o.bitis) > dk(o.baslangic)).map((x) => x.serit));
    let serit = 0; while (dolu.has(serit)) serit++;
    const x = { o, serit, toplam: 1 }; grup.push(x); out.push(x);
    grupSon = Math.max(grupSon, dk(o.bitis));
  }
  if (grup.length) kapat();
  return out;
}

const saat2 = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
