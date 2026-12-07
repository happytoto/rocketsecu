// 검수(S1-8): 공개 주소 전체를 같은 기준으로 훑는다.
//
//   1. 상태 코드, 콘솔 오류, 실패한 요청, 가로 넘침(320~1440px), 글꼴 조각
//   2. 접근성 자동 점검(axe, WCAG 2.1 A·AA). axe가 판정하지 못한 글자 대비는 화면 픽셀로 잰다
//   3. 키보드: Tab으로 모든 조작 대상에 닿는지, 초점 표시가 보이는지, 갇히지 않는지,
//      메뉴·건너뛰기·양식 제출·계산기·목차를 키보드만으로 쓸 수 있는지
//
// 주소가 늘면 ROUTES에 더한다. 문서 주소는 시드 폴더에서 읽는다.

import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const seedDir = path.resolve(__dirname, '../content/seed')
const FIXED_DOCS: Record<string, string> = { terms: '/terms', privacy: '/privacy' }
const DOC_ROUTES = readdirSync(path.join(seedDir, 'docs'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(path.join(seedDir, 'docs', file), 'utf8')).id as string)
  .map((id) => FIXED_DOCS[id] ?? `/docs/${id}`)
const SERVICE_ROUTES = readdirSync(path.join(seedDir, 'services'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => `/${file.replace(/\.json$/, '')}`)

const NOT_FOUND = '/no-such-page'
const ROUTES: { route: string; status: number }[] = [
  { route: '/', status: 200 },
  ...SERVICE_ROUTES.map((route) => ({ route, status: 200 })),
  { route: '/docs', status: 200 },
  ...DOC_ROUTES.map((route) => ({ route, status: 200 })),
  { route: NOT_FOUND, status: 404 },
]

const WIDTHS = [320, 360, 390, 768, 1024, 1440]
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const PREVIEW_NOTICE = '미리보기에서는 접수되지 않습니다'

test('검수할 주소에 서비스 넷, 문서 목록, 문서 여섯, 없는 주소가 들어 있다', () => {
  const routes = ROUTES.map((entry) => entry.route)
  for (const route of ['/', '/cert', '/response', '/check', '/talent', '/docs', '/docs/ransomware', '/terms', '/privacy', NOT_FOUND]) {
    expect(routes).toContain(route)
  }
  expect(new Set(routes).size).toBe(routes.length)
  expect(routes.length).toBeGreaterThanOrEqual(13)
})

/** 콘솔 오류, 실패한 요청, 4xx·5xx 응답을 모은다. */
function watch(page: Page) {
  const errors: string[] = []
  const fonts: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('requestfailed', (request) => {
    // 링크 미리 받기는 화면을 옮기면 브라우저가 스스로 끊는다.
    if (request.failure()?.errorText === 'net::ERR_ABORTED') return
    errors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText}`)
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith('/fonts/')) fonts.push(url.pathname.replace(/\.[0-9a-f]{10}\./, '.'))
    if (response.status() >= 400) errors.push(`${response.status()} ${url.pathname}`)
  })
  return { errors, fonts }
}

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.waitForLoadState('networkidle').catch(() => undefined)
}

// ── 1. 상태, 콘솔, 넘침, 글꼴 ─────────────────────────────────

for (const { route, status } of ROUTES) {
  test(`${route}: 상태 ${status}, 콘솔 오류 없음, 폭 320~1440px에서 가로 넘침 없음, 글꼴은 첫 조각만`, async ({ page }) => {
    const seen = watch(page)
    const response = await page.goto(route)
    expect(response?.status()).toBe(status)
    await settle(page)

    // 문서의 뼈대: 언어, 제목, 본문 영역 하나, 큰 제목 하나.
    expect(await page.locator('html').getAttribute('lang')).toBe('ko')
    expect((await page.title()).trim().length).toBeGreaterThan(1)
    await expect(page.locator('main')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveCount(1)

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 })
      expect(await overflowOf(page), `${width}px 가로 넘침`).toBeLessThanOrEqual(0)
    }
    // 끝까지 내려가도 넘치지 않는다(뒤늦게 그려지는 칸이 있는지 본다).
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    expect(await overflowOf(page), '맨 아래 가로 넘침').toBeLessThanOrEqual(0)

    // 없는 주소는 문서 응답 자체가 404다. 그 한 건만 봐준다.
    const allowed = status === 404 ? [`404 ${route}`, 'console: Failed to load resource: the server responded with a status of 404 (Not Found)'] : []
    expect(seen.errors.filter((text) => !allowed.includes(text))).toEqual([])

    // 화면의 글자가 모두 Pretendard 첫 조각에 있으면 둘째 조각(pretendard-ks)은 받지 않는다.
    // 여기서 걸리면 새 글자가 들어온 것이다: node scripts/build-fonts.mjs
    expect([...new Set(seen.fonts)].filter((file) => !/pretendard-core\.woff2$|SpaceGroteskVariable\.woff2$/.test(file))).toEqual([])
    expect(seen.fonts.some((file) => file.endsWith('/pretendard-core.woff2'))).toBe(true)
  })
}

test('첫 조각에 없는 한글은 둘째 조각을 받아서 그리고, 두 조각에 없는 글자에도 화면이 깨지지 않는다', async ({ page }) => {
  const seen = watch(page)
  await page.goto('/terms')
  await settle(page)
  expect(seen.fonts.some((file) => file.endsWith('/pretendard-ks.woff2'))).toBe(false)

  // 관리자가 나중에 넣을 수 있는 글자: 완성형에 있지만 지금 문구에는 없는 글자들.
  const added = await page.evaluate(async () => {
    const line = document.createElement('p')
    line.id = 'font-probe'
    line.textContent = '꿩 뻥 쾅 흙 닭 삯 곬 뭍 쑥 퓨 ㄱ ㅏ'
    document.querySelector('main')!.append(line)
    await document.fonts.ready
    await new Promise((resolve) => setTimeout(resolve, 300))
    await document.fonts.ready
    return [...document.fonts].filter((face) => face.status === 'loaded').length
  })
  expect(added).toBeGreaterThanOrEqual(2)
  await expect.poll(() => seen.fonts.some((file) => file.endsWith('/pretendard-ks.woff2'))).toBe(true)

  // 완성형 밖의 드문 음절과 한자는 두 조각에 없다. 시스템 글꼴로 넘어가고 오류나 넘침이 없다.
  await page.evaluate(() => {
    document.querySelector('#font-probe')!.textContent = '쌰 뷁 믜 漢字'
  })
  await settle(page)
  expect(await overflowOf(page)).toBeLessThanOrEqual(0)
  expect(seen.errors).toEqual([])
})

// ── 2. 접근성 자동 점검 ───────────────────────────────────────

type Rgb = [number, number, number]

/**
 * axe가 판정하지 못한 글자(그림 위, 겹친 바탕, 가상 요소 뒤)의 대비를 화면 픽셀로 잰다.
 * 글자를 보인 캡처와 숨긴 캡처를 견주어 글자가 놓인 픽셀을 찾고, 그 자리의 바탕 가운데
 * 글자색과 가장 가까운 쪽(밝기 상위 2%를 뺀 값)과의 대비를 낸다.
 */
async function pixelContrast(page: Page, target: Locator): Promise<{ ratio: number; large: boolean } | null> {
  if (!(await target.isVisible())) return null
  const before = await page.evaluate(() => window.scrollY)
  await target.scrollIntoViewIfNeeded()
  // 화면이 움직였으면 스크롤을 따라가는 로켓 장면이 멎을 때까지 기다린다(두 캡처의 바탕이 같아야 한다).
  if ((await page.evaluate(() => window.scrollY)) !== before) await page.waitForTimeout(450)
  const withText = (await target.screenshot({ animations: 'disabled' })).toString('base64')
  const fill = await target.evaluate((element) => {
    const html = element as HTMLElement
    const kept = html.style.getPropertyValue('-webkit-text-fill-color')
    html.style.setProperty('-webkit-text-fill-color', 'transparent', 'important')
    return kept
  })
  const withoutText = (await target.screenshot({ animations: 'disabled' })).toString('base64')
  const style = await target.evaluate((element, kept) => {
    const html = element as HTMLElement
    if (kept) html.style.setProperty('-webkit-text-fill-color', kept)
    else html.style.removeProperty('-webkit-text-fill-color')
    const computed = getComputedStyle(html)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.fillStyle = computed.color
    context.fillRect(0, 0, 1, 1)
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data
    const size = Number.parseFloat(computed.fontSize)
    const weight = Number.parseInt(computed.fontWeight, 10) || 400
    return { color: [r, g, b] as [number, number, number], large: size >= 24 || (size >= 18.66 && weight >= 700) }
  }, fill)

  const ratio = await page.evaluate(
    async ({ withText, withoutText, color }) => {
      const load = async (data: string) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        const context = canvas.getContext('2d', { willReadFrequently: true })!
        context.drawImage(bitmap, 0, 0)
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data
      }
      const channel = (value: number) => {
        const s = value / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      const luminance = (r: number, g: number, b: number) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
      const [shown, hidden] = await Promise.all([load(withText), load(withoutText)])
      const text = luminance(color[0], color[1], color[2])
      const behind: number[] = []
      for (let index = 0; index < shown.length; index += 4) {
        const delta =
          Math.abs(shown[index] - hidden[index]) + Math.abs(shown[index + 1] - hidden[index + 1]) + Math.abs(shown[index + 2] - hidden[index + 2])
        if (delta > 96) behind.push(luminance(hidden[index], hidden[index + 1], hidden[index + 2]))
      }
      if (behind.length < 20) return null
      behind.sort((a, b) => a - b)
      // 글자가 바탕보다 밝으면 바탕의 밝은 쪽이, 어두우면 어두운 쪽이 가장 불리하다.
      const median = behind[Math.floor(behind.length / 2)]
      const worst = text > median ? behind[Math.floor(behind.length * 0.98)] : behind[Math.floor(behind.length * 0.02)]
      const [light, dark] = text > worst ? [text, worst] : [worst, text]
      return (light + 0.05) / (dark + 0.05)
    },
    { withText, withoutText, color: style.color as Rgb },
  )
  return ratio === null ? null : { ratio, large: style.large }
}

/**
 * axe를 돌려 위반이 없는지 보고, 판정하지 못한 대비는 픽셀로 잰다.
 * `within`을 주면 대비는 그 안의 요소만 잰다(나머지는 다른 상태의 검사가 잰다). axe 규칙 검사는 늘 화면 전체다.
 */
async function audit(page: Page, label: string, options: { chrome: boolean; within?: string }) {
  const result = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  const violations = result.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(' ')),
  }))
  expect(violations, `${label}: axe 위반`).toEqual([])

  // 대비 말고 판정하지 못한 규칙이 있으면 사람이 봐야 한다. 조용히 넘기지 않는다.
  const undecided = result.incomplete.filter((item) => item.id !== 'color-contrast').map((item) => item.id)
  expect(undecided, `${label}: axe가 판정하지 못한 규칙`).toEqual([])

  const failures: string[] = []
  let measured = 0
  for (const item of result.incomplete.filter((entry) => entry.id === 'color-contrast')) {
    for (const node of item.nodes) {
      const selector = node.target.join(' ')
      const target = page.locator(selector).first()
      // 헤더, 긴급 접수 바, 하단은 모든 화면이 같다. 첫 화면과 약관 화면에서만 잰다.
      const inChrome = await target.evaluate((element) => Boolean(element.closest('body > header, body > footer, body > aside, [data-chrome]'))).catch(() => false)
      if (inChrome && !options.chrome) continue
      if (options.within && !(await target.evaluate((element, scope) => Boolean(element.closest(scope)), options.within))) continue
      const found = await pixelContrast(page, target)
      if (!found) continue
      measured += 1
      const need = found.large ? 3 : 4.5
      if (found.ratio < need) failures.push(`${selector}: ${found.ratio.toFixed(2)}:1 (기준 ${need}:1)`)
    }
  }
  expect(failures, `${label}: 픽셀로 잰 대비`).toEqual([])
  return { measured }
}

for (const { route } of ROUTES) {
  test(`${route}: 접근성 자동 점검(WCAG 2.1 A·AA)에 위반이 없다`, async ({ page }) => {
    test.slow()
    await page.goto(route)
    await settle(page)
    await audit(page, `${route} 처음`, { chrome: route === '/' || route === '/terms' })
  })
}

test('/: 분해가 끝나 서비스 넷이 붙은 화면과 움직임 줄이기 화면도 접근성 점검을 통과한다', async ({ page }) => {
  test.slow()
  await page.goto('/')
  await settle(page)
  await expect(page.locator('[data-rocket]')).toHaveAttribute('data-mode', 'scrub')
  // 분해가 끝난 자리(진행도 0.92)로 간다.
  await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-rocket]')!
    const track = root.firstElementChild as HTMLElement
    const stage = track.firstElementChild as HTMLElement
    const stickyTop = Number.parseFloat(getComputedStyle(stage).top) || 0
    const start = track.getBoundingClientRect().top + window.scrollY - stickyTop
    window.scrollTo({ top: Math.round(start + (track.offsetHeight - stage.offsetHeight) * 0.92), behavior: 'instant' })
  })
  await expect(page.locator('[data-home-marks]')).toHaveAttribute('data-revealed', 'true')
  await page.waitForTimeout(400)
  await audit(page, '/ 분해 뒤', { chrome: false })

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await settle(page)
  await audit(page, '/ 움직임 줄이기', { chrome: false })
})

for (const route of ['/', ...SERVICE_ROUTES]) {
  test(`${route}: 양식에 오류가 뜬 상태도 접근성 점검을 통과한다`, async ({ page }) => {
    test.slow()
    await page.goto(`${route}#apply`)
    await settle(page)
    // 양식이 둘인 화면은 먼저 하나를 고른다.
    const choice = page.locator('#apply [role="radiogroup"] input[type="radio"]').first()
    if (await choice.count()) await choice.check()
    await page.locator('#apply form:visible button[type="submit"]').first().click()
    await expect(page.locator('#apply [aria-invalid="true"]').first()).toBeVisible()
    await audit(page, `${route} 양식 오류`, { chrome: false, within: '#apply' })
  })
}

