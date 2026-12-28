# Son Vapur · Kampanya ve araç sırası

## Tasarım kararı

Son vapura kadar yaşa. Hedef, oyuncunun her 5–30 saniyede bir açık kestirmeden gitmek, siperli yoldan ikmal almak veya ateş için durmak arasında karar vermesi. Aynı koridorun arka arkaya dönmesi yerine meydanlar, paralel şeritler, görüşü kesen yapılar ve yeniden birleşen sokaklar kullanılır. Yürüme 3,34 m/sn, koşu 5,25 m/sn, odakta ilerleme 2,08 m/sn. Oyuncu yarıçapı 34 cm. Ana güzergâhta ücretli silah şartı yok.

## Döngü ve bölüm planı

İlk temastan sonra sarı işarete ulaş, bölgenin işini tamamla, yan yoldan malzeme topla veya doğrudan ikinci hedefe git. Yaklaşan dalganın ardından nefes al, ikinci işi tamamla, bölüm sonu grubunu geç ve çıkıştan ayrıl. Ölüm envanteri ve kazanımı korur. Yeniden denemede aynı ilerleme için iki kez ödeme yapılmaz. Harita ve hedef koordinatlarının kaynağı [bölüm verileri](../src/campaign.ts). Cephe işaretleri ile mesafe oku aynı hedefi göstermeli.

## Uygulama sırası

1. GameDev Skills — bölüm, tempo, FPS ve kayıt ilkeleri. Önce ekonomi ve oynanabilir güzergâh.
2. WaveFunctionCollapse — bitişik dekorların seçimi ve tekrarı.
3. Recast Navigation — yürünebilir yüzeylerin bağımsız yol kontrolü.
4. Yuka — takip, köşeler, kalabalık ve yeni güzergâh testleri.
5. Rapier — fizik ve temas denemesi.
6. MakeHuman — temel insan ölçüleri.
7. MPFB2 — Blender'daki insan oranları.
8. GameRig — eklem düzeni ve hareket uyumluluğu.
9. Blender Skills — malzeme ve dışa aktarma kontrolleri.
10. Blender Procedural Animation — hareketin kritik anlarını inceleme.
11. Mesh2Motion — hareket eğrileri ve temas doğrulaması.
12. MediaPipe — poz ölçümünün güvenilirliği.
13. Poly Haven Assets — varlık ölçeği ve seçimi.
14. MapSynth — yüzey üretimi.
15. Material Maker — yüzeyin görünümü ve tekrarı.
16. EZ Tree — bitki örtüsü.
17. Instant Meshes — dekor geometrisi denemesi.
18. QuadriFlow — dörtgen yüzey karşılaştırması.
19. MeshLab — geometrinin temizliği.
20. glTF Transform — model paketleme.
21. meshoptimizer — çözme ve veri eşitliği.
22. glTF Sample Assets — bağımsız örnek model.
23. Poly Haven — yerel ortam ışığı.
24. postprocessing — görüntü karşılaştırması.
25. three.quarks — temas ve ortam parçacıkları.
26. SFX MCP — ses bankası ve bölüm olayları.

Kaynaklar ve ilk eleme notları [araştırmada](X-ARASTIRMASI-2026-12-27.md). Çalışma sırası oyunda yüklenecek paketleri belirlemez. Denemeler için ham kayıtlar yerel `artifacts/ikinci-tur` klasöründe.

## İlk turun sonuçları ve sınırları

**Güncelleme** · 6, 7, 8, 10, 13 ve 16 numaralı kaynakların devam çalışması [Karakterler ve çınarlar](ALTI-DEPO.md) belgesinde. Blender eklentileri çalıştırıldı, beş profil ve üç saldırı oyuna bağlandı. Üç bölüme Poly Haven kaplamalı çınarlar yerleştirildi.

Önce oyun ekonomisi ile geçiş kuralları belirlendi. Ardından bölüm geometrisi ve düşman hareketi, karakterler, çevre ve modeller, son olarak ışık, isabetler ve ses incelendi. Bazı depolar yöntem veya veri kaynağı olarak kullanıldı. Eklentilerin hepsi kurulmadı. Paket denemeleri ana oyundan ayrı tutuldu.

