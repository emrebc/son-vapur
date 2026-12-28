# Son Vapur için Blender modelleri

Kaynak sahneler Blender 5.3.1 ile üretildi ve tekrar açılarak denetlendi. Oyun önceden dışarı aktarılmış dosyaları kullanır. Oynamak, test etmek veya web sürümünü derlemek için Blender kurulumu gerekmez.

| Düzenlenecek dosya | İçeriği | Oyunun kullandığı veri |
| --- | --- | --- |
| `art/blender/face.blend` | Kulak kıvrımları ve burnun üzerinde çalışılabilen kontrol geometrisi | `src/faceGeometry.ts` içinde 57 × 79 örnekten oluşan kabartma ve kulak için iki ayrıntı düzeyi |
| `art/blender/armory.blend` | Silahlarda kullanılan 23 mekanik ayrıntı grubu. İki ayrı tüfek gövdesi, hareketli üst parçalar, gez, arpacık, ayar kadranı, horoz ve bağlantılar | `public/models/armory.glb` |
| `art/blender/gloves.blend` | Tetik eli, tabanca ve uzun silah destek eli için ayrı kumaş katları, dikişler, koruyucular ve bilek parçaları | `public/models/gloves.glb` |

Son denetimde silah sahnesi 146.808, yüz sahnesi 156.200 ve üç ayrı el pozunun bulunduğu eldiven sahnesi 160.680 üçgen içeriyordu. Düzenleyicideki bu toplam, geçici çalışma parçalarını ve farklı modelleri birlikte sayar.

Bu sahneler oyundaki yakın plan ayrıntılarını içerir. Tam başın birleştirilmesi, mimari, silah gövdelerinin kalan parçaları, ellerin pozları ve animasyonları Three.js tarafında oluşturulur. Geometriyi bütün bir sahne olarak Blender'a taşıma gereği yoktur.

## Düzenleme

Önce çalışma kopyanı kaydet. Cepheden burun kafesini ve kulak kıvrımlarını düzenlerken `Runtime meshes` koleksiyonundaki ara çıktılar yeniden oluşturulur. Silah koleksiyonlarının `pivot` özelliklerini, malzeme adlarını ve eldivenin `Trigger`, `Support`, `SupportLong` koleksiyonlarını koru. Eldivenin UV koordinatları kumaş dokusunu, köşe renkleri girintilerdeki gölgeyi taşır. Silahların kaplaması ve UV eşlemesi oyun içinde uygulanır.

Aşağıdaki komutları repo kökünden çalıştır. macOS için Blender yolu örnekte verildi. Linux'ta kuruluysa `B=blender` kullanılabilir. İlgili satırı çalıştırman yeterli.

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
"$B" -b --disable-autoexec art/blender/armory.blend --python-exit-code 1 --python tools/blender/export_armory.py
"$B" -b --disable-autoexec art/blender/gloves.blend --python-exit-code 1 --python tools/blender/export_gloves.py
"$B" -b --disable-autoexec art/blender/face.blend --python-exit-code 1 --python tools/blender/face.py -- --bake
```

İlk iki komut sadece GLB dosyalarını günceller. Yüz komutu ara geometriyi yeniler, TypeScript verisini yazar ve yüz sahnesini kaydeder. Burun ve kulak ölçüleri değiştiyse `src/faceSculpt.ts` ile `src/anatomy.ts` içindeki yerleşimi kontrol et.

## GLB sıkıştırma

Oyun, Blender'dan yeni çıkan GLB'leri ve `EXT_meshopt_compression` kullanılan dosyaları aynı yükleyiciyle okur. Dışa aktarım sonrasında iki dosyayı da aşağıdaki komutlarla paketleyebilirsin. İlk komut orijinalleri yerinde bırakır, yeniden açtığı modellerin düğümlerini, malzemelerini ve bütün sayısal dizilerini kaynaklarla karşılaştırır. Sonraki komut başarılı çıktıları oyun dizinine kopyalar.

```sh
node scripts/optimize-models.mjs public/models artifacts/models-compressed &&
  cp artifacts/models-compressed/{armory,gloves}.glb public/models/
```

İlk geçişte 23 silah grubu ve dokuz eldiven parçasındaki 345 dizi, üçgen indekslerinin sırası dahil, birebir korundu. Toplam dosya boyutu 8.314.216 bayttan 5.929.896 bayta düştü. Bu işlem üçgen sayısını değiştirmez.

## Doğrulama

```sh
"$B" -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/check_sources.py
npx playwright test tests/assets.spec.ts
npm run build
```

İlk adım eksik bağlantıları, geçersiz koordinatları, sıfır alanlı üçgenleri ve boş sahneleri denetler. Sonuç `artifacts/blender.json` dosyasına yazılır. İkinci adım dışa aktarılmış dosyaları Three.js ile okur. Görsel karşılaştırma için `npm run dev` açıkken ayrı terminalde `npm run inspect:models` çalıştır. Altı silahın normal, odak ve doldurma kareleri, tüfeklerin ek şarjör aşamaları, dokuz enfekte profili ve beş bölümdeki yüz, profil ve bölüm sonu yaratığı görüntüleri `artifacts/models/` dizinine kaydedilir. Toplam 50 çekim yapılır. `npm run inspect:cast` aynı klasöre dokuz enfektenin önden ve çaprazdan iki ayrı portre sayfasını da kaydeder. Bu çekimler karşılaştırma için sabit stüdyo ışığı kullanır.

## İlk modelleri yeniden üretme

Bu işlem elle yapılan düzenlemelerin üzerine yazar. Yalnızca üretici betikleri değiştirdiysen veya ilk modelleri temiz bir kopyada yeniden oluşturmak istiyorsan kullan.

```sh
for part in armory gloves face
do
  "$B" -b --factory-startup --disable-autoexec --python-exit-code 1 --python "tools/blender/$part.py" || break
done
```

Web sürümüne yalnızca derlenmiş varlıkları koy. Kaynak sahneleri ve üretici betikleri Git'te tut.
