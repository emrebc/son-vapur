# Son Vapur

İstanbul’da geçen, tek oyunculu bir Three.js korku ve aksiyon oyunu. Karaköy’ün karanlık sokaklarında başlayan kaçış, onuncu bölümde vapurun köprüüstünde son buluyor. Her bölümde A ve B görevlerini tamamla, bölüm sonu yaratığını yen ve açılan geçide ulaş. Yeşil işaretli ikmal yolları ana güzergâha geri bağlanır.

![Karaköy'de oyun içi görünüm](docs/karakoy.jpg)

## Oyna

[Son Vapur’u tarayıcıda oyna](https://zombie.emrebc.com/)

WebGL 2 destekli tarayıcıda masaüstünde fare ve klavyeyle veya telefonda yatay ekranda oynayabilirsin.

### Dokunmatik kontroller

- Sol başparmağını sürükleyerek yürü. Daha ileri iterek koş.
- Sağ tarafta kaydırarak bak. Ateş düğmesini sürükleyerek atış sırasında da yönünü değiştir. M4A1 ve AK-47 / AKM ile seri atış için basılı tut.
- Odak düğmesine dokunarak yakınlaş, yeniden dokunarak çık. Dairesel okla şarjörü değiştir. Birden çok silahın varsa mermi sayısına dokunarak sıradakine geç.
- Sağ üstten feneri açabilir veya oyunu duraklatıp cephaneliğe girebilirsin. Telefonu dik tuttuğunda oyun durur. Yatay konuma dönüp **Devam et** ile sürdür.

### Bilgisayarda çalıştırma

Geliştirme için Node.js 24 ve npm önerilir.

```sh
npm ci
npm run dev
```

[Oyunu aç](http://127.0.0.1:5188/). Müzik otomatik başlamazsa **Jeneriği çal** düğmesine bas. Oyun başlarken fare yakalanır, böylece sağa veya sola sınırsız dönebilirsin. Tarayıcı fareyi yakalayamazsa dönüşü sürdürmek için imleci oyun alanının sağ veya sol kenarında tut. İmleci içeri çekince dönüş durur. Oyun alanına tıklayarak yakalamayı yeniden deneyebilirsin. Görüntü ağır gelirse Ayarlar menüsünden Dengeli veya Performans seç. Ani ışık ve sarsıntıya duyarlılığın varsa başlamadan önce azaltma ayarını aç.

| Girdi | İşlev |
| --- | --- |
| W A S D · Shift | Yürü ve koş |
| Fare · sol tık | Bak ve ateş et. Tabancalarda her atış için tıkla. İki tüfekte de basılı tutabilirsin. |
| Sağ tık basılı | Silahın gez ve arpacığıyla odaklan |
| R · F | Doldur ve el fenerini aç veya kapat |
| 1–6 · tekerlek | Sahip olduğun silahlar arasında geç |
| M · mobilde harita simgesi | Görev rotasını, ikmalleri ve çıkışı göster veya gizle |
| B | Cephaneliği aç veya kapat |
| Esc · P | Duraklat. Yükleme ekranında Esc ana menüye döner. |
| ↑ ↓ · Enter | Menüde seçim yap |

Puanlar, silahlar, kaplamalar ve bölüm ilerlemesi tarayıcıda `son-vapur-01` anahtarına kaydedilir. Her adres ve portun kaydı ayrıdır. Bölüm içinde öldüğünde envanterin ve puanın korunur. Şarjör boşalınca R’ye bas veya tetiğe tekrar dokun. Son kurma hareketi bittiğinde silah yeniden ateşe hazırdır. Yedek cephane sınırsız.

Cephanelikte modeli fareyle sürükleyerek döndürebilir, çift tıklayarak başlangıç açısına dönebilirsin. Önizleme alanı klavye odağındayken sağ ve sol oklarla döndür, Enter ile sıfırla. Tekerlekle yakınlaştır. Sağ tıkla sürükleyerek modeli kaydır. Klasik veya Kamuflaj grubunu aç. Bir kaplamaya tıklayarak seçimi sabitle. Orman, Çöl, Kent ve Kutup desenleri yalnızca görünüşü değiştirir. Kilitli silahlar dahil tüm önizlemeler ücretsizdir. Satın al düğmesinden sonra fiyat ve kalan bakiye görünür. Puan ancak işlem onaylanınca düşer. Yeni silah fabrika kaplamasıyla açılır. Diğer kaplamaların her biri için ayrı onay gerekir.

Her bölüm için oyun dünyasından ayrı bir yükleme görüntüsü var. Çubuk seslerin, dokuların, modellerin, sahne kurulumunun ve ilk karenin tamamlanma durumunu ağırlıklı olarak ölçer. Yüzde, aktarılan dosya boyutunun oranı değildir. Yükleme sırasında oyun süresi işlemez. Eksik bir görsel kaynakta tekrar deneme ve ana menüye dönme seçenekleri sunulur.

## Derleme ve doğrulama

```sh
npm run build
npm run preview
```

[Üretim önizlemesini aç](http://127.0.0.1:4188/). Dağıtımda `dist/` klasörünü bir HTTP sunucusuna koy. Vite geliştirmede ve derlemede kullanılır. Oyunun tüm sesleri, dokuları, modelleri ve fontları yereldir.

```sh
npx playwright install chromium
npm test
```

Chrome yüklü macOS sistemlerinde testler kurulu Chrome’u kullanır. Diğer sistemlerde Playwright Chromium’u kullanır. Test sunucusu kendiliğinden 5196 numaralı portta açılır. Rota testleri oynanış simülasyonuna, görüntü testleri gerçek WebGL çizimine ve tarayıcı etkileşimine bakar. Görsel karşılaştırma için geliştirme sunucusu çalışırken `npm run inspect:canvas` komutunu çalıştır. Seçenekler `QUALITY=0|1|2`, `PORT`, `WIDTH` ve `HEIGHT`. Sonuçlar `artifacts/` altında kalır. `?qa` yalnızca geliştirme sürümünde etkindir.

### Aynı sahnede önce ve sonra

`npm run inspect:impacts` açık geliştirme sunucusundaki Karaköy kepengini, Balat'ta iki isabeti ve iskelede dokuz enfektenin yaklaşmasını kaydeder. Bir kayıt için `PORT=5188 OUTPUT=artifacts/sonra npm run inspect:impacts` çalıştır. Aynı betiği önceki sürümün sunucusuna da yönlendirerek karşılaştırabilirsin. Kareler saniyede 30 adımla ilerler. `report.json` isabet noktalarını, öldürme sayısını, düşmanların yatay yayılımını ve çizim çağrılarını içerir. Gerçek zamanlı performans için `npm run inspect:combat` kullanılır.

## Proje rehberi

- [On bölümde görüş, atış, zombi hareketleri ve cephe geometrisi](docs/OYNANIS.md)
- [İlk 10 depo, oynanış karşılaştırması ve eleştirmen bulguları](docs/ILK-TUR.md)
- [X araştırması ve sonraki denemeler için 135 depo](docs/X-ARASTIRMASI-2026-12-27.md)
- [26 depo, uygulama sırası ve deney sonuçları](docs/AKIS-26.md)
- [Silahların görsel kaynakları, kamuflajlar ve sekiz çevre denemesi](docs/VITRIN.md)
- [Enfekte profilleri, saldırı animasyonları ve Poly Haven kaplamalı çınarlar](docs/ALTI-DEPO.md)
- [Dolaylı ışık, yerel yansımalar, HDR ve ses](docs/AFTERLIGHT.md)
- [Desert Eagle](https://sketchfab.com/3d-models/desert-eagle-cabde59f5cf24effaf80536e35d04e95) · ELIZION · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Oyuna uyarlama bilgileri](public/licenses/elizion.txt)
- [Bölümler ve oyun dengesi](docs/TASARIM.md)
- [Referans oyun, teknik seçimler, beceriler ve lisanslar](docs/REFERANSLAR.md)
- [Blender dosyaları, düzenleme ve oyuna aktarma](docs/BLENDER.md)
- [Doğrulama ve görsel kalite değerlendirmesi](docs/KALITE.md)

`src/game.ts` ve `map.ts` simülasyonu, `view.ts`, `world.ts` ve `film.ts` görüntüyü, `infected.ts`, `anatomy.ts` ve `wardrobe.ts` karakterleri yönetir. `src/audio.ts` ses karışımını, `footsteps.ts` zemin ve hız seçimini, `acoustics.ts` mekân tepkisini, `accents.ts` tek seferlik çevre seslerini içerir. Menü ve HUD için `ui.ts` ve `style.css`, mağaza için `shop.ts` ve `shop.css`, yükleme ekranı için `loading.ts` ve `loading.css`, fare denetimi için `look.ts` dosyalarına bak.

## Ekran görüntüleri

| Balat | Haliç Hastanesi |
| --- | --- |
| ![Gün batımında Balat pazarı](docs/balat.jpg) | ![Hastane koridoru](docs/hastane.jpg) |
| **Kayıp Sarnıç** | **Son İskele** |
| ![Kemerlerde ışık ve su](docs/sarnic.jpg) | ![Rıhtım ve karşı kıyı](docs/iskele.jpg) |
