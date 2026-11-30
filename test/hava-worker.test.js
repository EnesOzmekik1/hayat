import test from 'node:test';
import assert from 'node:assert/strict';
import { mgmDonustur, mgmGetir } from '../js/weather/mgm.js';
import { omDonustur, omAdres } from '../js/weather/openmeteo.js';
import { getir } from '../js/weather/provider.js';
import { hedefAdres, izinliKaynak } from '../worker/index.js';

// Alan adları mgm.gov.tr betiğinden; değerler örnek.
const MGM = {
  merkez: [{ merkezId: 90614, saatlikTahminIstNo: 17130, gunlukTahminIstNo: 90614 }],
  sondurum: [{ veriZamani: '2026-11-30T09:40:00.000Z', hadiseKodu: 'CB', sicaklik: 5.2, nem: 69, ruzgarHiz: 7.2, ruzgarYon: 40, yagis00Now: 0, denizeIndirgenmisBasinc: 1021.3 }],
  saatlik: [{ tahmin: [{ tarihOnceki: '2026-11-30T09:00:00.000Z', tarih: '2026-11-30T12:00:00.000Z', hadise: 'HKY', sicaklik: 5, hissedilenSicaklik: 5, nem: 69, ruzgarYonu: 45, ruzgarHizi: 10, maksimumRuzgarHizi: 20 }] }],
  gunluk: [{ tarihGun1: '2026-12-01T00:00:00.000Z', enDusukGun1: -2, enYuksekGun1: 3, hadiseGun1: 'K', enDusukNemGun1: 50, enYuksekNemGun1: 90, ruzgarHizGun1: 12, ruzgarYonGun1: 220, tarihGun2: '2026-12-02T00:00:00.000Z', enDusukGun2: -1, enYuksekGun2: 4, hadiseGun2: 'PB' }],
};

test('MGM dönüşümü', () => {
  const r = mgmDonustur(MGM, 'x');
  assert.equal(r.simdi.sicaklik, 5.2);
  assert.equal(r.simdi.hadiseMetin, 'Çok Bulutlu');
  assert.equal(r.simdi.basinc, 1021.3);
  assert.equal(r.saatlik[0].hissedilen, 5);
  assert.equal(r.saatlik[0].hadiseMetin, 'Hafif Kar Yağışlı');
  assert.equal(r.gunluk.length, 2);
  assert.deepEqual([r.gunluk[0].enDusuk, r.gunluk[0].enYuksek, r.gunluk[0].ikon], [-2, 3, 'kar']);
  assert.throws(() => mgmDonustur({}));
});

const yanit = (j, ok = true) => Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(j) });

test('MGM getir: istasyon bulur, doğru uçları çağırır', async () => {
  const cagri = [];
  const f = (u) => { cagri.push(u); const p = new URL(u).pathname; return yanit(MGM[p.split('/').pop()]); };
  const r = await mgmGetir({ il: 'Ankara', ilce: 'Çankaya' }, 'https://w.example', { fetchFn: f });
  assert.equal(r.istasyon.merkezId, 90614);
  assert.ok(cagri.some((u) => u.includes('/mgm/saatlik?istno=17130')));
  assert.ok(cagri.some((u) => u.includes('/mgm/sondurum?merkezid=90614')));
  assert.ok(cagri.some((u) => u.includes('/mgm/gunluk?istno=90614')));
});

