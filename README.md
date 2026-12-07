# Gizli Noel Baba

Telefonlar için Türkçe yılbaşı hediye çekilişi. Herkes aynı GitHub Pages adresinden adını yazar, sekiz soruyu cevaplar ve ortak havuza katılır. Davet veya katılım kodu paylaşılmaz. Sonuçlar otomatik görünür; katılımcı sonucunu aynı tarayıcıdan tekrar açabilir.

Organizatörün tarayıcısı bir defalık özel bağlantıyla yetkilendirilir. Herkese açık sayfada **Caner** yazmak yönetici yetkisi vermez. Caner testi tamamlayınca havuzda **Kurayı çek** düğmesini görür. Kura başladıktan sonra yeni katılım kabul edilmez ve her tarayıcı yalnızca kendisine çıkan kişiyi görür.

Site arayüzü GitHub Pages üzerinde, ortak oda OpenAI Sites üzerinde ayrı bir Worker ve veritabanında çalışır. Organizatör anahtarı depoda veya dağıtılan arayüzde yer almaz.

## Çalıştırma

```sh
npm ci
npm run dev
npm run build
```

GitHub Pages için yayın kaynağı `main` dalındaki `/docs` klasörüdür. Yeni derlemeyi kaynakla birlikte gönderin. Yerel ortam için ayrı bir oda servisi kullanmak isterseniz `VITE_RAFFLE_API` ayarını değiştirebilirsiniz.

## Soru tasarımı

Sorular kişilik testi değildir. Alışkanlıklar ve kullanım engelleri, hediye seçene ipucu verir. Araştırma dayanakları: [kullanım kolaylığı](https://doi.org/10.1086/675737), [deneyim hediyeleri](https://doi.org/10.1093/jcr/ucw067), [manevi anlam](https://doi.org/10.1016/j.jcps.2017.06.002).
