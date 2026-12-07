import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseTokens, readTokens } from '@/app/dev/ui/read-tokens'

const root = path.resolve(import.meta.dirname, '../..')
const read = (file: string) => readFileSync(path.join(root, file), 'utf8')
const tokens = new Map(readTokens(root).map((token) => [token.name, token.value]))

/** 토큰만 써야 하는 곳. 화면이 늘면 여기에 폴더를 더한다. */
const STYLED_DIRS = [
  'app/dev/ui',
  'app/dev/rocket',
  'app/docs',
  'app/terms',
  'app/privacy',
  'components/ui',
  'components/layout',
  'components/rocket',
  'components/docs',
  'components/home',
  'components/service',
  'components/forms',
]
const STYLED_FILES = ['app/globals.css', 'app/layout.tsx', 'app/not-found.tsx', 'app/not-found.module.css']

function filesUnder(dir: string): string[] {
  return readdirSync(path.join(root, dir), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
}

const styledFiles = [...STYLED_DIRS.flatMap(filesUnder), ...STYLED_FILES]
const cssFiles = styledFiles.filter((file) => file.endsWith('.css'))
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

type Rgb = [number, number, number]

function hex(value: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(value)
  if (!match) throw new Error(`#rrggbb 값이 아님: ${value}`)
  const n = Number.parseInt(match[1], 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

function token(name: string): Rgb {
  return hex(tokens.get(name) ?? '')
}

/** color-mix(in srgb, a p%, b)와 같은 계산. */
function mix(a: Rgb, percent: number, b: Rgb): Rgb {
  const t = percent / 100
  return [0, 1, 2].map((i) => a[i] * t + b[i] * (1 - t)) as Rgb
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('디자인 토큰', () => {
  it('명세 3절의 기준 색을 그 값 그대로 정의한다', () => {
    expect(Object.fromEntries([...tokens].slice(0, 9))).toEqual({
      '--bg': '#050505',
      '--panel': 'rgba(255, 255, 255, 0.045)',
      '--panel-edge': 'rgba(255, 255, 255, 0.12)',
      '--ink': '#eceef6',
      '--ink-dim': '#9aa0b4',
      '--blue': '#4d7cff',
      '--magenta': '#b43bd0',
      '--core': '#bfe3ff',
      '--alert': '#ef4444',
    })
  })

  it('글꼴은 Pretendard와 Space Grotesk다', () => {
    expect(tokens.get('--font-sans')).toMatch(/^"Pretendard Variable"/)
    expect(tokens.get('--font-label')).toMatch(/^"Space Grotesk"/)
  })

  it('기준 색 밖의 색 값은 기준 색을 섞어서만 만든다', () => {
    const derived = [...tokens].slice(9).filter(([, value]) => /#|rgb|hsl|color-mix|gradient/.test(value))
    expect(derived.length).toBeGreaterThan(0)
    for (const [name, value] of derived) {
      expect(value, name).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
      expect(value, name).toMatch(/var\(--(bg|ink|blue|magenta|core|alert)\)/)
    }
  })

  it('globals.css는 토큰을 다시 정의하지 않는다', () => {
    expect(parseTokens(read('app/globals.css'))).toEqual([])
  })

  it('누르는 대상의 최소 크기는 44px다', () => {
    expect(tokens.get('--tap-min')).toBe('44px')
    expect(Number.parseInt(tokens.get('--bar-h') ?? '', 10)).toBeGreaterThanOrEqual(44)
  })
})

describe('글자 대비 (WCAG AA 4.5:1)', () => {
  const bg = token('--bg')
  const ink = token('--ink')
  const alertWash = mix(token('--alert'), 16, bg)

  it.each([
    ['본문 글자 / 바탕', ink, bg],
    ['보조 글자 / 바탕', token('--ink-dim'), bg],
    ['링크 / 바탕', token('--blue'), bg],
    ['코어 라벨 / 바탕', token('--core'), bg],
    ['긴급 라벨 / 바탕', token('--alert'), bg],
    ['파란 버튼 글자', bg, token('--blue')],
    ['파란 버튼 글자(올렸을 때)', bg, mix(token('--blue'), 80, ink)],
    ['긴급 버튼 글자', bg, token('--alert')],
    ['긴급 버튼 글자(올렸을 때)', bg, mix(token('--alert'), 80, ink)],
    ['긴급 접수 바 글자', ink, alertWash],
    ['긴급 접수 바 보조 글자', token('--ink-dim'), alertWash],
  ])('%s', (_name, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5)
  })

  it('대비 계산에 쓴 섞는 비율이 tokens.css와 같다', () => {
    expect(tokens.get('--alert-wash')).toBe('color-mix(in srgb, var(--alert) 16%, var(--bg))')
    expect(tokens.get('--blue-strong')).toBe('color-mix(in srgb, var(--blue) 80%, var(--ink))')
    expect(tokens.get('--alert-strong')).toBe('color-mix(in srgb, var(--alert) 80%, var(--ink))')
  })
})

describe('토큰 밖의 색을 쓰지 않는다', () => {
  it('검사할 파일이 있다', () => {
    expect(cssFiles.length).toBeGreaterThanOrEqual(11)
  })

  it.each(cssFiles)('%s: 색 값을 직접 적지 않는다', (file) => {
    const css = withoutComments(read(file)).replace(/var\(--[a-z0-9-]+\)/g, 'var()')
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(css).not.toMatch(/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i)
    expect(css).not.toMatch(
      /:\s*[^;{]*\b(white|black|red|blue|green|gray|grey|silver|navy|purple|magenta|cyan|yellow|orange|pink)\b/i,
    )
  })

  it.each(cssFiles)('%s: 정의된 토큰만 쓴다', (file) => {
    // 그 파일 안에서 정의한 변수와, 로켓 부품이 실행 중에 넣는 변수(--rocket-*, --rk-*)는 토큰이 아니어도 된다.
    // 색 값 자체는 위 검사가 막는다.
    const css = withoutComments(read(file))
    const local = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]))
    for (const match of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
      const name = match[1]
      const allowed = tokens.has(name) || local.has(name) || /^--(rocket|rk)-/.test(name)
      expect(allowed, `${file}: ${name}`).toBe(true)
    }
  })

  it('화면 코드에 적힌 색 값은 --bg와 같은 themeColor 하나뿐이다', () => {
    const found = styledFiles
      .filter((file) => /\.tsx?$/.test(file))
      .flatMap((file) => [...read(file).matchAll(/#[0-9a-f]{6}\b|rgba?\(|hsla?\(/gi)].map((match) => `${file} ${match[0]}`))
    expect(found).toEqual([`app/layout.tsx ${tokens.get('--bg')}`])
  })
})
