# Son Vapur · İlk 10 deponun oyun içi sonuçları

27 Aralık 2026 · Karşılaştırma sürümü `f155fa4`

En kolay görülen fark, Son İskele'de enfektelerin iki yana açılması. Karaköy'de metal kıvılcımı ve ışık alan kepenk kenarları, Balat'ta göğüs ve kafa isabetine verilen ayrı tepkiler öne çıkıyor. Eldiven dokuları esas olarak yakın çekimde fark ediliyor. Karakterler hâlâ stilize.

[Yan yana video](../artifacts/son-vapur-x-2026-12-27/son-vapur-karsilastirma.mp4) · [Önceki ses](../artifacts/impact-audio/once.mp3) · [Yeni ses](../artifacts/impact-audio/sonra.mp3) · [Ham ölçümler](../artifacts/son-vapur-x-2026-12-27/denetim/)

Bağlı medya ve ölçümler yerel çalışma klasöründedir. Videonun solunda eski, sağında güncel sürüm var. İki kayıt da 960 × 540 pikselde, yüksek kalitede ve aynı başlangıç koşullarında alındı. 201 kareyi yarı hızda izlemek 13,4 saniye sürüyor. Ses kayıtları ayrıca ve gerçek hızda, ortam ve müzik kapatılarak Chrome'daki oyun ses motoruyla üretildi. Sırasıyla metal, taş, ahşap, cam, gövde, kafa ve M4 atışları duyuluyor.

## Eleştirmenlerin yeniden test ettiği değişiklikler

| Ölçüm | Önce | İlk uygulama | Düzeltmeden sonra |
| --- | ---: | ---: | ---: |
| Engel çevresinde saldırı mesafesine erişen takipler | 114/150 | 111/150 | 150/150 |
| Her koşucunun yetiştiği grup takibi | 33/156 | 156/156 | 156/156 |
| Kafa isabetiyle ölümde başın ortalama tepe hızı | 6,89 m/sn | 14,14 m/sn | 7,00 m/sn |
| Elin zemine en fazla girdiği mesafe | 28,7 mm | 37,5 mm | 0 mm |
| Botun zemine en fazla girdiği mesafe | 346,1 mm | 1,2 mm | 1,2 mm |

- **Takip.** İlk uygulamada koşucu, taksi köşesine yaklaşınca geldiği yöne tekrar dönebiliyordu. Enfekte artık bir veya iki köşeli yolun tamamını hesaba katıyor. Karaköy'deki örnek dört tür ve beş kare hızında tekrarlandı. Bağımsız eleştirmenin sonraki 108 konum ve hız denemesinde bütün enfekteler 6,13 saniye içinde saldırıya geçti.
- **Görünür hedef.** Navigasyon için kullanılan taksi kutusu, aracın yanındaki hedefi de koruyordu. Mermi artık eğimli cam ve gövde panellerini sınar. Açık kafa atışında can 66'dan 0'a, göğüs atışında 33'e indi. Ön cam arkasındaki hedef 66 canda kaldı.
- **Animasyon.** Kafadan ölümde ilk gövde dönüşü yavaşlatıldı. Aynı videonun 31. ve 33. enfekte kareleri arasında başın geriye doğru yer değiştirmesi ilk denemedeki 67,5 cm'den yaklaşık 20 cm'ye indi. Tablodaki hızlar 60 Hz'de kafa ve gövde için toplam 32 düşüş kaydından hesaplandı.
- **Seri atış.** M4 ilk mermiyle öldürdükten sonra ikinci mermi kepenge çarptığında kırmızı simge kalıyordu. Artık atılan yeni mermi simgeyi sıfırlıyor. Mermi çıkmadan tetiğe dokunmak simgeyi silmiyor.
- **Yükleme ve görüntü.** Tek bir eldiven dokusunun gecikmesi ana menüyü engelliyordu. İki isteğe bağlı dokunun yüklenmesi ana akıştan ayrıldı. Üretim sürümünde dosya sekiz saniye bekletildiğinde menü açıldı. Konteynerin bütün sırtlarında görülen eşit parlaklık, yüzeye ve konuma göre kesilen aşınma izleriyle değiştirildi.

## Hangi depodan ne alındı?

