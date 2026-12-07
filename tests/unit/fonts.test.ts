import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BASE_CHARS,
  collectSiteChars,
  eachSourceText,
  ksHangul,
  parseUnicodeRange,
  readWoff2Cmap,
  toRanges,
} from '../../scripts/fonts-lib.mjs'
import manifest from '../../scripts/fonts-manifest.json'

const root = path.resolve(import.meta.dirname, '../..')
const css = readFileSync(path.join(root, 'app/fonts.css'), 'utf8')
const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
const show = (codes: number[]) =>
  codes.map((code) => `${String.fromCodePoint(code)}(U+${code.toString(16).toUpperCase()})`).join(' ')

interface Face {
  family: string
  url: string
  range: [number, number][] | null
}

const faces: Face[] = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(([, body]) => ({
  family: /font-family:\s*"([^"]+)"/.exec(body)![1],
  url: /url\("([^"]+)"\)/.exec(body)![1],
  range: /unicode-range:\s*([^;]+);/.test(body) ? parseUnicodeRange(/unicode-range:\s*([^;]+);/.exec(body)![1]) : null,
}))
const fontFile = (url: string) => path.join(root, 'public', url)
const cmapOf = (url: string) => readWoff2Cmap(readFileSync(fontFile(url)))
const inRange = (range: [number, number][], code: number) => range.some(([from, to]) => code >= from && code <= to)

const [ks, core, label] = faces
const coreChars = cmapOf(core.url)
const ksChars = cmapOf(ks.url)
const REBUILD = '글꼴 조각을 다시 만든다: node scripts/build-fonts.mjs (README의 글꼴 절)'

