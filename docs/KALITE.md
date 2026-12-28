# Son Vapur · Oynanış ve görsel doğrulama

## Tarayıcı ve kurallar

Yerel macOS ve Chrome kontrolünde `npm run check:format`, `npm run build` ve 68 Playwright testi geçti. [Cephanelik, çevre ve ölçümler](VITRIN.md) son değişiklikleri özetliyor. Bağımlılık taramasında `npm audit --omit=dev` üretim bağımlılıklarında açık bildirmedi. GitHub Actions iş akışı repoda hazır. Uzak çalıştırma yapılmadı.

- İki rota testi on bölümü sırayla oynuyor. Birinde başlangıç P226 ile, diğerinde tüm çantalar ve satın alımlarla ilerliyor. Yürüyüş, ateş, doldurma ve silah değiştirme girdileri kullanılıyor. Düşmanlar bu testlerde olağan yerlerinde ve canlarında doğuyor.
- Düşman grubu testleri ilk karedeki refakatçileri, eşiği geçmeden beklemeyi, duvar arkasından tetiklenmemeyi, erken isabette karşılık vermeyi ve takviyelerin görüş dışından gelmesini sınar. İki dalga beş bölümün her birinde üç ayrı zorluk koşuluyla kontrol edilir.
- Doldurma testleri altı silahı doluluk durumuna göre ve 24 ile 90 Hz simülasyonlarda inceler. Şarjör oturmadan kurma yapılmaması, sürgü ve kolların ayrılmaması, kesintide son sesin çalmaması ve son kareden önce ateş edilememesi denetlenir.
- Beş adım bankasındaki 80 kesitin ayrımı, koşu ritmi ve duvara yaslanınca adımların durması test edilir. Koşucu enfekteler ile diğer türlerin hızları karşılaştırılır.
- Yükleme testinde bir doku önce bekletilir, sonra eksik dosya hatası üretilir. Esc, tekrar deneme ve %100’e kadar kesintisiz ilerleme kontrol edilir. Fare için tarayıcı kilidi açıkken iki tam turdan fazlası, kilit reddedildiğinde iki yönde tam tur sınanır.
- Kural testleri duvarlar, hasar, cephane, puan, kayıt, ölüm, yeniden deneme, tek seferlik olaylar, silah sesleri ve mekân yankılarını kapsıyor. Bir ses çalarken yön değiştirme, uzaklaşma ve duvar arkasına geçme de sınanıyor.
- Görsel testler gerçek Chrome penceresinde WebGL çıktısını, menüyü, 33 ses dosyasını, odaklanmayı, HUD yerleşimini, kafa hedeflerini, kilitli geçidi ve bölüm sonu akışını kontrol ediyor. Geçit arayüzünü izole eden test konum ve boss canını doğrudan ayarlıyor.
- Blender testleri burun kabartmasını, iki kulak ağını, üç el pozundaki dokuz malzeme grubunu ve 23 silah grubunu denetler. Oyunda 48 silah ve kaplama birleşiminin tamamı için on bir doldurma aşaması kontrol edilir. Her aşamada el geometrisi ve konumları denetlenir. Son aşamada şarjör veya tambur başlangıç konumuna dönmelidir.
- Kilitli AK-47 / AKM yuvasının önizlemesi sürüklenip geçici olarak Saltanat kaplamasıyla gösterilir. Hem dönüşte hem kaplamada görüntü değişir. Test, oyuncu kaydının aynı kaldığını doğrular. Onay iptali, tek seferlik tahsilat, kalıcı envanter ve satın alınmış kaplamayı ücretsiz yeniden uygulama da denetlenir.
- Statik üretim sürümünde yerel kaynaklar, giriş ve ana menü, altı silahın önizlemesi, ateş, doldurma, odaklanma, duraklatma, kalite değişimi ve menüye dönüş sınandı. Kontrolde hatalı HTTP yanıtı, tarayıcı hatası veya üçüncü taraf ağ isteği yoktu. Bu sürümde geliştirici kontrolü etkin değil.

## İlk 10 deponun denetimi

[Eleştirmen bulguları ve düzeltmeler](ILK-TUR.md) sürü takibini, hedef ve engel ilişkisini, sesleri ve görüntüyü kapsar. Yeni testler arasında taksinin çevresinden takip, gerçek ön camın mermiyi durdurması, M4 atışında eski isabet simgesinin silinmesi ve isteğe bağlı eldiven dokuları geciktiğinde menünün açılması var.

## Önceki görsel değerlendirme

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

Son modellerin 1600 × 900 oyun kadrajlarında iki bağımsız eleştirmen ajan tarafından değerlendirilmesi aşağıda. İlkine göre eldivenler üçüncü turda, yüzler ile silahlar dördüncü turda eşiğe ulaştı. Poz ve görünüşe verilen bu puanlar animasyon akıcılığını, tam oyun kalitesini veya oyuncuların beğenisini ölçmez.

| Model grubu | Birinci inceleme | İkinci inceleme |
| --- | ---: | ---: |
| Zombi yüzleri | 9,5 / 10 | 9,5 / 10 |
| Eldiven ve kol | 9,5 / 10 | 9,5 / 10 |
| Tüfekler ve tabancalar | 9,5 / 10 | 9,5 / 10 |

