// MGM (Worker üzerinden). Uçlar ve alan adları mgm.gov.tr'nin kendi betiğinden okundu
// (Scripts/ziko16_js/angularService/ililceler.js, 2026-11-30): merkezler?il=&ilce= → {merkezId, saatlikTahminIstNo, gunlukTahminIstNo};
// sondurumlar?merkezid=; tahminler/saatlik?istno=<saatlikTahminIstNo>; tahminler/gunluk?istno=<merkezId>.
// Yanıtların dizi mi nesne mi olduğu doğrudan görülmedi; ikisi de kabul edilir. (KARARLAR K-08)

/** MGM hadise kodu → metin (sitenin convertHadise tablosu) ve uygulama ikon adı. */
export const HADISE = {
  A: ['Açık', 'gunes'], AB: ['Az Bulutlu', 'azbulut'], PB: ['Parçalı Bulutlu', 'azbulut'], CB: ['Çok Bulutlu', 'bulut'],
  HY: ['Hafif Yağmurlu', 'yagmur'], Y: ['Yağmurlu', 'yagmur'], KY: ['Kuvvetli Yağmurlu', 'yagmur'], KKY: ['Karla Karışık Yağmurlu', 'kar'],
  HKY: ['Hafif Kar Yağışlı', 'kar'], K: ['Kar Yağışlı', 'kar'], KYK: ['Yoğun Kar Yağışlı', 'kar'], YKY: ['Yoğun Kar Yağışlı', 'kar'],
  HSY: ['Hafif Sağanak Yağışlı', 'yagmur'], SY: ['Sağanak Yağışlı', 'yagmur'], KSY: ['Kuvvetli Sağanak Yağışlı', 'yagmur'], MSY: ['Mevzi Sağanak Yağışlı', 'yagmur'],
  DY: ['Dolu', 'yagmur'], GSY: ['Gökgürültülü Sağanak Yağışlı', 'simsek'], KGY: ['Kuvvetli Gökgürültülü Sağanak Yağışlı', 'simsek'],
  SIS: ['Sisli', 'sis'], PUS: ['Puslu', 'sis'], DNM: ['Dumanlı', 'sis'], KF: ['Toz veya Kum Fırtınası', 'ruzgar'], R: ['Rüzgarlı', 'ruzgar'],
  GKR: ['Güneyli Kuvvetli Rüzgar', 'ruzgar'], KKR: ['Kuzeyli Kuvvetli Rüzgar', 'ruzgar'], SCK: ['Sıcak', 'gunes'], SGK: ['Soğuk', 'bulut'], HHY: ['Yağışlı', 'yagmur'],
};
export const hadise = (kod) => ({ hadise: kod || '', hadiseMetin: HADISE[kod]?.[0] || '', ikon: HADISE[kod]?.[1] || 'bulut' });

const ilk = (x) => (Array.isArray(x) ? x[0] : x);
const sayi = (v) => (v == null || v === -9999 || Number.isNaN(Number(v)) ? null : Number(v));

/** Ham MGM yanıtlarını ortak biçime çevirir (saf fonksiyon, test edilir). */
export function mgmDonustur({ sondurum, saatlik, gunluk }, cekimZamani = new Date().toISOString()) {
  const s = ilk(sondurum) || {}, sa = ilk(saatlik) || {}, g = ilk(gunluk) || {};
  const out = {
    kaynak: 'mgm', cekimZamani, veriZamani: s.veriZamani || null,
    simdi: { sicaklik: sayi(s.sicaklik), ...hadise(s.hadiseKodu), nem: sayi(s.nem), ruzgarHiz: sayi(s.ruzgarHiz), ruzgarYon: sayi(s.ruzgarYon),
      yagisMm: sayi(s.yagis00Now), basinc: sayi(s.denizeIndirgenmisBasinc) },
    saatlik: (sa.tahmin || []).map((t) => ({
      bas: t.tarihOnceki || new Date(Date.parse(t.tarih) - 3 * 3600e3).toISOString(), bit: t.tarih,
      sicaklik: sayi(t.sicaklik), hissedilen: sayi(t.hissedilenSicaklik), ...hadise(t.hadise), nem: sayi(t.nem),
      ruzgarHiz: sayi(t.ruzgarHizi), ruzgarMaks: sayi(t.maksimumRuzgarHizi), ruzgarYon: sayi(t.ruzgarYonu),
    })),
    gunluk: [1, 2, 3, 4, 5].filter((i) => g['tarihGun' + i]).map((i) => ({
      tarih: g['tarihGun' + i], enDusuk: sayi(g['enDusukGun' + i]), enYuksek: sayi(g['enYuksekGun' + i]), ...hadise(g['hadiseGun' + i]),
      nemMin: sayi(g['enDusukNemGun' + i]), nemMaks: sayi(g['enYuksekNemGun' + i]), ruzgarHiz: sayi(g['ruzgarHizGun' + i]), ruzgarYon: sayi(g['ruzgarYonGun' + i]),
    })),
  };
  if (out.simdi.sicaklik == null && !out.gunluk.length) throw new Error('MGM yanıtı boş');
  return out;
}

/** Worker üzerinden MGM'den çeker. Konum değişmedikçe istasyon numaraları önbellekte tutulur. */
export async function mgmGetir(konum, workerUrl, { fetchFn = fetch, signal, istasyon } = {}) {
  if (!workerUrl) throw new Error('Worker adresi yok');
  const al = async (yol) => {
    const r = await fetchFn(workerUrl + yol, { signal });
    if (!r.ok) throw new Error('MGM ' + r.status);
    return r.json();
  };
  let m = istasyon;
  if (!m || m.il !== konum.il || m.ilce !== konum.ilce) {
    const x = ilk(await al(`/mgm/merkez?il=${encodeURIComponent(konum.il)}&ilce=${encodeURIComponent(konum.ilce)}`));
    if (!x?.merkezId) throw new Error('MGM istasyonu bulunamadı');
    m = { il: konum.il, ilce: konum.ilce, merkezId: x.merkezId, saatlik: x.saatlikTahminIstNo, gunluk: x.gunlukTahminIstNo || x.merkezId };
  }
  const [sondurum, saatlik, gunluk] = await Promise.all([
    al(`/mgm/sondurum?merkezid=${m.merkezId}`), al(`/mgm/saatlik?istno=${m.saatlik}`), al(`/mgm/gunluk?istno=${m.merkezId}`),
  ]);
  return { ...mgmDonustur({ sondurum, saatlik, gunluk }), istasyon: m };
}