// ── 3. 키보드 ─────────────────────────────────────────────────

interface Focused {
  /** 요소를 가리키는 짧은 설명 */
  what: string
  /** 같은 요소인지 가리는 번호 */
  key: number
  /** 날짜·시각 칸처럼 한 요소 안에 Tab 자리가 여럿인 것 */
  segmented: boolean
  body: boolean
  /** 초점 표시(2px 이상의 테두리 선)가 요소, 요소를 감싼 label, 요소의 ::after 가운데 어디에든 있다 */
  ring: boolean
  inViewport: boolean
  /** 초점이 간 자리가 다른 것에 덮이지 않았다 */
  onTop: boolean
  opacity: number
}

const readFocus = (page: Page): Promise<Focused> =>
  page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null
    if (!element || element === document.body) {
      return { what: 'body', key: -1, segmented: false, body: true, ring: false, inViewport: false, onTop: false, opacity: 0 }
    }
    const rect = element.getBoundingClientRect()
    const store = window as unknown as { __focusKeys?: Map<Element, number> }
    store.__focusKeys ??= new Map()
    if (!store.__focusKeys.has(element)) store.__focusKeys.set(element, store.__focusKeys.size)
    // 체크 상자와 라디오는 감싼 label에, 문서 목록의 링크는 줄 전체(::after)에 초점 표시를 그린다.
    const drawn = (style: CSSStyleDeclaration) => style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) >= 2
    const label = element.closest('label')
    const ring =
      drawn(getComputedStyle(element)) ||
      Boolean(label && drawn(getComputedStyle(label))) ||
      (getComputedStyle(element, '::after').content !== 'none' && drawn(getComputedStyle(element, '::after')))
    let opacity = 1
    for (let node: Element | null = element; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
    // 체크 상자와 라디오는 글자까지 한 덩어리(label)로 본다.
    const group = element.closest('label') ?? element
    const box = group.getBoundingClientRect()
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    const text = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)
    return {
      what: `${element.tagName.toLowerCase()}${element.getAttribute('name') ? `[name=${element.getAttribute('name')}]` : ''}${element.getAttribute('href') ? `[href=${element.getAttribute('href')}]` : ''} "${text}"`,
      key: store.__focusKeys.get(element)!,
      segmented: element instanceof HTMLInputElement && ['date', 'time', 'datetime-local', 'month', 'week'].includes(element.type),
      body: false,
      ring,
      inViewport: rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth,
      onTop: Boolean(top && (group.contains(top) || top.contains(group))),
      opacity,
    }
  })

