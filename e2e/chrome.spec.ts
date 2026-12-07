import { expect, test } from '@playwright/test'

const SERVICES = ['보안인증컨설팅', '해킹대응', '취약점점검', '기술인력']

test('공통 틀: 긴급 접수 바, 헤더, 하단이 첫 화면에 있다', async ({ page }) => {
  await page.goto('/')

  const bar = page.getByRole('complementary', { name: '해킹 사고 긴급 접수' })
  await expect(bar).toBeVisible()
  await expect(bar.getByRole('link', { name: '긴급 접수' })).toHaveAttribute('href', '/response#apply')

  const nav = page.getByRole('banner').getByRole('navigation', { name: '서비스' })
  await expect(nav.getByRole('link')).toHaveText(SERVICES)
  await expect(page.getByRole('banner').getByRole('link', { name: '신청' })).toHaveAttribute('href', '/#apply')

  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', '/privacy')
  await expect(footer.getByText('사업자등록번호')).toBeVisible()

  // 긴급 접수 바, 헤더, 하단의 왼쪽 끝이 같은 선에 있다.
  const lefts = await Promise.all(
    [bar.locator('p'), page.getByRole('banner').getByRole('link', { name: '로켓시큐' }), footer.getByText('로켓시큐', { exact: true })].map(
      async (locator) => Math.round((await locator.boundingBox())?.x ?? -1),
    ),
  )
  expect(new Set(lefts).size, lefts.join(', ')).toBe(1)
})

test('누르는 대상은 44px 이상이다', async ({ page }) => {
  await page.goto('/')
  const targets = page.locator('body a, body button')
  const count = await targets.count()
  expect(count).toBeGreaterThanOrEqual(13)
  for (let i = 0; i < count; i++) {
    const target = targets.nth(i)
    if (!(await target.isVisible())) continue
    const box = await target.boundingBox()
    const name = await target.innerText()
    expect(box?.height, `${name} 높이`).toBeGreaterThanOrEqual(44)
    expect(box?.width, `${name} 폭`).toBeGreaterThanOrEqual(44)
  }
})

test('키보드로 건너뛰기, 긴급 접수, 로고, 서비스 넷, 신청 순서로 간다', async ({ page }) => {
  await page.goto('/')
  const order: string[] = []
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    order.push(await focused.innerText())
    // 초점이 화면 안에 있고 표시가 보인다.
    await expect(focused).toBeInViewport()
    const outline = await focused.evaluate((element) => {
      const style = getComputedStyle(element)
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
    })
    expect(outline.style, order[i]).not.toBe('none')
    expect(outline.width, order[i]).toBeGreaterThanOrEqual(2)
  }
  expect(order).toEqual(['본문으로 건너뛰기', '긴급 접수', '로켓시큐', ...SERVICES, '신청'])
})

test('스크롤해도 서비스 메뉴와 신청이 화면 위에 붙어 있다', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const nav = page.getByRole('banner').getByRole('navigation', { name: '서비스' })
  await expect(nav).toBeInViewport()
  await expect(page.getByRole('banner').getByRole('link', { name: '신청' })).toBeInViewport()
  const top = await nav.evaluate((element) => element.getBoundingClientRect().top)
  expect(top).toBeGreaterThanOrEqual(0)
  expect(top).toBeLessThanOrEqual(12)
  // 긴급 접수 바는 붙지 않고 스크롤과 함께 올라간다.
  await expect(page.getByRole('complementary', { name: '해킹 사고 긴급 접수' })).not.toBeInViewport()
})

test('폭 320px에서도 넘치지 않고 서비스 넷과 신청이 한 줄에 다 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const sizes = await page.evaluate(() => {
    const root = document.documentElement
    const nav = document.querySelector('header nav')
    return {
      page: root.scrollWidth - root.clientWidth,
      nav: nav ? nav.scrollWidth - nav.clientWidth : -1,
    }
  })
  expect(sizes).toEqual({ page: 0, nav: 0 })
  await expect(page.getByRole('banner').getByRole('link', { name: '기술인력' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('banner').getByRole('link', { name: '신청' })).toBeInViewport({ ratio: 1 })
})

test('부품 견본은 운영 빌드에서 404이고, 공개 화면이 아니라 긴급 접수 바가 없다', async ({ page }) => {
  const response = await page.goto('/dev/ui')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: '부품 견본' })).toHaveCount(0)
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(page.getByRole('complementary', { name: '해킹 사고 긴급 접수' })).toHaveCount(0)
})

test('없는 주소는 공통 틀과 같은 어두운 화면으로 알리고 첫 화면으로 보낸다', async ({ page }) => {
  // 기기가 밝은 테마여도 바탕이 바뀌지 않는다.
  await page.emulateMedia({ colorScheme: 'light' })
  const response = await page.goto('/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('찾는 화면이 없습니다')
  await expect(page.getByRole('main').getByRole('link', { name: '첫 화면으로 가기' })).toHaveAttribute('href', '/')
  await expect(page.getByRole('contentinfo')).toBeVisible()
  const colors = await page.evaluate(() => {
    const style = getComputedStyle(document.body)
    return { background: style.backgroundColor, color: style.color }
  })
  expect(colors).toEqual({ background: 'rgb(5, 5, 5)', color: 'rgb(236, 238, 246)' })
})
