import { readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ApplyChooser, ApplyForm, FormChecklist } from '@/components/forms'
import { UNVERIFIED } from '@/content/schema'
import type { ApplyForm as ApplyFormDef } from '@/content/schema'
import { getContent } from '@/lib/content'

const site = (await getContent('site', 'main'))!
const response = (await getContent('services', 'response'))!
const talent = (await getContent('services', 'talent'))!
const homeForm = site.home.closing.form
const emergencyForm = response.apply.forms[0]

const render = renderToStaticMarkup
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const css = readFileSync(path.resolve(import.meta.dirname, '../../components/forms/forms.module.css'), 'utf8')

describe('양식 부품', () => {
  it('서비스 화면 밖(첫 화면의 신청 칸)에서도 양식 정의만으로 그려진다', () => {
    const html = render(<ApplyForm form={homeForm} source="home" />)
    const body = text(html)
    expect(html).toContain('data-form-kind="inquiry"')
    expect(body).toContain(homeForm.label)
    expect(body).toContain(homeForm.notice)
    expect(body).toContain(homeForm.submitLabel)
    // 첫 화면의 문의는 도메인을 받지 않는다(동의 항목에 없다).
    expect(html).not.toContain('name="domain"')
    // 여러 개 고르는 항목은 체크 칸이다.
    expect(html.match(/<input type="checkbox" [^>]*name="topic"/g)).toHaveLength(homeForm.choices[0].options.length)
    expect(body).toContain('여러 개 선택')
  })

  it('칸마다 종류와 자동완성, 입력 방식이 맞다', () => {
    const html = render(<ApplyForm form={talent.apply.forms[1]} source="talent" />)
    const input = (name: string) => new RegExp(`<input [^>]*name="${name}"[^>]*>`).exec(html)?.[0] ?? ''
    expect(input('name')).toMatch(/autoComplete="name"/i)
    expect(input('phone')).toMatch(/type="tel"/)
    expect(input('phone')).toMatch(/inputMode="tel"/i)
    expect(input('phone')).toMatch(/autoComplete="tel"/i)
    expect(input('email')).toMatch(/type="email"/)
    expect(input('email')).toMatch(/autoComplete="email"/i)
    expect(input('licenseNumber')).not.toContain('required')
    expect(input('name')).toContain('required')
    // 안내는 placeholder가 아니라 칸과 이어진 글자로 둔다.
    const hintId = /aria-describedby="([^"]+)"/.exec(input('availability'))?.[1]
    expect(hintId).toBeDefined()
    expect(html).toContain(`id="${hintId}"`)
    expect(html).not.toContain('placeholder')
  })

  it('긴급 접수: 입력 칸 둘과 사고 유형, 동의뿐이고 제출 버튼과 이름표만 긴급 색이다', () => {
    const html = render(<ApplyForm form={emergencyForm} source="response" />)
    const typed = [...html.matchAll(/<input [^>]*type="(tel|text|email)"[^>]*>/g)]
    expect(typed).toHaveLength(2)
    expect(html).not.toContain('<textarea')
    expect(html.match(/<input type="radio" [^>]*name="incident"/g)).toHaveLength(emergencyForm.choices[0].options.length)
    expect(html.match(/class="[^"]*alert[^"]*"/g)).toHaveLength(2)
    expect(html).toMatch(/<button type="submit" class="[^"]*alert[^"]*"/)
    // 회사망 밖 연락처에는 저장된 업무 메일이 자동으로 채워지지 않게 한다.
    expect(html).toMatch(/name="safeContact"[^>]*autoComplete="off"|autoComplete="off"[^>]*name="safeContact"/i)
  })

  it('동의 안내: 목적, 항목, 보유 기간, 처리방침 링크, 꼭 표시해야 하는 체크 칸', () => {
    const html = render(<ApplyForm form={emergencyForm} source="response" />)
    const body = text(html)
    expect(body).toContain(`목적 ${emergencyForm.consent.purpose}`)
    expect(body).toContain(`항목 ${emergencyForm.consent.items}`)
    expect(body).toContain('보유 기간 개인정보처리방침에 따릅니다')
    expect(html).not.toContain(UNVERIFIED)
    expect(html).toMatch(/<a [^>]*href="\/privacy"/)
    expect(html).toMatch(/<input type="checkbox" required="" [^>]*name="consent"/)
  })

  it('보유 기간이 정해져 있으면 그대로 보여준다', () => {
    const form: ApplyFormDef = { ...emergencyForm, consent: { ...emergencyForm.consent, retention: '종결 후 1년' } }
    expect(text(render(<ApplyForm form={form} source="response" />))).toContain('보유 기간 종결 후 1년')
  })

  it('처음에는 오류 표시와 제출 안내가 없다', () => {
    const html = render(<ApplyForm form={homeForm} source="home" />)
    expect(html).not.toContain('aria-invalid')
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('미리보기')
  })

  it('header를 끄면 양식 이름과 안내를 다시 적지 않지만 form의 이름은 남는다', () => {
    const form = talent.apply.forms[0]
    const html = render(<ApplyForm form={form} source="talent" header={false} />)
    expect(text(html)).not.toContain(form.lead!)
    expect(html).toContain(`<form class="`)
    expect(html).toMatch(new RegExp(`<form [^>]*aria-label="${form.label}"`))
    expect(html).toContain('noValidate=""')
  })

  it('양식이 둘이면 라디오 묶음으로 먼저 고르게 한다', () => {
    const html = render(<ApplyChooser forms={talent.apply.forms} source="talent" labelledBy="t" describedBy="d" />)
    const radios = [...html.matchAll(/<input type="radio" [^>]*value="(staffing|expert)"[^>]*>/g)]
    expect(radios.map((match) => match[1])).toEqual(['staffing', 'expert'])
    expect(new Set(radios.map((match) => /name="([^"]+)"/.exec(match[0])?.[1])).size).toBe(1)
    for (const radio of radios) expect(radio[0]).not.toContain('checked')
    for (const form of talent.apply.forms) {
      expect(text(html)).toContain(form.label)
      expect(text(html)).toContain(form.lead!)
    }
    expect(html.match(/hidden=""/g)).toHaveLength(2)
  })

  it('양식이 하나면 고르는 묶음 없이 바로 보여준다', () => {
    const html = render(<ApplyChooser forms={response.apply.forms} source="response" />)
    expect(html).not.toContain('role="radiogroup" aria-labelledby="t"')
    expect(html).not.toContain('hidden=""')
    expect(html.match(/<form\b/g)).toHaveLength(1)
  })

  it('확인 목록은 있을 때만 그린다', () => {
    expect(render(<FormChecklist checklist={undefined} />)).toBe('')
    const html = render(<FormChecklist checklist={emergencyForm.checklist} />)
    expect(text(html)).toContain(emergencyForm.checklist!.title)
    expect(html.match(/<li>/g)).toHaveLength(emergencyForm.checklist!.items.length)
  })
})

describe('양식 스타일', () => {
  const rule = (selector: string) => {
    const start = css.indexOf(`${selector} {`)
    return start < 0 ? '' : css.slice(start, css.indexOf('}', start))
  }

  it('입력 글자는 16px 이상이다(iOS가 입력할 때 화면을 확대하지 않는다)', () => {
    expect(rule('.input')).toContain('font-size: max(1rem, 16px)')
  })

  it('입력 칸과 고르는 항목은 44px 이상이다', () => {
    expect(rule('.input')).toContain('min-height: 48px')
    expect(rule('.option')).toContain('min-height: var(--tap-min)')
    expect(rule('.link')).toContain('min-height: var(--tap-min)')
  })

  it('오류 표시에 긴급 접수 색을 쓰지 않는다', () => {
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain('--alert')
  })
})
