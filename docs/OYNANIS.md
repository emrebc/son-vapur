# Son Vapur’da sokaklar ve karşılaşmalar

İlk iki bölümdeki zeminler, eller ve silahın duruşu korundu. [Tasarım notları](TASARIM.md) görevleri ve ödülleri açıklıyor.

## Hangi ayrıntı nerede görülebilir?

| Bölge | Bakılacak yer |
|---|---|
| Karaköy | Berber direği, karşı kaldırımdaki büfe, saçak kenarları ve cam arkasındaki raflar |
| Galata | Fırın, fotoğrafçı, kepenkler ve tabela çerçeveleri |
| Unkapanı Köprüsü | Aşınmış yol boyası, agrega, teker izleri, zift tamirleri ve kenarda biriken nem |
| Balat | Manavdaki asma kantar, terazi ve biber dizileri, konut pencerelerindeki çiçeklikler |
| Haliç Hastanesi | ACİL tabelası, sedye yolu, duvar sıvası ve drenaj |
| Metro İstasyonu | Peronun dokunsal kılavuzu, duvar, askılı işaretler ve hat şeması |
| Kayıp Sarnıç | Su cetvelleri, tuğla duvar, kırık kıyı taşları ve ızgaralar |
| Tersane | Aşınmış çelik levhalar, atölye plakası ve iş güvenliği levhası |
| Son İskele | Ahşap payandalar, gişe yönü ve bağlantı parçaları |
| Son Vapur | Güverte drenajı, salon kaplamaları, tutamaklar, hortum makarası ve dümen |

## Üçgen sayısı

Aynı konumda, yüksek ayarda alınan iki ölçüm aşağıda. Bir cepheye bağlı parçalar, üst kat ve sokak ayrıntıları dahil her yerleştirme bir kez sayıldı. Sayıma yalnızca o duvar konumuna eklenen parçalar girdi. Bağımsız çizimler, düşmanlar ve silah hariç tutuldu.

| Örnek | Önce | Sonra | Artış |
|---|---:|---:|---:|
| Karaköy, berber cephesi | 17.342 | 21.420 | %23,5 |
| Karaköy, karşı büfe | 27.232 | 32.836 | %20,6 |
| Galata, Foto Renk cephesi | 15.590 | 20.284 | %30,1 |
| Galata, fırın cephesi | 16.332 | 22.736 | %39,2 |
| Balat, manavın bulunduğu cephe | 19.428 | 28.916 | %48,8 |

Eski kutu 12 üçgendi. Oyuncuya bakan ana duvar paneli düşük, orta ve yüksek ayarlarda sırasıyla 186, 474 ve 1.074 üçgen kullanıyor. Dar yan dikmelerde sayılar 90, 186 ve 354. Kenarlar eğimli, arka yüz iki üçgen. Yüksek ayarda taranmış kâgir yüzeyin yükseklik haritası, ön yüzdeki iç noktaları en fazla 9 mm geri çekiyor. Bu işlem dış çerçeveyi ve hareket sınırını koruyor. İnce sıva çatlakları normal haritasında. Tabela çerçeveleri, direkler ve tente kumaşı modellenmiş parçalar. Bazı yazıların kabartması tabela dokusuna çizildi.

1366 × 768 açılış kamerasında düşmanlar çıkarıldığında ana kameranın çevre çizimi Karaköy’de 1.010.575’ten 1.348.283’e, Galata’da 1.036.553’ten 1.449.047’ye, Balat’ta 1.184.294’ten 1.577.916’ya çıktı. Köprüde 192.673’ten 185.125’e indi. Köprüdeki görsel farkı 3 metre ölçekli tarama, pürüzlülük, renk, normal haritası ve yol boyunca üretilen aşınma belirliyor. Bunlar GPU’ya gönderilen üçgenlerdir. Ekranda görülen piksel sayısı ve kare süresi ayrıca ölçülür.

## Karakterler

Her bölüme 2–5 yeni iskeletli zombi dağıtıldı. Diğer yüz ve gövde çeşitleri korunuyor. Yakındaki düşmanlar dönüş ve adım geçişlerini katettikleri mesafeye göre yumuşatıyor. Vuruş denetimi animasyondaki kafa konumunu kullanıyor.

Yeni tipin temel modeli 36.362 üçgen ve 19.663 köşe noktası içeriyor. Yüksek ayarda yakın görünüm 145.448 üçgen ve 75.673 köşe noktası kullanıyor. Yakın sürümde yüzey eğimi ve kemik ağırlıkları yeni kenar noktalarına aktarılıyor. Ölçeği 1 olan bir zombi için 5,25 metrede yakın modele geçiliyor ve uzaklaşırken 6,25 metrede geri dönülüyor. İki eşik arasında yürüyüş, iskelet ve hedef noktası aynı kalıyor. Düşük ve orta ayarlar yalnız temel modeli indiriyor. Temel dosyaya erişilemediğinde oyun mevcut zombi modellerinden birini kullanıyor.

