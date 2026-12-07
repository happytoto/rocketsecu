// 글꼴 조각을 만드는 데 쓰는 순수 함수. build-fonts.mjs와 단위 테스트가 같이 쓴다.
//
//   collectSiteChars   사이트가 화면에 내보낼 수 있는 글자(시드 문구 + 코드의 문자열과 JSX 글자)
//   ksHangul           한글 완성형(KS X 1001) 2,350자
//   toRanges, formatUnicodeRange  글자 목록을 CSS unicode-range로
//   readWoff2Cmap      WOFF2 파일이 실제로 담은 글자(cmap)

import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import ts from 'typescript'

/** 화면 글자가 들어 있는 코드 폴더. 주석은 세지 않고 문자열과 JSX 글자만 센다 */
export const SOURCE_DIRS = ['app', 'components', 'lib', 'content']
/**
 * 방문자 화면이 아닌 폴더(관리자 화면과 그 뒤의 저장·로그인 코드).
 * 여기 글자는 첫 조각에 넣지 않는다. 첫 조각에 없는 글자는 둘째 조각이나 시스템 글꼴로 그려진다.
 */
export const ADMIN_DIRS = ['app/admin', 'lib/auth', 'lib/store']
/** 문자열 값을 통째로 세는 콘텐츠 폴더 */
export const SEED_DIR = 'content/seed'

/**
 * 콘텐츠와 상관없이 첫 조각에 늘 넣는 글자.
 * 기본 라틴과 숫자·기호(U+0020~007E), 한국어 문장에서 흔한 문장 부호와 기호.
 */
export const BASE_CHARS = [
  ...Array.from({ length: 0x7e - 0x20 + 1 }, (_, index) => String.fromCodePoint(0x20 + index)),
  ...' ·…‘’“”©®™※×÷±°→←↑↓•〈〉《》「」『』【】～％＋－：',
].join('')

/**
 * 둘째 조각(나머지 한글 완성형)이 맡는 범위. 첫 조각에 없는 글자가 이 범위에 나오면 브라우저가 둘째 조각을 받는다.
 * 한글 음절 전체를 범위로 잡는다: 완성형 밖의 드문 음절은 둘째 조각에도 없어서 시스템 글꼴로 넘어간다.
 */
export const REST_BLOCKS = [
  [0x00a0, 0x00ff], // 라틴-1 보충
  [0x2010, 0x2027], // 문장 부호
  [0x2030, 0x205e],
  [0x2190, 0x21ff], // 화살표
  [0x2460, 0x24ff], // 원 문자
  [0x25a0, 0x25ff], // 도형
  [0x3000, 0x303f], // CJK 문장 부호
  [0x3131, 0x318e], // 한글 호환 자모
  [0x3200, 0x33ff], // 괄호 문자, 단위 기호
  [0xac00, 0xd7a3], // 한글 음절
  [0xff01, 0xff5e], // 전각
]

/** @param {string} dir @param {(file: string) => boolean} keep @returns {string[]} */
function walk(dir, keep) {
  /** @type {string[]} */
  const found = []
  for (const name of readdirSync(dir).sort()) {
    const file = path.join(dir, name)
    if (statSync(file).isDirectory()) found.push(...walk(file, keep))
    else if (keep(file)) found.push(file)
  }
  return found
}

/** @param {unknown} value @param {(text: string) => void} visit */
function eachString(value, visit) {
  if (typeof value === 'string') visit(value)
  else if (Array.isArray(value)) for (const item of value) eachString(item, visit)
  else if (value && typeof value === 'object') for (const item of Object.values(value)) eachString(item, visit)
}

/**
 * 코드에서 문자열 리터럴, 템플릿 조각, JSX 글자만 꺼낸다(주석과 식별자는 화면에 나오지 않는다).
 * @param {string} file @param {string} source @param {(text: string) => void} visit
 */
