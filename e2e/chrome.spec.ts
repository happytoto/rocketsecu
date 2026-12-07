import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// 헤더, 긴급 접수 바, 하단의 문구는 콘텐츠 원본에서 온다. 여기서도 원본을 읽어 화면과 맞춰 본다.
const seed = (file: string) => JSON.parse(readFileSync(path.resolve('content/seed', file), 'utf8'))
const site = seed('site/main.json')
/** 메뉴 순서: services 문서의 order */
const SERVICE_DOCS: { id: string; name: string; order: number }[] = readdirSync(path.resolve('content/seed/services'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => seed(`services/${file}`))
  .sort((a, b) => a.order - b.order)
const SERVICES = SERVICE_DOCS.map((service) => service.name)
const BAR = site.emergencyBar.label as string
const NAV = site.nav.label as string
const APPLY = site.nav.cta.label as string

test('공통 틀: 긴급 접수 바, 헤더, 하단이 첫 화면에 있다', async ({ page }) => {
  await page.goto('/')

  expect(SERVICES).toEqual(['보안인증컨설팅', '해킹대응', '취약점점검', '기술인력'])

  const bar = page.getByRole('complementary', { name: BAR })
  await expect(bar).toBeVisible()
  await expect(bar).toContainText(site.emergencyBar.title)
  await expect(bar).toContainText(site.emergencyBar.text)
  await expect(bar.getByRole('link', { name: site.emergencyBar.cta.label })).toHaveAttribute('href', site.emergencyBar.cta.href)

  const nav = page.getByRole('banner').getByRole('navigation', { name: NAV })
  await expect(nav.getByRole('link')).toHaveText(SERVICES)
  expect(await nav.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(
    SERVICE_DOCS.map((service) => `/${service.id}`),
  )
  await expect(page.getByRole('banner').getByRole('link', { name: APPLY })).toHaveAttribute('href', site.nav.cta.href)

  // 하단: 서비스 묶음은 메뉴와 같은 목록이고, 나머지 묶음은 콘텐츠 그대로다(문서 목록으로 가는 링크 포함).
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('navigation', { name: `하단 ${NAV}` }).getByRole('link')).toHaveText(SERVICES)
  for (const group of site.footer.groups as { title: string; links: { label: string; href: string }[] }[]) {
    const links = footer.getByRole('navigation', { name: `하단 ${group.title}` }).getByRole('link')
    await expect(links).toHaveText(group.links.map((link) => link.label))
    expect(await links.evaluateAll((list) => list.map((link) => link.getAttribute('href')))).toEqual(group.links.map((link) => link.href))
  }
  await expect(footer.getByRole('link', { name: '문서', exact: true })).toHaveAttribute('href', '/docs')
  await expect(footer.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', '/privacy')
  await expect(footer).toContainText(site.footer.copyright)

  // 사업자 정보는 확인된 칸만 보인다. 확인된 칸이 하나도 없으면 묶음이 통째로 없다. "확인 필요"는 화면에 나오지 않는다.
  const confirmed = Object.values(site.business as Record<string, string>).filter((value) => value !== '확인 필요')
  await expect(footer.getByRole('heading', { name: '사업자 정보' })).toHaveCount(confirmed.length > 0 ? 1 : 0)
  await expect(footer.locator('dl')).toHaveCount(confirmed.length > 0 ? 1 : 0)
  await expect(footer.locator('dd')).toHaveText(confirmed)
  await expect(footer.getByText('확인 필요')).toHaveCount(0)

  // 긴급 접수 바, 헤더, 하단의 왼쪽 끝이 같은 선에 있다.
  const lefts = await Promise.all(
    [bar.locator('p'), page.getByRole('banner').getByRole('link', { name: site.brand.name }), footer.getByText(site.brand.name, { exact: true })].map(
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
  expect(order).toEqual(['본문으로 건너뛰기', site.emergencyBar.cta.label, site.brand.name, ...SERVICES, APPLY])
})

test('스크롤해도 서비스 메뉴와 신청이 화면 위에 붙어 있다', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const nav = page.getByRole('banner').getByRole('navigation', { name: NAV })
  await expect(nav).toBeInViewport()
  await expect(page.getByRole('banner').getByRole('link', { name: APPLY })).toBeInViewport()
  const top = await nav.evaluate((element) => element.getBoundingClientRect().top)
  expect(top).toBeGreaterThanOrEqual(0)
  expect(top).toBeLessThanOrEqual(12)
  // 긴급 접수 바는 붙지 않고 스크롤과 함께 올라간다.
  await expect(page.getByRole('complementary', { name: BAR })).not.toBeInViewport()
})

test('붙어 있는 헤더는 불투명해서, 밑으로 지나가는 본문이 메뉴 글자 뒤로 비치지 않는다', async ({ page }) => {
  // 긴 본문(양식의 밝은 글자)이 헤더 밑을 지나가는 자리까지 내린다.
  await page.goto('/response')
  await page.locator('#apply form').evaluate((form) => window.scrollTo(0, form.getBoundingClientRect().top + window.scrollY + 200))
  const header = page.getByRole('banner')
  const state = await header.evaluate((element) => {
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    // 헤더가 화면에 보이는 부분의 가운데와 양 끝에서 맨 위에 있는 것이 헤더인지 본다
    const y = (Math.max(rect.top, 0) + rect.bottom) / 2
    const onTop = [8, rect.width / 2, rect.width - 8].every((x) => {
      const hit = document.elementFromPoint(x, y)
      return Boolean(hit && element.contains(hit))
    })
    return {
      background: style.backgroundColor,
      backdrop: style.backdropFilter || 'none',
      opacity: style.opacity,
      bottom: rect.bottom,
      onTop,
      page: getComputedStyle(document.body).backgroundColor,
    }
  })
  expect(state.bottom).toBeGreaterThan(40)
  expect(state.onTop).toBe(true)
  // 반투명 바탕 + 뒤 흐림이 아니다(흐림이 빠지는 환경에서 본문이 비쳤다). 화면 바탕과 같은 불투명한 색이다.
  expect(state.background).toBe('rgb(5, 5, 5)')
  expect(state.background).toBe(state.page)
  expect(state.backdrop).toBe('none')
  expect(state.opacity).toBe('1')
})

/** 메뉴 줄의 넘침 표시와 지금 메뉴의 자리를 읽는다. */
const menuState = (page: Page) =>
  page.evaluate(() => {
    const nav = document.querySelector<HTMLElement>('header nav')!
    const box = nav.getBoundingClientRect()
    const current = nav.querySelector('[aria-current="page"]')?.getBoundingClientRect()
    const style = getComputedStyle(nav)
    const mask = style.maskImage && style.maskImage !== 'none' ? style.maskImage : style.webkitMaskImage
    return {
      start: nav.dataset.moreStart,
      end: nav.dataset.moreEnd,
      masked: Boolean(mask && mask !== 'none'),
      overflows: nav.scrollWidth > nav.clientWidth,
      scrollLeft: nav.scrollLeft,
      // 지금 메뉴가 메뉴 줄 안에 온전히 들어와 있다(1px은 반올림).
      currentInside: current ? current.left >= box.left - 1 && current.right <= box.right + 1 : null,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })

/** 서비스 문서가 넷 더 생긴 것처럼 메뉴 항목을 붙인다. where가 start면 앞에, end면 뒤에 붙인다. */
const addMenuItems = (page: Page, where: 'start' | 'end') =>
  page.evaluate((side) => {
    const list = document.querySelector('header nav ul')!
    for (const name of ['모의훈련', '보안교육센터', '클라우드진단', '개인정보컨설팅']) {
      const item = list.lastElementChild!.cloneNode(true) as HTMLElement
      const link = item.querySelector('a')!
      link.textContent = name
      link.removeAttribute('aria-current')
      if (side === 'start') list.prepend(item)
      else list.append(item)
    }
  }, where)

test('메뉴가 한 줄에 다 들어가면 끝을 흐리지 않는다', async ({ page }) => {
  await page.goto('/cert')
  await expect(page.locator('header nav')).toHaveAttribute('data-more-end', 'false')
  const state = await menuState(page)
  expect(state).toMatchObject({ start: 'false', end: 'false', masked: false, overflows: false, currentInside: true })
})

test('메뉴가 넘치면 가려진 쪽 끝을 흐려 더 있음을 알리고, 밀면 흐린 쪽이 바뀐다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/cert')
  const nav = page.locator('header nav')
  await expect(nav).toHaveAttribute('data-more-end', 'false')
  await addMenuItems(page, 'end')

  // 처음 자리: 뒤쪽에 가려진 메뉴가 있다. 지금 메뉴(첫 항목)는 그대로 보인다.
  await expect(nav).toHaveAttribute('data-more-end', 'true')
  let state = await menuState(page)
  expect(state).toMatchObject({ start: 'false', end: 'true', masked: true, overflows: true, currentInside: true, page: 0 })
  expect(state.scrollLeft).toBe(0)

  // 가운데로 밀면 양쪽이 흐리다.
  await nav.evaluate((element) => element.scrollTo({ left: 60, behavior: 'instant' }))
  await expect(nav).toHaveAttribute('data-more-start', 'true')
  state = await menuState(page)
  expect(state).toMatchObject({ start: 'true', end: 'true', masked: true })

  // 끝까지 밀면 앞쪽만 흐리다.
  await nav.evaluate((element) => element.scrollTo({ left: element.scrollWidth, behavior: 'instant' }))
  await expect(nav).toHaveAttribute('data-more-end', 'false')
  state = await menuState(page)
  expect(state).toMatchObject({ start: 'true', end: 'false', masked: true, page: 0 })
})

test('메뉴가 넘쳐 지금 보는 서비스의 메뉴가 가려지면 보이는 자리로 옮긴다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/talent')
  const nav = page.locator('header nav')
  await expect(nav).toHaveAttribute('data-more-end', 'false')
  // 앞에 넷이 붙으면 지금 메뉴(끝 항목)는 메뉴 줄 밖으로 밀린다.
  await addMenuItems(page, 'start')
  await expect(nav).toHaveAttribute('data-more-start', 'true')
  await expect.poll(async () => (await menuState(page)).currentInside).toBe(true)
  const state = await menuState(page)
  expect(state.scrollLeft).toBeGreaterThan(0)
  expect(state.masked).toBe(true)
  // 메뉴 줄만 움직였다. 화면은 맨 위 그대로고 옆으로 넘치지 않는다.
  expect(state.page).toBe(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

for (const reduced of [false, true]) {
  test(`아주 좁은 화면(280px)에서 메뉴로 화면을 옮기면 새 화면의 메뉴가 보이는 자리에 온다${reduced ? ' (움직임 줄이기)' : ''}`, async ({ page }) => {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 280, height: 700 })
    await page.goto('/cert')
    const nav = page.locator('header nav')
    // 280px에서는 메뉴 넷도 한 줄에 다 들어가지 않는다.
    await expect(nav).toHaveAttribute('data-more-end', 'true')
    expect(await menuState(page)).toMatchObject({ start: 'false', overflows: true, currentInside: true })

    // 가려진 끝 메뉴를 키보드로 연다.
    const last = nav.getByRole('link').last()
    const href = await last.getAttribute('href')
    await last.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`${href}$`))
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', href!)
    await expect.poll(async () => (await menuState(page)).currentInside).toBe(true)
    await expect(nav).toHaveAttribute('data-more-start', 'true')
    expect((await menuState(page)).page).toBe(0)

    // 첫 메뉴로 돌아가면 메뉴 줄도 처음 자리로 돌아온다.
    await nav.getByRole('link').first().focus()
    await page.keyboard.press('Enter')
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', '/cert')
    await expect.poll(async () => (await menuState(page)).currentInside).toBe(true)
    await expect(nav).toHaveAttribute('data-more-end', 'true')
  })
}