/** Tab으로 닿아야 하는 요소의 수. 라디오는 묶음마다 하나만 Tab에 걸린다. */
const countTabbable = (page: Page) =>
  page.evaluate(() => {
    const radios = new Set<string>()
    let count = 0
    for (const element of document.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, summary, [tabindex], details > summary',
    )) {
      if (element.tabIndex < 0 || (element as HTMLInputElement).disabled) continue
      if (element.closest('[inert]') || element.getClientRects().length === 0) continue
      if (getComputedStyle(element).visibility === 'hidden') continue
      // 접힌 details 안의 요소는 닿지 않는다.
      const folded = element.closest('details:not([open])')
      if (folded && !(element.tagName === 'SUMMARY' && element.parentElement === folded)) continue
      if (element instanceof HTMLInputElement && element.type === 'radio') {
        const key = `${element.form ? [...document.forms].indexOf(element.form) : -1}:${element.name}`
        if (radios.has(key)) continue
        radios.add(key)
      }
      count += 1
    }
    return count
  })

for (const { route } of ROUTES) {
  test(`${route}: Tab으로 모든 조작 대상에 닿고, 초점 표시가 보이고, 갇히지 않는다`, async ({ page }) => {
    test.slow()
    await page.goto(route)
    await settle(page)
    const expected = await countTabbable(page)
    expect(expected).toBeGreaterThanOrEqual(8)

    const visited: string[] = []
    const problems: string[] = []
    let lastKey = -1
    let extra = 0
    for (let step = 0; step < expected + extra + 10; step += 1) {
      await page.keyboard.press('Tab')
      let focus = await readFocus(page)
      if (focus.body) break
      // 첫 화면의 라벨은 초점이 오면 분해가 끝난 자리로 화면을 옮긴 뒤에 나타난다. 잠깐 기다린다.
      if (!(focus.onTop && focus.opacity === 1 && focus.inViewport)) {
        await expect
          .poll(async () => {
            focus = await readFocus(page)
            return focus.onTop && focus.opacity === 1 && focus.inViewport
          }, { timeout: 2_000 })
          .toBe(true)
          .catch(() => undefined)
      }
      // 날짜·시각 칸은 월, 일, 연, 시, 분, 오전·오후, 달력 버튼이 저마다 Tab 자리다. 한 요소로 센다.
      // 달력 버튼의 초점 표시는 칸 안쪽(브라우저가 그리는 부분)에 있어 여기서 재지 못한다.
      if (focus.segmented && focus.key === lastKey) {
        extra += 1
        continue
      }
      lastKey = focus.key
      visited.push(focus.what)
      if (!focus.inViewport) problems.push(`화면 밖: ${focus.what}`)
      if (!focus.onTop) problems.push(`가려짐: ${focus.what}`)
      if (focus.opacity !== 1) problems.push(`투명: ${focus.what}`)
      if (!focus.ring) problems.push(`초점 표시 없음: ${focus.what}`)
    }
    expect(problems).toEqual([])
    // 빠진 요소도, 두 번 도는 요소도 없다. 끝까지 가면 문서 밖으로 나간다(갇히지 않는다).
    expect(visited.length, visited.join('\n')).toBe(expected)
    expect((await readFocus(page)).body).toBe(true)
  })
}

