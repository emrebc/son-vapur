# Son Vapur · Oynanış ve görsel doğrulama

## Tarayıcı ve kurallar

Yerel macOS ve Chrome kontrolünde `npm run check:format`, `npm run build` ve 20 Playwright testi geçti. Bağımlılık taramasında `npm audit` açık bildirmedi. GitHub Actions iş akışı repoda hazır. Uzak çalıştırma yapılmadı.

- İki rota testi beş bölümü sırayla oynuyor. Birinde başlangıç P20’siyle, diğerinde tüm çantalar ve satın alımlarla ilerliyor. Yürüyüş, ateş, doldurma ve silah değiştirme girdileri kullanılıyor. Düşmanlar bu testlerde olağan yerlerinde ve canlarında doğuyor.
- Kural testleri duvarlar, hasar, cephane, puan, kayıt, ölüm, yeniden deneme, tek seferlik olaylar, silah sesleri ve mekân yankılarını kapsıyor. Bir ses çalarken yön değiştirme, uzaklaşma ve duvar arkasına geçme de sınanıyor.
- Üç görsel test gerçek Chrome penceresinde WebGL çıktısını, menüyü, 31 ses örneğini, odaklanmayı, HUD yerleşimini, kafa hedeflerini, kilitli geçidi ve bölüm sonu akışını kontrol ediyor. Geçit arayüzünü izole eden test konum ve boss canını doğrudan ayarlıyor.
- Blender testleri burun kabartmasını, iki kulak ağını, üç el pozundaki dokuz malzeme grubunu ve 16 silah grubunu denetler. Oyunda 24 silah ve kaplama seçeneğinin tamamı için sekiz doldurma aşaması kontrol edilir. Her aşamada el geometrisi ve konumları denetlenir. Son aşamada şarjör veya tambur başlangıç konumuna dönmelidir.
- Kilitli bir AK-47’nin önizlemesi sürüklenip geçici olarak Saltanat kaplamasıyla gösterilir. Hem dönüşte hem kaplamada görüntü değişir. Test, oyuncu kaydının aynı kaldığını doğrular.
- Statik üretim sürümünde yerel kaynaklar, giriş ve ana menü, altı silahın önizlemesi, ateş, doldurma, odaklanma, duraklatma, kalite değişimi ve menüye dönüş sınandı. Kontrolde hatalı HTTP yanıtı, tarayıcı hatası veya üçüncü taraf ağ isteği yoktu. Bu sürümde geliştirici kontrolü etkin değil.

## Görsel değerlendirme

İki ayrı eleştirmen ajan tarayıcıda 1280 × 720 çözünürlükte yüksek kalite ayarıyla beş bölümün görünümünü ve erişilebilir yakın planları inceledi. Her yeni sürümü aynı kamera açılarından karşılaştırdılar.

| İncelenen alan | Yüzey incelemesi | Sahne ve geometri incelemesi |
| --- | ---: | ---: |
| Çevre malzemeleri ve kaplamalar | 9,5 / 10 | 9,5 / 10 |
| Üç boyutlu çevre objeleri | 9,5 / 10 | 9,5 / 10 |

Bu puanlar görüntü örnekleri üstünden verilen öznel değerlendirmelerdir. Oyunun bütünü, insan oyuncuların vuruş hissi değerlendirmesi, karakter kalitesi ve performans ayrı konulardır.

- Karaköy ve Balat’ta 1.602 yol ve kaldırım taşının zemine oturduğu ölçüldü. Taksi kaporta UV’leri, ayna fitili ve camlar düzeltildi. Araç ve çarpışma hacmi birlikte 35 cm kaydırıldı. Vitrin kapı kolunun araçla kesişmesi giderildi.
- Balat pazarında tekerler, tente, kavanozların boyun ve kapakları ile tezgâh bağlantıları değişti. Üst sıradaki 43 armudun her biri en az iki alt meyveye değiyor.
- Hastanede kapı plakalarının ölçeği, sedyenin mafsalları, tekstil ve vinilin ışık tepkisi yenilendi. Sarnıçta 696 taşın su düzlemiyle kesiştiği doğrulandı. İskelede halat halkaları, kapı kilitleri, oksit ve tuz izleri, yansıma ve kıyı silueti gözden geçirildi.

