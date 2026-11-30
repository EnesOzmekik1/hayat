// iPhone Takvim'e aktarım için .ics (RFC 5545). Finans K-16 kalıbı. (ISTERLER 11)
import { gunEkle } from './date.js';

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const metin = (t) => String(t ?? '').replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\r?\n/g, '\\n');
const ymd = (d) => d.replace(/-/g, '');
const hms = (s) => s.replace(':', '') + '00';

const VTIMEZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Istanbul', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
  'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0300', 'TZNAME:+03', 'END:STANDARD', 'END:VTIMEZONE'];

/** etkinlikler: Etkinlik kayıtları. stamp: 'YYYYMMDDTHHMMSSZ'. uyariDk: kaç dk önce uyarı (varsayılan 30). */
export function icsOlustur(etkinlikler, { stamp, uyariDk = 30, ad = 'Hayat' } = {}) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hayat//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${metin(ad)}`, ...VTIMEZONE];
  for (const e of etkinlikler) {
    if (e.deleted) continue;
    L.push('BEGIN:VEVENT', `UID:${e.id}@hayat`, `DTSTAMP:${stamp}`);
    if (e.tumGun) L.push(`DTSTART;VALUE=DATE:${ymd(e.tarih)}`, `DTEND;VALUE=DATE:${ymd(gunEkle(e.tarih, 1))}`);
    else {
      const bitis = e.bitis === '24:00' ? `${ymd(gunEkle(e.tarih, 1))}T000000` : `${ymd(e.tarih)}T${hms(e.bitis)}`;
      L.push(`DTSTART;TZID=Europe/Istanbul:${ymd(e.tarih)}T${hms(e.baslangic)}`, `DTEND;TZID=Europe/Istanbul:${bitis}`);
    }
    if (e.tekrar) {
      let r = `RRULE:FREQ=WEEKLY;BYDAY=${e.tekrar.gunler.map((g) => BYDAY[g - 1]).join(',')}`;
      if (e.tekrar.bitisTarihi) r += `;UNTIL=${ymd(e.tekrar.bitisTarihi)}T235959Z`;
      L.push(r);
      const iptal = Object.entries(e.istisnalar || {}).filter(([, v]) => v.iptal).map(([d]) => d);
      if (iptal.length) L.push(e.tumGun ? `EXDATE;VALUE=DATE:${iptal.map(ymd).join(',')}` : `EXDATE;TZID=Europe/Istanbul:${iptal.map((d) => `${ymd(d)}T${hms(e.baslangic)}`).join(',')}`);
    }
    L.push(`SUMMARY:${metin(e.baslik)}`);
    if (e.konum) L.push(`LOCATION:${metin(e.konum)}`);
    if (e.not) L.push(`DESCRIPTION:${metin(e.not)}`);
    if (!e.tumGun && uyariDk > 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${metin(e.baslik)}`, `TRIGGER:-PT${uyariDk}M`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(katla).join('\r\n') + '\r\n';
}

/** 75 bayttan uzun satırlar CRLF + boşlukla katlanır. */
export function katla(line) {
  const enc = new TextEncoder(), out = [];
  let cur = '', n = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export const damga = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
