// Pretendard를 사이트가 쓰는 글자만 담은 조각 둘로 다시 만든다.
//
//   node scripts/build-fonts.mjs            조각, app/fonts.css, scripts/fonts-manifest.json을 다시 만든다
//   FONT_PYTHON=/경로/python node scripts/build-fonts.mjs   fonttools가 깔린 파이썬을 고른다
//
// 원본: legacy/landing/assets/fonts/PretendardVariable.woff2 (2.06MB, 한글 11,172자)
// 결과: public/fonts/pretendard-core.<해시>.woff2  첫 화면에서 받는 조각. 기본 라틴·숫자·기호와
//                                                 시드 문구, 코드의 화면 글자에 실제로 나오는 글자
//       public/fonts/pretendard-ks.<해시>.woff2    나머지 한글 완성형(KS X 1001 2,350자)과 기호.
//                                                 첫 조각에 없는 글자가 화면에 나올 때만 브라우저가 받는다
//       app/fonts.css, scripts/fonts-manifest.json
//
// 두 조각에 모두 없는 글자(완성형 밖의 드문 음절, 한자 등)는 --font-sans의 시스템 글꼴로 나온다.
// 시드나 코드에 새 글자를 쓰면 단위 테스트(tests/unit/fonts.test.ts)가 알려 준다. 그때 이 스크립트를 다시 돌리고
// 조각, fonts.css, fonts-manifest.json을 함께 커밋한다.
//
// 필요한 것: python3와 fonttools, brotli (pip install fonttools brotli).

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BASE_CHARS,
  REST_BLOCKS,
  collectSiteChars,
  formatUnicodeRange,
  ksHangul,
  rangesWithout,
  readWoff2Cmap,
} from './fonts-lib.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const python = process.env.FONT_PYTHON ?? 'python3'

const FONT_BUILD = {
  source: 'legacy/landing/assets/fonts/PretendardVariable.woff2',
  outDir: 'public/fonts',
  css: 'app/fonts.css',
  manifest: 'scripts/fonts-manifest.json',
  /** CSS에서 쓰는 이름. 조각 파일 안의 이름표는 따로 바꾼다(원본의 예약된 이름을 쓰지 않는다) */
  cssFamily: 'Pretendard Variable',
  fileFamily: 'Rocketsecu Sans',
  /** 화면이 쓰는 굵기는 400~800이다. 원본의 45~930에서 가는 쪽을 덜어 낸다 */
  wght: [400, 900],
  /** 기본 조판 기능에 표 숫자(tnum)와 대문자용 기호(case)를 더한다. 꾸밈 글리프 묶음(ss, cv)은 뺀다 */
  features: ['calt', 'ccmp', 'kern', 'liga', 'locl', 'mark', 'mkmk', 'rlig', 'tnum', 'case'],
  other: {
    family: 'Space Grotesk',
    weight: '300 700',
    file: 'SpaceGroteskVariable.woff2',
  },
}

const sha256 = (/** @type {Buffer} */ data) => createHash('sha256').update(data).digest('hex')

/** @param {string} label @param {number[]} unicodes @param {string} workDir */
function subset(label, unicodes, workDir) {
  const output = path.join(workDir, `${label}.woff2`)
  const job = path.join(workDir, `${label}.json`)
  writeFileSync(
    job,
    JSON.stringify({
      source: path.join(rootDir, FONT_BUILD.source),
      output,
      unicodes,
      wght: FONT_BUILD.wght,
      features: FONT_BUILD.features,
      family: `${FONT_BUILD.fileFamily} ${label === 'core' ? 'Core' : 'KS'}`,
    }),
  )
  const result = spawnSync(python, ['-I', path.join(rootDir, 'scripts/subset-font.py'), job], { encoding: 'utf8' })
  if (result.status !== 0) {
    process.stderr.write(`${result.stdout}\n${result.stderr}\n`)
    throw new Error(
      `${label} 조각을 만들지 못했습니다. fonttools와 brotli가 깔린 파이썬이 필요합니다 (pip install fonttools brotli, FONT_PYTHON으로 경로 지정).`,
    )
  }
  const data = readFileSync(output)
  const name = `pretendard-${label}.${sha256(data).slice(0, 10)}.woff2`
  return { label, name, data, tempFile: output }
}

/** @param {{ family: string, weight: string, file: string, range?: string }} face */
function fontFace(face) {
  return [
    '@font-face {',
    `  font-family: "${face.family}";`,
    `  font-weight: ${face.weight};`,
    '  font-style: normal;',
    '  font-display: swap;',
    `  src: url("/fonts/${face.file}") format("woff2-variations");`,
    ...(face.range ? [`  unicode-range: ${face.range};`] : []),
    '}',
  ].join('\n')
}