test('키보드로 메뉴를 열어 서비스 화면으로 가고, 건너뛰기로 본문에 바로 간다', async ({ page }) => {
  await page.goto('/')
  await settle(page)
  // 건너뛰기, 긴급 접수, 로고 다음이 메뉴다.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab')
  const first = page.locator(':focus')
  const href = await first.getAttribute('href')
  expect(SERVICE_ROUTES).toContain(href)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`${href}$`))
  await expect(page.locator(`header nav a[href="${href}"]`)).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('h1')).toBeVisible()

  // 새 화면에서 첫 Tab은 건너뛰기 링크다. Enter를 누르면 초점이 본문으로 간다.
  await page.goto(href!)
  await settle(page)
  await page.keyboard.press('Tab')
  const skip = page.locator(':focus')
  await expect(skip).toHaveAttribute('href', /^#/)
  await expect(skip).toBeInViewport()
  const target = await skip.getAttribute('href')
  await page.keyboard.press('Enter')
  await expect(page.locator(target!)).toBeFocused()
  // 다음 Tab은 헤더가 아니라 본문 안이다.
  await page.keyboard.press('Tab')
  expect(await page.locator(':focus').evaluate((element) => Boolean(element.closest('main')))).toBe(true)
})

/** 초점이 있는 칸을 키보드로 채운다. 제출 버튼에 닿으면 Enter를 누르고 true를 돌려준다. */
async function fillFocused(page: Page): Promise<boolean> {
  const field = await page.evaluate(() => {
    const element = document.activeElement as HTMLInputElement
    return {
      tag: element.tagName,
      type: element.getAttribute('type') ?? '',
      name: element.getAttribute('name') ?? '',
      mode: element.getAttribute('inputmode') ?? '',
      checked: Boolean(element.checked),
    }
  })
  if (field.tag === 'BUTTON' && field.type === 'submit') {
    await page.keyboard.press('Enter')
    return true
  }
  if (field.tag === 'TEXTAREA') await page.keyboard.type('키보드로만 적은 문의 내용입니다. 점검 범위를 정하고 싶습니다.')
  else if (field.tag === 'SELECT') await page.keyboard.press('ArrowDown')
  else if (field.tag === 'INPUT') {
    if (field.type === 'checkbox' || field.type === 'radio') {
      if (!field.checked) await page.keyboard.press('Space')
    } else if (field.type === 'email' || /mail/i.test(field.name)) await page.keyboard.type('keyboard@example.com')
    else if (field.type === 'tel' || /phone|mobile|tel/i.test(field.name)) await page.keyboard.type('010-1234-5678')
    else if (/contact/i.test(field.name)) await page.keyboard.type('010-1234-5678')
    else if (field.type === 'url' || /domain|url|site/i.test(field.name)) await page.keyboard.type('https://example.com')
    else if (field.type === 'number' || field.mode === 'numeric') await page.keyboard.type('3')
    else await page.keyboard.type('키보드 시험')
  }
  return false
}