## Yakın plan kontrolleri

`npm run inspect:models` yüksek ayarda 1600 × 900 boyutunda 50 kare üretir. 18 silah açısı, tüfek şarjörü değişimi için 8 ek an, dokuz enfekte görünümü ve her bölümde önden, yandan ve bölüm sonu yaratığıyla üçer kayıt alınır. Karşılaştırma için iki sürümde aynı konum ve simülasyon zamanı kullanılır. Yakın planlarda karakterler ve kamera inceleme için özel olarak yerleştirilir.

- İlk turda eldivendeki açık parmak uçları, kolu kesen bileklik, ceketten renk ve genişlik alan boyun, sert saç çizgisi ve metalde tekrarlayan çizikler öne çıktı. Parmaklar kapatıldı, kol dikişleri farklı kavrama pozlarına uyarlandı, boyun ayrı bir animasyonlu yüzey oldu. Saçın dış hattında ayrı bir ince tel katmanı kullanıldı.
- Tüfeklerin şarjör değişimi görünür hâle gelince iki modelin aynı yan paneli kullandığı fark edildi. İki ayrı gövde ve hareketli parça takımı tasarlandı. Cephanelik ekranında dönme açısı ve kaplama önizlemesi elle kontrol edilebilir.
- Yüz, silah ayrıntıları ve eldivenler için düzenlenebilir [Blender sahneleri](BLENDER.md) bulunur. Üçgen sayısı, bir sahneye ait bütün çalışma parçalarını içerir. Aynı anda kameradan görülen üçgen sayısı oyun içinde ayrıca ölçülür.

## Yoğun sahne

`npm run dev` çalışırken başka terminalde `npm run inspect:canvas` ve `npm run inspect:combat` kullanılabilir. Çıktılar `artifacts/quality-2/report.json` ve `artifacts/stress.json` altındadır. İkinci komut yedi enfekte ile boss karşısında 9 atışlık kontrollü bir yük üretir. Her örnekte ısınma sonrasında 77 tarayıcı karesi ölçülür.

İlk çevre onayına giden sürümde Chrome, 1280 × 720 ve piksel oranı 1 ile beş senaryoda da 30 kare/sn bildirdi. Yüksek ayarda iskelede zirve yaklaşık 2,63 milyon çizilen üçgen ve 623 çizim çağrısıydı. Bu sayı sahnenin bir karesinde çizilen toplamı gösterir. Başsız tarayıcıda ölçülen kare aralığı cihazın üst performans sınırını veya uzun oyun seanslarında kalıcı kare hızını belirlemez.

Blender entegrasyonundan sonraki ilk tam turda Chrome 159, 1280 × 720 çözünürlükte ve aynı beş senaryonun her birinde 60 kare/sn bildirdi. Yüksek ayarda iskelede 2.801.058 çizilen üçgen ve 625 çizim çağrısı kaydedildi. Karaköy’ün Performans ayarında bu değerler 1.495.144 ve 295 oldu. İlk çalıştırma ile sonraki çalıştırmanın tarayıcı zamanlaması farklıdır. Bu değerlerden iki kat hızlandığı sonucu çıkarılamaz.

## Sınırlar

Karakterlerin yakın plan yüzleri ve kıyafetleri stilize. Yürüme, vuruş ve saç hareketleri prosedürel. Sesler oyun için üretildi. İnsan oyuncularla vuruş hissi testi yapılmadı. Ticari referansla karşılaştırma ve varlıkların kaynakları [tasarım kaynaklarında](REFERANSLAR.md). Farklı ekran kartları, uzun süreli ısınma ve geniş oyuncu gruplarında zorluk dengesi doğrulanmadı.
