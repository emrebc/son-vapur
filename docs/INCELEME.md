# Son Vapur · Yüzey, koşu ve mekân incelemesi

Bu çalışma [önceki depo taramasının](X-ARASTIRMASI-2026-12-27.md) devamı. Aynı gönderi iki taramaya da girmiş olabilir. Aşağıdaki sayılar önceki listeye eklenmemeli.

## X'te neye bakıldı?

Makine ve X tarihlerine göre 21–27 Aralık 2026, Türkiye saatiyle 27 Aralık sabahındaki taramaya kadar. X'in son gönderiler görünümünde beş sorgu 21 Aralık'a kadar tarandı. Görünen gönderi metinleri incelendi, ilgili uzun repo listeleri genişletildi. Kısa tanıtımlar, oyuncu itirazları ve konu dışı sonuçlarla birlikte **75 farklı gönderi kartı** görüldü. Bu sayı X'in toplam gönderi sayısını, tam okunmuş tüm dizileri veya 75 ayrı yazılım projesini ifade etmiyor. Özel, silinmiş, indekslenmemiş veya aramada gösterilmeyen paylaşımlar kapsam dışında.

Her satırda `since:2026-12-21 until:2026-12-28` süzgeci kullanıldı. Gün içindeki arama sonuçları değişebilir.

| Sorgu | Görülen kart |
|---|---:|
| `("head bob" OR headbob OR "camera bob" OR viewbob) (game OR sprint OR fps OR camera)` | 7 |
| `("camera shake" OR "camera sway" OR "head bobbing") (fps OR gamedev OR sprint OR running OR sickness)` | 37 |
| `(PBR OR photorealistic OR "seamless texture") (materials OR textures) (github.com OR "open source") -filter:replies` | 11 |
| `("environment art" OR "3D game" OR "3D environment") (github.com OR "free assets" OR "open source") (Blender OR threejs OR photorealistic OR gamedev)` | 13 |
| `("camera shake" OR headbob OR "camera_shakify" OR "camera rig" OR "camera bob") ("github.com" OR "open source" OR threejs) -filter:replies` | 7 |

## Gönderiden oyun dosyasına

