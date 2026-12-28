# Son Vapur | Kıyı, dükkânlar ve iskele

Üç sorun için kabul sınırı her birinde 9,5/10. Kıyı ve dükkânlar aynı kameralarla görsel olarak, mobil renk farkı önceden seçilmiş tahta bölgelerinde sayısal olarak değerlendirildi. On bölümün genel fotogerçekçiliğini ayrı bir eleştirmen puanladı. Bu dört değerlendirmenin ortalaması alınmadı.

| İncelenen alan        | Başlangıç | Son ölçüm | Kapsam                                             |
| --------------------- | --------: | --------: | -------------------------------------------------- |
| Uzak kıyı             |       4,9 |       9,6 | Köprü, Son İskele ve Son Vapur                     |
| Kepenk çeşitliliği    |       4,2 |       9,6 | Karaköy, Galata ve Balat                           |
| Mobil iskele rengi    |      7,59 |      9,91 | 844 × 390 ve 1280 × 720 düşük kalite               |
| Genel fotogerçekçilik |      5,98 |      6,24 | On bölüm, 63 ekran görüntüsü ve 120 hareket karesi |

## Görsel değişiklikler

- **Kıyı.** Katlar, cumbalar, saçaklar, kırma çatılar, kemerli zemin katlar, ağaçlar ve rıhtım taşları kıyı boyunca değişiyor. Su hattının iki tarafı farklı uzaklıklarda sona eriyor. Uzak bitki örtüsü yamaçla aynı yüzeye işlendi. Küçük ağaçların gövdeleri ekranda bir pikselin altına düşünce tepeleri gökyüzünde asılı kalmıyor.
- **Dükkânlar.** Sahaflarda kitap rafları, katlanan panjurlar ve makaslı demirler, eczanelerde nöbet pencereleri, kahvelerde servis kapıları ve kırtasiyelerde teslim kutuları var. Pencere sayısı, açılma yönü, kilit yeri ve aşınma semte göre değişiyor. Üst katlarda üçlü pencere dizileri ve bazı kapılarda yatay metal şeritler hâlâ sık görülüyor.
- **İskele.** Mobil düşük kalitede konteyner gibi sabit nesnelerin güneş gölgeleri yükleme sırasında hesaplanıyor. Tek kanallı harita ahşap üzerindeki doğrudan ışığa uygulanıyor. Renk ayarı gökyüzüne, silaha ve diğer yüzeylere taşmıyor.
- **Diğer bölümler.** Köprüde şeritler virajı izliyor ve son kontrol noktasında dur çizgisi var. Sarnıcın geniş kemerleri duvarlara kadar uzanıyor. Tersane boyunca çelik zemin, raylar ve vinçler var. Tersane rampası bakım atölyesine, Son İskele rampası vapura ulaşıyor.

Kıyı ve kepenk incelemesinde 36 açı eşlendi. Birinde konteyner görüşü kapattığı için 35'i puana girdi. Son altı vapur karesi, bitki örtüsündeki son düzeltmeyi içeriyor. On bölümlük genel puan bu küçük düzeltmeden önce alındı. Kıyı için yapılan son kontrol genel puana eklenmedi.

## Mobil renk ölçümü

Masaüstü yüksek kalite referansına karşı 24 bölgenin 22'sinde renk farkı azaldı. Ana örnekte ortalama RGB, mobilde 159 / 114 / 77 değerinden 150 / 114 / 88 değerine geldi. Referans 150 / 115 / 91. Ortalama CIEDE2000 farkı 5,37'den 2,55'e, ek gölge örneğinde 22,35'ten 1,65'e düştü. Fener kapalıyken yedi metre ilerideki ahşapta az miktarda sıcaklık farkı sürüyor. Fener açıkken iki bölgede fark biraz arttı.

## Fotogerçekçilik

| Bölüm            | Başlangıç | Son ölçüm |
| ---------------- | --------: | --------: |
| Karaköy          |      6,68 |      6,73 |
| Galata           |      6,40 |      6,53 |
| Unkapanı Köprüsü |      5,05 |      5,73 |
| Balat            |      6,38 |      6,50 |
| Haliç Hastanesi  |      6,13 |      6,13 |
| Metro İstasyonu  |      5,25 |      5,25 |
| Kayıp Sarnıç     |      6,28 |      6,68 |
| Tersane          |      6,15 |      6,63 |
| Son İskele       |      5,78 |      6,23 |
| Son Vapur        |      5,70 |      5,98 |

Girişlerdeki yürüyüş oyun içinde yapıldı. Ara ve son açılara test aracıyla geçildi. Tam bölüm oynama süresi ölçülmedi. Puanlar görsel yargıyı ifade ediyor. Tersane ve Son İskele açılışlarının aynı konumdaki benzer piksellerinin oranı %83,55'ten %40,03'e düştü. Bu karşılaştırma 1440 × 432 piksellik orta bantta kanal başına en çok 12/255 farkla yapıldı.

Genel değerlendirmede hiçbir bölüm 9,5'e ulaşmadı. Öncelikli açıklar yakındaki el, parmak ve omuz biçimleri, düşmanların benzer hareketleri ve en düşük puanlı bölüm olan Metro'da vagonla peronun ayrışması.

## iOS ölçümü

Fiziksel iPhone 16 Pro Max, Xcode cihaz listesinde erişilemez göründü. Bu yüzden gerçek donanımda FPS, ısınma, güç tüketimi ve uzun oturum kararlılığı doğrulanmadı. Aşağıdakiler Mac üzerinde iOS 26.2 simülatöründeki WKWebView sonuçları. Her satırda ayrı iki koşum gösteriliyor.

| Bölüm      |   Önce, FPS |  Sonra, FPS | Önce, bin üçgen/kare | Sonra, bin üçgen/kare |
| ---------- | ----------: | ----------: | -------------------: | --------------------: |
| Karaköy    | 60,0 / 56,1 | 50,4 / 60,0 |          1670 / 1680 |           1083 / 1077 |
| Son İskele | 59,9 / 58,9 | 58,4 / 59,6 |            792 / 792 |             749 / 754 |
| Son Vapur  | 60,0 / 60,0 | 60,0 / 58,5 |            593 / 583 |             555 / 550 |

Ölçüm ekranı 956 × 440, çizim çözünürlüğü 812 × 374 ve kalite düşük. Her açılıştan 4,2 saniye sonra yaklaşık 5,5 saniye boyunca animasyon kareleri sayıldı. Oyuncu girişte sabit kaldı. Kayıt sırasında düşmanlar hareket etti. Görüntü ölçümden sonra alındı. Eşleştirmede giriş konumları ve ayarlar aynı. Test arayüzü olmadan başlatılan üretim paketinde Karaköy'deki tek örnek 59,8 FPS.

Karaköy'de küçük molozların geometrisi sadeleştirildi ve uzaktaki kümeler çizimden çıkarıldı. İki örneğin ortalamasında kare başına üçgen sayısı yaklaşık %35 azaldı. İlk yeni Karaköy koşumunda kare aralığının yüzde 95'lik dilimi 33 ms, tekrarda 17 ms oldu. Kısa oturumlar arasında değişkenlik var. Ölçümler sürekli FPS artışı göstermiyor.

Yerel galeri ve eleştirmen kayıtları çalışma dizininde `artifacts/ikinci-inceleme/` altında. Bunlar dağıtım paketinin dışında tutulur. Güneşli zemin ve konteyner gölgesinin renk kontrolü için `npm test -- tests/harbour.spec.ts` çalıştırılabilir.