for (const route of ['/', ...SERVICE_ROUTES]) {
  test(`${route}: 마우스 없이 키보드만으로 신청 양식을 채워 낸다`, async ({ page }) => {
    await page.goto(route)
    await settle(page)
    await expect(page.locator('#apply')).toBeVisible()
    // 양식이 둘인 화면은 고르는 라디오부터가 신청 칸이다. 고르면 그 양식이 나타난다.
    const inApply = () => page.evaluate(() => Boolean(document.activeElement?.closest('#apply')))

    // Tab만 눌러 신청 칸의 첫 조작 대상까지 간다.
    let reached = false
    for (let i = 0; i < 80 && !reached; i++) {
      await page.keyboard.press('Tab')
      reached = await inApply()
    }
    expect(reached, '신청 칸에 닿는다').toBe(true)

    let sent = false
    for (let i = 0; i < 60 && !sent; i++) {
      if (!(await inApply())) break
      sent = await fillFocused(page)
      if (!sent) await page.keyboard.press('Tab')
    }
    expect(sent, '제출 버튼에 닿아 Enter로 낸다').toBe(true)

    // 접수 안내가 뜨고 초점이 그리로 간다(낭독기가 결과를 읽는다).
    const result = page.locator('#apply [data-form-result]:visible').first()
    await expect(result).toBeVisible()
    await expect(result).toContainText(PREVIEW_NOTICE)
    await expect(result).toBeFocused()
    await expect(page.locator('#apply [aria-invalid="true"]')).toHaveCount(0)
  })
}