function omOrnek() {
  const time = [], n = 48;
  for (let i = 0; i < n; i++) time.push(`2026-11-30T${String(i % 24).padStart(2, '0')}:00`.replace('30T', i < 24 ? '30T' : '01T').replace('2026-11-01', '2026-12-01'));
  const dizi = (v) => Array(n).fill(v);
  return {
    current: { time: '2026-11-30T12:00', temperature_2m: 6.8, relative_humidity_2m: 62, weather_code: 3, wind_speed_10m: 9.4, wind_direction_10m: 30, precipitation: 0, pressure_msl: 1020 },
    hourly: { time, temperature_2m: dizi(4), apparent_temperature: dizi(1), relative_humidity_2m: dizi(70), weather_code: dizi(71), wind_speed_10m: dizi(10), wind_gusts_10m: dizi(25), wind_direction_10m: dizi(90), precipitation_probability: dizi(60) },
    daily: { time: ['2026-11-30', '2026-12-01', '2026-12-02'], weather_code: [3, 73, 0], temperature_2m_max: [7, 3.4, 4.2], temperature_2m_min: [1, 0.4, 0.2], relative_humidity_2m_max: [80, 90, 85], relative_humidity_2m_min: [50, 60, 55], wind_speed_10m_max: [15, 20, 10], wind_direction_10m_dominant: [30, 200, 180] },
  };
}

test('Open-Meteo: 3 saatlik dilimler, kod eşleme', () => {
  const r = omDonustur(omOrnek(), 'x', Date.parse('2026-11-30T09:30:00Z'));
  assert.equal(r.kaynak, 'openmeteo');
  assert.equal(r.saatlik[0].bas, '2026-11-30T09:00:00.000Z'); // 12:00 TR
  assert.equal(r.saatlik[0].hadiseMetin, 'Hafif Kar Yağışlı');
  assert.equal(r.saatlik[0].yagisOlasilik, 60);
  assert.equal(r.gunluk[0].tarih, '2026-12-01');
  assert.equal(r.gunluk[0].hadiseMetin, 'Kar Yağışlı');
  assert.deepEqual(r.bugun, { enDusuk: 1, enYuksek: 7 });
  assert.match(omAdres({ lat: 39.92, lon: 32.85 }), /latitude=39.92&longitude=32.85/);
});

test('sağlayıcı: MGM hata → Open-Meteo yedeği; ikisi de hata → son veri', async () => {
  const f = (u) => (u.includes('open-meteo') ? yanit(omOrnek()) : yanit({}, false));
  const A = { konum: { il: 'Ankara', ilce: 'Çankaya', lat: 39.92, lon: 32.85 }, havaKaynagi: 'mgm', workerUrl: 'https://w.example' };
  const r = await getir(A, { fetchFn: f });
  assert.equal(r.kaynak, 'openmeteo'); assert.equal(r.yedek, true); assert.match(r.mgmHata, /MGM 500/);
  const onceki = { kaynak: 'mgm', simdi: {}, saatlik: [], gunluk: [] };
  const r2 = await getir(A, { fetchFn: () => Promise.reject(new Error('çevrimdışı')), onceki });
  assert.equal(r2.kaynak, 'mgm'); assert.equal(r2.hata, 'çevrimdışı');
  const r3 = await getir({ ...A, havaKaynagi: 'openmeteo' }, { fetchFn: f });
  assert.equal(r3.yedek, false);
});

test('Worker: yalnızca izinli yollar ve parametreler', () => {
  const u = (s) => new URL('https://x.workers.dev' + s);
  assert.equal(hedefAdres(u('/mgm/sondurum?merkezid=90614')).adres, 'https://servis.mgm.gov.tr/web/sondurumlar?merkezid=90614');
  assert.match(hedefAdres(u('/mgm/merkez?il=Ankara&ilce=%C3%87ankaya')).adres, /merkezler\?il=Ankara&ilce=%C3%87ankaya/);
  assert.equal(hedefAdres(u('/mgm/sondurum?merkezid=1;drop')), null);
  assert.equal(hedefAdres(u('/mgm/sondurum?merkezid=1&url=http://evil')), null);
  assert.equal(hedefAdres(u('/mgm/merkez?il=<script>&ilce=x')), null);
  assert.equal(hedefAdres(u('/baska')), null);
  assert.equal(hedefAdres(u('/mgm/saatlik?istno=17130')).sn, 900);
  assert.ok(izinliKaynak('https://enesozmekik1.github.io'));
  assert.ok(izinliKaynak('http://localhost:8085'));
  assert.ok(!izinliKaynak('https://enesozmekik1.github.io.evil.com'));
  assert.ok(!izinliKaynak(null));
});