test('메뉴가 늘어 한 줄에 안 들어가도 화면은 넘치지 않고 신청 버튼이 제자리에 있다', async ({ page }) => {
  await page.goto('/cert')
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 })
    // 서비스 문서가 넷 더 생긴 것처럼 메뉴 항목을 붙인다(메뉴는 services 문서 수만큼 그려진다).
    const sizes = await page.evaluate(() => {
      const list = document.querySelector('header nav ul')!
      for (const name of ['모의훈련', '보안교육센터', '클라우드진단', '개인정보컨설팅']) {
        if ([...list.querySelectorAll('a')].some((link) => link.textContent === name)) continue
        const item = list.lastElementChild!.cloneNode(true) as HTMLElement
        const link = item.querySelector('a')!
        link.textContent = name
        link.removeAttribute('aria-current')
        list.append(item)
      }
      const root = document.documentElement
      const nav = document.querySelector('header nav')!
      const apply = document.querySelector('header nav + a')!.getBoundingClientRect()
      const last = list.lastElementChild!.getBoundingClientRect()
      return {
        page: root.scrollWidth - root.clientWidth,
        scrolls: nav.scrollWidth > nav.clientWidth,
        applyInside: apply.left >= 0 && apply.right <= root.clientWidth,
        navRight: nav.getBoundingClientRect().right,
        applyLeft: apply.left,
        lastRight: last.right,
      }
    })
    expect(sizes.page, `${width}px 화면 넘침`).toBe(0)
    expect(sizes.applyInside, `${width}px 신청 버튼`).toBe(true)
    // 메뉴 줄은 신청 버튼 앞에서 끝나고, 넘치는 항목은 메뉴 줄 안에서 옆으로 밀어 본다.
    expect(sizes.navRight, `${width}px 메뉴 줄 끝`).toBeLessThanOrEqual(sizes.applyLeft + 6)
    expect(sizes.scrolls, `${width}px 메뉴 줄 스크롤`).toBe(true)
    // 마지막 항목까지 밀면 다 보인다.
    await page.locator('header nav').evaluate((nav) => nav.scrollTo({ left: nav.scrollWidth, behavior: 'instant' }))
    await expect(page.locator('header nav li').last()).toBeInViewport({ ratio: 0.99 })
  }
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
  await expect(page.getByRole('banner').getByRole('link', { name: SERVICES.at(-1)! })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('banner').getByRole('link', { name: APPLY })).toBeInViewport({ ratio: 1 })
})