describe('글꼴', () => {
  it('Pretendard 조각 둘과 Space Grotesk를 @font-face로 싣는다', () => {
    expect(faces.map((face) => face.family)).toEqual(['Pretendard Variable', 'Pretendard Variable', 'Space Grotesk'])
    expect(ks.url).toMatch(/^\/fonts\/pretendard-ks\.[0-9a-f]{10}\.woff2$/)
    expect(core.url).toMatch(/^\/fonts\/pretendard-core\.[0-9a-f]{10}\.woff2$/)
    expect(label.url).toBe('/fonts/SpaceGroteskVariable.woff2')
    for (const face of faces) expect(existsSync(fontFile(face.url)), face.url).toBe(true)
  })

  it('외부 주소에서 글꼴을 받지 않는다', () => {
    expect(css).not.toMatch(/https?:\/\//)
  })

  it('Space Grotesk 파일은 기존 랜딩의 글꼴과 같다', () => {
    const name = path.basename(label.url)
    expect(sha256(fontFile(label.url))).toBe(sha256(path.join(root, 'legacy/landing/assets/fonts', name)))
  })

  it('Pretendard 조각은 기존 랜딩의 글꼴에서 뽑은 것이다', () => {
    const source = path.join(root, manifest.source.file)
    expect(manifest.source.file).toBe('legacy/landing/assets/fonts/PretendardVariable.woff2')
    expect(sha256(source)).toBe(manifest.source.sha256)
    const sourceChars = readWoff2Cmap(readFileSync(source))
    expect([...coreChars, ...ksChars].filter((code) => !sourceChars.has(code))).toEqual([])
    // 원본 2MB 파일은 방문자에게 보내지 않는다
    expect(readdirSync(path.join(root, 'public/fonts')).filter((name) => /^PretendardVariable/.test(name))).toEqual([])
  })

  it('조각 파일과 기록(fonts-manifest.json)이 맞는다', () => {
    expect(path.basename(core.url)).toBe(manifest.pieces.core.file)
    expect(path.basename(ks.url)).toBe(manifest.pieces.ks.file)
    expect(readFileSync(fontFile(core.url)).length).toBe(manifest.pieces.core.bytes)
    expect(readFileSync(fontFile(ks.url)).length).toBe(manifest.pieces.ks.bytes)
    // 파일 이름의 해시는 내용에서 나온다(내용이 바뀌면 주소가 바뀌어 옛 캐시를 쓰지 않는다)
    for (const face of [core, ks]) {
      expect(path.basename(face.url)).toContain(`.${sha256(fontFile(face.url)).slice(0, 10)}.`)
    }
  })

  it('첫 조각은 원본의 5% 안쪽이고, 둘째 조각까지 합쳐도 20% 안쪽이다', () => {
    expect(manifest.pieces.core.bytes).toBeLessThan(manifest.source.bytes * 0.05)
    expect(manifest.pieces.core.bytes + manifest.pieces.ks.bytes).toBeLessThan(manifest.source.bytes * 0.2)
  })

  it(`시드 문구와 코드의 화면 글자가 모두 첫 조각에 있다. 실패하면 ${REBUILD}`, () => {
    const sourceChars = readWoff2Cmap(readFileSync(path.join(root, manifest.source.file)))
    const used = [...collectSiteChars(root)]
    expect(used.length).toBeGreaterThan(500)
    // 원본 글꼴에도 없는 글자는 어차피 시스템 글꼴로 나온다. 원본에 있는데 첫 조각에 빠진 글자만 잡는다.
    const missing = used.filter((code) => sourceChars.has(code) && !coreChars.has(code))
    expect(show(missing)).toBe('')
  })

  it('기본 라틴, 숫자, 기호가 첫 조각에 있다', () => {
    const base = [...BASE_CHARS].map((char) => char.codePointAt(0)!)
    for (let code = 0x20; code <= 0x7e; code += 1) expect(coreChars.has(code), `U+${code.toString(16)}`).toBe(true)
    const sourceChars = readWoff2Cmap(readFileSync(path.join(root, manifest.source.file)))
    expect(show(base.filter((code) => sourceChars.has(code) && !coreChars.has(code)))).toBe('')
  })

  it('한글 완성형 2,350자가 두 조각 가운데 하나에 있다', () => {
    const all = ksHangul()
    expect(all).toHaveLength(2350)
    expect(show(all.filter((code) => !coreChars.has(code) && !ksChars.has(code)))).toBe('')
  })

  it('첫 조각에는 범위를 적지 않고, 둘째 조각의 범위는 첫 조각의 글자와 겹치지 않는다', () => {
    // 겹치면 첫 조각의 글자만 있는 화면에서도 둘째 조각을 받게 된다.
    expect(core.range).toBeNull()
    expect(ks.range).not.toBeNull()
    expect(show([...coreChars].filter((code) => inRange(ks.range!, code)))).toBe('')
  })

  it('둘째 조각의 글자는 모두 그 조각의 범위 안에 있다(범위 밖이면 받아 놓고도 쓰이지 않는다)', () => {
    expect(show([...ksChars].filter((code) => code > 0x20 && !inRange(ks.range!, code)))).toBe('')
  })

  it('한글 음절 가운데 첫 조각에 없는 것은 모두 둘째 조각의 범위에 든다', () => {
    const uncovered: number[] = []
    for (let code = 0xac00; code <= 0xd7a3; code += 1) {
      if (!coreChars.has(code) && !inRange(ks.range!, code)) uncovered.push(code)
    }
    expect(uncovered).toEqual([])
  })

  it('두 조각에 없는 글자를 받아 줄 시스템 글꼴이 --font-sans에 있다', () => {
    const tokens = readFileSync(path.join(root, 'app/tokens.css'), 'utf8')
    const stack = /--font-sans:\s*([^;]+);/.exec(tokens)![1]
    expect(stack).toMatch(/^"Pretendard Variable",/)
    for (const name of ['Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'sans-serif']) {
      expect(stack).toContain(name)
    }
  })

  it('라이선스 고지가 글꼴과 함께 있다', () => {
    for (const name of ['OFL-Pretendard.txt', 'OFL-SpaceGrotesk.txt']) {
      const text = readFileSync(path.join(root, 'public/fonts', name), 'utf8')
      expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1')
      expect(text).toMatch(/^Copyright/)
    }
    const notice = readFileSync(path.join(root, 'public/fonts/NOTICE.txt'), 'utf8')
    expect(notice).toContain('Pretendard')
    expect(notice).toContain('Space Grotesk')
  })
})

describe('글꼴 도구', () => {
  it('글자 목록을 이어진 구간으로 묶고 다시 읽는다', () => {
    expect(toRanges([0x41, 0x42, 0x43, 0x45, 0xac00])).toEqual([
      [0x41, 0x43],
      [0x45, 0x45],
      [0xac00, 0xac00],
    ])
    expect(parseUnicodeRange('U+41-43,U+45, U+AC00')).toEqual([
      [0x41, 0x43],
      [0x45, 0x45],
      [0xac00, 0xac00],
    ])
  })

  it('코드에서는 문자열과 JSX 글자만 세고 주석은 세지 않는다', () => {
    const found: string[] = []
    eachSourceText(
      'sample.tsx',
      "// 주석 쌰\nconst a = '가'\nconst b = `나${a}다`\nexport const C = () => <p title=\"라\">마 {a}</p>\n",
      (text) => found.push(text),
    )
    const chars = new Set(found.join(''))
    for (const char of '가나다라마') expect(chars.has(char), char).toBe(true)
    expect(chars.has('쌰')).toBe(false)
    expect(chars.has('주')).toBe(false)
  })
})
