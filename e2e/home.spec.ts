import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// 문구와 순서는 콘텐츠 원본에서 읽는다(화면이 콘텐츠를 그대로 쓰는지 본다).
const read = (file: string) => JSON.parse(readFileSync(path.resolve('content/seed', file), 'utf8'))
const site = read('site/main.json')
/** 분해도 위에서 아래 순서: 노즈, 좌측 외피, 우측 외피, 엔진 */
const MODULES: { id: string; name: string }[] = site.home.modules.map((entry: { service: string }) => ({
  id: entry.service,
  name: read(`services/${entry.service}.json`).name,
}))
const SERVICE_HREFS = MODULES.map((service) => `/${service.id}`)
/** 메뉴 순서 */
const APPLY_HREFS = ['cert', 'response', 'check', 'talent'].map((id) => `/${id}#apply`)

/** 로켓 스크롤 구간의 진행도 p 자리로 간다. */
async function scrollToProgress(page: Page, progress: number) {
  await page.evaluate((p) => {
    const root = document.querySelector<HTMLElement>('[data-rocket]')!
    const track = root.firstElementChild as HTMLElement
    const stage = track.firstElementChild as HTMLElement
    const top = Number.parseFloat(getComputedStyle(stage).top) || 0
    const start = track.getBoundingClientRect().top + window.scrollY - top
    window.scrollTo({ top: start + (track.offsetHeight - stage.offsetHeight) * p, behavior: 'instant' })
  }, progress)
}

/** 화면에 보이는(숨기지 않은) 서비스 링크. 그림 위 라벨과 목록 가운데 한 벌이다. */
const serviceLinks = (page: Page) => page.getByRole('main').locator(SERVICE_HREFS.map((href) => `a[href="${href}"]`).join(', ')).filter({ visible: true })

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('첫 화면이 열리고 콘솔 오류와 가로 넘침이 없다', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(page).toHaveTitle('로켓시큐')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.home.hero.title)
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 })

  // 맨 위, 분해 중간, 라벨이 붙은 자리, 맨 아래에서 가로로 넘치지 않는다.
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  for (const progress of [0.45, 0.92]) {
    await scrollToProgress(page, progress)
    expect(await overflow(page)).toBeLessThanOrEqual(0)
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(page.locator('#apply')).toBeInViewport()
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})

test('글꼴 두 벌을 저장소 파일로 싣는다', async ({ page }) => {
  const fontRequests: string[] = []
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith('/fonts/')) {
      fontRequests.push(`${response.status()} ${url.pathname}`)
      expect(response.headers()['cache-control']).toBe('public, max-age=2592000')
    }
  })

  await page.goto('/')
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family.replaceAll('"', ''))
  })

  expect(loaded).toContain('Pretendard Variable')
  expect(loaded).toContain('Space Grotesk')
  expect(fontRequests.sort()).toEqual([
    '200 /fonts/PretendardVariable.woff2',
    '200 /fonts/SpaceGroteskVariable.woff2',
  ])
})

test('분해가 끝나면 서비스 넷이 이름과 함께 보이고, 각 서비스 화면으로 간다', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-rocket]')).toHaveAttribute('data-mode', 'scrub')

  // 맨 위에서는 그림 위 라벨이 보이지 않는다(제목만 있다).
  const marks = page.locator('[data-home-marks]')
  await expect(marks).toHaveAttribute('data-revealed', 'false')

  await scrollToProgress(page, 0.92)
  await expect(marks).toHaveAttribute('data-revealed', 'true')

  // 읽어 주는 링크는 서비스마다 하나다.
  const links = serviceLinks(page)
  await expect(links).toHaveCount(4)
  expect(await links.evaluateAll((list) => list.map((link) => link.getAttribute('href')))).toEqual(SERVICE_HREFS)
  for (const [index, service] of MODULES.entries()) await expect(links.nth(index)).toContainText(service.name)

  // 그림 위에는 서비스 이름 넷이 다 보이고(넓은 화면은 라벨 링크, 좁은 화면은 이름표), 화면 밖으로 나가지 않으며 서로 겹치지 않는다.
  const boxes = await marks.evaluate((root, names) => {
    const found: { name: string; left: number; top: number; right: number; bottom: number; opacity: number }[] = []
    for (const element of root.querySelectorAll<HTMLElement>('a, a ~ span')) {
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      if (style.display === 'none' || rect.width === 0) continue
      const name = names.find((item) => element.textContent?.includes(item)) ?? ''
      found.push({ name, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, opacity: Number(style.opacity) })
    }
    return found
  }, MODULES.map((service) => service.name))
  expect(boxes.map((box) => box.name)).toEqual(MODULES.map((service) => service.name))
  const viewport = page.viewportSize()!
  for (const box of boxes) {
    expect(box.opacity, box.name).toBe(1)
    expect(box.left, box.name).toBeGreaterThanOrEqual(0)
    expect(box.top, box.name).toBeGreaterThanOrEqual(0)
    expect(box.right, box.name).toBeLessThanOrEqual(viewport.width)
    expect(box.bottom, box.name).toBeLessThanOrEqual(viewport.height)
  }
  for (const [index, a] of boxes.entries()) {
    for (const b of boxes.slice(index + 1)) {
      const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
      expect(apart, `${a.name} / ${b.name}`).toBe(true)
    }
  }

  // 로켓 구간 다음에 코어, 신청 순서다.
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('main h1, main h2')].map((heading) => heading.textContent?.trim()),
  )
  expect(order).toEqual([site.home.hero.title, site.home.core.title, site.home.closing.title])
})

