import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ROUTES,
  VIEWPORTS,
  displayWidth,
  formatTable,
  hasProblem,
  parseArgs,
  resultsTable,
  shotFileName,
  slugForRoute,
} from '../../scripts/shots-lib.mjs'

describe('캡처 설정', () => {
  it('PC는 1440px, 휴대폰은 390px로 찍는다', () => {
    expect(VIEWPORTS.map((viewport) => [viewport.name, viewport.width])).toEqual([
      ['pc', 1440],
      ['mobile', 390],
    ])
  })

  it('기본 주소에 첫 화면이 들어 있다', () => {
    expect(DEFAULT_ROUTES).toContain('/')
  })
})

describe('parseArgs', () => {
  it('인자가 없으면 기본 주소를 운영 빌드로 찍는다', () => {
    expect(parseArgs([])).toEqual({ dev: false, routes: DEFAULT_ROUTES })
  })

  it('주소와 --dev를 받는다', () => {
    expect(parseArgs(['--dev', '/dev/ui', '/cert'])).toEqual({
      dev: true,
      routes: ['/dev/ui', '/cert'],
    })
  })

  it('모르는 인자는 거절한다', () => {
    expect(() => parseArgs(['cert'])).toThrow('알 수 없는 인자')
  })
})

describe('파일 이름', () => {
  it('첫 화면은 home', () => {
    expect(slugForRoute('/')).toBe('home')
    expect(shotFileName('/', 'pc')).toBe('home-pc.png')
  })

  it('경로 구분과 특수 문자는 줄표 하나로 바꾼다', () => {
    expect(slugForRoute('/dev/ui')).toBe('dev-ui')
    expect(slugForRoute('/docs/guide_1/')).toBe('docs-guide_1')
    expect(shotFileName('/dev/rocket?p=50', 'mobile')).toBe('dev-rocket-p-50-mobile.png')
  })
})

describe('표 출력', () => {
  it('한글은 두 칸으로 센다', () => {
    expect(displayWidth('abc')).toBe(3)
    expect(displayWidth('주소')).toBe(4)
    expect(displayWidth('가로 넘침')).toBe(9)
  })

  it('칸 폭을 표시 폭에 맞춘다', () => {
    expect(formatTable(['주소', '상태'], [['/', '200'], ['/talent', '404']])).toBe(
      ['| 주소    | 상태 |', '| ------- | ---- |', '| /       | 200  |', '| /talent | 404  |'].join('\n'),
    )
  })

  it('결과를 여섯 칸 표로 만든다', () => {
    const table = resultsTable([
      { route: '/', viewport: 'pc', status: 200, overflowPx: 0, consoleErrors: [], file: '/s/home-pc.png' },
      {
        route: '/',
        viewport: 'mobile',
        status: null,
        overflowPx: 12,
        consoleErrors: ['a', 'b'],
        file: '/s/home-mobile.png',
      },
    ])
    const lines = table.split('\n')
    expect(lines).toHaveLength(4)
    expect(lines[0]).toContain('가로 넘침')
    expect(lines[2]).toMatch(/\| \/ +\| pc +\| 200 +\| 없음 +\| 없음 +\| \/s\/home-pc\.png +\|/)
    expect(lines[3]).toMatch(/\| mobile \| 응답 없음 \| 12px +\| 2건 +\|/)
  })
})

describe('hasProblem', () => {
  const ok = { route: '/', viewport: 'pc', status: 200, overflowPx: 0, consoleErrors: [], file: 'x.png' }

  it('200, 넘침 없음, 오류 없음이면 통과', () => {
    expect(hasProblem(ok)).toBe(false)
  })

  it('상태, 가로 넘침, 콘솔 오류 중 하나라도 걸리면 문제', () => {
    expect(hasProblem({ ...ok, status: 404 })).toBe(true)
    expect(hasProblem({ ...ok, status: null })).toBe(true)
    expect(hasProblem({ ...ok, overflowPx: 1 })).toBe(true)
    expect(hasProblem({ ...ok, consoleErrors: ['오류'] })).toBe(true)
  })
})
