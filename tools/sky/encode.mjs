import sharp from 'sharp'
import { readFileSync } from 'node:fs'
const file = '../../public/sky/field-' + process.argv[2]
const pixels = readFileSync(0)
const width = 3072,
  height = 1024
if (pixels.length !== width * height * 3) throw Error('Incomplete volume')
const texture = sharp(pixels, { raw: { width, height, channels: 3 } })
await Promise.all([
  texture
    .clone()
    .webp({ lossless: true, effort: 5 })
    .toFile(file + '.webp'),
  texture
    .resize(width / 2, height / 2)
    .webp({ lossless: true, effort: 5 })
    .toFile(file + '-lite.webp'),
])
