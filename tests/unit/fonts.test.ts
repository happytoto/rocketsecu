import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '../..')
const css = readFileSync(path.join(root, 'app/fonts.css'), 'utf8')
const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')

describe('글꼴', () => {
  const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((match) => match[1])

  it('Pretendard와 Space Grotesk를 @font-face로 싣는다', () => {
    const families = [...css.matchAll(/font-family:\s*"([^"]+)"/g)].map((match) => match[1])
    expect(families).toEqual(['Pretendard Variable', 'Space Grotesk'])
    expect(urls).toEqual(['/fonts/PretendardVariable.woff2', '/fonts/SpaceGroteskVariable.woff2'])
  })

  it('외부 주소에서 글꼴을 받지 않는다', () => {
    expect(css).not.toMatch(/https?:\/\//)
  })

  it('public/fonts의 파일이 기존 랜딩의 글꼴과 같다', () => {
    for (const url of urls) {
      const name = path.basename(url)
      expect(sha256(path.join(root, 'public/fonts', name))).toBe(
        sha256(path.join(root, 'legacy/landing/assets/fonts', name)),
      )
    }
  })
})
