import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// 시드의 문서 목록을 그대로 읽어 모든 문서 주소를 검사한다.
const seedDir = path.resolve(__dirname, '../content/seed/docs')
const FIXED: Record<string, string> = { terms: '/terms', privacy: '/privacy' }
const docs = readdirSync(seedDir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(path.join(seedDir, file), 'utf8')) as { id: string; title: string; category: string })
  .map((doc) => ({ ...doc, route: FIXED[doc.id] ?? `/docs/${doc.id}` }))

const UNVERIFIED = '확인 필요'

function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

async function overflowOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })
}

/** 넓은 화면에서는 옆 목차, 좁은 화면에서는 접힌 목차를 펼쳐서 돌려준다. */
async function openToc(page: Page) {
  const toc = page.getByRole('navigation', { name: '목차' })
  await expect(toc).toHaveCount(1)
  const summary = toc.locator('summary')
  if (await summary.count()) {
    await expect(toc.getByRole('link').first()).toBeHidden()
    await summary.click()
  }
  await expect(toc.getByRole('link').first()).toBeVisible()
  return toc
}

test('시드에 문서가 여섯 개 이상 있고 약관과 처리방침이 들어 있다', () => {
  expect(docs.length).toBeGreaterThanOrEqual(6)
  expect(docs.map((doc) => doc.route)).toEqual(expect.arrayContaining(['/terms', '/privacy', '/docs/ransomware']))
})

for (const doc of docs) {
  test(`${doc.route}: 200, 콘솔 오류 없음, 가로 넘침 없음`, async ({ page }) => {
    const errors = watchErrors(page)
    const response = await page.goto(doc.route)
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(doc.title)
    await expect(page).toHaveTitle(`${doc.title} | 로켓시큐`)
    await expect(page.getByRole('article')).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await overflowOf(page)).toBe(0)

    // 끝까지 내려도 넘치지 않고 오류가 없다.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    expect(await overflowOf(page)).toBe(0)
    expect(errors).toEqual([])
  })
}

test('/docs: 200, 분류별 목록, 모든 문서로 가는 링크, 콘솔 오류와 가로 넘침 없음', async ({ page }) => {
  const errors = watchErrors(page)
  const response = await page.goto('/docs')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('문서')
  await expect(page.getByRole('heading', { level: 2, name: '가이드' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: '약관과 방침' })).toBeVisible()

  const main = page.getByRole('main')
  for (const doc of docs) {
    await expect(main.getByRole('link', { name: doc.title, exact: true })).toHaveAttribute('href', doc.route)
  }
  await expect(main.getByRole('link')).toHaveCount(docs.length)
  await expect(main).not.toContainText(UNVERIFIED)

  await page.waitForLoadState('networkidle')
  expect(await overflowOf(page)).toBe(0)
  expect(errors).toEqual([])
})

test('/docs: 줄 전체가 누르는 대상이고 44px 이상이며, 누르면 문서로 간다', async ({ page }) => {
  await page.goto('/docs')
  const rows = page.getByRole('main').getByRole('listitem')
  const count = await rows.count()
  expect(count).toBe(docs.length)
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i)
    await row.scrollIntoViewIfNeeded()
    const hit = await row.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const corner = document.elementFromPoint(box.right - 6, box.bottom - 6)
      return { height: box.height, link: corner?.closest('a')?.getAttribute('href') ?? corner?.tagName }
    })
    expect(hit.height).toBeGreaterThanOrEqual(44)
    expect(hit.link).toBe(await row.getByRole('link').getAttribute('href'))
  }

  const row = rows.filter({ hasText: '공유 폴더의 파일이 갑자기 열리지 않을 때' })
  const box = await row.boundingBox()
  if (!box) throw new Error('줄을 찾지 못했다')
  // 제목 글자가 아니라 줄의 오른쪽 아래를 누른다.
  await row.click({ position: { x: box.width - 8, y: box.height - 8 } })
  await expect(page).toHaveURL(/\/docs\/ransomware$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('공유 폴더의 파일이 갑자기 열리지 않을 때')
})

test('목차 링크를 누르면 그 제목으로 가고, 제목이 붙어 있는 헤더에 가리지 않는다', async ({ page }) => {
  await page.goto('/docs/ransomware')
  const toc = await openToc(page)
  await expect(toc.getByRole('link')).toHaveCount(12)

  for (const name of ['1시간 안에', '쓰기 가능한 백업부터 보호하세요', '참고한 자료']) {
    const link = toc.getByRole('link', { name, exact: true })
    const id = decodeURIComponent((await link.getAttribute('href')) ?? '').slice(1)
    expect(id).not.toBe('')
    await link.click()
    expect(decodeURIComponent(new URL(page.url()).hash)).toBe(`#${id}`)

    const heading = page.getByRole('article').getByRole('heading', { name, exact: true })
    await expect(heading).toHaveAttribute('id', id)
    await expect(heading).toBeInViewport({ ratio: 1 })
    const tops = await heading.evaluate((element) => ({
      heading: element.getBoundingClientRect().top,
      header: document.querySelector('body > header')?.getBoundingClientRect().bottom ?? 0,
    }))
    expect(tops.heading).toBeGreaterThanOrEqual(tops.header)
  }
})

