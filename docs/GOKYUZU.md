# Son Vapur’da gökyüzü ve bulutlar

Eski gökte yağmur, şafak ve gündüz boyunca birbirine benzeyen, sabit bir benek dokusu vardı. Özellikle vapurun burnundan bakınca o doku kıyının üzerine serilmiş gibi duruyordu. Yeni tasarımda havanın açılması da hikâyenin bir parçası. Karaköy’de yağmur bulutları ayı kapatıyor. Galata’da çatı aralığından ay seçiliyor. Köprüde gri bir sabah, Balat’ta bakır bir gün sonu ve Tersane’de kararan bir gök var. İskelede gün doğarken bulutlar parçalanıyor. Vapurdaki son görüşte göğün daha geniş bir bölümü açılıyor.

## 21–27 Aralık 2026 tarihli X taraması

Yerel saatle 27 Aralık sabahına kadar X’in **Son** akışında beş sorgu kullandım. Gönderi adresine göre tekilleştirince 93 kart göründü. Bu sayı arama sonuçlarındaki alakasız kartları ve aynı konuyu paylaşan farklı hesapları da içeriyor. X’in sıralaması ve görünürlük sınırları nedeniyle haftanın bütün paylaşımlarını kapsadığı söylenemez.

Arama aralığı her sorguda `since:2026-12-21 until:2026-12-28` idi.

- `("volumetric clouds" OR "sky shader" OR "cloud shader" OR "cloud rendering") (github.com OR "open source" OR threejs OR webgl OR #threejs)`
- `("atmospheric scattering" OR "sky rendering" OR "procedural sky" OR skybox) (github.com OR threejs OR shader OR WebGPU OR #gamedev)`
- `("volumetric clouds" OR "cloud rendering" OR "cloud shader") (shader OR rendering OR gamedev OR indiedev OR graphics OR raymarching OR godot)`
- `(clouds OR sky OR skybox) (threejs OR #threejs OR r3f OR webgl OR tsl) -filter:replies`
- `("eanpa-sky" OR "weatherglass" OR "three-clouds" OR "three-atmosphere" OR "volumetric cloud") (sky OR clouds OR github OR shader OR godot)`

### Kodunu incelediğim projeler