test('/response: 키보드만으로 신고 기한 계산기에 일시를 넣고 기한을 본다', async ({ page }) => {
  await page.goto('/response')
  await settle(page)
  const input = page.locator('[data-rule="incident"] input')
  await expect(input).toBeVisible()
  let reached = false
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = await input.evaluate((element) => element === document.activeElement)
  }
  expect(reached, '계산기의 입력 칸에 닿는다').toBe(true)
  const outline = await input.evaluate((element) => getComputedStyle(element).outlineStyle)
  expect(outline).not.toBe('none')

  // 기본 표기(월/일/연, 시:분 오전·오후) 순서로 숫자만 친다.
  await page.keyboard.type('12072026')
  // 연도 칸은 여섯 자리까지 받아서 스스로 넘어가지 않는다. 화살표로 시각 칸으로 간다.
  await page.keyboard.press('ArrowRight')
  await page.keyboard.type('0930A')
  await expect(input).toHaveValue('2026-12-07T09:30')
  const due = page.locator('[data-rule="incident"] [data-due] time')
  await expect(due).toHaveText('2026년 12월 8일 (화) 09:30')
})

test('/docs/ransomware: 키보드로 목차의 항목을 고르면 그 제목으로 가고, 다음 Tab은 그 아래에서 이어진다', async ({ page }) => {
  await page.goto('/docs/ransomware')
  await settle(page)
  const toc = page.getByRole('navigation', { name: '목차' })
  let link: Locator | null = null
  for (let i = 0; i < 60 && !link; i++) {
    await page.keyboard.press('Tab')
    const where = await page.evaluate(() => {
      const element = document.activeElement!
      const inToc = Boolean(element.closest('nav[aria-label="목차"]'))
      return { summary: inToc && element.tagName === 'SUMMARY', link: inToc && element.tagName === 'A' }
    })
    // 좁은 화면의 접힌 목차는 Enter로 편다.
    if (where.summary) await page.keyboard.press('Enter')
    if (where.link) link = page.locator(':focus')
  }
  expect(link, '목차의 첫 항목에 닿는다').not.toBeNull()
  await expect(toc.getByRole('link').first()).toBeVisible()

  // 둘째 항목으로 가서 고른다.
  await page.keyboard.press('Tab')
  const chosen = page.locator(':focus')
  const hash = await chosen.getAttribute('href')
  expect(hash).toMatch(/^#.+/)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`${encodeURI(hash!).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))

  const id = decodeURIComponent(hash!.slice(1))
  const heading = page.locator(`[id="${id}"]`)
  await expect(heading).toBeInViewport()
  // 제목이 붙어 있는 헤더 밑에 가려지지 않는다.
  const tops = await page.evaluate((target) => {
    const header = document.querySelector('body > header')!.getBoundingClientRect()
    return { header: header.bottom, heading: document.getElementById(target)!.getBoundingClientRect().top }
  }, id)
  expect(tops.heading).toBeGreaterThanOrEqual(tops.header)

  // 다음 Tab은 고른 제목 아래에 있는 요소로 간다(목차로 되돌아가지 않는다).
  await page.keyboard.press('Tab')
  const after = await page.evaluate((target) => {
    const element = document.activeElement
    const headingNode = document.getElementById(target)!
    if (!element || element === document.body) return 'body'
    return headingNode.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING ? 'after' : 'before'
  }, id)
  expect(after).toBe('after')
})
