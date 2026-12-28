# Son Vapur · Cephanelik ve sokaklar

**27 Aralık 2026 · Yerel sürüm**  
[Önceki 135 depo](X-ARASTIRMASI-2026-12-27.md) · [İlk 26 aracın sırası ve kararları](AKIS-26.md) · [Güncel puan tablosu](TASARIM.md)

## Silahların kaynağı

Altı silahın görsel karşılığını Google Görseller üzerinden model adıyla kontrol ettim. Üretici ve müze fotoğraflarını görünüşü değerlendirmek için kullandım. Beş model [Marc Macbain’in RetroFleshed Arsenal 128 v2.1](https://retrofleshed.itch.io/arsenal-128-free-3d-guns) paketinden geliyor. Desert Eagle için [ELIZION’ın CC BY 4.0 modeli](https://sketchfab.com/3d-models/desert-eagle-cabde59f5cf24effaf80536e35d04e95) kullanılıyor. Paketin kayıt listesindeki adları, kaplama kanallarını ve hareketli parçaları ilgili dosyalarla karşılaştırdım.

**Doğrulama sınırı**  
Bunlar gerçek silahları temsil eden düşük poligonlu üçüncü taraf oyun modelleri. Üreticilerin bu dosyaları hazırladığını, onayladığını veya birebir ölçü doğruluğunu doğrulayamadım. Kaplama, aksesuar ve küçük işaretlerde farklar var. Paket altıncı modeli iki adla tanımlıyor. Bu yüzden oyunda onu tek bir varyanta atamadım.

| Oyundaki ad | Görsel karşılaştırma | Kaynak dosyanın kısa adı |
|---|---|---|
| [P226](https://www.sigsauer.com/p226-full-size.html) | SIG Sauer fotoğraflarındaki sürgü, arka tırtıllar, gövde ve kabza açısı. İlk sıradaki eski P20 kaydı bu silahı açıyor. | pistol_sig_p226 |
| [Colt Python](https://www.colt.com/timeline/) | Uzun, üstü aralıklı profil, tambur ve kavisli ahşap kabza. Paket paslanmaz çelik görünümünü kullanıyor. | rev_colt_python_357 |
| [Glock 17](https://eu.glock.com/en/Products/Pistols/G17-Gen4) | Gen4 kaydındaki köşeli sürgü ve koyu renk polimer gövde. | pistol_glock_17 |
| [Desert Eagle](https://www.magnumresearch.com/desert-eagle/) | ELIZION’ın .44 MAG işaretli modeli. Sabit üst parça, hareketli sürgü, ayrı şarjör ve dokulu siyah kabza. | pistol_desert_eagle_44 |
| [M4A1](https://cpeground.army.mil/Equipment/Equipment-Portfolio/PM-SL-Portfolio/M4A1-Carbine/) | ABD Kara Kuvvetleri fotoğraflarındaki genel profil, teleskopik dipçik ve ön nişangâh. Pakette SOPMOD donanımı var. | rifle_m4a1_sopmod |
| [AK-47 / AKM](https://americanhistory.si.edu/collections/object/nmah_1067702) | Smithsonian’daki AKM örneğiyle ahşap parçalar, gövde ve kavisli şarjör karşılaştırıldı. Kesin varyant belirsiz. | rifle_ak47_akm |

[RetroFleshed lisansı](../public/licenses/retrofleshed.txt) · [ELIZION atfı ve uyarlama bilgileri](../public/licenses/elizion.txt) · [Beş modelin dönüştürücüsü](../scripts/bake-equipment.mjs) · [Desert Eagle dönüştürücüsü](../scripts/bake-eagle.mjs) · [Oyun bağlantısı](../src/equipment.ts)

RetroFleshed dönüştürücüsü özgün yerel paketteki LOD0 dosyalarını, hareket noktalarını ve malzeme kanallarını korur. RetroFleshed dosyaları bağımsız bir model paketi olarak dağıtılmamalıdır. Desert Eagle için ayrı bir dönüştürücü ve lisans kullanılır. Yayın sürümünde altı sıkıştırılmış GLB oyunun parçası olarak yüklenir. Model yüklenemezse o yuva için önceki geometri yedek olarak kullanılabilir. Çalışan testte altı kaynağın kimliği ayrıca denetlenir.

## Cephanelik ve etkileşim

- **Klasik** grubundaki dört mevcut kaplama ve kayıt sırası korundu. **Kamuflaj** grubunda Orman 320 P, Çöl 360 P, Kent 400 P ve Kutup 440 P. Bir silah için dört desen toplam 1.520 P eder. Desenler silaha özeldir ve performansı değiştirmez.
- Önizleme ücretsiz. Satın alma ekranı silah ile kaplamayı ayrı fiyatlandırır. Envanterdeki bir kaplamayı yeniden seçmek ücretsizdir. Küçük numune ve 3B model aynı desen kaynağını kullanır. Desen hareketli parçalara bağlı kalır.
- 10 bölümde 20 görev konumuna nesne türü atandı. Dokuz görev nesnesine ek olarak ilk yardım çantası var. Simgeye yaklaştıkça ad ve mesafe açılır. Bekleme halkası görevin ne kadarının tamamlandığını gösterir. Çanta eksik canı ve o konumdan hâlâ alınabilecek puanı gösterir. Örneğin 94 canda “+6 CAN” görünür. Önceki denemede puanı alınmış çanta ikinci defa puan vaat etmez.
- Sokaklarda 10 alternatif dükkân tabelası, 8 çıkma tabela tasarımı, 8 afiş ve küçük ilan panoları kullanıldı. Cephe yazıları aynı doku atlasında toplandı. Bölüm rotaları, silah fiyatları ve kazanç oranları bu turda değişmedi.

## X’te sekiz araştırma ve uygulama turu

Bilgisayarın yerel tarihi ve X’in zaman çizelgesi 27 Aralık 2026’yı gösterdi. Aramalarda 21–27 Aralık 2026 aralığı için `since:2026-12-21 until:2026-12-28` ve en yeni sonuçlar kullanıldı. Aşağıdaki tarihler Türkiye saatidir. Bunlar erişilebilen sonuçlardan seçilen örneklerdir. Paylaşım sahibinin performans iddiası oyun için ölçüm sayılmadı. Her turda oyunda karşılığı uygulandı ve Chrome’da kare alındı.

| Tur ve arama ifadesi | Kaynak | Oyunda yapılan değişiklik |
|---|---|---|
| 1 · `(gamedev OR environmentart) (facade OR architecture OR storefront)` | [MaxBus, 26 Aralık](https://x.com/max_aiterrios/status/2136865237710344360) ve [Dartmouth, 27 Aralık](https://x.com/AlexanderFagell/status/2136946403507347657) | İstanbul’a özgü sokak levhaları, taş köşe sıraları ve tabela taşıyıcıları eklendi. Çay tabelası Mavi Büfe yazısının üzerinden çekildi. |
| 2 · `(roughness OR metallic) (PBR OR texturing OR gamedev)` | [Map Forge, 26 Aralık](https://x.com/zlatko_69/status/2136873603542978754) | Harita kanallarını birlikte inceleme fikri uygulandı. Camın metal oranı sıfırlandı. Kuru tortu ve akıntı pürüzlülüğü değiştiriyor. Aşınmış metalde parlak alanlar ayrışıyor. |
| 3 · `("tiling" OR "texture repetition" OR "tileable") (shader OR textures OR terrain)` | [SamGCoder, 26 Aralık](https://x.com/SamGCoder/status/2136923808959537471) | Sıva ve beton taramalarında uzun dalgalı koordinat kaydırması tekrarları kırıyor. Renk, yükseklik ve normal aynı yerde kalıyor. Düzenli tuğla sıraları korunuyor. |
| 4 · `(puddles OR "wet ground" OR "wet asphalt") (gamedev OR shader OR reflections)` | [Tarayıcıda ıslak yol örneği, 26 Aralık](https://x.com/sahilvermaai/status/2136868416581427682) | Kaldırım yanında biriken su, taş üzerindeki koyu ıslak sınır, ikincil damla halkaları ve bakış açısına göre değişen tabela yansımaları eklendi. |
| 5 · `(weathering OR "peeling paint" OR "worn" OR "grunge") (texturing OR SubstancePainter OR environmentart OR PBR)` | [devdogs’un 28 maddesi, 25 Aralık](https://x.com/devdogs_/status/2136529691435524182) | Karaköy ve Galata’da [yosunlu sıva](https://polyhaven.com/a/worn_mossy_plasterwall), Balat’ta [dökülmüş boya](https://polyhaven.com/a/peeling_painted_wall) kullanıldı. Yüksek kalitede semt başına dört yerel harita yükleniyor. [Sanatçı ve lisans kaydı](../public/licenses/coastal-plaster.txt) |
| 6 · `("ambient occlusion" OR "contact shadows" OR GTAO) (gamedev OR rendering OR threejs)` | [MonoGame denemesi, 26 Aralık](https://x.com/OlocoDisabled/status/2136901778683699284) | Mevcut ekran uzayı gölgelemesinde farklı derinlikler ayrıldı. Alınabilir nesnelerde modelin alt izdüşümünden iki yumuşaklıkta temas gölgesi hesaplandı. Tam GTAO uygulanmadı. |
| 7 · `(foliage OR leaves) (shader OR environmentart OR gamedev) (wind OR translucency OR lighting)` | [kalin, 26 Aralık](https://x.com/kalin_t/status/2136877459027161391) | Yaprak uçlarına arkadan geçen güneş ışığı gölge hesabından sonra ekleniyor. İkinci rüzgâr hareketi yalnız hareket azaltma kapalıyken çalışıyor. |
| 8 · `(lighting OR atmosphere) ("night scene" OR "street lights" OR "neon" OR "alley") (gamedev OR environmentart OR blender3d)` | [Kaztella, 24 Aralık](https://x.com/Kaztella_VP/status/2135969258186428864) ve [80 Level incelemesi](https://80.lv/articles/breakdown-turning-real-life-tokyo-izakaya-alley-into-3d-environment) | Gece dükkânlarında ortası ışıklı, uçları gölgeli kafesli fenerler, duvara ve kaldırıma sıcak ışık, kordon ve askılar eklendi. Birkaç ampul sönük bırakıldı. |

28 maddelik önerideki geometri çoğaltma, mesafe sisi, kabartma, parçacık, ahşap damarı, ışık halesi ve görüntü greni oyunda zaten vardı. Yeni çalışmada eskime, malzeme, temas gölgeleri ve yerel ışık üzerinde durdum. Açılır bina içleri rota tasarımını değiştirirdi. Tam ekran bulanıklık, ekstra parlamalar ve sürekli alan derinliği nişan ve görev okumasını zorlaştıracağı için eklenmedi.

## Depo kararları

[135 adayın tamamı ve kullanım alanları](X-ARASTIRMASI-2026-12-27.md) önceki listede duruyor. Bu tur, daha önce seçilen araçları ve yeni [22 maddelik X listesini](https://x.com/everyonebpup/status/2136856763416584324) aynı ölçütlerle değerlendirdi. Sahnedeki karşılık, tarayıcı maliyeti ve kullanma hakkı kararı belirledi.

| Depo veya yöntem | Bu turdaki karar |
|---|---|
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform), [meshoptimizer](https://github.com/zeux/meshoptimizer) ve [FFmpeg](https://github.com/FFmpeg/FFmpeg) | Kullanıldı. Geometri, hareket noktaları, sıkıştırma ve kaplama kanalları altı model için aynı işlemden geçti. |
| [Poly Haven API](https://github.com/Poly-Haven/Public-API) | Kullanıldı. İki yeni sıva taramasının 1K dosyaları indirilip yerel pakete alındı. Oyun sırasında dışarıdan doku çekilmiyor. |
| [Three.js](https://github.com/mrdoob/three.js) ve [Playwright](https://github.com/microsoft/playwright) | Kullanıldı. İzdüşüm, aydınlatma, malzeme ve ürün önizlemeleri mevcut motorla çalışıyor. Kaynak kimliği, bakiye, yeniden yükleme ve gösterge sınamaları tarayıcıda çalışıyor. |
| [Filament](https://github.com/google/filament) | [Parlak yüzeylerde titreşimi azaltma yaklaşımı](https://google.github.io/filament/main/materials.html) uyarlanarak normal değişimiyle sınırlı pürüzlülük düzeltmesi yazıldı. Motor bağımlılığı eklenmedi. |
| [Drei ContactShadows](https://github.com/pmndrs/drei/blob/master/src/core/ContactShadows.tsx) | Sabit nesneye bir kez gölge üretme ve iki bulanıklık ölçeği fikri uyarlandı. Alt yüzeyden alınan üçgen izdüşümü 128 × 96 yerel dokuda saklanıyor. React çalıştırılmıyor. |
| [Three GPU PathTracer](https://github.com/gkjohnson/three-gpu-pathtracer) ve [Model Viewer](https://github.com/google/model-viewer) | Ürün kataloğu için çevrimdışı ışık referansı ve bağımsız GLB incelemesi adayları. Canlı oyunda ikinci bir görüntüleyiciye gerek kalmadı. |
| [Custom Shader Material](https://github.com/FarazzShaikh/THREE-CustomShaderMaterial) ve [postprocessing](https://github.com/pmndrs/postprocessing) | Standart malzemelere özel gölgeleme ve efekt zinciri ekliyorlar. Mevcut geçişlerdeki yükseklik, yansıma ve ten rengi ayarlarını korumak için bağımlılık eklenmedi. |
| [Closed Chain IK](https://github.com/gkjohnson/closed-chain-ik-js), [UniRig](https://github.com/VAST-AI-Research/UniRig), [Rapier](https://github.com/dimforge/rapier) | Eklem kısıtları, karakter rigleme ve fizik doğrulaması için adaylar. Buradaki silah modelleri zaten ayrı hareketli parçalara sahip. Rapier kampanya doğrulamasında kalıyor. |
| [Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) ve [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | Görüntüden model üretirler. Gerçek model kimliğinin önemli olduğu silahlar için kayıt listeli varlıklar tercih edildi. |
| [Theatre.js](https://github.com/theatre-js/theatre), [Remotion](https://github.com/remotion-dev/remotion), [TalkingHead](https://github.com/met4citizen/TalkingHead), [Three Avatar](https://github.com/VerseEngine/three-avatar) | Kamera zamanlaması, video sunumu, dudak eşleme ve avatar yönetimi için değerlendirilebilir. Mevcut sokak, eşya ve cephanelik görüntülerini doğrudan iyileştirmiyorlar. |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Threlte](https://github.com/threlte/threlte), [TresJS](https://github.com/Tresjs/tres) | Three.js’i farklı arayüz kütüphaneleriyle yönetirler. Mevcut TypeScript arayüzü korundu. |

## Aynı kamera konumunda ölçüm

Oyuncu hareketsiz, düşmanlar kaldırılmış, oyun saati sabit. Karşılaştırma bu çalışmanın başındaki yerel kopyadan alındı. Masaüstü görüntüleri 1200 × 675 yüksek kalite, telefon görünümü 844 × 390 düşük kalite. Sayılar yansıma ve gölge geçişlerini de içeren tek karelik WebGL sayaçlarıdır. Bunlardan FPS sonucu çıkarılamaz.

| Sahne | Çizim çağrısı, önce → sonra | Üçgen, önce → sonra | GPU dokusu, önce → sonra |
|---|---:|---:|---:|
| Karaköy | 287 → 293 | 2.827.454 → 2.853.686 | 104 → 108 |
| Galata | 293 → 299 | 3.137.446 → 3.173.526 | 104 → 108 |
| Balat | 314 → 311 | 3.408.656 → 3.423.460 | 111 → 115 |
| İlk yardım çantası | 265 → 274 | 2.871.472 → 2.895.180 | 110 → 114 |
| Karaköy, mobil | 164 → 162 | 1.512.520 → 1.508.636 | 82 → 84 |

İlk fener denemesinde Karaköy 2.995.894 üçgene çıktı. Ampul ve metal başlıkları sadeleştirmek 142.208 üçgen azalttı. Aynı işlem bu karede ilk fener denemesine göre iki ek çizim çağrısı gerektirdi. Yeni kaplamaların dokuları yüksek kaliteye ayrıldı. Mobil kontrol Chrome’un dokunmatik öykünmesinde yapıldı. Fiziksel telefon performansı henüz ölçülmedi.


## İlk cephanelik sürümünün doğrulaması

Güncel Desert Eagle, ışık ve performans ölçümleri için [yeni sürümün kayıtlarına](AFTERLIGHT.md) bak.

- TypeScript derlemesi, Vite üretim paketi, Prettier, değişikliklerde boşluk denetimi ve kampanya araçları geçti. İlk cephanelik sürümünde **68 test geçti**. On bölümün görüntüsü, oynanış ve yeniden deneme akışları bu koşuda yer aldı.
- Altı silah ve sekiz kaplamanın her biri için 11 doldurma aşaması, kaynak kimliği ve parça hareketi denetlendi. Ayrı bir üretim testi 48 önizlemeyi çizdi. Her silahta yedi desenin her biri fabrika görüntüsünden farklı çıktı. Bu bir görüntü farkı ölçümüdür, modelin üretici tarafından doğrulandığı anlamına gelmez.
- Derlenmiş oyunda masaüstü ve dokunmatik görünümde başlatma, harita, ateş, doldurma, duraklatma ve devam test edildi. Her ikisinde altı yerel silah dosyası yüklendi. Tarayıcı ve ağ hatası görülmedi. Bu değişiklikler yerel derlemede kaldı.
- Yerel çıktı dizini `artifacts/vitrin` altında. `karsilastirma.html` içine görüntüler gömülüdür, tek başına açılır. `once` ve `son` eşleşen kareleri, `t1`–`t8` ara kontrolleri, `production` üretim denetimini, `log/son-test.log` son tam test sonucunu içerir. Çıktı klasörü sürüm kontrolünün dışındadır.