| Sıra | Depo | Ne yaptık ve ne kaldı |
|---|---|---|
| 1 | [GameDev Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Bölüm akışı, görev geçitleri, yeniden birleşen rotalar ve eski kaydı koruma ilkeleri oyunda. Puanlar bu oyunun önceki ve yeni koşularına göre ayarlandı. |
| 2 | [WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) | Eşit ağırlıklı adayları en az seçeneği olandan başlayarak eleyen küçük bir TypeScript uygulaması sokak cephelerini seçiyor. Oynanış için gereken cam, kepenk ve eczane sabit. |
| 3 | [Recast Navigation](https://github.com/recastnavigation/recastnavigation) | JS/WASM üzerinden her haritanın zemin ve engel ağı çıkarıldı. Çanta, görev, arena ve çıkış yaklaşımını bağlayan 70 yol sorgusu geçti. |
| 4 | [Yuka](https://github.com/Mugen87/yuka) | İlk turdaki sürü hareketi korundu. Üç dalga, görüş dışı doğma, çarpışmalar ve yön değiştirme yeni rotalarda sınandı. |
| 5 | [Rapier](https://github.com/dimforge/rapier) | 34 cm yarıçaplı oyuncu kapsülü, harita engelleri üzerinde yaklaşık 10 cm aralıklarla 54.710 örnek noktada sınandı. Tarama yalnızca rota merkezlerini ve tanımlı çarpışma kutularını kapsar. |
| 6 | [MakeHuman](https://github.com/makehumancommunity/makehuman) | 163 kemikli varsayılan iskelet ve gövde, eklem ölçüsü karşılaştırması için okundu. |
| 7 | [MPFB2](https://github.com/makehumancommunity/mpfb2) | Temel gövde dosyası MakeHuman ile eşleşti. Blender'a 19.158 köşe aktarıldı. İki tarafın bacak ve kol uzunlukları kontrol edildi. Oyunun karakterleri değiştirilmedi. |
| 8 | [GameRig](https://github.com/Arminando/GameRig) | Kol ve bacak başlangıç kemiklerinin MPFB adlarıyla eşleştiği kaynak koddan kontrol edildi. Rigify bağımlılığı nedeniyle mevcut animasyon sistemine takılmadı. |
| 9 | [Blender Skills](https://github.com/EL4CTEO/blender-skills) | Model boyutu, iskelet ve aktarım kontrolleri Blender 5.3.1'de uygulandı. |
| 10 | [Blender Procedural Animation](https://github.com/remi-kailli/blender-procedural-animation-skill) | Ayak desteği için yürüyüşün 33 karesi örneklendi. Oyundaki temas testi ayrıca çalıştı. |
| 11 | [Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) | Yürüyüş kaynağında 66 kemik doğrulandı. Orijinal kliplerden yeniden üretilen hareket dosyası mevcut dosyayla bayt düzeyinde aynı. |
| 12 | [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Önceki isabet kaydından 17 karede Pose Landmarker Lite denendi. 8 karede poz bulundu. Örtülme ve düşme anlarında sürekli sonuç vermediği için tek başına kabul ölçütü yapılmadı. |
| 13 | [Poly Haven Assets](https://github.com/Poly-Haven/polyhavenassets) | Eklentinin çözünürlük ve fiziksel ölçek yaklaşımı mevcut 45 adet 1K ve 14 adet 2K JPEG ile karşılaştırıldı. Eklenti kurulmadı. |
| 14 | [MapSynth](https://github.com/xirtus/Mapsynth) | Rust aracı derlendi. Köprünün 2,08 m ölçekli, 1024 piksel asfalt renk, normal ve pürüzlülük haritaları üretildi. |
| 15 | [Material Maker](https://github.com/RodZill4/material-maker) | Mevcut metal yüzeyin eğrilik ve eskime yaklaşımı korundu. Yeni sahnelerde metal çeşitleri, cam ve asfaltın yüzey tepkileri kontrol edildi. |
| 16 | [EZ Tree](https://github.com/dgreenheck/ez-tree) | Ash Medium, 73 tohumu ile üretildi. Dal ve yapraklarda toplam 28.399 köşe ölçüldü. Bu deneme modeli sahnelere eklenmedi. |
| 17 | [Instant Meshes](https://github.com/wjakob/instant-meshes) | Python bağlayıcısı PyNanoInstantMeshes ile can simidi boyutlarında deneme geometrisi yeniden örüldü. Çıktı 2.048 üçgen. |
| 18 | [QuadriFlow](https://github.com/hjwdzh/QuadriFlow) | Blender'ın yerleşik uygulaması aynı geometriyi 610 üçgene indirdi. Mevcut simit 486 üçgen olduğu için ikisi de elendi. |
| 19 | [MeshLab](https://github.com/cnr-isti-vclab/meshlab) | PyMeshLab ile kopya yüzey ve köşeler temizlendi. İki çıktı da kapalı ve deliksizdi. |
| 20 | [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | Silah ve eldivenler yeniden paketlendi. 345 veri alanı doğrulandı. Boyut kazanımı %0 olduğundan ilk tur dosyaları tutuldu. |
| 21 | [meshoptimizer](https://github.com/zeux/meshoptimizer) | Model çözme ve eksiksiz parça kontrolleri geçti. |
| 22 | [glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) | Bağımsız Box.glb modeli Three.js ile açıldı ve 12 üçgen sayıldı. |
| 23 | [Poly Haven](https://github.com/Poly-Haven/Public-API) | Gece ve kıyı ortam aydınlatmaları uygun ailelerle paylaşılıyor. Yüksek kalitede yükleme, sahne değişiminde temizlik ve düşük kalitede atlama sınandı. |
| 24 | [postprocessing](https://github.com/pmndrs/postprocessing) | 960 × 540 köprü sahnesinde yalın çizim ve ek parlama denemesi 287 ve 304 çizim çağrısı, 61 ve 78 doku kullandı. FPS karşılaştırması yapılmadı. Mevcut Film korundu. |
| 25 | [three.quarks](https://github.com/Alchemist0823/three.quarks) | Vuruş parçacıkları, cam, kepenk, taksi, ahşap ve suya açık atışlar için testler geçti. Yeni asfalt zemini taş sesi kullanıyor. |
| 26 | [SFX MCP](https://github.com/Superwheat/sfx-mcp) | İlk turdaki CC0 isabet kayıtları yeniden sınandı. On bölümün ortam olayları ve yankı süreleri ayrı ayarlandı. Yeni dış ses kaydı indirilmedi. |

## Ölçüm

| Koşu | Eski beş bölüm | Yeni on bölüm | Yeni toplam yol | Yeni toplam gelir |
|---|---:|---:|---:|---:|
| P20, doğrudan rota, kafa atışları | 4 dk 41 sn | 15 dk 46 sn | 2.589 m | 5.455 P |
| Üç çanta, gövde atışları, yükseltmeler | 6 dk 45 sn | 22 dk 37 sn | 3.757 m | 6.505 P |

Karaköy'ün eski kazançları aynı sırayla 4.225 P ve 3.450 P, yeni kazançları 475 P ve 580 P. İki bot farklı nişan ve satın alma stratejileri kullanıyor. Yeni gövde atışı koşusunda tabancalar sırayla alındı. Önceki sürümde oyuncu çok daha erken tüfeğe geçtiği için süre farkını tek bir değişikliğe bağlayamayız.

Gerçek oyuncuyla denenecek konular, ilk kez oynayanın A noktasını yardımsız bulması, haritayı açma sıklığı, hangi çantalara saptığı, ilk tüfeğini ne zaman aldığı ve bölüm süreleri. 45–60 dakika tasarım hedefi insanlarla doğrulanmadı. Ayrıntılı fiyatlar ve silah seçenekleri [oyun dengesinde](TASARIM.md).

## Kontrolleri yeniden çalıştırma

Ana dizinde normal kurulumdan sonra oynanış ve kayıt testleri için `npm test`, derleme için `npm run build` çalışır. Bağımsız geometrik doğrulama için aşağıdaki ikinci paket kullanılır. Oyun paketine dahil değildir.

```sh
npm ci --prefix tools/campaign
npm test --prefix tools/campaign
```

Oynanış testleri gerçek hareket, atış ve satın alma girdilerini kullanır. Bölüm geçişi gibi ayrı arayüz testlerinde savaş durumları doğrudan hazırlanır. Yerel [etkileşimli inceleme](../artifacts/ikinci-tur/rapor.html) ve ham günlükler bu çalışma alanındadır. Git tarafından izlenmezler.
