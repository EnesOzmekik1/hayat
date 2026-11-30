// Ay ekranı: takvim ızgarası, kategori noktaları, doluluk tonu. (ISTERLER 6.3)
import { h, svg, IKON } from './dom.js';
import { ornekler } from '../recur.js';
import { canli } from '../store.js';
import { gunEkle, GUN_KISA, ayMetni, ayKaydir, aySonu, haftaBasi, dk } from '../date.js';
import { kategori } from './ekle.js';

export function ciz(ctx) {
  const ay = ctx.durum.ay, bugun = ctx.simdi().tarih;
  const ilk = haftaBasi(ay + '-01'), son = gunEkle(haftaBasi(aySonu(ay)), 6);
  const orn = ornekler(canli(ctx.db.etkinlikler), ilk, son);
  const gunler = [];
  for (let d = ilk; d <= son; d = gunEkle(d, 1)) gunler.push(d);
  const git = (n) => ctx.git('ay', { ay: ayKaydir(ay, n) });

  let x0 = null;
  return h('div.sayfa', {},
    h('header.buyuk', {}, h('div', {}, h('p.ust', {}, 'Ay'), h('h1', {}, ayMetni(ay))),
      h('div.gezgin', {},
        h('button', { 'aria-label': 'Önceki ay', onclick: () => git(-1) }, svg(IKON.geri)),
        ay !== bugun.slice(0, 7) && h('button.metin', { onclick: () => ctx.git('ay', { ay: bugun.slice(0, 7) }) }, 'Bu ay'),
        h('button', { 'aria-label': 'Sonraki ay', onclick: () => git(1) }, svg(IKON.ileri)))),
    h('div.ay-izgara', {
      ontouchstart: (e) => { x0 = e.touches[0].clientX; },
      ontouchend: (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) git(dx < 0 ? 1 : -1); },
    },
    GUN_KISA.map((g) => h('span.ay-gunadi', {}, g)),
    gunler.map((d) => {
      const o = orn.filter((x) => x.tarih === d);
      const dolu = o.reduce((t, x) => t + (x.tumGun ? 120 : dk(x.bitis) - dk(x.baslangic)), 0);
      const renkler = [...new Set(o.map((x) => kategori(ctx, x.kategoriId).renk))].slice(0, 4);
      return h('button.ay-gun' + (d.slice(0, 7) !== ay ? '.disarda' : '') + (d === bugun ? '.bugun' : ''), {
        css: { '--doluluk': String(Math.min(1, dolu / 480)) }, onclick: () => ctx.git('bugun', { gun: d }),
        'aria-label': `${d}: ${o.length} etkinlik`,
      }, h('b', {}, Number(d.slice(8))), h('span.noktalar', {}, renkler.map((r) => h('i', { css: { '--k': r } }))));
    })),
    h('p.dipnot', {}, 'Koyu günler daha dolu. Bir güne dokununca o günün planı açılır.'));
}
