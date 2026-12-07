import { readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import HomePage from '@/app/page'
import { UNVERIFIED } from '@/content/schema'
import { getContent, listContent } from '@/lib/content'

const root = path.resolve(import.meta.dirname, '../..')

const text = (html: string) => html.replace(/<[^>]+>/g, '')

/** [글자, href] 목록 */
const links = (html: string) =>
  [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((match) => [text(match[2]), match[1]])

describe('첫 화면(서버가 내려주는 HTML)', () => {
  let html = ''
  let withoutNoscript = ''

  beforeAll(async () => {
    html = renderToStaticMarkup(await HomePage())
    withoutNoscript = html.replace(/<noscript>.*?<\/noscript>/gs, '')
  })

  it('제목은 하나이고 콘텐츠의 문구다', async () => {
    const site = await getContent('site', 'main')
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(text(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1] ?? '')).toBe(site?.home.hero.title)
    expect(html).toContain(site?.home.hero.lead)
    expect(html).toContain(site?.home.hero.scrollHint)
  })

  it('서비스 넷이 진짜 링크로 들어 있다: 그림 위 라벨과 목록, 두 벌', async () => {
    const services = await listContent('services')
    expect(services).toHaveLength(4)
    for (const service of services) {
      const found = links(withoutNoscript).filter(([, href]) => href === `/${service.id}`)
      expect(found, service.id).toHaveLength(2)
      for (const [label] of found) expect(label).toContain(service.name)
    }
  })

  it('두 벌 가운데 화면에는 한 벌만 보인다: 같은 조건으로 한쪽은 숨기고 한쪽은 보인다', () => {
    const query = '@media (min-width: 1024px) and (min-aspect-ratio: 4 / 3) and (min-height: 480px)'
    const rocket = readFileSync(path.join(root, 'components/home/HomeRocket.module.css'), 'utf8')
    const list = readFileSync(path.join(root, 'components/home/ServiceList.module.css'), 'utf8')
    expect(rocket).toContain(query)
    expect(list).toContain(query)
    // 좁은 화면의 그림 위 이름표는 링크가 아니고 읽어 주지 않는다.
    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*>보안인증컨설팅<\/span>/)
  })

  it('순서는 제목, 서비스 넷, 코어, 신청이다', async () => {
    const site = await getContent('site', 'main')
    const at = [
      withoutNoscript.indexOf('<h1'),
      withoutNoscript.indexOf('data-home-services'),
      withoutNoscript.indexOf(site?.home.core.title ?? '없음'),
      withoutNoscript.indexOf('id="apply"'),
    ]
    expect(at.every((index) => index >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('코어 칸에 공통 기능 넷과 고객이 얻는 것을 적는다', async () => {
    const site = await getContent('site', 'main')
    const core = html.slice(html.indexOf('home-core-title'), html.indexOf('id="apply"'))
    expect(site?.home.core.items).toHaveLength(4)
    for (const item of site?.home.core.items ?? []) {
      expect(core).toContain(`>${item.name}</dt>`)
      expect(core).toContain(item.benefit)
    }
  })

  it('신청 칸: 양식 자리에 일반 문의 양식이 있고, 그 뒤에 서비스를 정한 방문자의 길과 긴급 접수가 온다', async () => {
    const site = await getContent('site', 'main')
    const services = await listContent('services')
    const apply = html.slice(html.indexOf('<section id="apply"'))
    const { form, direct, emergency } = site!.home.closing
    expect(apply).toContain(site?.home.closing.title)
    expect(apply).toContain(site?.home.closing.lead)

    // 양식은 자리 표시 안에 있다: 종류, 이름, 고르는 항목, 보내기 버튼이 콘텐츠 값이다.
    const slot = apply.slice(apply.indexOf('data-apply-form-slot'), apply.indexOf(direct.title))
    expect(slot).toContain(`data-form-kind="${form.kind}"`)
    expect(slot).toMatch(new RegExp(`<form[^>]*aria-label="${form.label}"`))
    expect(slot).toContain(form.notice)
    for (const option of form.choices[0].options) expect(slot, option).toContain(`value="${option}"`)
    expect(slot).toMatch(new RegExp(`<button[^>]*type="submit"[^>]*>${form.submitLabel}</button>`))
    expect(slot.match(/<textarea/g)).toHaveLength(1)

    // 순서: 양식, 서비스 목록, 긴급 접수. 긴급 접수와 같은 곳으로 가는 줄은 목록에 없다.
    const direct_ = services.filter((service) => `/${service.id}#apply` !== emergency.href)
    expect(direct_.map((service) => service.id)).toEqual(['cert', 'check', 'talent'])
    expect(links(apply).map(([, href]) => href)).toEqual([
      '/privacy',
      ...direct_.map((service) => `/${service.id}#apply`),
      emergency.href,
    ])
    for (const service of direct_) {
      const [label] = links(apply).find(([, href]) => href === `/${service.id}#apply`) ?? ['']
      expect(label).toContain(service.name)
      expect(label).toContain(service.motion.cta.label)
    }
    expect(links(apply).at(-1)).toEqual([emergency.label, emergency.href])
    expect(apply.indexOf('</form>')).toBeLessThan(apply.indexOf(direct.title))
    expect(links(apply).filter(([, href]) => href === emergency.href)).toHaveLength(1)
  })

  it('스크립트가 꺼진 브라우저를 위한 규칙과 분해도를 싣는다', () => {
    const noscript = [...html.matchAll(/<noscript>(.*?)<\/noscript>/gs)].map((match) => match[1]).join('')
    expect(noscript).toContain('--rocket-scroll-screens:0')
    expect(noscript).toContain('[data-home-services]{display:block')
    expect(noscript).toContain('/rocket/pc/0121.webp')
  })

  it('확인되지 않은 값은 내보이지 않는다', () => {
    expect(html).not.toContain(UNVERIFIED)
  })
})
