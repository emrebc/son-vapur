# Son Vapur’da ışık, ses ve Desert Eagle

[Afterlight yazısındaki](https://developers.openai.com/blog/building-afterlight-with-astra) ışık ve ses yaklaşımını Son Vapur’un on bölümüne uyarladık. Hesaplamanın büyük kısmını bölüm hazırlığına taşıdık. Oyun çalışırken GPU, o bölüm için hazırlanan ışık ve yansıma verilerini okuyor.

## Oyunda nerede görülür?

| Sahne | Neye bakmalı? |
| --- | --- |
| Balat pazarı | Cephanelikte Desert Eagle’ı döndürüp kabzayı ve sürgü tırtıllarını incele. Orman kamuflajını seçip nişangâhın kendi rengini koruduğunu kontrol et. |
| Haliç Hastanesi | Sedyenin yanındaki zemin, tavan ve duvarlarda ışığın rengini karşılaştır. Koridorda yürürken yerdeki formlara ve köşeyi dönmeden gelen düşman sesinin yönüne dikkat et. |
| Metro | Feneri yakın duvardan boş koridora çevir. Işığın çarptığı yüzeyden çevreye dönen renk ve parlaklık değişir. |
| Kayıp Sarnıç | Sütunların dibindeki kırık taşlarla ıslak yüzeydeki yansımaları incele. |
| Vapur | Güverteden kapalı yolcu salonuna geçerken yankı miktarı ve tiz frekanslar değişir. |

## Kalite seçenekleri

| Ayar | Bölüme özel dolaylı ışık ve fenerin geri yansıması | Yerel yansıma atlası | Otomatik pozlama | Uyumlu ekranda HDR çıkışı |
| --- | --- | --- | --- | --- |
| Performans | Kapalı | Kapalı | Kapalı | Kapalı |
| Dengeli | Açık | Kapalı | Kapalı | Kapalı |
| Yüksek | Açık | Açık | Açık | Açık |

Tüm ayarlarda yeni silah ve konumsal ses kullanılır. [Zemin ayrıntılarının](../src/weathering.ts) yoğunluğu ayara göre değişir. Hareket azaltma açıkken otomatik pozlama devreden çıkar. Performans ayarı bölümün iki ek ışık dosyasını da indirmez. Yükleme kesilirse temel sahne ışıkları ve mevcut çevre yansıması korunur.

## Desert Eagle

[ELIZION’ın Desert Eagle modeli](https://sketchfab.com/3d-models/desert-eagle-cabde59f5cf24effaf80536e35d04e95) gövdesinde **.44 MAG** işareti taşıyor. Modeli [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) kapsamında uyarladık. [Kaynak, sanatçı ve değişiklik kaydı](../public/licenses/elizion.txt) yayın paketinde de bulunuyor.

Önceki model 3.766 üçgen ve 588.188 bayttı. Yeni sürüm 12.801 üçgen ve 2.460.944 bayt. Gövde, sürgü ve şarjör için ayrı yüzeyler tutuyoruz. Gez ve arpacık sekiz kaplamada da koyu ve mat kalıyor. Yeni hareket noktaları oyuncunun eline, ateş ve dolum animasyonlarına bağlandı. Cephanelik aynı dosyayı kullanıyor.

Kayıt yuvası 3, fiyat 1.050 P, hasar 120, kapasite 7 ve dolum süresi 1,48 saniye olarak kaldı. Bunlar oyunun denge değerleri. Önceki satın almalar ve kaplamalar aynı yuvada açılır.

## Hesaplama ve sınırlar

- [Çevrimdışı ışık hesabı](../tools/light/bake.cpp) sahneden çıkarılan basitleştirilmiş yüzeyleri, gökyüzünü, güneşi ve lambaları kullanıyor. On bölümde 184.860 ölçüm noktasının her birinde 128 ışık yolu izleniyor. Yollar en fazla üç kez yüzeyden sekebiliyor. İnce veya hareketli nesneler bu hesabın dışında kalıyor.
- [Oyun içi aydınlatma](../src/indirect.ts) zemin ve dört yükseklik katmanını örnekliyor. El ve silah çevre ışığına uyum sağlıyor. Fener için en yakın yüzeyden dönen ışığı yüzey rengi, yönü ve mesafeyle yaklaşık hesaplıyoruz.
- [Yansımalar](../tools/light/reflections.mjs) başlangıca yakın bir nokta, ilk durak ve çatışma alanından alınan üç panoramayı mesafeye ve yüzey pürüzlülüğüne göre karıştırıyor. Hareketli düşmanlar bu sabit panoramalarda görünmez. On bölümün 20 ışık dosyası toplam 2.403.174 bayt.
- [Pozlama](../src/exposure.ts) görüş merkezine daha fazla ağırlık veren 96 örnek kullanıyor. El ve silahı ölçüm dışında tutuyor. Değişimi −0,36 ile +0,32 EV arasında sınırlıyor. Zaman ileri veya geri sıçrarsa önceki ölçümü sıfırlıyor.
- [HDR çıkışı](../src/hdrOutput.ts) güvenli bağlam, yüksek dinamik aralık bildiren ekran ve WebGPU üzerinde `rgba16float` ile `extended` desteği gerektiriyor. WebGL ile WebGPU arasında kanalları 8 bitlik logaritmik değerlerle taşıyoruz. Destek yoksa veya cihaz kaybolursa SDR görüntüsü kullanılıyor. [WebGPU renk uzayları](https://www.w3.org/TR/webgpu/#color-spaces) ve [Chrome HDR desteği](https://developer.chrome.com/blog/new-in-webgpu-129) uygulama için başvuru kaynakları.
- [Ses yönü](../src/soundPaths.ts) görüş dışındaki düşmanlarda ilk açıklığı ve dolambaçlı yolun uzunluğunu hesaba katıyor. [Mekân yankısı](../src/acoustics.ts) oyuncu hareket ettikçe saniyede en fazla altı kez güncelleniyor. Köprü ve güverte korkulukları sesi duvar gibi kesmiyor.

## Yeniden üretim

Hazır dosyalar `public/equipment` ve `public/indirect` altında. Oyunu açmak için aşağıdaki hazırlık adımlarını tekrarlamak gerekmiyor.

Işıklar, ana yapılar veya harita rotası değişirse aşağıdaki komutları depo kökünde çalıştır. Bu sürümde Node.js 25.2.1, Chrome, C++17 derleyicisi ve kurulu proje bağımlılıkları kullanıldı.

```sh
npm ci --prefix tools/sky
npm run dev
```

Geliştirme sunucusu açıkken ikinci terminalde çalıştır. İlk komut sahneyi Chrome ile açar ve on bölümün ışık dosyalarını yeniden yazar. Aynı sırada başka bir oyun için performans ölçümü yapma.

```sh
PORT=5188 bash tools/light/bake.sh
npm run build
npm test -- --workers=1
```

Silahı yeniden dönüştürmek için [kaynak kaydındaki](../public/licenses/elizion.txt) özgün GLB dosyasının yolunu ver. Dönüştürücü kaynak kimliğini ve lisansını kontrol eder.

```sh
node scripts/bake-eagle.mjs /path/to/cabde59f5cf24effaf80536e35d04e95.glb
```

## Yerel performans karşılaştırması

Apple M4 üzerinde Chrome ve Metal ile Karaköy girişinde aynı kayıt kullanıldı. Her ekran boyutunda önce eski, sonra iki kez yeni, ardından eski yayın sürümü çalıştırıldı. Her ölçümde 650 ms ısınma sonrasında 3,35 saniye boyunca tarayıcının kare aralıkları kaydedildi.

| Koşul | Eski → yeni FPS | En yüksek 95. yüzdelik kare süresi, eski → yeni | Başlat düğmesinden oynanışa ortalama süre, eski → yeni |
| --- | --- | --- | --- |
| 1366 × 768, Yüksek | 60 → 60 | 16,8 → 16,8 ms | 2.797 → 2.969 ms |
| 844 × 390, dokunmatik benzetimi, Performans | 60 → 60 | 16,7 → 16,7 ms | 2.014 → 2.129 ms |

### Kalabalık çatışma

Ayrı bir geliştirme sürümü testinde Balat’ta 17, Sarnıç’ta 15 düşmanla iki karşılaşma kuruldu. Her bölümde eski ve yeni sürümler ikişer kez çalıştı. 1280 × 720 çözünürlükte Yüksek ayarda, ses kapalıyken kamera döndü ve Desert Eagle yedi kez ateş etti. Her koşu yaklaşık üç saniye sürdü.

Sekiz koşunun tamamında 60 FPS ölçüldü. 1.470 kare aralığının hiçbiri 25 ms’yi aşmadı. Yeni sürümün 95. yüzdelik kare süresi her iki bölümde 16,7 ms oldu. Bu kısa, tekrarlanabilir karşılaştırma uzun süreli oynanışı, fiziksel telefonları veya farklı ekran kartlarını kapsamıyor.

### HDR doğrulaması

Tarayıcı doğal HDR desteği bildirmedi. Ekran yeteneği benzetildiğinde gerçek WebGPU hattının kurulduğu, genişletilmiş çıktının gösterildiği ve duraklatmada gizlendiği doğrulandı. Fiziksel HDR parlaklığı ve renk doğruluğu ölçülmedi.

## Test kayıtları

Game projesinin testleri bittikten sonra Son Vapur testleri tek işçiyle yürütüldü. İlk koşuda saptanan pozlama sıçraması düzeltildi. Tam pakette 108 test geçti. Nişangâhların son yüzey ayarından sonra görsel ve aydınlatma testlerinin 11’i yeniden çalıştırıldı ve geçti. Derlenmiş oyunda sekiz Desert Eagle kaplamasının birbirinden farklı göründüğü ve önizlemenin kayıt dosyasını değiştirmediği kontrol edildi.

Yerel çıktılar sürüm kontrolü dışındaki `artifacts/afterlight` dizininde bulunur. `karsilastirma.html` 13 sahneyi, `kaplamalar.jpg` sekiz kaplamayı gösterir. `performance.json`, `crowd.json` ve `hdr.json` ham ölçümleri içerir. `log/tests3.log` tam test koşusunu, `log/tests4.log` son kontrolleri içerir.
