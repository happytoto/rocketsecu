import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const SERVICES = [
  { id: 'cert', name: '보안인증컨설팅', sections: 5 },
  { id: 'response', name: '해킹대응', sections: 6 },
  { id: 'check', name: '취약점점검', sections: 5 },
  { id: 'talent', name: '기술인력', sections: 6 },
] as const

const PREVIEW_NOTICE = '미리보기에서는 접수되지 않습니다'

function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

const overflowOf = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })

/** 화면에 그려진 뒤에는 클라이언트 코드가 붙어 있어야 제출을 가로챈다. */
async function open(page: Page, path: string) {
  const response = await page.goto(path)
  await page.waitForLoadState('networkidle')
  return response
}

const formOf = (page: Page, kind: string) => page.locator(`[data-form-kind="${kind}"]`)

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

for (const service of SERVICES) {
  test(`/${service.id}: 열리고 콘솔 오류와 가로 넘침이 없고, 칸이 정해진 순서로 있다`, async ({ page }) => {
    const errors = watchErrors(page)
    const response = await open(page, `/${service.id}`)
    expect(response?.status()).toBe(200)
    await expect(page).toHaveTitle(new RegExp(`${service.name}.* \\| 로켓시큐$`))

    // h1은 하나, 칸 제목은 h2, 본문 영역은 하나.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.getByRole('main')).toHaveCount(1)
    await expect(page.getByRole('main')).toHaveAttribute('data-service', service.id)
    const sections = await page
      .locator('main > section')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-labelledby')))
    const order = ['service-title', 'situations-title', 'process-title', 'offer-title', 'apply-title', 'extra-title']
    expect(sections).toEqual(order.slice(0, service.sections))
    for (const id of sections.slice(1)) {
      expect(await page.locator(`#${id}`).evaluate((node) => node.tagName)).toBe('H2')
    }

    // 화면 끝까지 내려가며 늦게 붙는 것까지 본다.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForLoadState('networkidle')
    expect(await overflowOf(page)).toBeLessThanOrEqual(0)
    await expect(page.getByText('확인 필요')).toHaveCount(await page.getByRole('contentinfo').getByText('확인 필요').count())
    expect(errors).toEqual([])
  })

  for (const width of [360, 320]) {
    test(`/${service.id}: 폭 ${width}px에서도 가로로 넘치지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await open(page, `/${service.id}`)
      expect(await overflowOf(page)).toBeLessThanOrEqual(0)
      // 화면 밖으로 나간 요소가 없다(넘침을 숨겨서 가린 것까지 본다).
      const outside = await page.locator('main *').evaluateAll((nodes, limit) => {
        const found: string[] = []
        for (const node of nodes) {
          const style = getComputedStyle(node)
          if (style.display === 'none' || style.visibility === 'hidden') continue
          if (node.closest('[hidden], picture, figure')) continue
          const box = node.getBoundingClientRect()
          if (box.width === 0 || box.height === 0) continue
          if (box.right > limit + 0.5 || box.left < -0.5) {
            found.push(`${node.tagName}.${String(node.className).slice(0, 40)} ${Math.round(box.left)}~${Math.round(box.right)}`)
          }
        }
        return found
      }, width)
      expect(outside).toEqual([])
    })
  }

  test(`/${service.id}: 맨 위 그림은 이 서비스의 로켓 모듈이고 이름표가 글자로 얹힌다`, async ({ page }, testInfo) => {
    await open(page, `/${service.id}`)
    const figure = page.locator('main figure[data-module]')
    await expect(figure).toHaveAttribute('data-module', /^(nose|shellLeft|shellRight|engine)$/)
    const image = figure.locator('img')
    await expect(image).toBeVisible()
    const shown = await image.evaluate(async (node: HTMLImageElement) => {
      await node.decode().catch(() => undefined)
      return { src: new URL(node.currentSrc).pathname, width: node.naturalWidth }
    })
    expect(shown.width).toBeGreaterThan(0)
    // PC는 PC 마지막 프레임, 휴대폰은 휴대폰 마지막 프레임.
    expect(shown.src).toBe(testInfo.project.name === 'mobile' ? '/rocket/mobile/0061.webp' : '/rocket/pc/0121.webp')
    const labels = figure.locator('ul > li')
    await expect(labels).toHaveCount(4)
    for (const label of await labels.all()) await expect(label).toBeVisible()
  })

  test(`/${service.id}: 헤더의 신청과 맨 위 버튼이 이 화면의 신청 칸으로 간다`, async ({ page }) => {
    await open(page, `/${service.id}`)
    const header = page.getByRole('banner')
    const apply = header.getByRole('link', { name: '신청', exact: true })
    await expect(apply).toHaveAttribute('href', `/${service.id}#apply`)
    await expect(header.getByRole('link', { name: service.name })).toHaveAttribute('aria-current', 'page')

    const cta = page.locator('main > section').first().getByRole('link')
    await expect(cta).toHaveAttribute('href', '#apply')

    await apply.click()
    await expect(page).toHaveURL(new RegExp(`/${service.id}#apply$`))
    const title = page.locator('#apply-title')
    await expect(title).toBeInViewport()
    // 붙어 있는 헤더에 제목이 가려지지 않는다.
    const headerBottom = await header.evaluate((node) => node.getBoundingClientRect().bottom)
    await expect.poll(async () => (await title.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(headerBottom)
  })

  test(`/${service.id}: 누르는 대상은 44px 이상이고 입력 글자는 16px 이상이다`, async ({ page }) => {
    await open(page, `/${service.id}`)
    // 양식이 둘이면 하나를 골라 양식 안의 대상까지 본다.
    const picker = page.locator('#apply').getByRole('radio').first()
    if (service.id === 'talent') await picker.check()

    const small = await page.locator('main a, main button, main label:has(input), main input:not([type=radio]):not([type=checkbox]), main textarea').evaluateAll((nodes) => {
      const found: string[] = []
      for (const node of nodes) {
        if (node.closest('[hidden]')) continue
        const box = node.getBoundingClientRect()
        if (box.width === 0 && box.height === 0) continue
        if (box.height < 44 || box.width < 44) {
          found.push(`${node.tagName} "${(node.textContent ?? '').trim().slice(0, 20)}" ${Math.round(box.width)}x${Math.round(box.height)}`)
        }
      }
      return found
    })
    expect(small).toEqual([])

    const fonts = await page.locator('main input:not([type=radio]):not([type=checkbox]), main textarea').evaluateAll((nodes) =>
      nodes.map((node) => Number.parseFloat(getComputedStyle(node).fontSize)),
    )
    expect(fonts.length).toBeGreaterThanOrEqual(2)
    expect(Math.min(...fonts)).toBeGreaterThanOrEqual(16)
  })
}

test('네 화면의 맨 위 그림은 서로 다른 모듈이다', async ({ page }) => {
  const seen: string[] = []
  for (const service of SERVICES) {
    await page.goto(`/${service.id}`)
    const image = page.locator('main figure[data-module] img')
    const part = await page.locator('main figure[data-module]').getAttribute('data-module')
    const crop = await image.evaluate((node) => {
      const style = getComputedStyle(node)
      return `${style.left} ${style.top} ${style.width}`
    })
    seen.push(`${part} ${crop}`)
  }
  expect(new Set(seen.map((item) => item.split(' ')[0])).size, seen.join(' | ')).toBe(4)
  expect(new Set(seen.map((item) => item.slice(item.indexOf(' ') + 1))).size, seen.join(' | ')).toBe(4)
})

test('없는 서비스 주소는 404다', async ({ page, request }) => {
  for (const path of ['/nope', '/cert2', '/services', '/CERT']) {
    expect((await request.get(path)).status(), path).toBe(404)
  }
  const response = await page.goto('/nope')
  expect(response?.status()).toBe(404)
  await expect(page.locator('main[data-service]')).toHaveCount(0)
})

test('서비스 틀이 다른 주소를 가리지 않는다', async ({ request }) => {
  expect((await request.get('/')).status()).toBe(200)
  // 견본 화면은 운영 빌드에서 그대로 404다.
  expect((await request.get('/dev/ui')).status()).toBe(404)
})

async function focusedName(page: Page) {
  return page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.name ?? '')
}

async function expectFieldError(field: Locator) {
  await expect(field).toBeFocused()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  const describedBy = (await field.getAttribute('aria-describedby')) ?? ''
  const ids = describedBy.split(' ').filter(Boolean)
  expect(ids.length).toBeGreaterThanOrEqual(1)
  const page = field.page()
  const message = page.locator(`[id="${ids[ids.length - 1]}"]`)
  await expect(message).toBeVisible()
  expect(((await message.textContent()) ?? '').trim().length).toBeGreaterThan(3)
}

test('빈 양식을 내면 첫 오류 칸으로 초점이 가고 칸마다 오류를 알린다', async ({ page }) => {
  await open(page, '/cert')
  const root = formOf(page, 'inquiry')
  await root.getByRole('button', { name: '상담 신청' }).click()

  const company = root.getByLabel('회사명')
  await expectFieldError(company)
  await expect(company).toBeInViewport()
  // 꼭 넣어야 하는 칸과 동의에 오류가 붙고, 선택 칸에는 붙지 않는다.
  for (const label of ['담당자 이름', '연락처', '문의 내용']) {
    await expect(root.getByLabel(label, { exact: false }).first()).toHaveAttribute('aria-invalid', 'true')
  }
  await expect(root.getByRole('radiogroup', { name: '관심 서비스' })).toHaveAttribute('aria-invalid', 'true')
  await expect(root.locator('input[name="consent"]')).toHaveAttribute('aria-invalid', 'true')
  await expect(root.locator('input[name="domain"]')).not.toHaveAttribute('aria-invalid', 'true')
  await expect(root.getByRole('status')).toHaveCount(0)

  // 고치면 그 칸의 오류만 사라진다.
  await company.fill('로켓시큐 시험')
  await expect(company).not.toHaveAttribute('aria-invalid', 'true')
  await expect(root.getByLabel('담당자 이름')).toHaveAttribute('aria-invalid', 'true')

  // 다시 내면 다음 오류 칸으로 간다.
  await root.getByRole('button', { name: '상담 신청' }).click()
  await expectFieldError(root.getByLabel('담당자 이름'))
})

test('형식이 틀린 값은 그 칸에서 알려 준다', async ({ page }) => {
  await open(page, '/talent')
  await page.locator('#apply').getByRole('radio', { name: /전문가 등록/ }).check()
  const root = formOf(page, 'expert')
  await root.getByLabel('성명').fill('홍길동')
  await root.getByLabel('휴대전화번호').fill('12')
  await root.getByLabel('이메일').fill('hong@example')
  await root.getByRole('button', { name: '등록 신청' }).click()
  await expectFieldError(root.getByLabel('휴대전화번호'))
  await expect(root.getByLabel('이메일')).toHaveAttribute('aria-invalid', 'true')
  await expect(root.getByLabel('성명')).not.toHaveAttribute('aria-invalid', 'true')
})

test('올바르게 채워 내면 미리보기 안내가 뜨고 밖으로 나가는 요청이 없다', async ({ page }) => {
  const errors = watchErrors(page)
  await open(page, '/response')
  const root = formOf(page, 'emergency')
  await root.getByLabel('담당자 휴대전화').fill('010-1234-5678')
  await root.getByRole('radio', { name: '계정·메일 탈취' }).check()
  await root.getByLabel(/회사망 밖에서 쓰는/).fill('safe@example.com')
  await root.getByRole('checkbox', { name: '위 내용을 확인했고 동의합니다' }).check()

  // 화면이 잠잠해진 뒤부터 나가는 요청을 전부 적는다.
  await page.waitForLoadState('networkidle')
  const requests = watchRequests(page)

  await root.getByRole('button', { name: '긴급 접수' }).click()
  const result = root.getByRole('status')
  await expect(result).toBeVisible()
  await expect(result).toContainText(PREVIEW_NOTICE)
  await expect(result).toHaveAttribute('data-form-result', 'preview')
  await expect(result).toBeFocused()
  await expect(result).toBeInViewport()
  await expect(root.locator('[aria-invalid="true"]')).toHaveCount(0)

  await page.waitForLoadState('networkidle')
  expect(requests.sent()).toEqual([])
  for (const value of ['010-1234-5678', 'safe@example.com']) expect(requests.carries(value), value).toBe(false)
  // 주소가 바뀌지 않았다(양식이 페이지를 떠나며 값을 주소에 싣지 않았다).
  expect(new URL(page.url()).search).toBe('')
  expect(errors).toEqual([])
})

test('문의 양식도 올바르게 채우면 안내가 뜬다(체크 여럿, 긴 글)', async ({ page }) => {
  await open(page, '/talent')
  await page.locator('#apply').getByRole('radio', { name: /기업 인력 요청/ }).check()
  const root = formOf(page, 'staffing')
  await root.getByLabel('회사명').fill('로켓시큐 시험')
  await root.getByLabel('담당자 이름').fill('홍길동')
  await root.getByLabel('연락처').fill('hong@example.com')
  await root.getByRole('checkbox', { name: '클라우드·인프라' }).check()
  await root.getByRole('checkbox', { name: '보안·QA' }).check()
  await root.getByRole('radio', { name: '원격', exact: true }).check()
  await root.getByLabel('요청 내용').fill('쿠버네티스 운영 인력 두 명을 석 달 동안 요청합니다.')
  await root.getByRole('checkbox', { name: '위 내용을 확인했고 동의합니다' }).check()

  await page.waitForLoadState('networkidle')
  const requests = watchRequests(page)
  await root.getByRole('button', { name: '인력 요청' }).click()
  await expect(root.getByRole('status')).toContainText(PREVIEW_NOTICE)
  expect(requests.sent()).toEqual([])
  for (const value of ['홍길동', 'hong@example.com', '쿠버네티스']) expect(requests.carries(value), value).toBe(false)
})

test('기술인력: 양식 둘 가운데 하나를 라디오로 고르고, 오가도 적은 내용이 남는다', async ({ page }) => {
  await open(page, '/talent')
  const apply = page.locator('#apply')
  const picker = apply.getByRole('radiogroup').first()
  // 묶음의 이름은 신청 칸의 제목이다.
  await expect(picker).toHaveAccessibleName(((await page.locator('#apply-title').textContent()) ?? '').trim())
  const radios = picker.getByRole('radio')
  await expect(radios).toHaveCount(2)
  await expect(apply.getByRole('tab')).toHaveCount(0)

  // 처음에는 아무것도 고르지 않았고 양식도 보이지 않는다.
  const staffing = formOf(page, 'staffing')
  const expert = formOf(page, 'expert')
  await expect(radios.nth(0)).not.toBeChecked()
  await expect(radios.nth(1)).not.toBeChecked()
  await expect(staffing).toBeHidden()
  await expect(expert).toBeHidden()

  await picker.getByRole('radio', { name: /기업 인력 요청/ }).check()
  await expect(staffing).toBeVisible()
  await expect(expert).toBeHidden()
  await staffing.getByLabel('회사명').fill('로켓시큐 시험')

  // 키보드 화살표로 옆의 양식으로 간다.
  await picker.getByRole('radio', { name: /기업 인력 요청/ }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(picker.getByRole('radio', { name: /전문가 등록/ })).toBeChecked()
  await expect(expert).toBeVisible()
  await expect(staffing).toBeHidden()
  await expect(expert.getByLabel('심사원 자격번호')).toBeVisible()
  await expect(expert.getByRole('button', { name: '등록 신청' })).toBeVisible()

  await picker.getByRole('radio', { name: /기업 인력 요청/ }).check()
  await expect(staffing.getByLabel('회사명')).toHaveValue('로켓시큐 시험')
})

test('양식 안의 키보드 순서가 화면 순서와 같다', async ({ page }) => {
  await open(page, '/check')
  const root = formOf(page, 'inquiry')
  await root.getByLabel('회사명').focus()
  const order = [await focusedName(page)]
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Tab')
    const tag = await page.evaluate(() => document.activeElement?.tagName ?? '')
    if (tag === 'A') {
      order.push('privacy')
      continue
    }
    if (tag === 'BUTTON') {
      order.push('submit')
      break
    }
    order.push(await focusedName(page))
  }
  // 라디오 묶음은 Tab 한 번에 지나간다.
  expect(order).toEqual(['company', 'name', 'contact', 'domain', 'topic', 'message', 'privacy', 'consent', 'submit'])
  await expect(root.getByRole('link', { name: '개인정보처리방침 보기' })).toHaveAttribute('href', '/privacy')
})

test('긴급 접수 색은 해킹대응의 신청 버튼과 제출 버튼에만 쓴다', async ({ page }) => {
  const alertOf = (target: Page) =>
    target.evaluate(() => {
      const probe = document.createElement('i')
      probe.style.color = 'var(--alert)'
      document.body.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      const inMain = [...document.querySelectorAll('main *')].filter((node) => {
        const style = getComputedStyle(node)
        return [style.backgroundColor, style.color, style.borderTopColor].includes(color)
      })
      return inMain.map((node) => `${node.tagName}:${(node.textContent ?? '').trim().slice(0, 12)}`)
    })

  await open(page, '/response')
  const used = await alertOf(page)
  expect(used.filter((item) => item.startsWith('A:') || item.startsWith('BUTTON:'))).toHaveLength(2)
  expect(used.some((item) => item.startsWith('P:긴급 접수'))).toBe(true)

  for (const id of ['cert', 'check', 'talent']) {
    await open(page, `/${id}`)
    expect(await alertOf(page), id).toEqual([])
  }
})

test.describe('신고 기한 계산기', () => {
  // 보는 사람의 기기가 한국 시각이 아니어도 한국 시각으로 계산한다.
  test.use({ timezoneId: 'America/Los_Angeles' })

  test('안 일시를 넣으면 24시간, 72시간 기한을 한국 시각으로 보여준다', async ({ page }) => {
    const errors = watchErrors(page)
    await open(page, '/response')
    const incident = page.locator('[data-rule="incident"]')
    const privacy = page.locator('[data-rule="privacy"]')
    await expect(page.locator('[data-rule]')).toHaveCount(2)

    // 넣기 전에는 기한 시각이 없다.
    await expect(incident.locator('[data-due] time')).toHaveCount(0)

    await incident.getByLabel(/침해사고 발생을 안 일시/).fill('2026-12-07T09:30')
    const incidentDue = incident.locator('[data-due] time')
    await expect(incidentDue).toHaveText('2026년 12월 8일 (화) 09:30')
    await expect(incidentDue).toHaveAttribute('datetime', '2026-12-08T09:30+09:00')
    await expect(incident.locator('[data-due]')).toContainText('한국 시각')
    await expect(incident.locator('[data-due]')).toContainText(/남은 시간|기한이 지났습니다/)

    // 한 칸에 넣어도 다른 칸은 그대로다.
    await expect(privacy.locator('[data-due] time')).toHaveCount(0)
    await privacy.getByLabel(/개인정보 유출 등을 안 일시/).fill('2026-12-07T09:30')
    await expect(privacy.locator('[data-due] time')).toHaveText('2026년 12월 10일 (목) 09:30')

    // 달과 해를 넘는 계산.
    await incident.getByLabel(/침해사고 발생을 안 일시/).fill('2026-12-31T23:10')
    await expect(incidentDue).toHaveText('2027년 1월 1일 (금) 23:10')

    // 오래전 일시는 기한이 지났다고 알린다.
    await privacy.getByLabel(/개인정보 유출 등을 안 일시/).fill('2020-02-27T08:00')
    await expect(privacy.locator('[data-due] time')).toHaveText('2020년 3월 1일 (일) 08:00')
    await expect(privacy.locator('[data-due]')).toContainText('기한이 지났습니다')

    // 지우면 기한도 사라진다.
    await incident.getByLabel(/침해사고 발생을 안 일시/).fill('')
    await expect(incidentDue).toHaveCount(0)

    // 법률 판단이 아니라는 안내와 신고 안내 링크.
    await expect(page.locator('main')).toContainText('정보통신망법 제48조의3')
    const channel = incident.getByRole('link')
    await expect(channel).toHaveAttribute('target', '_blank')
    await expect(channel).toHaveAttribute('rel', /noopener/)
    expect(errors).toEqual([])
  })
})

test('해킹대응: 확정된 세 상품의 금액을 부가세 포함으로 보여준다', async ({ page }) => {
  await open(page, '/response')
  const products = page.locator('[data-product]')
  await expect(products).toHaveCount(3)
  await expect(page.locator('[data-price="amount"]')).toHaveCount(3)
  await expect(page.locator('[data-price="quote"]')).toHaveCount(0)
  const main = page.locator('main')
  await expect(main).toContainText('2,178,000원')
  await expect(main).toContainText('6,600,000원')
  await expect(main).toContainText('79,200,000원')
  await expect(main).toContainText('부가세 포함')
})
