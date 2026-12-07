// shots 스크립트의 순수 함수. 단위 테스트가 이 파일을 직접 불러 쓴다.

/**
 * @typedef {{ name: string, width: number, height: number, mobile: boolean }} ShotViewport
 * @typedef {{
 *   route: string,
 *   viewport: string,
 *   status: number | null,
 *   overflowPx: number,
 *   consoleErrors: string[],
 *   file: string,
 * }} ShotResult
 */

/** @type {ShotViewport[]} */
export const VIEWPORTS = [
  { name: 'pc', width: 1440, height: 900, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
]

/** 인자 없이 실행할 때 찍는 주소. 화면이 늘면 여기에 더한다. */
export const DEFAULT_ROUTES = [
  '/',
  '/cert',
  '/response',
  '/check',
  '/talent',
  '/docs',
  '/docs/ransomware',
  '/terms',
  '/privacy',
]

/**
 * @param {string[]} argv `process.argv.slice(2)`
 * @returns {{ dev: boolean, routes: string[] }}
 */
export function parseArgs(argv) {
  let dev = false
  /** @type {string[]} */
  const routes = []
  for (const arg of argv) {
    if (arg === '--dev') {
      dev = true
    } else if (arg.startsWith('/')) {
      routes.push(arg)
    } else {
      throw new Error(`알 수 없는 인자: ${arg} (주소는 /로 시작, 옵션은 --dev)`)
    }
  }
  return { dev, routes: routes.length > 0 ? routes : [...DEFAULT_ROUTES] }
}

/**
 * 주소를 파일 이름에 쓸 수 있는 조각으로 바꾼다. `/`는 `home`.
 * @param {string} route
 */
export function slugForRoute(route) {
  const slug = route
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return slug === '' ? 'home' : slug
}

/**
 * @param {string} route
 * @param {string} viewportName
 */
export function shotFileName(route, viewportName) {
  return `${slugForRoute(route)}-${viewportName}.png`
}

/**
 * 터미널 표시 폭. 한글과 한자, 전각 문자는 두 칸으로 센다.
 * @param {string} text
 */
export function displayWidth(text) {
  let width = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    const wide =
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff00 && code <= 0xff60)
    width += wide ? 2 : 1
  }
  return width
}

/**
 * 마크다운 표를 만든다. 칸 폭은 표시 폭 기준으로 맞춘다.
 * @param {string[]} headers
 * @param {string[][]} rows
 */
export function formatTable(headers, rows) {
  const widths = headers.map((header, index) =>
    Math.max(displayWidth(header), ...rows.map((row) => displayWidth(row[index] ?? ''))),
  )
  /** @param {string[]} cells */
  const line = (cells) =>
    `| ${cells
      .map((cell, index) => cell + ' '.repeat(widths[index] - displayWidth(cell)))
      .join(' | ')} |`
  const divider = `| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |`
  return [line(headers), divider, ...rows.map((row) => line(headers.map((_, i) => row[i] ?? '')))].join(
    '\n',
  )
}

/**
 * 상태가 200이 아니거나, 가로로 넘치거나, 콘솔 오류가 있으면 문제로 본다.
 * @param {ShotResult} result
 */
export function hasProblem(result) {
  return result.status !== 200 || result.overflowPx > 0 || result.consoleErrors.length > 0
}

/**
 * @param {ShotResult[]} results
 */
export function resultsTable(results) {
  return formatTable(
    ['주소', '화면', '상태', '가로 넘침', '콘솔 오류', '파일'],
    results.map((result) => [
      result.route,
      result.viewport,
      result.status === null ? '응답 없음' : String(result.status),
      result.overflowPx > 0 ? `${result.overflowPx}px` : '없음',
      result.consoleErrors.length > 0 ? `${result.consoleErrors.length}건` : '없음',
      result.file,
    ]),
  )
}
