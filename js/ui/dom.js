// Küçük DOM yardımcıları. CSP inline stile izin vermediği için renkler CSS değişkeniyle (setProperty) verilir.
export function h(tag, attrs = {}, ...cocuklar) {
  const [ad, ...siniflar] = tag.split('.');
  const el = document.createElement(ad || 'div');
  if (siniflar.length) el.className = siniflar.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'css') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  // 0 atlanır: `liste.length && …` kalıbı boş listede 0 döndürür
  for (const c of cocuklar.flat(Infinity)) if (c != null && c !== false && c !== 0) el.append(c instanceof Node ? c : String(c));
  return el;
}

export const $ = (id) => document.getElementById(id);

export const svg = (d, cls = '') => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); if (cls) s.setAttribute('class', cls);
  s.innerHTML = d; // yalnızca uygulamanın sabit ikon yolları
  return s;
};
export const IKON = {
  geri: '<path d="M15 5l-7 7 7 7"/>', ileri: '<path d="M9 5l7 7-7 7"/>', tik: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  ayar: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  kapat: '<path d="M6 6l12 12M18 6L6 18"/>', konum: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
  tekrar: '<path d="M17 2.5l3 3-3 3M20 5.5H8a4 4 0 00-4 4v1M7 21.5l-3-3 3-3M4 18.5h12a4 4 0 004-4v-1"/>',
  gonder: '<path d="M12 19V5M6 11l6-6 6 6"/>',
};

const pTitresim = () => navigator.vibrate?.(8);
export { pTitresim as titresim };
