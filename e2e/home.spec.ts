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
/** 메뉴 순서(services 문서의 order) */
const MENU: { id: string; order: number }[] = MODULES.map((service) => read(`services/${service.id}.json`)).sort(
  (a: { order: number }, b: { order: number }) => a.order - b.order,
)
const closing = site.home.closing
/** 신청 칸 옆의 서비스별 신청 링크. 긴급 접수 버튼과 같은 곳으로 가는 줄(해킹대응)은 빠진다. */
const DIRECT_HREFS = MENU.map((service) => `/${service.id}#apply`).filter((href) => href !== closing.emergency.href)
/** 신청 칸 안의 링크 순서: 양식의 개인정보처리방침, 서비스별 신청, 긴급 접수 */
const APPLY_LINKS = ['/privacy', ...DIRECT_HREFS, closing.emergency.href]
const PREVIEW_NOTICE = '미리보기에서는 접수되지 않습니다'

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

/**
 * 지금부터 나가는 요청을 적는다. 화면에 보이는 링크를 미리 받는 요청은 따로 센다:
 * 같은 사이트로 가는 GET이고, 화면 주소에 _rsc 하나만 붙으며, 본문이 없다(양식 값을 싣지 못한다).
 */
function watchRequests(page: Page) {
  const origin = new URL(page.url()).origin
  const all: { line: string; prefetch: boolean }[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    const prefetch =
      request.method() === 'GET' &&
      url.origin === origin &&
      request.postData() === null &&
      [...url.searchParams.keys()].join() === '_rsc' &&
      /^[\w-]+$/.test(url.searchParams.get('_rsc') ?? '')
    all.push({ line: `${request.method()} ${request.url()}`, prefetch })
  })
  return {
    /** 링크 미리 받기가 아닌 요청. 양식을 내도 비어 있어야 한다. */
    sent: () => all.filter((entry) => !entry.prefetch).map((entry) => entry.line),
    /** 어떤 요청에도(미리 받기 포함) 이 글자가 실리지 않았는가 */
    carries: (text: string) => all.some((entry) => decodeURIComponent(entry.line).includes(text)),
  }
}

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