export function eachSourceText(file, source, visit) {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, kind)
  /** @param {import('typescript').Node} node */
  const step = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) visit(node.text)
    ts.forEachChild(node, step)
  }
  step(tree)
}

/**
 * 방문자 화면에 글자를 낼 수 있는 코드 파일(.ts, .tsx). 관리자 폴더는 뺀다.
 * @param {string} rootDir 저장소 루트
 * @returns {string[]} 절대 경로
 */
export function publicSourceFiles(rootDir) {
  const skipped = ADMIN_DIRS.map((dir) => path.join(rootDir, dir) + path.sep)
  return SOURCE_DIRS.flatMap((dir) => walk(path.join(rootDir, dir), (name) => /\.tsx?$/.test(name))).filter(
    (file) => !skipped.some((prefix) => file.startsWith(prefix)),
  )
}

/**
 * 사이트가 방문자 화면에 내보낼 수 있는 글자를 모은다.
 * @param {string} rootDir 저장소 루트
 * @returns {Set<number>} 코드 포인트
 */
export function collectSiteChars(rootDir) {
  /** @type {Set<number>} */
  const chars = new Set()
  /** @param {string} text */
  const add = (text) => {
    for (const char of text) chars.add(/** @type {number} */ (char.codePointAt(0)))
  }
  for (const file of walk(path.join(rootDir, SEED_DIR), (name) => name.endsWith('.json'))) {
    eachString(JSON.parse(readFileSync(file, 'utf8')), add)
  }
  for (const file of publicSourceFiles(rootDir)) eachSourceText(file, readFileSync(file, 'utf8'), add)
  // 줄바꿈, 탭 같은 제어 문자는 글리프가 없다
  for (const code of [...chars]) if (code < 0x20 || code === 0x7f) chars.delete(code)
  return chars
}

/** 한글 완성형(KS X 1001) 2,350자의 코드 포인트. EUC-KR 표의 한글 줄(0xB0A1~0xC8FE)을 풀어 얻는다. */
export function ksHangul() {
  const decoder = new TextDecoder('euc-kr', { fatal: true })
  /** @type {number[]} */
  const found = []
  for (let lead = 0xb0; lead <= 0xc8; lead += 1) {
    for (let trail = 0xa1; trail <= 0xfe; trail += 1) {
      const char = decoder.decode(Uint8Array.of(lead, trail))
      found.push(/** @type {number} */ (char.codePointAt(0)))
    }
  }
  return found
}

/**
 * 코드 포인트 목록을 이어진 구간으로 묶는다.
 * @param {Iterable<number>} codes
 * @returns {[number, number][]}
 */
export function toRanges(codes) {
  const sorted = [...new Set(codes)].sort((a, b) => a - b)
  /** @type {[number, number][]} */
  const ranges = []
  for (const code of sorted) {
    const last = ranges.at(-1)
    if (last && code === last[1] + 1) last[1] = code
    else ranges.push([code, code])
  }
  return ranges
}

/** @param {[number, number][]} ranges */
export function formatUnicodeRange(ranges) {
  const hex = (/** @type {number} */ code) => code.toString(16).toUpperCase()
  return ranges.map(([from, to]) => (from === to ? `U+${hex(from)}` : `U+${hex(from)}-${hex(to)}`)).join(',')
}

/**
 * CSS의 unicode-range 값을 구간 목록으로 읽는다.
 * @param {string} value
 * @returns {[number, number][]}
 */
export function parseUnicodeRange(value) {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = /^U\+([0-9A-F]+)(?:-([0-9A-F]+))?$/i.exec(part)
      if (!match) throw new Error(`읽을 수 없는 unicode-range: ${part}`)
      const from = Number.parseInt(match[1], 16)
      return /** @type {[number, number]} */ ([from, match[2] ? Number.parseInt(match[2], 16) : from])
    })
}