- İlk turda eldivendeki açık parmak uçları, kolu kesen bileklik, ceketten renk ve genişlik alan boyun, sert saç çizgisi ve metalde tekrarlayan çizikler öne çıktı. Parmaklar kapatıldı, kol dikişleri farklı kavrama pozlarına uyarlandı, boyun ayrı bir animasyonlu yüzey oldu. Saçın dış hattında ayrı bir ince tel katmanı kullanıldı.
- Tüfeklerin şarjör değişimi görünür hâle gelince iki modelin aynı yan paneli kullandığı fark edildi. İki ayrı gövde ve hareketli parça takımı tasarlandı. Cephanelik ekranında dönme açısı ve kaplama önizlemesi elle kontrol edilebilir.
- Dört tabancanın gezleri ve arka yüzleri farklılaştırıldı. Tekrarlanan alın damarı, bıyık çizgileri ve birkaç modeldeki ortak yara izleri değişti. Şapkanın alt kenarı kapatıldı. İki uzun saçlı karakterde tutamların uçları yürürken ve darbe alınca gecikmeli hareket ediyor.
- Yüz, silah ayrıntıları ve eldivenler için düzenlenebilir [Blender sahneleri](BLENDER.md) bulunur. Üçgen sayısı, bir sahneye ait bütün çalışma parçalarını içerir. Aynı anda kameradan görülen üçgen sayısı oyun içinde ayrıca ölçülür.

## Yoğun sahne · İlk 10 depo öncesi ve sonrası

Aynı makinede Chrome 159, 1280 × 720, piksel oranı 1. Önceki sürüm `f155fa4`. Her ayarda ısınmanın ardından 77 kare ölçüldü. Sürü rotaları değiştiği için kamerada kalan düşmanlar birebir aynı olmayabilir.

| Sahne | Kalite | Önce kare/sn | Sonra kare/sn | Önce en çok çizim çağrısı | Sonra en çok çizim çağrısı | Sonra p95 kare süresi |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Karaköy | Yüksek | 60 | 60 | 779 | 755 | 16,8 ms |
| Haliç Hastanesi | Yüksek | 60 | 60 | 712 | 690 | 16,7 ms |
| Son İskele | Yüksek | 58 | 60 | 962 | 952 | 16,8 ms |
| Karaköy | Dengeli | 60 | 60 | 765 | 741 | 16,7 ms |
| Karaköy | Performans | 60 | 60 | 436 | 417 | 16,8 ms |

[Önceki ölçümler](../artifacts/reference-f155fa4/stress.json) ve [yeni ölçümler](../artifacts/stress.json) tek bir kısa turu kapsıyor. Genel bir hızlanma sonucu çıkarmak için yeterli değiller.

## Daha önceki yoğun sahne ölçümleri

`npm run dev` çalışırken başka terminalde `npm run inspect:canvas` ve `npm run inspect:combat` kullanılabilir. Çıktılar `artifacts/quality-2/report.json` ve `artifacts/stress.json` altındadır. İkinci komut on iki enfekte, bölüm sonu yaratığı ve refakatçileri karşısında 9 atışlık kontrollü bir yük üretir. Her örnekte ısınma sonrasında 77 tarayıcı karesi ölçülür.

Yerel macOS sisteminde başsız Chrome 159 ile aynı senaryoyu 1280 × 720 çözünürlükte ve piksel oranı 1 ile iki kez çalıştırdık. Karaköy ve hastanede 15, iskelede 16 düşman yerleştirildi. Testte aynı anda yakında bulunan düşmanların sayısını artırmak için sokaktaki normal karşılaşmaları atladık. İki turda da tarayıcı hatası görülmedi.

| Yer | Ayar | Zirve üçgen | Zirve çizim çağrısı | İlk tur kare/sn | İkinci tur kare/sn |
| --- | --- | ---: | ---: | ---: | ---: |
| Karaköy | Yüksek | 3.880.648 | 779 | 60 | 42 |
| Haliç Hastanesi | Yüksek | 3.024.932 | 712 | 60 | 50 |
| Son İskele | Yüksek | 4.465.024 | 960 | 44 | 39 |
| Karaköy | Dengeli | 3.871.537 | 765 | 55 | 60 |
| Karaköy | Performans | 2.357.312 | 438 | 60 | 60 |

Zirve değerleri iki turda gözlenen en yüksek kare başı toplamlarıdır. Çizilen üçgen sayısına yansıma ve gölge geçişleri dahildir. Bu kısa test bilgisayarın üst sınırını veya uzun oyun seanslarındaki kare hızını belirlemez. En ağır sahne olan Son İskele’de yüksek ayarda sabit 60 kare/sn elde edilemedi. Kalabalıkta akıcılık düşerse Ayarlar’dan Dengeli veya Performans seçilebilir.

## Sınırlar

Karakterlerin yakın plan yüzleri ve kıyafetleri stilize. Yürüme ve darbe hareketleri örneklenmiş animasyon eğrileriyle iskelet hesaplarını birleştiriyor. Saç hareketleri prosedürel. Yeni isabetler CC0 kayıtlardan üretildi. İnsan oyuncularla vuruş hissi testi yapılmadı. Ticari referansla karşılaştırma ve varlıkların kaynakları [tasarım kaynaklarında](REFERANSLAR.md). Farklı ekran kartları, uzun süreli ısınma ve geniş oyuncu gruplarında zorluk dengesi doğrulanmadı.
