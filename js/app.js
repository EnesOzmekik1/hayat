// Açılış, sekme yönlendirme, panel ve bildirim. Ekranlar js/ui/ altında.
import { yukle, kaydet as depola } from './store.js';
import { simdi, haftaBasi, ayAnahtari } from './date.js';
import { h, $ } from './ui/dom.js';
import * as bugun from './ui/bugun.js';
import * as hafta from './ui/hafta.js';
import * as ay from './ui/ay.js';
import * as hedefler from './ui/hedefler.js';
import * as ayarlar from './ui/ayarlar.js';
import { etkinlikFormu } from './ui/ekle.js';

export const SURUM = '1.0.0';
const EKRANLAR = { bugun, hafta, ay, hedefler, ayarlar };

const ctx = {
  db: yukle(),
  durum: { sekme: 'bugun', gun: simdi().tarih, hafta: haftaBasi(simdi().tarih), ay: ayAnahtari(simdi().tarih), hedefAy: ayAnahtari(simdi().tarih) },
  simdi: () => simdi(),
  kaydet() {
    try { depola(ctx.db); } catch (e) { ctx.toast('Kaydedilemedi: ' + e.message); }
    ctx.ciz();
  },
  git(sekme, d = {}) { Object.assign(ctx.durum, d, { sekme }); ctx.ciz(); window.scrollTo(0, 0); },
  ciz() {
    const e = $('ekran');
    e.replaceChildren(EKRANLAR[ctx.durum.sekme].ciz(ctx));
    for (const b of document.querySelectorAll('[data-sekme]')) b.classList.toggle('aktif', b.dataset.sekme === ctx.durum.sekme);
    $('fab').hidden = ctx.durum.sekme === 'ayarlar';
  },
  panel: {
    /** ac({baslik, govde, sol:{metin,fn}, sag:{metin,fn}}) */
    ac({ baslik, govde, sol, sag }) {
      const p = $('panel');
      const dugme = (d, cls) => (d ? h('button.' + cls, { onclick: d.fn }, d.metin) : h('span'));
      p.replaceChildren(h('div.cubuk', {}, dugme(sol || { metin: 'Kapat', fn: ctx.panel.kapat }, 'metin'), h('h2', {}, baslik), dugme(sag, 'metin.kalin')), h('div.govde', {}, govde));
      p.hidden = false; $('perde').hidden = false; document.body.classList.add('kilit');
      p.querySelector('.govde').scrollTop = 0;
    },
    kapat() { $('panel').hidden = true; $('perde').hidden = true; document.body.classList.remove('kilit'); },
  },
  toast(metin, geriAl) {
    const t = $('toast'), b = t.querySelector('button');
    t.querySelector('span').textContent = metin;
    b.hidden = !geriAl; b.textContent = 'Geri al';
    b.onclick = () => { geriAl(); t.classList.remove('goster'); };
    t.classList.add('goster');
    clearTimeout(ctx._tt); ctx._tt = setTimeout(() => t.classList.remove('goster'), geriAl ? 6000 : 3000);
  },
};

for (const b of document.querySelectorAll('[data-sekme]')) b.addEventListener('click', () => ctx.git(b.dataset.sekme));
$('perde').addEventListener('click', () => ctx.panel.kapat());
$('fab').addEventListener('click', () => {
  const d = ctx.durum, tarih = d.sekme === 'bugun' ? d.gun : simdi().tarih;
  etkinlikFormu(ctx, { tarih });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ctx.panel.kapat(); });
// Gün değişince (uygulama arka planda açık kalırsa) Bugün ekranı yeni güne geçsin
let sonGun = simdi().tarih;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const t = simdi().tarih;
  if (t !== sonGun) { if (ctx.durum.gun === sonGun) ctx.durum.gun = t; sonGun = t; }
  if ($('panel').hidden) ctx.ciz();
});
setInterval(() => { if (!document.hidden && $('panel').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && ['bugun', 'hafta'].includes(ctx.durum.sekme)) ctx.ciz(); }, 60000);

ctx.ciz();
bugun.havaBaslat?.(ctx);
window.__hayat = ctx; // tarayıcı testleri için

// Çevrimdışı çalışma: yalnızca HTTPS'te (yerel geliştirmede ?sw=1 ile). Finans K-11 kalıbı.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw=1/.test(location.search))) {
  const vardi = !!navigator.serviceWorker.controller;
  let yenilendi = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (vardi && !yenilendi) { yenilendi = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