test('신청 칸은 서비스 넷의 신청 칸과 긴급 접수로 보낸다', async ({ page }) => {
  await page.goto('/#apply')
  const apply = page.locator('#apply')
  await expect(apply.getByRole('heading', { level: 2 })).toHaveText(site.home.closing.title)
  await expect(apply.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 })
  expect(await apply.getByRole('link').evaluateAll((list) => list.map((link) => link.getAttribute('href')))).toEqual([
    ...APPLY_HREFS,
    site.home.closing.emergency.href,
  ])
  await expect(apply.getByRole('link', { name: site.home.closing.emergency.label })).toBeVisible()
  // 양식은 다른 부품이 끼운다. 자리만 있다.
  await expect(apply.locator('[data-apply-form-slot]')).toHaveCount(1)
})

test('키보드 Tab으로 서비스 넷에 차례로 닿고, 초점이 화면 안에서 보인다', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-rocket]')).toHaveAttribute('data-mode', 'scrub')

  // 건너뛰기, 긴급 접수, 로고, 메뉴 넷, 신청 다음이 본문의 첫 링크다.
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab')

  const reached: (string | null)[] = []
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    reached.push(await focused.getAttribute('href'))
    await expect(focused).toBeInViewport({ ratio: 1 })
    // 초점이 간 링크가 실제로 보인다: 투명하지 않고, 헤더나 다른 것에 가려지지 않는다.
    await expect
      .poll(() =>
        focused.evaluate((element) => {
          let opacity = 1
          for (let node: Element | null = element; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity)
          const rect = element.getBoundingClientRect()
          const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
          return opacity === 1 && Boolean(top && element.contains(top))
        }),
      )
      .toBe(true)
    const outline = await focused.evaluate((element) => {
      const style = getComputedStyle(element)
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
    })
    expect(outline.style).not.toBe('none')
    expect(outline.width).toBeGreaterThanOrEqual(2)
  }
  expect(reached).toEqual(SERVICE_HREFS)

  // 다음은 신청 칸의 고르기다. 같은 서비스 링크를 두 번 지나지 않는다.
  await page.keyboard.press('Tab')
  await expect(page.locator(':focus')).toHaveAttribute('href', APPLY_HREFS[0])
})

test('움직임 줄이기: 캔버스 없이 같은 내용이 같은 순서로 있다', async ({ page }) => {
  const frames: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/rocket/')) frames.push(pathname)
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')

  const rocket = page.locator('[data-rocket]')
  await expect(rocket).toHaveAttribute('data-mode', 'still')
  // 캔버스는 쓰지 않는다(화면에 없다). 정지 그림 두 장이 그 자리에 있다.
  await expect(rocket.locator('canvas')).toBeHidden()
  await expect(rocket.locator('img').filter({ visible: true })).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.home.hero.title)

  // 스크롤해도 로켓이 움직이지 않으니 스크롤 안내는 없고, 긴 스크롤 구간도 없다.
  await expect(page.getByText(site.home.hero.scrollHint)).toBeHidden()
  const viewport = page.viewportSize()!
  expect((await rocket.boundingBox())!.height).toBeLessThan(viewport.height * 2.5)

  const links = serviceLinks(page)
  await expect(links).toHaveCount(4)
  expect(await links.evaluateAll((list) => list.map((link) => link.getAttribute('href')))).toEqual(SERVICE_HREFS)
  for (const link of await links.all()) {
    await link.scrollIntoViewIfNeeded()
    await expect(link).toBeVisible()
    expect(await link.evaluate((element) => getComputedStyle(element).opacity)).toBe('1')
  }

  const order = await page.evaluate(() =>
    [...document.querySelectorAll('main h1, main h2')].map((heading) => heading.textContent?.trim()),
  )
  expect(order).toEqual([site.home.hero.title, site.home.core.title, site.home.closing.title])
  await expect(page.locator('#apply').getByRole('link')).toHaveCount(5)

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForLoadState('networkidle')
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  // 프레임을 미리 받지 않는다. 정지 그림(첫 장, 마지막 장)만 받는다.
  expect(frames.filter((file) => !/\/(0001|0061|0121)\.webp$/.test(file))).toEqual([])
})

test.describe('스크립트가 꺼진 브라우저', () => {
  test.use({ javaScriptEnabled: false })

  test('서버가 내려준 HTML에 제목, 서비스 링크 넷, 코어, 신청 칸이 있다', async ({ page, request }) => {
    const html = await (await request.get('/')).text()
    const body = html.replace(/<noscript>.*?<\/noscript>/gs, '')
    expect(body).toMatch(/<h1[^>]*>.*?<\/h1>/s)
    expect(body).toContain(site.home.hero.title)
    for (const href of SERVICE_HREFS) expect(body, href).toMatch(new RegExp(`<a[^>]+href="${href}"`))
    for (const href of APPLY_HREFS) expect(body, href).toMatch(new RegExp(`<a[^>]+href="${href}"`))
    expect(body).toContain(site.home.core.title)
    expect(body).toMatch(/<section[^>]+id="apply"/)

    // 화면에서도 보인다: 분해되지 않는 로켓은 한 화면만 차지하고, 서비스 목록이 화면 크기와 상관없이 나온다.
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const viewport = page.viewportSize()!
    expect((await page.locator('[data-rocket]').boundingBox())!.height).toBeLessThanOrEqual(viewport.height)
    const list = page.locator('[data-home-services]')
    await expect(list).toBeVisible()
    await expect(list.getByRole('link')).toHaveCount(4)
    for (const [index, service] of MODULES.entries()) {
      const link = list.getByRole('link').nth(index)
      await expect(link).toHaveAttribute('href', `/${service.id}`)
      await expect(link).toContainText(service.name)
      await expect(link).toBeVisible()
    }
    await expect(page.locator('[data-home-marks]')).toBeHidden()
    await expect(page.locator('#apply').getByRole('link')).toHaveCount(5)
  })
})