test('넓은 화면에서는 목차가 본문 옆에 붙어 따라오고 본문과 겹치지 않는다', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'pc', '옆 목차는 1024px 이상에서만 쓴다')
  await page.goto('/privacy')
  const toc = page.getByRole('navigation', { name: '목차' })
  await expect(toc.locator('summary')).toHaveCount(0)
  await expect(toc.getByRole('link')).toHaveCount(12)

  await page.evaluate(() => window.scrollTo(0, 2400))
  await expect(toc).toBeInViewport({ ratio: 1 })
  const boxes = await page.evaluate(() => {
    const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
    const tocBox = rect('nav[aria-label="목차"]:not(:has(details))')
    const body = rect('article h2')
    const text = document.querySelector('article h2')?.parentElement?.getBoundingClientRect()
    return { tocLeft: tocBox?.left, tocTop: tocBox?.top, bodyRight: text?.right, bodyWidth: text?.width, hasHeading: !!body }
  })
  expect(boxes.hasHeading).toBe(true)
  expect(boxes.tocLeft ?? 0).toBeGreaterThan((boxes.bodyRight ?? 0) + 24)
  // 본문 폭은 본문 폭 토큰(42rem)이다.
  expect(boxes.bodyWidth).toBe(672)
  // 붙어 있는 헤더 아래에 머문다.
  expect(boxes.tocTop ?? 0).toBeGreaterThanOrEqual(64)
})

test('좁은 화면에서는 목차가 본문 위에 접혀 있다', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', '접힌 목차는 1024px 미만에서만 쓴다')
  await page.goto('/privacy')
  const toc = page.getByRole('navigation', { name: '목차' })
  await expect(toc).toHaveCount(1)
  const summary = toc.locator('summary')
  await expect(summary).toContainText('목차')
  await expect(toc.getByRole('link').first()).toBeHidden()
  const order = await page.evaluate(() => {
    const top = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().top ?? -1
    return { title: top('h1'), toc: top('nav[aria-label="목차"] details'), body: top('article h2') }
  })
  expect(order.title).toBeLessThan(order.toc)
  expect(order.toc).toBeLessThan(order.body)
  expect((await summary.boundingBox())?.height).toBeGreaterThanOrEqual(44)
})

test('목차 링크와 아래 버튼은 44px 이상이다', async ({ page }) => {
  await page.goto('/docs/check-scope')
  const toc = await openToc(page)
  const targets = [...(await toc.getByRole('link').all()), ...(await page.getByRole('article').locator('footer a').all())]
  expect(targets.length).toBeGreaterThanOrEqual(10)
  for (const target of targets) {
    const box = await target.boundingBox()
    const name = await target.innerText()
    expect(box?.height, name).toBeGreaterThanOrEqual(44)
    expect(box?.width, name).toBeGreaterThanOrEqual(44)
  }
})

test('키보드로 목차와 본문 링크에 닿고 초점 표시가 보인다', async ({ page }) => {
  await page.goto('/docs/check-scope')
  // 접힌 목차는 키보드로 펼친다.
  const summary = page.getByRole('navigation', { name: '목차' }).locator('summary')
  const folded = (await summary.count()) > 0

  const reached = { toc: false, body: false }
  for (let i = 0; i < 60 && !(reached.toc && reached.body); i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    const where = await focused.evaluate((element) => ({
      summary: element.tagName === 'SUMMARY',
      toc: !!element.closest('nav[aria-label="목차"]') && element.tagName === 'A',
      body: !!element.closest('article') && !element.closest('nav, header, footer') && element.tagName === 'A',
      outlineStyle: getComputedStyle(element).outlineStyle,
      outlineWidth: Number.parseFloat(getComputedStyle(element).outlineWidth),
    }))
    if (where.summary && folded) {
      expect(where.outlineStyle).not.toBe('none')
      await page.keyboard.press('Enter')
      continue
    }
    if (where.toc || where.body) {
      await expect(focused).toBeInViewport()
      expect(where.outlineStyle).not.toBe('none')
      expect(where.outlineWidth).toBeGreaterThanOrEqual(2)
      if (where.toc) reached.toc = true
      if (where.body) reached.body = true
    }
  }
  expect(reached).toEqual({ toc: true, body: true })
})

