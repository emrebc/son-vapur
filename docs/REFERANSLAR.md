# Tasarım kaynakları

## FPS karşılaştırması

Referans olarak **Back 4 Blood** seçildi. Karşılaştırma yayımlanmış bilgiler, inceleme ve ekran görüntüleri üzerinden yapıldı. İki oyunun aynı donanımda oynandığı bir performans testi yapılmadı.

- [Oyunun tanıtımı](https://store.steampowered.com/app/924970/Back_4_Blood/) karşılaşmaların oyuncuya uyarlanmasını anlatıyor. Son Vapur’da sürülerin başlangıç noktası rota üzerinde önceden seçiliyor. Canı azalan ya da çevrilen oyuncuya daha küçük, yüksek isabetle ilerleyene daha kalabalık bir grup geliyor. Aynı bölümün yeniden oynanmasındaki çeşitlilik, ticari örneğin karşılaşma yönetiminden daha sınırlı.
- [HUD görüntüleri](https://www.newgamenetwork.com/media/30412/back-4-blood-screenshots/) görev bilgisinin üstte, sağlık ve mühimmatın alt köşelerde kalmasının nişan alanını nasıl açık bıraktığını gösteriyor. Son Vapur’da yön oku yol ayrımına göre döner. Boss karşılaşmasında yerini saldırı uyarısı ve boss canına bırakır. Silah siluetleri ve göstergeler oyun için çizildi.
- [GamesRadar incelemesi](https://www.gamesradar.com/back-4-blood-review/) silah kullanım hissi için nitel bir başlangıç noktası oldu. Son Vapur’da sürgü, kovan, silaha göre geri tepme, isabet simgesi, hareketli kafa hedefi ve düşmanın darbeye tepkisi eşleniyor. Prosedürel yüzler, düşme animasyonları ve birbirini tekrar eden mekân parçaları yüksek bütçeli yapımlardan hâlâ ayrılıyor.

## İstanbul ve hastane

[Anadolu Ajansı koridor fotoğrafı](https://www.aa.com.tr/tr/saglik/tekirdag-dr-ismail-fehmi-cumalioglu-sehir-hastanesi-gecen-yil-1-milyon-825-bin-hastaya-hizmet-verdi/3469289), [Medicana Zincirlikuyu](https://www.medicanagoz.com.tr/zincirlikuyu) ve [Çam ve Sakura Şehir Hastanesi](https://www.yapikatalogu.com/proje/saglik-tesisleri-basaksehir-cam-ve-sakura-sehir-hastanesi_1126) görselleri yönlendirme için incelendi. Koridor kavşaklarında asma levha, kapılarda göz hizasında oda numarası ve ayrı birim plakası kullanıldı. Ölçüler oyun içi tercihlerdir. [Perşembe Pazarı fotoğrafları](https://www.moment-expo.com/tr-tr/8/icerikler/makine-tarihi/persembe-pazari-turk-sanayisinin-dogdugu-adres) dükkânların farklı yüksekliklerde ve çıkmalı tabelaları için referans oldu. Fotoğraflar oyuna eklenmedi.

## Teknik inceleme

[Haftalık JavaScript](https://github.com/trending/javascript?since=weekly) ve [TypeScript](https://github.com/trending/typescript?since=weekly) listeleri zamanla değişir. İncelenen seçeneklerin projeye etkisi aşağıdadır.

| Kaynak | Karar |
|---|---|
| [Three.js](https://github.com/mrdoob/three.js) ve [FPS örneği](https://threejs.org/examples/games_fps.html) | WebGL 2, birinci şahıs kamera, PBR malzemeler, gruplu çizim ve yansıma |
| [Vite](https://github.com/vitejs/vite) | TypeScript geliştirici sunucusu, testlerde sabit port ve statik derleme |
| [Pascal Editor](https://github.com/pascalorg/editor) | Mimari düzenleme örneği. Bu ölçekte cepheler kodla üretildi. |
| [GSAP](https://github.com/greensock/GSAP) ve [PixiJS](https://github.com/pixijs/pixijs) | İncelendi. Animasyonlar oyun zamanına bağlandı. HUD için HTML, CSS ve SVG yeterli oldu. |

[Three.js Game Skills](https://github.com/majidmanzarpour/threejs-game-skills/tree/def2d5b2525bde4cfc1a4f4be33049f7a09c60c9) kaynağından altı beceri `.agents/skills/` içine, MIT lisansıyla birlikte alındı. Oynanış sistemleri, grafik, görsel efekt, arayüz, profil çıkarma ve sürüm denetimi için kullanılabilirler. Başlangıç şablonu ve rastgele sayı üreteci bu paketten uyarlandı. Beceri dizini derlemeye girmez.

## Varlıklar ve lisanslar

- [Altı silahın model kaydı ve görsel karşılaştırması](VITRIN.md) her modelin kaynağını gösterir. Beş silah [RetroFleshed oyun lisansı](../public/licenses/retrofleshed.txt), Desert Eagle ise [ELIZION’ın CC BY 4.0 lisansı](../public/licenses/elizion.txt) kapsamında kullanılır. Cephanelik ve oyuncu aynı altı kaynağı kullanır. Eski gövdeler yükleme sorunu için yedek tutulur.
- [Poly Haven dış cepheleri](../public/licenses/coastal-plaster.txt) yosunlu sıva ve dökülmüş boya taramalarının sahiplerini ve kaynaklarını gösterir.

- [Blender kaynakları](BLENDER.md) bu proje için üretilen yüz, eldiven ve mekanik ayrıntıları içerir. İlk geometri Blender’ın Python arayüzüyle oluşturuldu. Oyun bu sahnelerden çıkarılmış GLB dosyalarını ve sayısal yüz verisini kullanır.
- Özgün enstrümantal jenerik ve ilk ses bankaları OpenAI Sound ile üretildi. Yeni isabet bankasında [15 CC0 kaydın 41 kesiti](../public/licenses/impacts.txt) kullanılır. MP3 örnekleri tarayıcıda Web Audio ve HTML ses öğesiyle çalınır. Menü görseli OpenAI ImageGen ile bu oyun için oluşturuldu. Oyun sırasında mekânlar ve karakterler Three.js tarafından gerçek zamanlı çizilir.
- [Mesh2Motion hareket eğrileri](../public/licenses/mesh2motion.txt) ile [iki Poly Haven HDRI haritası](../public/licenses/poly-haven-hdri.txt) CC0 kapsamındadır. `node scripts/bake-infected-motion.mjs` dokuz klibi sabit bir kaynak sürümünden okur. Aynı betiğe yerel GLB klasörü de verilebilir. Oyunun kendisi GitHub'a veya Poly Haven'a bağlanmaz.
- [Three.Quarks](../public/licenses/three-quarks.txt) isabet parçacıklarını çizer. [Yuka](../public/licenses/yuka.txt) kalabalıkta yön seçimine katkı sağlar. [Material Maker](../public/licenses/material-maker.txt) eğrilik hesabı kepenk ve konteyner kaplamalarına uyarlandı. GLB'ler glTF Transform ve [meshoptimizer](../public/licenses/meshoptimizer.txt) ile paketlenir. Three.js'e dahil olan çözücü bu dosyaları tarayıcıda açar.
- [Poly Haven CC0](https://polyhaven.com/license) doku taramaları yerelde JPG olarak saklanır. [Tuğla](https://polyhaven.com/a/broken_brick_wall), [Arnavut kaldırımı](https://polyhaven.com/a/cobblestone_floor_08), [beton](https://polyhaven.com/a/cracked_concrete), [sıva](https://polyhaven.com/a/damaged_plaster), [karo](https://polyhaven.com/a/dirty_tiles), [kot](https://polyhaven.com/a/denim_fabric), [metal levha](https://polyhaven.com/a/metal_plate_02), [sıvalı tuğla](https://polyhaven.com/a/rough_plaster_brick_04), [paslı metal](https://polyhaven.com/a/rusty_metal_03), [kepenk](https://polyhaven.com/a/rusty_metal_shutter) ve [eskitilmiş tahta](https://polyhaven.com/a/weathered_planks) kullanılır.
- Aynı kaynaktan [çöp poşeti](https://polyhaven.com/a/trashbag), [paslı kutu](https://polyhaven.com/a/can_rusted) ve [karton koli](https://polyhaven.com/a/cardboard_box_01) modelleri yerel GLB dosyalarına dönüştürüldü.
- Three.js ve Lucide ile Anton, Barlow Condensed ve IBM Plex Mono yazı tiplerinin lisans metinleri `public/licenses/` altında yer alır ve statik sürüme eklenir. Silah adları envanter etiketleridir. Model ve kaplamalar oyun için yorumlandı.
