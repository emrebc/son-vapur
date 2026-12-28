// node scripts/bake-grain.mjs /path/to/peel /path/to/VibeTextureDesigner
// Offline only. Source revisions and licenses are recorded in docs/INCELEME.md.
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { stripTypeScriptTypes } from 'node:module'

const [peel, vibe] = process.argv.slice(2)
const tmp = await mkdtemp(join(tmpdir(), 'sv-grain-'))
const rules = async (name) =>
  JSON.parse(await readFile(join(vibe, 'library/materials', name + '.json'), 'utf8')).params
try {
  for (const name of ['image', 'relief']) {
    const code = await readFile(join(peel, 'src/core', name + '.ts'), 'utf8')
    await writeFile(
      join(tmp, name + '.mjs'),
      stripTypeScriptTypes(code.replace('"./image"', '"./image.mjs"'))
    )
  }
  const { reliefMaps, DEFAULT_RELIEF } = await import(pathToFileURL(join(tmp, 'relief.mjs')))
  const size = 512
  const constants = {}
  for (const [kind, src, recipe] of [
    ['grain', 'damaged_plaster', 'plaster_painted'],
    ['scale', 'metal_plate_02', 'iron_rusted'],
  ]) {
    const ruleset = await rules(recipe)
    const tex = execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-i',
      'public/textures/' + src + '_diff_1k.jpg',
      '-vf',
      'scale=512:512:flags=lanczos',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ])
    const { normal, orm } = reliefMaps(
      { w: size, h: size, data: Float32Array.from(tex) },
      {
        ...DEFAULT_RELIEF,
        on: true,
        depth: kind === 'grain' ? 0.63 : 0.46,
        rough: ruleset.roughness.default,
        vary: 0.86,
        detail: 0.79,
      },
      { x: true, y: true }
    )
    const pack = Buffer.alloc(size * size * 3)
    for (let i = 0; i < size * size; i++) {
      pack[3 * i] = normal.data[4 * i]
      pack[3 * i + 1] = normal.data[4 * i + 1]
      pack[3 * i + 2] = orm.data[4 * i + 1]
    }
    execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'rawvideo',
        '-s',
        '512x512',
        '-pix_fmt',
        'rgb24',
        '-i',
        'pipe:0',
        '-frames:v',
        '1',
        '-q:v',
        '3',
        '-pix_fmt',
        'yuvj444p',
        'public/textures/detail_' + kind + '.jpg',
      ],
      { input: pack }
    )
    constants[kind] = ruleset.roughness.default
  }
  const metal = await rules('brass')
  constants.brass = { f0: metal.color.default, roughness: metal.roughness.default }
  await writeFile('src/materialSamples.json', JSON.stringify(constants, null, 2) + '\n')
} finally {
  await rm(tmp, { recursive: true, force: true })
}
