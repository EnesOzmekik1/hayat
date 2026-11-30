# Hayat

Takvim + günlük planlayıcı + kural tabanlı "özel sekreter" + MGM hava durumu. iPhone'da "Ana Ekrana Ekle" ile kurulan PWA; veriler yalnızca cihazda. İsterler ve kararlar: `~/wiki/projeler/hayat/`.

## Çalıştırma
```
python3 -m http.server 8085      # http://localhost:8085  (service worker için ?sw=1)
npm test                         # node --test test/
node tools/icons.cjs             # ikonları yeniden üretir
```

## Güncelleme yayınlama
Kodu değiştir → `sw.js` içindeki `VERSION`'ı artır → commit + push. Telefon sonraki açılışta yeni sürümü alır.

## MGM Worker
```
cd worker && npx wrangler deploy
```
Çıkan `https://hayat-mgm.<hesap>.workers.dev` adresi uygulamada Ayarlar → Worker adresi alanına yazılır. Adres boşsa uygulama Open-Meteo kullanır.
