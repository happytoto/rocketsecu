import { expect, test } from '@playwright/test'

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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('로켓시큐')

  const overflow = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })
  expect(overflow).toBeLessThanOrEqual(0)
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
