// 로켓 프레임을 WebP 두 벌(PC용, 휴대폰용)로 다시 만든다.
//
//   node scripts/build-rocket.mjs
//
// 원본: legacy/landing/assets/sequence/frame_0001.jpg ~ frame_0121.jpg (1920x1080)
// 결과: public/rocket/pc/0001.webp ~, public/rocket/mobile/0001.webp ~,
//       components/rocket/manifest.json(장수, 크기, 자르기 범위, 용량)
//
// ffmpeg가 있어야 한다. 값을 바꾸면 이 스크립트를 다시 돌리고 manifest.json과 프레임을 함께 커밋한다.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 만드는 기준. 단위 테스트가 manifest.json과 맞는지 확인한다.
 *
 * 휴대폰용 자르기 범위는 분해가 끝난 프레임에서 분해도의 좌우 끝을 재서 정했다.
 * 마지막 프레임(121)에서 분해도는 가로 524~1273px(1920 기준)에 있다.
 * 양쪽에 30px쯤 여백을 두고 3:4가 되도록 494~1304px(폭 810px)을 세로 전체로 자른다.
 */
export const ROCKET_BUILD = {
  source: {
    dir: 'legacy/landing/assets/sequence',
    pattern: 'frame_%04d.jpg',
    count: 121,
    width: 1920,
    height: 1080,
  },
  quality: 82,
  sets: {
    pc: {
      dir: 'public/rocket/pc',
      // 원본 프레임을 몇 장마다 한 장 쓰는가
      step: 1,
      crop: { x: 0, width: 1920 },
      width: 1600,
      height: 900,
    },
    mobile: {
      dir: 'public/rocket/mobile',
      step: 2,
      crop: { x: 494, width: 810 },
      width: 810,
      height: 1080,
    },
  },
  manifest: 'components/rocket/manifest.json',
}

/**
 * @param {keyof typeof ROCKET_BUILD.sets} name
 */
export function frameCount(name) {
  const { step } = ROCKET_BUILD.sets[name]
  return Math.floor((ROCKET_BUILD.source.count - 1) / step) + 1
}

/**
 * @param {string[]} args
 */
function ffmpeg(args) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    cwd: rootDir,
    encoding: 'utf8',
  })
  if (result.error) throw new Error(`ffmpeg를 실행하지 못했습니다: ${result.error.message}`)
  if (result.status !== 0) throw new Error(`ffmpeg 실패:\n${result.stderr}`)
}

function checkSource() {
  const { dir, count } = ROCKET_BUILD.source
  for (let n = 1; n <= count; n += 1) {
    const file = path.join(rootDir, dir, `frame_${String(n).padStart(4, '0')}.jpg`)
    if (!existsSync(file)) throw new Error(`원본 프레임이 없습니다: ${file}`)
  }
}

/**
 * @param {keyof typeof ROCKET_BUILD.sets} name
 */
function buildSet(name) {
  const { source, quality } = ROCKET_BUILD
  const set = ROCKET_BUILD.sets[name]
  const outDir = path.join(rootDir, set.dir)
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })

  const filters = []
  if (set.step > 1) filters.push(`select='not(mod(n\\,${set.step}))'`)
  if (set.crop.width !== source.width) {
    filters.push(`crop=${set.crop.width}:${source.height}:${set.crop.x}:0`)
  }
  if (set.width !== set.crop.width || set.height !== source.height) {
    filters.push(`scale=${set.width}:${set.height}:flags=lanczos`)
  }

  ffmpeg([
    '-start_number', '1',
    '-i', path.join(source.dir, source.pattern),
    ...(filters.length > 0 ? ['-vf', filters.join(',')] : []),
    '-fps_mode', 'passthrough',
    '-map_metadata', '-1',
    '-c:v', 'libwebp',
    '-quality', String(quality),
    '-compression_level', '6',
    '-preset', 'default',
    '-f', 'image2',
    '-start_number', '1',
    path.join(set.dir, '%04d.webp'),
  ])

  const files = readdirSync(outDir).filter((file) => file.endsWith('.webp')).sort()
  const expected = frameCount(name)
  if (files.length !== expected) {
    throw new Error(`${name}: ${expected}장이어야 하는데 ${files.length}장이 나왔습니다.`)
  }
  const hash = createHash('sha1')
  let bytes = 0
  for (const file of files) {
    const full = path.join(outDir, file)
    bytes += statSync(full).size
    hash.update(readFileSync(full))
  }
  return { files, bytes, digest: hash.digest('hex') }
}

function main() {
  checkSource()
  const { source } = ROCKET_BUILD
  /** @type {Record<string, unknown>} */
  const sets = {}
  const digests = []
  for (const name of /** @type {(keyof typeof ROCKET_BUILD.sets)[]} */ (Object.keys(ROCKET_BUILD.sets))) {
    const set = ROCKET_BUILD.sets[name]
    const built = buildSet(name)
    digests.push(built.digest)
    sets[name] = {
      path: `/${path.posix.relative('public', set.dir)}`,
      count: built.files.length,
      width: set.width,
      height: set.height,
      step: set.step,
      cropX: set.crop.x,
      cropWidth: set.crop.width,
      bytes: built.bytes,
    }
    console.log(
      `${name}: ${built.files.length}장, ${set.width}x${set.height}, ` +
        `${built.bytes.toLocaleString('en-US')}바이트 (${(built.bytes / 1024 / 1024).toFixed(2)}MB)`,
    )
  }

  const manifest = {
    // 프레임 내용이 바뀌면 값이 바뀐다. 주소 뒤에 붙여 오래된 캐시를 피한다.
    rev: createHash('sha1').update(digests.join('')).digest('hex').slice(0, 8),
    source: { count: source.count, width: source.width, height: source.height },
    quality: ROCKET_BUILD.quality,
    sets,
  }
  writeFileSync(path.join(rootDir, ROCKET_BUILD.manifest), `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`manifest: ${ROCKET_BUILD.manifest} (rev ${manifest.rev})`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
