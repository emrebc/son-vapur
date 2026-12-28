# Son Vapur · Karakterler ve çınarlar

Bu tur, [26 adayın](AKIS-26.md) 6, 7, 8, 10, 13 ve 16 numaralı kaynaklarını kapsıyor. Blender ve ağaç üreticisi geliştirme sırasında çalışıyor. Oyuncuya giden pakette karakter ölçüleri, üç saldırının eklem yönleri, ağaç modelleri ve kaplamalar yer alıyor.

## Enfekteler

| Kaynak | Kullanım |
| --- | --- |
| [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482) | CC0 temel gövdenin 19.158 köşesi ve MPFB'deki kaynak dosyanın birebir eşleşmesi kontrol ediliyor. |
| [MPFB 2.0.18](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc) | Normal, koşucu, ağır, sıska ve bölüm sonu için beş yetişkin gövdesi oluşturuluyor. |
| [GameRig 2.1.0](https://github.com/Arminando/GameRig/tree/f5529583aae75c304f70cc258a341fa1e51cea6b) | Rigify ile her profile bir iskelet kuruluyor. Beş iskeletten oranlar, ilk iskeletin omuz ve dirseklerinden saldırı yönleri alınıyor. |
| [Blender Procedural Animation](https://github.com/remi-kailli/blender-procedural-animation-skill/tree/16b6356e1cfce6bfeaebd9803567fe7d3910c2fa) | Hareket tasarım rehberi. Üç özgün saldırının her biri için dokuz poz hazırlandı. Kol boyu sabit, dirsek ve el hareketi üst kolu takip ediyor. |

[Üretim betiği](../tools/blender/infected_profiles.py) üç hareketi milisaniye ve birim vektörlerle [örnek dosyasına](../src/rigSamples.ts) aktarıyor. [Oyun](../src/bodyMotion.ts) kol ve bacak oranlarını mevcut giyimli karakterlere uyguluyor. Ayakkabı tabanı, toplam bacak uzunluğu, yüzler ve kıyafetler korunuyor. Gövde kalınlıkları elle ayarlandı.

Normal ve sıska enfekte yandan savuruyor. Koşucu elini aşağıdan öne uzatıyor. Ağır enfekte ve bölüm sonu düşmanı yukarıdan indiriyor. Hazırlık 360 ms önce başlıyor. Sıfır noktası oyun mantığının hasarı hesapladığı kare. Poz 550 ms içinde yürüyüşe karışıyor. Hasar, saldırı menzili, silah fiyatı ve ödüller bu turda korunuyor.

## Karaköy, Galata ve Balat

| Kaynak | Kullanım |
| --- | --- |
| [EZ Tree 1.1.0](https://github.com/dgreenheck/ez-tree) | Ash Small ayarları 73 tohumu ile değiştirildi. Taç yükseltildi, gövde ve kabuk koordinatları düzenlendi. Ayrıntılı model 6.888, hafif model 3.212 üçgen. |
| [Poly Haven Assets](https://github.com/Poly-Haven/polyhavenassets/tree/014da32f2e3a3ac81782451c802efbdc5a00de93) | Eklentiyle [Dimitrios Savva'nın çınar kabuğu](https://polyhaven.com/a/bark_platanus) Blender'da hazırlandı. Doku genişliği 1,5 m, pürüzlülük çarpanı 0,91, normal gücü 0,76. [CC0 koşulları](https://polyhaven.com/license). |

Karaköy'de dört, Galata'da beş, Balat'ta beş ağaç var. Kuleye açılan ilk görüş hattı korunuyor. Gövdeler mermileri ve hareketi engelliyor. Yapraklar geçirgen. Gövde ve taç ayrı ayrı toplu çiziliyor. Orta ve düşük kalitede yalnızca renk dokusu ve hafif model yükleniyor. Yüksek kalitede normal ve pürüzlülük dokuları da kullanılıyor. Düşük kalite veya azaltılmış hareket ayarında rüzgâr duruyor.

## Tekrar üretim

Hazır dosyalarla oyunu çalıştırmak için kök dizinde `npm ci` ve `npm run dev` yeterli. Aşağıdaki adımlar yalnızca kaynakları değiştirmek için gerekli.

1. Blender 5.3.1'de ayrı bir kullanıcı dizinine MPFB'yi `extensions/user_default/mpfb`, GameRig'i `scripts/rigify/game_rig` ve Poly Haven Assets'i `scripts/addons/polyhavenassets` olarak yerleştir. Blender'a bu dizinleri `BLENDER_USER_EXTENSIONS` ve `BLENDER_USER_SCRIPTS` ile göster. Rigify Blender ile birlikte geliyor.
2. `BASE` değişkenini MakeHuman deposundaki `makehuman/data/3dobjs/base.obj` dosyasına ayarla. `STAGE` klasörüne Poly Haven API'nin `/assets?t=textures` yanıtını `textures.json` olarak, `/files/bark_platanus` yanıtındaki 1K Blender dosyasının yerel kopyasını `ph/bark_platanus_1k.blend` olarak koy. Bu kopya işlem sırasında kaydedilir. Dosyaya bağlı dokular ile 1K diffuse, nor_gl ve arm JPG'lerini `ph/textures` içine koy.
3. Kök dizinde betikleri çalıştır.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/infected_profiles.py -- "$BASE" src/rigSamples.ts
npx prettier --write src/rigSamples.ts
blender -b --factory-startup --python-exit-code 1 -P tools/blender/plane_bark.py -- "$STAGE" "$PWD/public/trees"
npm ci --prefix tools/trees
node tools/trees/bake.mjs
npm test --prefix tools/campaign
npx playwright test tests/infectedMotion.spec.ts tests/grove.spec.ts
```

`node scripts/inspect-strikes.mjs` çalışan geliştirme sunucusundan 110 kare alır. `PORT`, `LABEL` ve `OUTPUT` değişkenleriyle aynı çekimi iki sürümde alabilirsin. Karşılaştırma videosu için iki kayıt aynı zamanlarda örneklendi. Oyunun karakter ve poz kodu kullanıldı. Işık, kamera, yaklaşma ve saldırı anları karşılaştırma için sabitlendi. Saniyede 24 örnek 15 kare hızında oynatılıyor. Gerçek oynanış hızı bu kayıttan ölçülemez.

## Tarayıcıdaki maliyet

Önbellek ve aktarım sıkıştırması hesaba katılmadan, ortak ağaç dosyalarının toplamı yüksek kalitede 3.175.662 bayt, orta ve düşükte 1.069.132 bayt. Her ağaç aynı geometriyi ve dokuları paylaşıyor. Karaköy, Galata ve Balat dışındaki bölümler ağaç dosyası istemiyor.

| Aynı kamera, 1024 × 576, yüksek kalite | Çizim çağrısı, önce → sonra | Çizilen üçgen, önce → sonra |
| --- | ---: | ---: |
| Karaköy avlusu | 312 → 316 | 2.914.848 → 2.974.800 |
| Galata girişi | 435 → 439 | 3.269.626 → 3.344.566 |
| Balat meydanı | 366 → 370 | 3.680.206 → 3.755.136 |
| Son İskele | 376 → 376 | 1.761.462 → 1.761.462 |

Toplamlar o karedeki ek çizim geçişlerini de kapsıyor. Fiziksel telefon performansı bu ölçümden çıkarılamaz.

Balat meydanında oyun zamanı ve kamera sabitlendi. Chrome'da eski, yeni, yeni ve eski sürüm sırasıyla yüklendi. Isınma karelerinden sonra her ölçümde 120 kare aralığı kaydedildi. Sürüm başına 240 örnekte her iki sürüm de ortalama 60 FPS verdi. Ortanca ve yüzde 95 kare süreleri ikisinde de 16,7 ms çıktı. Ölçüm bu görüntüleme hızında ek yükün süreye yansımadığını gösteriyor. Kalabalık çatışma veya gerçek telefon için bir hız garantisi vermiyor.

Üretim derlemesi, biçim denetimi, kampanya bağlantı ve fizik kontrolleri ile 66 Playwright testi geçti. Masaüstü ve dokunmatik Chrome denemelerinde ateş, şarjör, duraklatma ve devam etme çalıştı. Dokunmatik deneme tarayıcı emülasyonuyla yapıldı.