test('부품 견본은 운영 빌드에서 404이고, 공개 화면이 아니라 긴급 접수 바가 없다', async ({ page }) => {
  const response = await page.goto('/dev/ui')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: '부품 견본' })).toHaveCount(0)
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(page.getByRole('complementary', { name: BAR })).toHaveCount(0)
})

test('없는 주소는 공통 틀과 같은 어두운 화면으로 알리고 첫 화면으로 보낸다', async ({ page }) => {
  // 기기가 밝은 테마여도 바탕이 바뀌지 않는다.
  await page.emulateMedia({ colorScheme: 'light' })
  const response = await page.goto('/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('찾는 화면이 없습니다')
  await expect(page.getByRole('main').getByRole('link', { name: '첫 화면으로 가기' })).toHaveAttribute('href', '/')
  // 없는 주소에서도 헤더와 하단은 콘텐츠에서 온 같은 메뉴다. 지금 위치 표시는 없다.
  const nav = page.getByRole('banner').getByRole('navigation', { name: NAV })
  await expect(nav.getByRole('link')).toHaveText(SERVICES)
  await expect(nav.locator('[aria-current]')).toHaveCount(0)
  await expect(page.getByRole('banner').getByRole('link', { name: APPLY })).toHaveAttribute('href', site.nav.cta.href)
  await expect(page.getByRole('contentinfo')).toBeVisible()
  await expect(page.getByRole('contentinfo').getByRole('link', { name: '문서', exact: true })).toHaveAttribute('href', '/docs')
  const colors = await page.evaluate(() => {
    const style = getComputedStyle(document.body)
    return { background: style.backgroundColor, color: style.color }
  })
  expect(colors).toEqual({ background: 'rgb(5, 5, 5)', color: 'rgb(236, 238, 246)' })
})

test('문서 화면도 같은 헤더와 하단을 쓰고, 지금 보는 서비스에만 표시가 붙는다', async ({ page }) => {
  await page.goto('/docs')
  const nav = page.getByRole('banner').getByRole('navigation', { name: NAV })
  await expect(nav.getByRole('link')).toHaveText(SERVICES)
  await expect(nav.locator('[aria-current]')).toHaveCount(0)
  await expect(page.getByRole('banner').getByRole('link', { name: APPLY })).toHaveAttribute('href', site.nav.cta.href)
  // 문서도 공개 화면이라 긴급 접수 바가 있다.
  await expect(page.getByRole('complementary', { name: BAR })).toBeVisible()

  // 하단의 문서 링크로 문서 목록에, 하단의 서비스 링크로 서비스 화면에 간다.
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: '문서', exact: true })).toHaveAttribute('href', '/docs')
  const first = SERVICE_DOCS[0]
  await footer.getByRole('link', { name: first.name }).click()
  await expect(page).toHaveURL(new RegExp(`/${first.id}$`))
  const current = page.getByRole('banner').getByRole('navigation', { name: NAV }).locator('[aria-current="page"]')
  await expect(current).toHaveCount(1)
  await expect(current).toHaveText(first.name)
  await expect(page.getByRole('banner').getByRole('link', { name: APPLY })).toHaveAttribute('href', `/${first.id}#apply`)
  await expect(page.getByRole('complementary', { name: BAR })).toBeVisible()
})

test('링크를 미리 받아도 콘솔 오류와 실패한 요청이 없다', async ({ page }) => {
  // 링크의 미리 받기를 끄지 않는다. 화면에 보이는 링크가 가리키는 주소가 모두 있어야 한다.
  const errors: string[] = []
  const failed: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${new URL(response.url()).pathname}`)
  })
  for (const route of ['/', '/cert', '/docs']) {
    await page.goto(route)
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await page.waitForLoadState('networkidle')
  }
  expect(failed).toEqual([])
  expect(errors).toEqual([])
})
