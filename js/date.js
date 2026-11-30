// Tarih/saat yardımcıları. Tarihler 'YYYY-MM-DD', saatler 'HH:mm' metinleridir (saat dilimi karışmasın diye).
export const TZ = 'Europe/Istanbul';
export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export const GUN_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

const ms = (d) => Date.parse(d + 'T00:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const pad = (n) => String(n).padStart(2, '0');

export const gunEkle = (d, n) => iso(ms(d) + n * 864e5);
export const gunFarki = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
/** 1=Pazartesi … 7=Pazar */
export const haftaGunu = (d) => ((new Date(ms(d)).getUTCDay() + 6) % 7) + 1;
export const haftaBasi = (d) => gunEkle(d, 1 - haftaGunu(d));
export const ayAnahtari = (d) => d.slice(0, 7);
export const aySonu = (m) => { const [y, mo] = m.split('-').map(Number); return iso(Date.UTC(y, mo, 0)); };
export const ayKaydir = (m, n) => { const [y, mo] = m.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, 1)); return iso(t).slice(0, 7); };
export const tarihMi = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(ms(d)) === d;
export const saatMi = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(s);

export const dk = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const saat = (n) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
export function sureMetni(n) {
  const h = Math.floor(n / 60), m = n % 60;
  return [h && `${h} sa`, m && `${m} dk`].filter(Boolean).join(' ') || '0 dk';
}

/** İstanbul saatine göre şu an: {tarih, dk} */
export function simdi(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { tarih: `${p.year}-${p.month}-${p.day}`, dk: Number(p.hour) * 60 + Number(p.minute) };
}

/** '4 Aralık Cuma' */
export const uzunTarih = (d) => `${Number(d.slice(8))} ${AYLAR[Number(d.slice(5, 7)) - 1]} ${GUNLER[haftaGunu(d) - 1]}`;
export const ayMetni = (m) => `${AYLAR[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