test('글꼴은 저장소 파일로 싣고, 첫 화면은 Pretendard의 첫 조각만 받는다', async ({ page }) => {
  const fontRequests: string[] = []
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith('/fonts/')) {
      fontRequests.push(`${response.status()} ${url.pathname.replace(/\.[0-9a-f]{10}\./, '.')}`)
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
  // 나머지 한글 조각(pretendard-ks)은 첫 조각에 없는 글자가 나올 때만 받는다.
  expect(fontRequests.sort()).toEqual(['200 /fonts/SpaceGroteskVariable.woff2', '200 /fonts/pretendard-core.woff2'])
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

test('신청 칸: 문의 양식이 가운데 있고, 서비스별 신청과 긴급 접수가 그 옆에 있다', async ({ page }) => {
  await page.goto('/#apply')
  const apply = page.locator('#apply')
  const title = apply.getByRole('heading', { level: 2 })
  await expect(title).toHaveText(closing.title)
  await expect(title).toBeInViewport({ ratio: 1 })
  // 붙어 있는 헤더에 제목이 가려지지 않는다.
  const headerBottom = await page.getByRole('banner').evaluate((node) => node.getBoundingClientRect().bottom)
  await expect.poll(async () => (await title.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(headerBottom)
  await expect(apply).toContainText(closing.lead)

  // 양식은 자리 안에 하나, 설정은 site.home.closing.form 그대로다.
  const form = apply.locator('[data-apply-form-slot] [data-form-kind="inquiry"]')
  await expect(form).toHaveCount(1)
  await expect(form.getByRole('button', { name: closing.form.submitLabel })).toBeVisible()
  await expect(form).toContainText(closing.form.notice)
  for (const option of closing.form.choices[0].options as string[]) {
    await expect(form.getByRole('checkbox', { name: option, exact: true })).toHaveCount(1)
  }

  // 서비스를 이미 정한 방문자의 길: 서비스별 신청 칸 셋과 긴급 접수 하나. 해킹대응은 긴급 접수 버튼만 맡는다.
  expect(DIRECT_HREFS).toEqual(['/cert#apply', '/check#apply', '/talent#apply'])
  expect(await apply.getByRole('link').evaluateAll((list) => list.map((link) => link.getAttribute('href')))).toEqual(APPLY_LINKS)
  const direct = apply.getByRole('navigation', { name: closing.direct.title })
  expect(await direct.getByRole('link').evaluateAll((list) => list.map((link) => link.getAttribute('href')))).toEqual(DIRECT_HREFS)
  await expect(apply.locator(`a[href="${closing.emergency.href}"]`)).toHaveCount(1)
  await expect(apply.getByRole('link', { name: closing.emergency.label })).toBeVisible()

  // 양식이 먼저, 서비스별 신청이 그다음이다(좁은 화면은 아래, 넓은 화면은 오른쪽).
  const formBox = (await form.boundingBox())!
  const directBox = (await direct.boundingBox())!
  const viewport = page.viewportSize()!
  if (viewport.width >= 900) {
    expect(directBox.x).toBeGreaterThanOrEqual(formBox.x + formBox.width)
    expect(formBox.width).toBeGreaterThan(directBox.width * 1.8)
  } else {
    expect(directBox.y).toBeGreaterThanOrEqual(formBox.y + formBox.height)
  }
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('헤더의 신청을 누르면 신청 칸 제목이 헤더 밑에 가려지지 않고 보인다', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.getByRole('banner').getByRole('link', { name: site.nav.cta.label, exact: true }).click()
  await expect(page).toHaveURL(/\/#apply$/)
  const title = page.locator('#apply').getByRole('heading', { level: 2 })
  await expect(title).toBeInViewport({ ratio: 1 })
  // 스크롤이 멈춘 뒤의 자리로 본다.
  await expect
    .poll(async () => {
      const headerBottom = await page.getByRole('banner').evaluate((node) => node.getBoundingClientRect().bottom)
      const top = (await title.boundingBox())?.y ?? -1
      return top >= headerBottom && top <= page.viewportSize()!.height / 2
    })
    .toBe(true)
})

test('신청 칸의 양식: 빈 채로 내면 칸마다 오류를 알리고, 채워 내면 미리보기 안내가 뜬다', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/#apply')
  await page.waitForLoadState('networkidle')
  const form = page.locator('#apply [data-form-kind="inquiry"]')
  const submit = form.getByRole('button', { name: closing.form.submitLabel })

  await submit.click()
  const company = form.getByLabel('회사명')
  await expect(company).toBeFocused()
  await expect(company).toHaveAttribute('aria-invalid', 'true')
  // 초점이 간 칸이 붙어 있는 헤더에 가려지지 않는다.
  await expect(company).toBeInViewport({ ratio: 1 })
  const headerBottom = await page.getByRole('banner').evaluate((node) => node.getBoundingClientRect().bottom)
  expect((await company.boundingBox())!.y).toBeGreaterThanOrEqual(headerBottom)
  for (const label of ['담당자 이름', '연락처', '문의 내용']) {
    await expect(form.getByLabel(label, { exact: false }).first()).toHaveAttribute('aria-invalid', 'true')
  }
  await expect(form.locator('input[name="consent"]')).toHaveAttribute('aria-invalid', 'true')
  await expect(form.getByRole('status')).toHaveCount(0)
  // 오류가 떠도 화면이 옆으로 넘치지 않는다.
  expect(await overflow(page)).toBeLessThanOrEqual(0)

  await company.fill('로켓시큐 시험')
  await form.getByLabel('담당자 이름').fill('홍길동')
  await form.getByLabel('연락처').fill('hong@example.com')
  await form.getByRole('checkbox', { name: '취약점점검', exact: true }).check()
  await form.getByRole('checkbox', { name: '아직 모르겠어요', exact: true }).check()
  await form.getByLabel('문의 내용').fill('어느 서비스가 맞는지 상담을 받고 싶습니다.')
  await form.getByRole('checkbox', { name: '위 내용을 확인했고 동의합니다' }).check()

  // 미리보기에서는 밖으로 나가는 요청이 없다.
  await page.waitForLoadState('networkidle')
  const requests = watchRequests(page)
  await submit.click()
  const result = form.getByRole('status')
  await expect(result).toContainText(PREVIEW_NOTICE)
  await expect(result).toBeInViewport()
  await expect(form.locator('[aria-invalid="true"]')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  expect(requests.sent()).toEqual([])
  for (const value of ['홍길동', 'hong@example.com', '상담을 받고']) expect(requests.carries(value), value).toBe(false)
  expect(new URL(page.url()).search).toBe('')
  expect(errors).toEqual([])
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

  // 다음은 신청 칸의 양식 첫 칸이다. 같은 서비스 링크를 두 번 지나지 않는다.
  await page.keyboard.press('Tab')
  const first = page.locator(':focus')
  await expect(first).toHaveAttribute('name', 'company')
  expect(await first.evaluate((element) => Boolean(element.closest('#apply [data-apply-form-slot]')))).toBe(true)

  // 양식을 지나면 서비스별 신청 링크, 마지막이 긴급 접수다(화면에서 읽는 순서와 같다).
  await page.locator('#apply form button[type="submit"]').focus()
  const after: (string | null)[] = []
  for (let i = 0; i < DIRECT_HREFS.length + 1; i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    after.push(await focused.getAttribute('href'))
    await expect(focused).toBeInViewport({ ratio: 1 })
  }
  expect(after).toEqual([...DIRECT_HREFS, closing.emergency.href])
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
  // 신청 칸의 링크: 개인정보처리방침, 서비스별 신청, 긴급 접수
  await expect(page.locator('#apply').getByRole('link')).toHaveCount(APPLY_LINKS.length)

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
    for (const href of APPLY_LINKS) expect(body, href).toMatch(new RegExp(`<a[^>]+href="${href}"`))
    expect(body).toContain(site.home.core.title)
    expect(body).toMatch(/<section[^>]+id="apply"/)
    // 신청 칸의 양식도 서버가 내려준다.
    expect(body).toMatch(/data-form-kind="inquiry"[^>]*>.*?<form/s)
    expect(body).toContain(closing.form.submitLabel)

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
    await expect(page.locator('#apply').getByRole('link')).toHaveCount(APPLY_LINKS.length)
  })
})
