// Yedek kaynak: Open-Meteo (anahtar yok). Saatlik değerler MGM gibi 3 saatlik dilimlere ortalanır. (ISTERLER 9.4)
// WMO hava kodları MGM hadise kodlarına yaklaşık eşlenir, böylece ikon/metin tek tablodan gelir.
import { hadise } from './mgm.js';

export const URL_OM = 'https://api.open-meteo.com/v1/forecast';

const WMO = (c) => (c === 0 ? 'A' : c === 1 ? 'AB' : c === 2 ? 'PB' : c === 3 ? 'CB' : c === 45 || c === 48 ? 'SIS'
  : [51, 53, 55, 56, 57, 61].includes(c) ? 'HY' : [63, 66].includes(c) ? 'Y' : [65, 67].includes(c) ? 'KY'
  : c === 71 || c === 77 ? 'HKY' : c === 73 || c === 85 ? 'K' : c === 75 || c === 86 ? 'YKY'
  : c === 80 ? 'HSY' : c === 81 ? 'SY' : c === 82 ? 'KSY' : c >= 95 ? 'GSY' : 'CB');

export function omAdres({ lat, lon }) {
  const p = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'Europe/Istanbul', forecast_days: '6', wind_speed_unit: 'kmh',
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,precipitation,pressure_msl',
    hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation_probability',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,relative_humidity_2m_max,relative_humidity_2m_min,wind_speed_10m_max,wind_direction_10m_dominant',
  });
  return `${URL_OM}?${p}`;
}

const ort = (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : null);
const yuv = (x) => (x == null ? null : Math.round(x * 10) / 10);
// Open-Meteo yerel saat verir ('2026-11-30T15:00'); İstanbul +03:00 sabit.
const iso = (t) => new Date(t + ':00+03:00').toISOString();

/** Ham yanıtı ortak biçime çevirir (saf). simdiMs: şu an (geçmiş dilimleri atlamak için). */
export function omDonustur(j, cekimZamani = new Date().toISOString(), simdiMs = Date.now()) {
  const H = j.hourly, out = [];
  for (let i = 0; i + 2 < H.time.length; i += 3) {
    if (Number(H.time[i].slice(11, 13)) % 3) { i -= 2; continue; }      // 3'ün katı saatten başla
    const r = [i, i + 1, i + 2], v = (k) => r.map((x) => H[k][x]).filter((x) => x != null);
    const bit = new Date(Date.parse(iso(H.time[i])) + 3 * 3600e3).toISOString();
    if (Date.parse(bit) <= simdiMs) continue;
    const kodlar = v('weather_code');
    out.push({ bas: iso(H.time[i]), bit, sicaklik: yuv(ort(v('temperature_2m'))), hissedilen: yuv(ort(v('apparent_temperature'))),
      ...hadise(WMO(Math.max(...kodlar))), nem: Math.round(ort(v('relative_humidity_2m'))), ruzgarHiz: Math.round(ort(v('wind_speed_10m'))),
      ruzgarMaks: Math.round(Math.max(...v('wind_gusts_10m'))), ruzgarYon: H.wind_direction_10m[i + 1], yagisOlasilik: Math.max(...v('precipitation_probability')) });
  }
  const C = j.current, D = j.daily;
  return {
    kaynak: 'openmeteo', cekimZamani, veriZamani: iso(C.time),
    simdi: { sicaklik: C.temperature_2m, ...hadise(WMO(C.weather_code)), nem: C.relative_humidity_2m, ruzgarHiz: Math.round(C.wind_speed_10m),
      ruzgarYon: C.wind_direction_10m, yagisMm: C.precipitation, basinc: Math.round(C.pressure_msl) },
    saatlik: out.slice(0, 16),
    gunluk: D.time.slice(1, 6).map((t, k) => {
      const i = k + 1;
      return { tarih: t, enDusuk: Math.round(D.temperature_2m_min[i]), enYuksek: Math.round(D.temperature_2m_max[i]), ...hadise(WMO(D.weather_code[i])),
        nemMin: D.relative_humidity_2m_min[i], nemMaks: D.relative_humidity_2m_max[i], ruzgarHiz: Math.round(D.wind_speed_10m_max[i]), ruzgarYon: D.wind_direction_10m_dominant[i] };
    }),
    bugun: { enDusuk: Math.round(D.temperature_2m_min[0]), enYuksek: Math.round(D.temperature_2m_max[0]) },
  };
}

export async function omGetir(konum, { fetchFn = fetch, signal } = {}) {
  const r = await fetchFn(omAdres(konum), { signal });
  if (!r.ok) throw new Error('Open-Meteo ' + r.status);
  return omDonustur(await r.json());
}