| Depo | Oyundaki karşılığı |
| --- | --- |
| [GameDev Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Altı ayrı geri tepme eğrisi ve sesle görüntü için ortak isabet noktası. Azaltılmış hareket seçeneğinde kamera tekmesi yok. |
| [Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) | Üç yürüyüş, bir koşu, iki darbe ve üç düşüş klibinin hareket eğrileri. Mevcut iskelet, ayak teması ve hareketli kafa hedefi korundu. |
| [SFX MCP](https://github.com/Superwheat/sfx-mcp) | Kaynak dizininden seçilen CC0 kayıtlarla altı tür için dörder ses. Sunucu kodu dağıtılmıyor. |
| [Poly Haven](https://github.com/Poly-Haven/Public-API) | Karaköy ve Son İskele için iki yerel 1K HDRI. İlgili bölüm yüksek kalitede açılınca tek dosya yüklenir. Sorun çıkarsa ortak ışık kullanılır. |
| [Blender Skills](https://github.com/EL4CTEO/blender-skills) | Deri ve kauçuk için iki 128 × 128 yükseklik ve pürüzlülük dokusu. Üretim betiği [glove_finishes.py](../tools/blender/glove_finishes.py). |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | Sıkıştırılmış ve ham Blender modellerini aynı Three.js yükleyicisinde açma. 112 ağda 2.712.864 sayısal değer karşılaştırıldı. |
| [Material Maker](https://github.com/RodZill4/material-maker) | Kepenk ve konteyner yüzeylerinde eğriliğe bağlı aşınma, pas ve tuz. Yüksek kalitede etkin. Konteyner panelinin ölçüleri değişirse malzeme seçimi de uyarlanmalı. |
| [three.quarks](https://github.com/Alchemist0823/three.quarks) | Metal kıvılcımı, toz, cam, tahta ve iki darbe tepkisi. İki parçacık grubu ve ölçülen sabit yüzeylerde en fazla 48 mermi izi. |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | [Paketleme betiği](../scripts/optimize-models.mjs) 345 diziyi indeks sırası dahil doğrular. İki model 8.314.216 bayttan 5.929.896 bayta düştü. |
| [Yuka](https://github.com/Mugen87/yuka) | Komşu ayrımı ve engel çevresinde takip. Dokuzlu grupta 2,4 saniyede en soldaki ile en sağdaki enfektenin merkezleri arasındaki mesafe 1,32 m'den 3,56 m'ye çıktı. İki kayıtta da oyuncu 89 canda kaldı. |

İki GLB'nin toplamı %28,7 küçüldü. Yeni iki HDRI, iki eldiven dokusu ve ses bankası da sayılınca bu varlıkların toplamı 1.150.021 bayt büyüdü. Bu hesap JavaScript ve lisans dosyalarını içermez. Her bölüm iki HDRI dosyasını da indirmiyor.

## Son kontrol

58 Playwright testi, TypeScript derlemesi ve biçim denetimi geçti. Yerel üretim sürümünde masaüstü ve dokunmatik kontrollerle ateş etme, doldurma, duraklatma ve devam etme denendi. Beklenmedik tarayıcı hatası veya dış ağ isteği görülmedi.

Chrome 159'da 1280 × 720 çözünürlükte, tek tarayıcıyla yapılan [beş bölüm kontrolünde](../artifacts/son-vapur-x-2026-12-27/denetim/report.json) ve [kısa çatışma ölçümlerinde](../artifacts/son-vapur-x-2026-12-27/denetim/stress.json) 60 kare/sn görüldü. Birbiriyle çakışan iki görüntü kaydı sırasında kare hızı düştüğü için karşılaştırma tek tarayıcıyla tekrarlandı. Test genel bir hız artışı göstermiyor.

## Sınırlar

Botlarda 1,2 mm'ye kadar kesişme kaldı. Mermi izleri yaklaşık konumda asılı kalmaması için ölçülebilen düz yüzeylerle sınırlı. Dokunmatik denemeler Chrome emülasyonunda yapıldı. Fiziksel telefon, hoparlör gecikmesi ve uzun oyun seanslarında ısınma sınanmadı. İnsan oyuncularla kör bir tercih testi yapılmadı.

[Kalan depolar, X bağlantıları ve ikinci turdaki 16 aday](X-ARASTIRMASI-2026-12-27.md) · [Kaynaklar ve lisanslar](REFERANSLAR.md) · [Teknik doğrulama](KALITE.md)
