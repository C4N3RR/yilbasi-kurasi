# Gizli Noel Baba

Telefonlar için Türkçe yılbaşı hediye çekilişi.

1. Caner ana sayfadan odayı açar ve sekiz soruluk mini testi tamamlar.
2. Havuz ekranındaki davet bağlantısını arkadaşlarına gönderir. Her katılımcı bu bağlantıyı açıp adıyla teste başlar.
3. Caner listedeki herkesi gördüğünde **Kurayı çek** düğmesine basar. Herkesin ekranında animasyon başlar, ardından kişisel sonuç ve PDF görünür.

Caner’in cihazı odanın verilerini tarayıcıda saklar. Bağlantı için PeerJS sinyal sunucusu ve WebRTC kullanılır. Katılımcıların sonuçları alabilmesi için Caner’in sayfası açık ve telefonun ekranı uyanık kalmalıdır. Canlı bağlantı kurulamazsa katılımcı havuz ekranından şifreli katılım kodunu kopyalayıp Caner’e özelden yollar. Caner bu kodu havuza ekler ve kura sonrasında kişi başına şifreli sonuç bağlantısını özelden paylaşabilir. Sonuç bağlantısı, testin doldurulduğu tarayıcıyı gerektirir. Bu yol PeerJS bağlantısına ihtiyaç duymaz. Katılımcılar tarayıcı verilerini sakladıkları sürece aynı bağlantıdan kendi sonuçlarını yeniden açabilir. Gerçek çekilişten önce prova yapmak için ayrı bir tarayıcı profili kullanabilirsiniz.

## Çalıştırma

```sh
npm ci
npm run dev
npm run build
```

GitHub Pages için yayın kaynağı `main` dalındaki `/docs` klasörüdür. Kaynak değişikliklerinin ardından yeniden derleyip `docs` değişikliklerini de gönderin.

Yenilenen sorular için oda ve bağlantı sürümü değiştirildi; önceki odaların sayısal yanıtları yeni sorularla karışmaz. Yeni bir oda ve davet bağlantısı kullanın.

## Soru tasarımı

Sorular kişilik testi veya hediye tahmin motoru değildir. Yaşanmış alışkanlıklar ve kullanım engelleri, somut hediye fikirlerine ipucu verir. Araştırma dayanakları: [kullanım kolaylığı](https://doi.org/10.1086/675737), [deneyim hediyeleri](https://doi.org/10.1093/jcr/ucw067), [manevi anlam](https://doi.org/10.1016/j.jcps.2017.06.002).
