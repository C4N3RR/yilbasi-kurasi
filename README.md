# Gizli Noel Baba

Telefonlar için Türkçe yılbaşı hediye çekilişi.

1. Caner ana sayfadan odayı açar ve sekiz soruluk mini testi tamamlar.
2. Havuz ekranındaki davet bağlantısını arkadaşlarına gönderir. Her katılımcı bu bağlantıyı açıp adıyla teste başlar.
3. Caner listedeki herkesi gördüğünde **Kurayı çek** düğmesine basar. Herkesin ekranında animasyon başlar, ardından kişisel sonuç ve PDF görünür.

Caner’in cihazı odanın verilerini tarayıcıda saklar. Bağlantı için PeerJS sinyal sunucusu ve WebRTC kullanılır. Katılımcıların sonuçları alabilmesi için Caner’in sayfası açık ve telefonun ekranı uyanık kalmalıdır. Katılım sorunu yaşanırsa aynı Wi-Fi ağını deneyin. Katılımcılar tarayıcı verilerini sakladıkları sürece aynı bağlantıdan kendi sonuçlarını yeniden açabilir. Gerçek çekilişten önce prova yapmak için ayrı bir tarayıcı profili kullanabilirsiniz.

## Çalıştırma

```sh
npm ci
npm run dev
npm run build
```

GitHub Pages için yayın kaynağı `main` dalındaki `/docs` klasörüdür. Kaynak değişikliklerinin ardından yeniden derleyip `docs` değişikliklerini de gönderin.
