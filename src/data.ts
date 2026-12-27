export const weapons = [
  { name: 'P20', cost: 0, damage: 33, mag: 15, interval: 0.21, reload: 1.25 },
  { name: 'Revolver', cost: 450, damage: 90, mag: 6, interval: 0.44, reload: 1.65 },
  { name: 'Glock', cost: 700, damage: 37, mag: 19, interval: 0.145, reload: 1.16 },
  { name: 'Desert Eagle', cost: 1050, damage: 120, mag: 7, interval: 0.37, reload: 1.48 },
  { name: 'M4', cost: 2700, damage: 48, mag: 30, interval: 0.1, reload: 1.7 },
  { name: 'AK-47', cost: 3750, damage: 62, mag: 30, interval: 0.125, reload: 1.9 },
]
export const skins = [
  { name: 'Fabrika', color: 0x525966, cost: 0 },
  { name: 'Boğaz', color: 0x188fa7, cost: 200 },
  { name: 'Kor', color: 0xb52919, cost: 350 },
  { name: 'Saltanat', color: 0xe7ac49, cost: 600 },
]
export const chapters = [
  {
    name: 'Karaköy',
    when: '1. GÜN  /  02.17',
    boss: 'İskele Bekçisi',
    hint: 'Hücuma hazırlanıyor. Yana kaç!',
    goal: 'İskeleye ulaş',
    hp: 820,
  },
  {
    name: 'Balat',
    when: '2. GÜN  /  18.46',
    boss: 'Sürübaşı',
    hint: 'Sürü yaklaşıyor!',
    goal: 'Hastane yolunu bul',
    hp: 1310,
  },
  {
    name: 'Haliç Hastanesi',
    when: '2. GÜN  /  21.09',
    boss: 'Başhekim',
    hint: 'Zehir yayılıyor. Bölgeden çık!',
    goal: 'Tahliye telsizine ulaş',
    hp: 1780,
  },
  {
    name: 'Kayıp Sarnıç',
    when: '3. GÜN  /  04.35',
    boss: 'Sarnıç Muhafızı',
    hint: 'Ses dalgası! İşaretli alandan çık.',
    goal: 'İskele geçidini bul',
    hp: 2140,
  },
  {
    name: 'Son İskele',
    when: '3. GÜN  /  06.12',
    boss: 'Kaptan',
    hint: 'Kaptan hücuma geçiyor!',
    goal: 'Son vapura yetiş',
    hp: 2980,
  },
]
export const dispatches = [
  'İskele boş. Gişenin camına bir not sıkıştırmışlar. “Telsiz Balat’ta, hastanenin ikinci katında.”',
  'Hastanenin arka kapısı açık. İçeriden aynı anons geliyor. “Tahliye ekibi, telsize cevap verin.”',
  'Telsizde bir kadın fısıldıyor. “Sahil yolu kapandı. Kazan dairesindeki merdivenlerden sarnıca in.”',
  'Demir kapının ardından bir vapur düdüğü duyuluyor. Güneş doğmadan önce iskeleye yetiş.',
  'Halatlar çözüldü. Kıyı sisin içinde kaybolurken telsiz yeniden cızırdıyor. “Karaköy’de hâlâ birileri var.”',
]
export const storageKey = 'son-vapur-01'
export function fresh() {
  return {
    points: 0,
    unlocked: 0,
    completed: 0,
    weapon: 0,
    owned: [0],
    finishes: weapons.map(() => [0]),
    skin: weapons.map(() => 0),
    volume: 0.55,
    music: true,
    sensitivity: 1,
    reduced: false,
    quality: 2,
  }
}
export type Save = ReturnType<typeof fresh>
export function readSave(defaultQuality = 2): Save {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (
      s &&
      Array.isArray(s.owned) &&
      weapons[s.weapon] &&
      s.skin?.length === weapons.length &&
      s.finishes?.length === weapons.length &&
      chapters[s.unlocked]
    )
      return { ...fresh(), ...s }
  } catch {
    /* Storage disabled by browser. */
  }
  return { ...fresh(), quality: defaultQuality }
}
export function purchase(s: Save, id: number, finish?: number) {
  if (!weapons[id] || (finish !== undefined && (!s.owned.includes(id) || !skins[finish]))) return false
  const items = finish === undefined ? s.owned : s.finishes[id],
    key = finish ?? id
  const price = finish === undefined ? weapons[id].cost : skins[finish].cost
  if (!items.includes(key)) {
    if (s.points < price) return false
    s.points -= price
    items.push(key)
  }
  if (finish !== undefined) s.skin[id] = finish
  s.weapon = id
  return true
}