/**
 * 구간 목록에서 뺄 글자를 뺀 구간 목록.
 * @param {number[][]} blocks @param {Set<number>} without
 */
export function rangesWithout(blocks, without) {
  /** @type {number[]} */
  const codes = []
  for (const [from, to] of blocks) {
    for (let code = from; code <= to; code += 1) if (!without.has(code)) codes.push(code)
  }
  return toRanges(codes)
}

/** WOFF2 표 목록에서 이름을 번호로 줄여 적는 표들 가운데 필요한 것 */
const WOFF2_TAG = { cmap: 0, hmtx: 3, glyf: 10, loca: 11 }

/**
 * WOFF2 파일이 담은 글자(cmap의 코드 포인트)를 읽는다. 글꼴 도구 없이 node만으로 읽는다.
 * @param {Buffer} file
 * @returns {Set<number>}
 */
export function readWoff2Cmap(file) {
  if (file.toString('latin1', 0, 4) !== 'wOF2') throw new Error('WOFF2 파일이 아닙니다.')
  const tableCount = file.readUInt16BE(12)
  const compressedSize = file.readUInt32BE(20)
  let at = 48
  const base128 = () => {
    let value = 0
    for (let index = 0; index < 5; index += 1) {
      const byte = file[at]
      at += 1
      value = value * 128 + (byte & 0x7f)
      if ((byte & 0x80) === 0) return value
    }
    throw new Error('WOFF2 표 목록을 읽지 못했습니다.')
  }
  let offset = 0
  /** @type {{ offset: number, length: number } | null} */
  let cmap = null
  for (let index = 0; index < tableCount; index += 1) {
    const flags = file[at]
    at += 1
    const tag = flags & 0x3f
    if (tag === 0x3f) at += 4
    const version = flags >> 6
    const origLength = base128()
    // glyf와 loca는 버전 0이 변환본, 그 밖의 표는 0이 원본이다
    const transformed = tag === WOFF2_TAG.glyf || tag === WOFF2_TAG.loca ? version === 0 : version !== 0
    const length = transformed ? base128() : origLength
    if (tag === WOFF2_TAG.cmap) cmap = { offset, length }
    offset += length
  }
  if (!cmap) throw new Error('cmap 표가 없습니다.')
  const data = brotliDecompressSync(file.subarray(at, at + compressedSize))
  const table = data.subarray(cmap.offset, cmap.offset + cmap.length)

  /** @type {Set<number>} */
  const codes = new Set()
  const subtables = table.readUInt16BE(2)
  for (let index = 0; index < subtables; index += 1) {
    const start = table.readUInt32BE(4 + index * 8 + 4)
    const format = table.readUInt16BE(start)
    if (format === 12) {
      const groups = table.readUInt32BE(start + 12)
      for (let group = 0; group < groups; group += 1) {
        const from = table.readUInt32BE(start + 16 + group * 12)
        const to = table.readUInt32BE(start + 20 + group * 12)
        for (let code = from; code <= to; code += 1) codes.add(code)
      }
    } else if (format === 4) {
      const segments = table.readUInt16BE(start + 6) / 2
      const ends = start + 14
      const starts = ends + segments * 2 + 2
      const deltas = starts + segments * 2
      const offsets = deltas + segments * 2
      for (let segment = 0; segment < segments; segment += 1) {
        const to = table.readUInt16BE(ends + segment * 2)
        const from = table.readUInt16BE(starts + segment * 2)
        const delta = table.readUInt16BE(deltas + segment * 2)
        const rangeOffset = table.readUInt16BE(offsets + segment * 2)
        for (let code = from; code <= to && code !== 0xffff; code += 1) {
          const glyph =
            rangeOffset === 0
              ? (code + delta) & 0xffff
              : table.readUInt16BE(offsets + segment * 2 + rangeOffset + (code - from) * 2)
          if (glyph !== 0) codes.add(code)
        }
      }
    }
  }
  return codes
}