function main() {
  const sourceData = readFileSync(path.join(rootDir, FONT_BUILD.source))
  const sourceChars = readWoff2Cmap(sourceData)

  const wanted = new Set([...BASE_CHARS].map((char) => /** @type {number} */ (char.codePointAt(0))))
  for (const code of collectSiteChars(rootDir)) wanted.add(code)
  const core = [...wanted].filter((code) => sourceChars.has(code)).sort((a, b) => a - b)
  const missing = [...wanted].filter((code) => !sourceChars.has(code))
  const coreSet = new Set(core)

  const restBlocks = REST_BLOCKS.filter(([from]) => from !== 0xac00)
  const ks = [
    ...ksHangul(),
    ...[...sourceChars].filter((code) => restBlocks.some(([from, to]) => code >= from && code <= to)),
  ]
    .filter((code) => sourceChars.has(code) && !coreSet.has(code))
    .sort((a, b) => a - b)

  const workDir = mkdtempSync(path.join(tmpdir(), 'fonts-'))
  try {
    const pieces = [subset('core', core, workDir), subset('ks', ks, workDir)]
    const outDir = path.join(rootDir, FONT_BUILD.outDir)
    for (const name of readdirSync(outDir)) {
      if (/^pretendard-(core|ks)\.[0-9a-f]+\.woff2$/.test(name)) rmSync(path.join(outDir, name))
    }
    for (const piece of pieces) {
      writeFileSync(path.join(outDir, piece.name), piece.data)
    }
    const [corePiece, ksPiece] = pieces

    // 둘째 조각의 범위: 정해 둔 구간에서 첫 조각의 글자를 뺀 나머지.
    // 첫 조각에는 범위를 적지 않는다. 그래서 첫 조각의 글자만 있는 화면은 둘째 조각을 받지 않는다.
    const ksRange = formatUnicodeRange(rangesWithout(REST_BLOCKS, coreSet))
    const weight = FONT_BUILD.wght.join(' ')
    const css = [
      '/*',
      ' * scripts/build-fonts.mjs가 만든 파일이다. 직접 고치지 않는다.',
      ' * Pretendard는 조각 둘이다. 아래쪽에 적은 조각(core)을 먼저 쓰고, 거기 없는 글자가',
      ' * 위쪽 조각(ks)의 범위에 들면 그때 ks를 받는다. 둘 다 없는 글자는 시스템 글꼴로 나온다.',
      ' * 라이선스: public/fonts/OFL-Pretendard.txt, public/fonts/OFL-SpaceGrotesk.txt',
      ' */',
      fontFace({ family: FONT_BUILD.cssFamily, weight, file: ksPiece.name, range: ksRange }),
      '',
      fontFace({ family: FONT_BUILD.cssFamily, weight, file: corePiece.name }),
      '',
      fontFace(FONT_BUILD.other),
      '',
    ].join('\n')
    writeFileSync(path.join(rootDir, FONT_BUILD.css), css)

    const manifest = {
      source: { file: FONT_BUILD.source, sha256: sha256(sourceData), bytes: sourceData.length, chars: sourceChars.size },
      wght: FONT_BUILD.wght,
      features: FONT_BUILD.features,
      pieces: Object.fromEntries(
        pieces.map((piece) => [
          piece.label,
          { file: piece.name, bytes: piece.data.length, chars: readWoff2Cmap(piece.data).size },
        ]),
      ),
    }
    writeFileSync(path.join(rootDir, FONT_BUILD.manifest), `${JSON.stringify(manifest, null, 2)}\n`)

    console.log(`원본 ${sourceData.length.toLocaleString()}바이트, 글자 ${sourceChars.size.toLocaleString()}자`)
    for (const piece of pieces) {
      const info = manifest.pieces[piece.label]
      console.log(`${piece.label}: ${info.file} ${info.bytes.toLocaleString()}바이트, 글자 ${info.chars.toLocaleString()}자`)
    }
    console.log(`fonts.css ${statSync(path.join(rootDir, FONT_BUILD.css)).size.toLocaleString()}바이트`)
    if (missing.length > 0) {
      console.log(
        `원본 글꼴에 없는 글자 ${missing.length}자(시스템 글꼴로 나온다): ${missing
          .map((code) => `${String.fromCodePoint(code)}(U+${code.toString(16).toUpperCase()})`)
          .join(' ')}`,
      )
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

main()