test('약관과 처리방침: 버전, 시행일, 고친 날을 보이고 확정 전 초안임을 알린다', async ({ page }) => {
  for (const route of ['/terms', '/privacy']) {
    await page.goto(route)
    const header = page.getByRole('article').locator('header')
    await expect(header).toContainText('버전')
    await expect(header).toContainText('2026-12-07-draft.1')
    await expect(header).toContainText('시행일')
    await expect(header).toContainText('확정한 뒤 알립니다')
    await expect(header).toContainText('고친 날')
    await expect(header.locator('time')).toHaveText('2026년 12월 7일')
    await expect(header.getByRole('note')).toContainText('시행 전 문서입니다')
    // 확정 전이라는 안내는 한 번만 한다. 본문에 내부 사정을 적은 문장이 없다.
    await expect(page.getByRole('article')).not.toContainText(/초안입니다|통합 사이트용/)
    // 확인 전 자리 표시를 제목 칸에 그대로 내보이지 않는다.
    await expect(header).not.toContainText(UNVERIFIED)
    // 약관 화면에는 긴급 접수 바를 두지 않는다.
    await expect(page.getByRole('complementary', { name: '해킹 사고 긴급 접수' })).toHaveCount(0)
  }
})

test('가이드에는 긴급 접수 바가 있고, 묶인 서비스로 가는 버튼이 있다', async ({ page }) => {
  await page.goto('/docs/ransomware')
  await expect(page.getByRole('complementary', { name: '해킹 사고 긴급 접수' })).toBeVisible()
  const more = page.getByRole('article').locator('footer')
  await expect(more.getByRole('link', { name: '해킹대응 서비스 보기' })).toHaveAttribute('href', '/response')
  await expect(more.getByRole('link', { name: '문서 목록' })).toHaveAttribute('href', '/docs')
  await expect(page.getByRole('article').locator('header')).toContainText('가이드 · 해킹대응')
})

test('본문의 바깥 링크에는 rel이 붙고, 본문에 그림과 원시 HTML 요소가 없다', async ({ page }) => {
  await page.goto('/docs/check-scope')
  const article = page.getByRole('article')
  const external = article.locator('a[href^="https:"]')
  expect(await external.count()).toBeGreaterThanOrEqual(3)
  for (const link of await external.all()) {
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  }
  await expect(article.locator('a[href="/response"]').first()).not.toHaveAttribute('rel', /.+/)
  await expect(article.locator('img, script, iframe, style, [onclick]')).toHaveCount(0)
})

test('없는 문서는 404다', async ({ page }) => {
  for (const route of ['/docs/no-such-doc', '/docs/_sample', '/docs/__proto__']) {
    const response = await page.goto(route)
    expect(response?.status(), route).toBe(404)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('찾는 화면이 없습니다')
  }
})

test('/docs/terms와 /docs/privacy는 고정 주소로 넘어간다', async ({ page, request }) => {
  for (const [from, to] of [
    ['/docs/terms', '/terms'],
    ['/docs/privacy', '/privacy'],
  ]) {
    const direct = await request.get(from, { maxRedirects: 0 })
    expect(direct.status(), from).toBe(308)
    expect(new URL(direct.headers().location, 'http://x').pathname).toBe(to)

    const response = await page.goto(from)
    expect(response?.status()).toBe(200)
    expect(new URL(page.url()).pathname).toBe(to)
  }
})

test('인쇄: 밝은 바탕에 검은 글자, 헤더와 목차와 하단을 숨기고 바깥 링크의 주소를 적는다', async ({ page }) => {
  await page.goto('/terms')
  await page.emulateMedia({ media: 'print' })
  const print = await page.evaluate(() => {
    const style = (selector: string) => {
      const element = document.querySelector(selector)
      return element ? getComputedStyle(element) : null
    }
    const link = document.querySelector('article a[href^="https:"]')
    return {
      background: style('body')?.backgroundColor,
      color: style('article p')?.color,
      heading: style('article h2')?.color,
      header: style('body > header')?.display,
      footer: style('body > footer')?.display,
      toc: [...document.querySelectorAll('nav[aria-label="목차"]')].every((nav) => nav.getClientRects().length === 0),
      more: style('article > footer')?.display,
      linkAfter: link ? getComputedStyle(link, '::after').content : null,
    }
  })
  expect(print).toEqual({
    background: 'rgb(255, 255, 255)',
    color: 'rgb(0, 0, 0)',
    heading: 'rgb(0, 0, 0)',
    header: 'none',
    footer: 'none',
    toc: true,
    more: 'none',
    linkAfter: expect.stringContaining('https://www.law.go.kr/법령/'),
  })

  // 화면으로 돌아오면 어두운 바탕 그대로다.
  await page.emulateMedia({ media: 'screen' })
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(5, 5, 5)')
})

test('움직임을 줄인 설정에서도 같은 내용이 보이고, 문서 화면에는 움직이는 것이 없다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/docs/ransomware')
  await expect(page.getByRole('heading', { level: 2, name: '처음 15분' })).toBeVisible()
  const moving = await page.evaluate(
    () =>
      [...document.querySelectorAll('article *')].filter((element) => {
        const style = getComputedStyle(element)
        return style.animationName !== 'none' || Number.parseFloat(style.transitionDuration) > 0
      }).length,
  )
  // 아래 버튼의 색 바뀜(0.18초)은 설정에 따라 꺼진다.
  expect(moving).toBe(0)
})