| Paylaşım ve depo | Uygulamaya etkisi |
| --- | --- |
| [SkyeShark, 26 Aralık](https://x.com/SkyeSharkie/status/2136770781661302974) ve [27 Aralık](https://x.com/SkyeSharkie/status/2137089724145877455) · [Eanpa Sky](https://github.com/SkyeShark/Eanpa-Sky/tree/WIP-improvements) | Son Vapur’a en uygun fikir [üst yarımkürede ufka daha çok çözünürlük ayırmak](https://github.com/SkyeShark/Eanpa-Sky/blob/WIP-improvements/engine/cloud_panorama_map.js) oldu. Deneysel WebGPU/TSL dalını inceledim. Bizim WebGL sürümümüzde harita üretimi çevrimdışı, yön hesabı GLSL içinde. [Kaynak ve lisans](../tools/sky/NOTICES.md). |
| [hol_0x, 23 Aralık](https://x.com/hol_0x_/status/2135646557831655847) ve [Alex, 27 Aralık](https://x.com/de1lymoon/status/2136946797524169040) · [Takram Three Geospatial](https://github.com/takram-design-engineering/three-geospatial/tree/main/packages/clouds) | [Bulut gölgelendiricisinde](https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/src/shaders/clouds.glsl) yoğunluk, ışığın zayıflaması ve yükseklik ilişkisine baktım. Üreticide ışığın bulut içinde ne kadar yol aldığını ve üstten ne kadar ışık girdiğini ayrı hesapladım. Bu, koyu taban ile aydınlık kenarı ayırıyor. |
| [Yukyo, 25 Aralık](https://x.com/Justadotabs/status/2136561899621740841) · [Weatherglass](https://github.com/breinsp/weatherglass) | Paylaşım yalnızca proje tanıtımını değerlendiriyordu. [Godot için yazılmış kodu](https://github.com/breinsp/weatherglass/blob/main/addons/weatherglass/shaders/clouds.glslinc) ayrıca inceledim. Yerel örtü, katman kalınlığı ve kenarların aşınmasını birbirinden ayırdım. |
| [Jonghwa Kim, 22 Aralık](https://x.com/JH_JonghwaK/status/2135371884623753279) · [Cinder Sky](https://github.com/zezebono/cinder-sky/blob/main/web/public/src/clouds.js) | WebGPU örneğindeki verileri kanallara ayırma, örnekleme noktalarını kaydırma ve doğrudan ışığı ortam ışığından ayırma yaklaşımını inceledim. Bizde üç kanal tek bir 2B haritada taşınıyor. |
| [Piero, 21 Aralık](https://x.com/sharped_net/status/2134841735196885081) · [Lettuce](https://github.com/PieroCastillo/Lettuce) | C++ motorundaki gökyüzü geçişi farklı bir işleme hattına bağlı. Oyuna eklemedim. |
| [xyz, 24 Aralık](https://x.com/xyzpixels/status/2136030997808582871) · [t9t9/weather](https://github.com/t9t9/weather) | Görsel referans olarak inceledim. Depoda açık bir kullanım lisansı göremediğim için kod veya dosya almadım. |

### Diğer paylaşımlar

[Lazy Luigi](https://x.com/theLazyLuigi/status/2136993224853958794) örnekleme maliyetini azaltmayı anlatıyor. Üreticide bulut katmanı dışındaki mesafeleri atlıyorum ve ışık geçirgenliği çok düştüğünde ilerlemeyi durduruyorum. Önceki kareyi yeniden yansıtma tekniğini kullanmadım.

[Alex](https://x.com/Alex_ADEdge/status/2135196050025779461) gün batımında bulutun kendi üzerine düşürdüğü gölgeyi, [Sousu](https://x.com/sousu011216/status/2134845534037053657) ise [denizle birlikte çalışan gökyüzünü](https://x.com/sousu011216/status/2136697733004365920) gösterdi. Son Vapur’da düşük kalite için suyun mevcut dalga normallerinden gökyüzünü örnekleyen bir yansıma ekledim.

[John](https://x.com/JohnSinghi38438/status/2136081599615897706) ay evresi ve bulut örtüsünü birlikte ele alıyor. Galata’da ayın gölgeli kısmı ve üzerinden geçen örtü görünüyor. Ayın evresi oyun için seçildi, gerçek takvime bağlı değil. [Phoenix](https://x.com/PhoenixDSteele/status/2136259871897166199) siluetleri yön bulma açısından ele alıyor. Bu yüzden köprü kirişlerini ve tersane vinçlerini pus içinde kontrol ettim. [Darko’nun](https://x.com/darkosupe/status/2136745562925867114) ışık saçılımı için küçük bir sinir ağı kullanması da incelenen alternatifler arasındaydı. Bu sürümde atmosferi birkaç analitik işlevle hesaplıyorum.

## Nasıl çalışıyor

- [Üretici](../tools/sky/bake.cpp) üç farklı yoğunluk alanını hacim içinde ışın izleyerek oluşturur. Hava örtüsü ile hücresel gürültü birlikte çalışır. Her doğrultuda kırmızı kanal opaklığı, yeşil doğrudan ışığı, mavi gökten gelen dolgu ışığını saklar. İki ışık kanalı opaklıkla ağırlıklandırılır.
- [Gökyüzü](../src/sky.ts) bu değerleri doğrusal renk uzayında işler. Bulutların alt ve üst katmanları farklı hızlarda ilerler. Şekil değişimi küçük ölçekli rüzgârla sınırlıdır. Her karede yeni bir üç boyutlu hava durumu simülasyonu yapılmaz. Bulutların bina ve karakterlerin üzerine hareketli gölgeler düşürmesi bu sürümün kapsamı dışındadır.
- [Dünya](../src/world.ts) ışığı, gökteki diski ve iskele gölgesini aynı yönde tutar. Azaltılmış hareket seçeneği bulut saatini durdurur. İç mekânlarda gökyüzü yüklenmez. Orta ve yüksek kalitede var olan düzlemsel yansıma çalışır. Düşük kalitedeki deniz, ufka ve dalga normaline bağlı yaklaşık bir yansıma kullanır.
- Bölüm başına **bir** kayıpsız WebP yüklenir. Normal harita 3072 × 1024, düşük kalite 1536 × 512 pikseldir. Dosyalar sırasıyla yaklaşık 612–1634 KiB ve 184–467 KiB aralığındadır. Bunlar sıkıştırılmış aktarım boyutlarıdır. Ekran kartı dokuyu açıp ek çözünürlük seviyeleri üretir. Küçük rüzgâr dokusu uygulamada üretilir. Bölüm sona erdiğinde iki doku da serbest bırakılır.

## Yeniden üretme

`public/sky` altındaki altı harita kullanıma hazırdır. Oyun paketine yeni bir çalışma zamanı bağımlılığı eklenmedi. Haritaları yeniden üretmek için Bash, C++17 destekleyen bir derleyici ve Node.js gerekir. Proje kökünde aşağıdakileri çalıştırın.

```sh
npm ci --prefix tools/sky
npm run bake --prefix tools/sky
npm test -- tests/sky.spec.ts
npm run build
```

Üretim altı iş parçacığı kullanır. İstenirse `CXX` ile farklı bir derleyici seçilebilir. Haritaların her birinde opaklık ve ışık verisi bulunduğundan dosyalara fotoğraf optimizasyonu veya renk düzeltmesi uygulamayın.

Yükleme sırasında büyük harita çözülemezse oyun küçük haritayı dener. İkisi de bozuksa veya yükleme 5 saniyeyi aşarsa bölüm üst katman, atmosfer ve ışık kaynağıyla açılır. [Gökyüzü testleri](../tests/sky.spec.ts) iki hata yoluna, çözünürlüğe, ışık yönüne, zamanla değişime, azaltılmış harekete ve bölüm geçişinde dokuların bırakılmasına bakar.

## Yerel doğrulama

- [Önce ve sonra galerisi](../artifacts/gokyuzu/karsilastirma.html) 14 karşılaştırma içeriyor. Galeriyi 1366 × 768, 844 × 390 ve 390 × 844 pencerelerde kontrol ettim. [Kısa kayıtta](../artifacts/gokyuzu/gokyuzu.mp4) dört ayrı sabit kameranın her biri 4 saniye sürüyor. Zaman 8 kat hızlandırıldı.
- [Kamera kayıtlarında](../artifacts/gokyuzu/son/kareler.json) 26 masaüstü ve 26 mobil görünüm önceki sürümle aynı konum, açı ve zamana sahip. Çizim çağrısı sayısı değişmedi. Küre yerine içten çizilen bir kutu kullanıldığı için gökyüzü geçişi başına 1716 üçgen azaldı. Her görünümde iki doku eklendi.
- [Bağımsız görsel incelemede](../artifacts/gokyuzu/elestiri/rapor.md) yedi dış mekânın gökyüzü ortalaması 4,86’dan 7,79’a yükseldi. İnceleme, fotoğraf gerçekçiliği için belirlenen 9,5 eşiğinin altında. En belirgin kusurlar alçak bulutların biçimlerini uzun süre koruması ve yüksek bulutların bazı açılarda aynı noktadan yayılıyor gibi görünmesi.
- 74 testlik [oyun paketi](../artifacts/gokyuzu/log/tests.log) geçti. İki hata senaryosunu ekledikten sonra [dört gökyüzü testini](../artifacts/gokyuzu/log/final-sky.log) tekrar çalıştırdım. Üretim paketindeki iki giriş denemesinde de doğru boyutta tek harita yüklendi. [Masaüstü](../artifacts/gokyuzu/production/desktop.json) ve [dokunmatik ekran benzetimi](../artifacts/gokyuzu/production/touch.json) kayıtlarında hata yok. Temiz üretim altı dosyada [aynı baytları verdi](../artifacts/gokyuzu/log/uyum.log).

### Vapurun burnunda kare zamanlaması

Chrome’da her görünüm için 45 kare ısınma sonrasında 180 tarayıcı kare aralığını kaydettim. Kamera sabitken oyun saatini ilerlettim. [Ham ölçümler](../artifacts/gokyuzu/sure.json) bu bilgisayardaki tarayıcı yenileme hızına bağlı. Bu kısa ölçüm grafik işlemci maliyetini tek başına göstermez. Fiziksel telefon, ısınma ve kalabalık çatışma performansı ölçülmedi.

| Görünüm | Medyan önce → sonra | 95. yüzdelik önce → sonra | Çizim çağrısı önce → sonra |
| --- | --- | --- | --- |
| 1440 × 810, yüksek | 16,7 → 16,7 ms | 16,7 → 16,7 ms | 150 → 150 |
| 844 × 390, düşük | 16,7 → 16,7 ms | 16,7 → 16,7 ms | 35 → 35 |

Görsel kanıtlar yerel çalışma alanının sürüm kontrolü dışında tutulan `artifacts/gokyuzu` klasöründedir.