Karaköy’de başlangıç grubundaki beşinci zombiyi iki sürümde de aynı konuma getirerek ölçtük. Yüksek ayarda 3 metrede 107.740 olan üçgen sayısı 145.448’e, 18 metrede 26.478 olan sayı 36.362’ye çıktı. Bunlar tek bir örneğin etkin gövde ve yüz parçalarına ait. Diğer karakterlerin üçgen sayıları kıyafete ve yüz modeline bağlı.

Bölüm sonu düşmanı ve korumaları bölüm kurulumunda oluşturuluyor. Geçidin çizim hazırlığı da yükleme ekranında yapılıyor. Açık korkuluk, halat ve alçak engeller için hareket, görüş ve mermi kesişimleri ayrı değerlendiriliyor. Sürü, oyuncunun bulunduğu hücreye giden en kısa yolları paylaşırken yakındaki engelleri ayrıca hesaba katıyor.

## Kaynaklar ve doğrulama

- [stasbelyk13, ZOMBIE. Animation test for the game](https://sketchfab.com/3d-models/zombie-animation-test-for-the-game-093d4624339c43afb277a2abab9b4735) · [CC BY 4.0, kaynak ve uyarlama kaydı](../public/licenses/gaunt.txt)
- [Poly Haven Asphalt 02](https://polyhaven.com/a/asphalt_02) · [CC0 ve dosya doğrulama kaydı](../public/licenses/poly-haven-asphalt.txt)
- [Poly Haven Metal Plate](https://polyhaven.com/a/metal_plate) · [CC0 ve dosya doğrulama kaydı](../public/licenses/poly-haven-metal-plate.txt)

Modeli yeniden üretmek için ana paketler ve tools/sky altındaki sharp gerekir. Kaynak GLB yolu lisans kaydındaki modele karşılık gelmeli.

```sh
node scripts/bake-gaunt.mjs /path/to/093d4624339c43afb277a2abab9b4735.glb
npm test -- tests/sightlines.spec.ts tests/encounter.spec.ts tests/route.spec.ts tests/wallMesh.spec.ts tests/bridgeRoad.spec.ts
```

Rota testleri iki oynanış biçimini klavye girdileriyle simüle eder. Tarayıcı testleri ayrıca gerçek çizimde korkuluğu, hareketli kafa hedefini, model geçişini ve eksik dosya durumunu kontrol eder. Dokunmatik tarayıcı öykünmesinden fiziksel telefon performansı çıkarılamaz.

### Yerel doğrulama sonucu

- Tam pakette 121 test geçti. Diğer oyun projesi çalışırken 5,5 dakika duraklatılan bulut testi zaman aşımına uğradı. Aynı dosyadaki iki yedek gökyüzü senaryosu tekrar koşuldu ve ikisi de geçti. Toplam 122 ayrı test geçti.
- On bölümde 41 masaüstü ve 41 dokunmatik öykünme görüntüsünde WebGL hatası kaydedilmedi. Üretim önizlemesinde hareketli hedefler yüklenirken harita, ateş, şarjör değişimi, duraklatma ve devam etme sınandı.
- Karaköy’de yüksek ayarda 1366 × 768 Chrome penceresinde geçide yaklaşma sırasıyla eski, yeni, yeni, eski sürümde 179’ar kare boyunca ölçüldü. Dalgalar kapalıydı ve bölüm sonu grubu sahnedeydi. Grup harekete geçerken en uzun kareler eski sürümde 33,4 ve 16,7 ms, yeni sürümde 16,8 ve 16,7 ms sürdü. Yeni sürümün ikinci koşusunda yaklaşmanın diğer anlarında 25 ms’yi aşan üç kare görüldü. En uzunu 33,4 ms sürdü. Başlat düğmesinden oynanabilir duruma kadar ortalama süre 3,535 saniyeden 3,968 saniyeye çıktı. Bu iki koşu, tüm cihaz ve bölümleri temsil etmiyor.
- Yerel inceleme dosyaları `artifacts/oynanis` içinde. `karsilastirma.html` 22 karşılaştırma, `counts.json` geometri sayımları, `gate-final.json` kare süreleri içeriyor. `yuruyus.mp4` sabit zaman adımıyla köprüde kaydedilen iki farklı zombiyi gösteriyor. Kayıt hızı saniyede 60 kare.