| Kaynak ve tarih | Uygulama | Oyuna giren içerik |
|---|---|---|
| [Mert Çobanov · 24 Aralık](https://x.com/mertcobanov/status/2136050759099683270) | [Peel](https://github.com/cobanov/peel/tree/0701de15d2c2187955969dde70420c1bf98029cf) içindeki `reliefMaps` çevrimdışı çalıştırıldı. | Mevcut Poly Haven sıva ve metal taramalarından iki adet 512 × 512 ayrıntı haritası üretildi. Kırmızı ve yeşil kanallar yüzey normalinin yatay ve düşey bileşenlerini, mavi kanal pürüzlülüğü taşıyor. [Üretim betiği](../scripts/bake-grain.mjs) ve [lisans](../public/licenses/peel.txt). |
| [samsom32450 · 24 Aralık](https://x.com/samsom32450/status/2136129069398012111) | [VibeTextureDesigner](https://github.com/ViniCortez/VibeTextureDesigner/tree/700b795700bb27eab2ff5ee6f46924d3ade12208) malzeme kütüphanesinden boyalı sıva, paslı demir ve pirinç tanımları okundu. | [Malzeme değerleri](../src/materialSamples.json) kaplama üretiminde ve pencere çerçevelerinde kullanıldı. Kir, nem ve yüzey kabartması ayrı ele alındı. Rust uygulaması çalıştırılmadı. [Lisans](../public/licenses/vibe-texture-designer.txt). |
| [mika_systems · 26 Aralık](https://x.com/mika_systems/status/2136823578846699694) | [Camera Shakify](https://github.com/EatTheFuture/camera_shakify/tree/a59d9f91dd899dd5e8539dec1e7d5d2c69516920) içindeki iki 24 Hz kamera kaydı filtrelendi. | [Örnekleyici](../tools/sample-gait.py), yürüyüş ve koşu verilerinden uzun yönelimi ayırıyor. [Kamera](../src/stride.ts) yalnızca küçük düşey ve yatış ayrıntılarını alıyor. Blender eklentisi dağıtılmıyor. [Veri lisansı CC0](../public/licenses/camera-shakify.txt). |
| [mirku21 · 23 Aralık](https://x.com/mirku21/status/2135480609807958517) | [Manifold](https://github.com/elalish/manifold) ile kapalı, köşeleri yuvarlatılmış ve altı delikli pencere kasası üretildi. | [Çerçeve betiği](../tools/ferry-rim.py) delik sayısını ve katı modelin geçerliliğini kontrol ediyor. [Vapur](../src/ferry.ts) milimetre cinsinden veriyi bir defa metreye dönüştürüp aynı geometriyi kullanıyor. |

Dört yeni kaynağın hiçbiri oyuncunun tarayıcısında harici bir servise bağlanmıyor. Çalıştırma sırasında yeni bir npm paketi gerekmiyor.

### Oyuncu geri bildirimlerinin karşılığı

- [0xKevix](https://x.com/0xKevix/status/2136920436201881937) ve [rewind02](https://x.com/rewind02/status/2135708387006411060) ile ilişkilendirilen adım ritmi için ayağın teması, ses, silah ve kamera kat edilen mesafeyi paylaşıyor. Duvara koşmak adım üretmiyor.
- [NopeButton26](https://x.com/NopeButton26/status/2134939829641355731) ve [13z_game](https://x.com/13z_game/status/2135976306068312101) gibi oyuncuların rahatsızlık ve kapatma talepleri doğrultusunda Ayarlar ekranına **Kamera salınımı** eklendi. Kapalı, Hafif ve Doğal seçilebiliyor. Genel hareket azaltma, tercih edilen seviyeyi silmeden salınımı kapatıyor.
- [MCubedStudioBE](https://x.com/MCubedStudioBE/status/2135627732482462140) ve [kkduds](https://x.com/kkduds/status/2134848316256944573) ile ilişkili yön değişimi ve nişan sorunları için yatış kademeli uygulanıyor. Nişan salınımı bastırıyor. Merkezden atılan mermi, kameranın gerçek konumundan başlıyor.

### Diğer adayların kararı

- [20 maddelik araç listesi](https://x.com/wtf4uk/status/2136875193201053778) içindeki Three.js projede çalışıyor. [Recast Navigation](https://github.com/recast-navigation/recastnavigation) ve [Rapier](https://github.com/dimforge/rapier) ile on bölümün yürünebilir hatları ve oyuncu kapsülü yeniden sınandı. [Testlerin kaynakları](../tools/campaign).
- [OneMoreTechGuy](https://x.com/OneMoreTechGuy/status/2136268859162140684) listesinden mevcut Poly Haven taramaları ve FFmpeg kullanıldı. glTF Transform önceki model araçlarında kalıyor. Aynı model için ikinci bir görüntüleyici eklenmedi.
- [AKhomssi](https://x.com/AKhomssi/status/2135104771040194760) listesindeki Material Maker ile önceki eğrilik hesabı korundu. Çevrimdışı ışın izleme ve gürültü giderme bu gerçek zamanlı tarayıcı sahnesi için ölçülmüş bir fayda sunmadığından eklenmedi.
- [doodi_dev](https://x.com/doodi_dev/status/2134865192999657929) tarafından işaret edilen panorama yaklaşımı değerlendirildi. Vapurda kıyı ve güverte farklı uzaklıklarda hareket ettiği için üç boyutlu kıyı silueti korundu. Salon camlarındaki ufuk, görüş yönüne göre hesaplanan bir görsel efekttir. Camların arkasında ikinci bir oynanabilir şehir sahnesi yoktur.

## Aynı koşullarda tekrar

Depo kökünde, üretim için yukarıdaki sabit sürümler ve FFmpeg ile şu komutlar kullanılır. Python tarafındaki Manifold paketi 4.0.0 sürümündedir. Üretilmiş dosyalar projede hazırdır.

```sh
node scripts/bake-grain.mjs /path/to/peel /path/to/VibeTextureDesigner
python3 tools/sample-gait.py /path/to/camera_shakify/shake_data.py > src/strideSamples.ts
python3 tools/ferry-rim.py
./node_modules/.bin/prettier --write src/strideSamples.ts src/materialSamples.json
npm test --prefix tools/campaign
npm run check:format
npm run build
npm test
```

[Otomatik gerileme testleri](../tests/stride.spec.ts) salınım ve adım sayısını altı kare hızında denetler. Ayrıca eski kayıtların taşınmasını, hareket azaltmayı, 667 × 375 ekranı ve salon banklarının yürüme ile atış üzerindeki etkisini kontrol eder.

## Eleştirmenler neyi reddetti?

Üç ajan ilk değerlendirmede sabitledikleri ölçütlerle kendi alanlarını tekrar test etti. Eşik her alan için ayrı ayrı 9,50. Puanlar belirli sahne ve hareket örnekleri için verilmiş öznel değerlendirmelerdir. Gerçek kullanıcı testi ve genel oyun puanı için bu veriler yetersizdir.

| Alan | Puanların sırası | Kabulde belirleyici olan değişiklik |
|---|---|---|
| Koşu kamerası | 6,00 → **9,60** | Adım sesleriyle kamera aynı fiziksel hareketi takip ediyor. Nişan, yön değişikliği ve ayarlar karşılaştırıldı. |
| Kaplamalar | 8,05 → 9,21 → 9,40 → **9,52** | İskele tahta derzleri ve tekrar eden beyaz leke düzeldi. Balat'ta renk düzeltmesi bina rengi uygulandıktan sonraya taşındı. |
| 3B çevre | 7,00 → 9,00 → 9,30 → 9,50 → **9,65** | Baca 79 cm içeri sarkıyordu. Çatıya oturtuldu. Salonun kullanım amacı, köprüüstü girişi ve mahallelerin farklılığı okunur oldu. Son turda tek katmanlı cam ufku ve çift kahve tabelası düzeltildi. |

### Ölçülen farklar

- 24, 30, 60, 90, 120 ve 144 Hz simülasyonlarda iki saniyede 10,5 m koşu ve yedi temas. 60 Hz'de tam düşey hareket aralığı yürüyüşte 27,18 mm, doğal koşuda 50,26 mm, hafifte 25,13 mm, nişan alırken 1,02 mm. Kapalı ve genel hareket azaltma modlarında sıfır. 200 atışta kamera merkezi ve atış başlangıcı örtüştü.
- Karaköy, Balat, Haliç Hastanesi ve Son İskele'de aynı 13 masaüstü ve 9 telefon öykünmesi açısı karşılaştırıldı. Balat'ta aynı sıva örneğinin ortalama renk değerleri masaüstünde 181/91/71, mobilde başlangıçta 179/73/49 ve son turda 179/90/67. Hastanede fener açıkken parlaklığı 10/255'in altında kalan örnekler masaüstünde %38,2'den %21,2'ye, mobilde %38,7'den %19,8'e düştü. Bunlar belirlenen alanlardan alınmış örnekler. Mobil denemeler Chrome öykünmesiyle yürütüldü. Fiziksel telefonda test yapılmadı.
- Karaköy, Galata, Balat ve Son Vapur'da yüksek kalitede 43 sabit masaüstü açısı incelendi. Balat için beş ek görüntü alındı. Kablo çizimi karşılıklı iki duvar olan sokaklarla sınırlandı. Aynı boş parsele bakan cephelerin arkasına tek bir bina hacmi eklendi. İki park yerinde gövde, cam ve yürüme sınırları denendi. Galata'nın ilk otomobili ters yönde karşı kaldırıma alındı. Mermi ve oyuncu çarpışmalarının konumu buna göre güncellendi.
- Sekiz eşlenmiş vapur görüntüsünde kare başına ortalama üçgen sayısı ilk sürümde 473.803, ayrıntılar eklendiğinde 900.981 ve son sürümde 668.240. Salon mobilyalarını su ve güneş gölgesi hesaplarından çıkarma adımında üçgen sayısı %25,8 azaldı. Aynı adımda çizim çağrıları 93,625'ten 99,625'e yükseldi. Başlangıçta ortalama 81,25 çağrı vardı. Ayrıntıların hâlâ bir maliyeti var. Bu sayılar kare hızını ölçmez.

### Yerel kanıt dosyaları

Tarayıcı görüntüleri ve raporlar bu çalışma alanında `artifacts/inceleme` altında bulunuyor. Klasör Git takibi dışında. Galeri kendi içine gömülü 28 orijinal kareyi içeriyor. Video 30 kare/s hızında, 165 karelik sessiz oyun içi hareket kaydı. Zaman sabit adımlarla yürütüldü ve düşmanlar gizlendi. Görsel karşılaştırmada duruş, yürüme, koşu ve nişan geçişleri var.

- [14 sahnelik karşılaştırma](../artifacts/inceleme/karsilastirma.html) ve [Karaköy koşusu](../artifacts/inceleme/kosu/karakoy.mp4)
- [Kamera ölçümleri](../artifacts/inceleme/kosu/sonra/not.md) ve [atışlar](../artifacts/inceleme/kosu/sonra/isabet.json)
- [Yüzey değerlendirmesi](../artifacts/inceleme/yuzey/teslim/not.md) ve [renkler](../artifacts/inceleme/yuzey/teslim/renk.json)
- [Mekân değerlendirmesi](../artifacts/inceleme/mekan/teslim/karar.md) ve [vapurun çapraz açıları](../artifacts/inceleme/mekan/teslim/yan.jpg)
- [Üretim sürümünde masaüstü](../artifacts/inceleme/production-kontrol/desktop.json) ve [telefon öykünmesi](../artifacts/inceleme/production-kontrol/touch.json)

### Bilinen görsel sınırlar

İskele tahtası mobilde biraz daha sıcak görünüyor. Karaköy'de bazı taşların yansıması keskin. Uzak kıyı binalarının bir kısmı köşeli, köprüüstü dış camları mat ve bazı karşılıklı kepenkler birbirine benziyor. Koşu sırasında yan yatışı fazla bulan oyuncular **Ayarlar → Kamera salınımı → Hafif** seçeneğiyle hareketi yarıya indirebilir.

[Balat'taki kablo ve bina düzeltmesi](../artifacts/inceleme/mekan/teslim/balat-yakindan-fark.jpg) ve [galeri ekranlarının doğrulaması](../artifacts/inceleme/log/galeri.log) da yerel kanıtlarda bulunuyor.

### Teslim doğrulaması

[Son Playwright çalıştırması](../artifacts/inceleme/log/teslim-test.log) 71 testin tamamını 2,4 dakikada geçti ve temiz çıkışla tamamlandı. Ara çalıştırmalardan birinin test işçisi sonuçları verdikten sonra kapanışta takıldı, son çalıştırmada bu sorun tekrarlanmadı. Pakette bilerek eksik dosya ve kesilen ağ yüklemesi simüle edilen testler var. Kayıtlardaki bu denemelerin ardından geri dönüş ve yeniden yükleme kontrolleri de geçti.

[Üretim derlemesi](../artifacts/inceleme/log/teslim-build.log), [biçimlendirme](../artifacts/inceleme/log/teslim-bicim.log), [10 bölümün rota ve çarpışma testleri](../artifacts/inceleme/log/rota-son.log) ve [üretim sürümü kontrolleri](../artifacts/inceleme/log/teslim-uretim.log) başarılı. Kaynak verilerden tekrar üretilen çerçeve, kamera örnekleri, iki ayrıntı haritası ve biçimlendirilmiş malzeme dosyası karşılaştırmada eşleşti.
