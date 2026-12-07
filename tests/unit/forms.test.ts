import { afterEach, describe, expect, it, vi } from 'vitest'
import { UNVERIFIED } from '@/content/schema'
import type { ApplyForm, FormKind } from '@/content/schema'
import {
  CONSENT_FIELD,
  FORM_MESSAGES,
  asksDomain,
  buildFormSchema,
  checkForm,
  consentRows,
  formControls,
  isEmail,
  isPhone,
  readFormData,
  submitApplication,
} from '@/lib/forms'
import type { FormValues } from '@/lib/forms'
import { objectParticle } from '@/lib/forms/messages'
import { getContent, listContent } from '@/lib/content'

const services = await listContent('services')
const site = await getContent('site', 'main')

function formOf(serviceId: string, kind: FormKind): ApplyForm {
  const form = services.find((service) => service.id === serviceId)?.apply.forms.find((item) => item.kind === kind)
  if (!form) throw new Error(`${serviceId}에 ${kind} 양식이 없다`)
  return form
}

const certForm = formOf('cert', 'inquiry')
const checkServiceForm = formOf('check', 'inquiry')
const emergencyForm = formOf('response', 'emergency')
const staffingForm = formOf('talent', 'staffing')
const expertForm = formOf('talent', 'expert')
const homeForm = site!.home.closing.form

/** 양식마다 검사를 통과하는 값 */
const VALID: Record<string, { form: ApplyForm; values: FormValues }> = {
  'cert 기본 문의': {
    form: certForm,
    values: {
      company: '로켓상사',
      name: '김담당',
      contact: '010-1234-5678',
      domain: 'example.co.kr',
      topic: '사전 모의심사',
      message: '내년 3월 심사를 앞두고 사전점검을 받고 싶습니다.',
      consent: true,
    },
  },
  'check 기본 문의': {
    form: checkServiceForm,
    values: {
      company: '로켓상사',
      name: '김담당',
      contact: 'kim@example.co.kr',
      domain: '',
      topic: 'API 점검',
      message: '결제 API를 출시 전에 점검받고 싶습니다.',
      consent: true,
    },
  },
  '첫 화면 기본 문의': {
    form: homeForm,
    values: {
      company: '로켓상사',
      name: '김담당',
      contact: '02-123-4567',
      topic: ['취약점점검', '아직 모르겠어요'],
      message: '어느 서비스가 맞는지 상담받고 싶습니다.',
      consent: true,
    },
  },
  '긴급 접수': {
    form: emergencyForm,
    values: { phone: '010 1234 5678', incident: '랜섬웨어 감염', safeContact: '', consent: true },
  },
  '기업 인력 요청': {
    form: staffingForm,
    values: {
      company: '로켓상사',
      name: '김담당',
      contact: '+82 10-1234-5678',
      role: ['클라우드·인프라', '보안·QA'],
      workStyle: '상주',
      message: '1월부터 6개월 동안 인프라 엔지니어 두 명이 필요합니다.',
      consent: true,
    },
  },
  '전문가 등록': {
    form: expertForm,
    values: {
      name: '박전문',
      phone: '01012345678',
      email: 'park@example.com',
      grade: '심사원',
      licenseNumber: '',
      specialty: ['개인정보'],
      recent: '1~2회',
      availability: '',
      consent: true,
    },
  },
}

const names = Object.keys(VALID)
const check = (name: string, change: FormValues = {}) => {
  const { form, values } = VALID[name]
  return checkForm(form, { ...values, ...change }, { domain: asksDomain(form) })
}
const errorsOf = (name: string, change: FormValues) => {
  const result = check(name, change)
  if (result.ok) throw new Error('오류가 나야 하는데 통과했다')
  return result
}

describe('양식 종류와 입력 칸', () => {
  it('시드에 양식 종류 넷이 모두 있다', () => {
    const kinds = services.flatMap((service) => service.apply.forms.map((form) => form.kind))
    expect([...new Set(kinds)].sort()).toEqual(['emergency', 'expert', 'inquiry', 'staffing'])
  })

  it('종류마다 칸 구성이 다르다', () => {
    const fieldNames = (form: ApplyForm) =>
      formControls(form, { domain: asksDomain(form) }).map((control) =>
        control.kind === 'field' ? control.field.name : `[${control.choice.name}]`,
      )
    expect(fieldNames(certForm)).toEqual(['company', 'name', 'contact', 'domain', '[topic]', 'message'])
    expect(fieldNames(homeForm)).toEqual(['company', 'name', 'contact', '[topic]', 'message'])
    expect(fieldNames(emergencyForm)).toEqual(['phone', '[incident]', 'safeContact'])
    expect(fieldNames(staffingForm)).toEqual(['company', 'name', 'contact', '[role]', '[workStyle]', 'message'])
    expect(fieldNames(expertForm)).toEqual([
      'name',
      'phone',
      'email',
      '[grade]',
      'licenseNumber',
      '[specialty]',
      '[recent]',
      'availability',
    ])
  })

  it('긴급 접수가 꼭 적어야 하는 칸이 가장 적다', () => {
    const requiredCount = (form: ApplyForm) =>
      formControls(form, { domain: asksDomain(form) }).filter((control) =>
        control.kind === 'field' ? control.field.required : control.choice.required,
      ).length
    const counts = names.map((name) => [name, requiredCount(VALID[name].form)] as const)
    const emergency = counts.find(([name]) => name === '긴급 접수')![1]
    expect(emergency).toBe(2)
    for (const [name, count] of counts) {
      if (name !== '긴급 접수') expect(count, name).toBeGreaterThan(emergency)
    }
  })

  it('대상 도메인은 동의 항목에 도메인이 있는 기본 문의에서만 받는다', () => {
    expect(asksDomain(certForm)).toBe(true)
    expect(asksDomain(checkServiceForm)).toBe(true)
    expect(asksDomain(homeForm)).toBe(false)
    expect(asksDomain(emergencyForm)).toBe(false)
    expect(asksDomain(staffingForm)).toBe(false)
  })

  it('모든 칸에 라벨과 자동완성 값이 있다', () => {
    for (const name of names) {
      const { form } = VALID[name]
      for (const control of formControls(form, { domain: asksDomain(form) })) {
        if (control.kind !== 'field') continue
        expect(control.field.label.length, `${name} ${control.field.name}`).toBeGreaterThan(0)
        expect(control.field.autoComplete, `${name} ${control.field.name}`).toMatch(/^[a-z-]+$/)
      }
    }
    const phone = formControls(emergencyForm).find((control) => control.kind === 'field' && control.field.name === 'phone')
    expect(phone).toMatchObject({ field: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' } })
    const email = formControls(expertForm).find((control) => control.kind === 'field' && control.field.name === 'email')
    expect(email).toMatchObject({ field: { type: 'email', inputMode: 'email', autoComplete: 'email' } })
  })
})

describe.each(names)('검증: %s', (name) => {
  const { form, values } = VALID[name]

  it('올바른 값은 통과한다', () => {
    const result = check(name)
    expect(result).toEqual({ ok: true, values })
  })

  it('앞뒤 공백을 떼고 통과시킨다', () => {
    const padded = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, typeof value === 'string' && value !== '' ? `  ${value} ` : value]),
    )
    // 고르는 항목은 목록의 값과 정확히 같아야 하므로 공백을 붙이지 않는다.
    for (const choice of form.choices) padded[choice.name] = values[choice.name]
    expect(checkForm(form, padded, { domain: asksDomain(form) })).toEqual({ ok: true, values })
  })

  it('동의하지 않으면 통과하지 못한다', () => {
    const result = errorsOf(name, { consent: false })
    expect(result.errors).toEqual({ consent: FORM_MESSAGES.consent })
    expect(result.first).toBe(CONSENT_FIELD)
  })

  it('전부 비우면 꼭 적어야 하는 칸마다 오류가 나고, 화면 순서로 첫 칸을 알려준다', () => {
    const empty = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, Array.isArray(value) ? [] : typeof value === 'string' ? '' : false]),
    )
    const result = checkForm(form, empty, { domain: asksDomain(form) })
    if (result.ok) throw new Error('통과하면 안 된다')
    const controls = formControls(form, { domain: asksDomain(form) })
    const required = controls
      .filter((control) => (control.kind === 'field' ? control.field.required : control.choice.required))
      .map((control) => (control.kind === 'field' ? control.field.name : control.choice.name))
    expect(Object.keys(result.errors).sort()).toEqual([...required, CONSENT_FIELD].sort())
    expect(result.first).toBe(required[0])
    for (const message of Object.values(result.errors)) expect(message).toMatch(/[.]$/)
  })

  it('목록에 없는 항목을 고르면 통과하지 못한다', () => {
    const choice = form.choices[0]
    const result = errorsOf(name, { [choice.name]: choice.multiple ? ['없는 항목'] : '없는 항목' })
    expect(result.errors).toEqual({ [choice.name]: FORM_MESSAGES.unknownOption })
  })

  it('양식에 없는 값이 섞여 있으면 통과하지 못한다', () => {
    const result = checkForm(form, { ...values, admin: 'true' }, { domain: asksDomain(form) })
    expect(result.ok).toBe(false)
  })

  it('FormData에서 읽은 값도 같은 결과를 낸다', () => {
    const data = new FormData()
    for (const [key, value] of Object.entries(values)) {
      if (Array.isArray(value)) value.forEach((item) => data.append(key, item))
      else if (typeof value === 'string') data.set(key, value)
      else if (value) data.set(key, 'on')
    }
    const read = readFormData(form, data, { domain: asksDomain(form) })
    expect(read).toEqual(values)
    expect(checkForm(form, read, { domain: asksDomain(form) }).ok).toBe(true)
    // 비어 있는 FormData는 빈 값으로 읽힌다.
    const blank = readFormData(form, new FormData(), { domain: asksDomain(form) })
    expect(blank[CONSENT_FIELD]).toBe(false)
    expect(checkForm(form, blank, { domain: asksDomain(form) }).ok).toBe(false)
  })
})

describe('검증 규칙', () => {
  it('이름이 비면 오류다', () => {
    expect(errorsOf('cert 기본 문의', { name: '   ' }).errors).toEqual({ name: '담당자 이름을 적어 주세요.' })
    expect(errorsOf('전문가 등록', { name: '' }).errors).toEqual({ name: '성명을 적어 주세요.' })
  })

  it.each(['010-1234-5678', '01012345678', '02-123-4567', '+82 10 1234 5678', '(02) 123-4567', 'kim@example.com', 'a.b+c@sub.example.co.kr'])(
    '연락처로 받는다: %s',
    (contact) => {
      expect(check('cert 기본 문의', { contact }).ok).toBe(true)
    },
  )

  it.each(['연락 주세요', '1234', '010-1234', 'kim@', 'kim@example', '@example.com', 'kim example@a.com', '010-1234-5678a', '0000000000000000'])(
    '연락처로 받지 않는다: %s',
    (contact) => {
      expect(errorsOf('cert 기본 문의', { contact }).errors).toEqual({ contact: FORM_MESSAGES.contact })
    },
  )

  it('휴대전화 칸에는 이메일을 받지 않는다', () => {
    expect(errorsOf('긴급 접수', { phone: 'kim@example.com' }).errors).toEqual({ phone: FORM_MESSAGES.phone })
    expect(errorsOf('전문가 등록', { phone: '12345' }).errors).toEqual({ phone: FORM_MESSAGES.phone })
  })

  it('이메일 칸에는 전화번호를 받지 않는다', () => {
    expect(errorsOf('전문가 등록', { email: '010-1234-5678' }).errors).toEqual({ email: FORM_MESSAGES.email })
  })

  it('내용이 너무 짧거나 길면 오류다', () => {
    expect(errorsOf('cert 기본 문의', { message: '문의합니다' }).errors).toEqual({
      message: '문의 내용을 10자 이상 적어 주세요.',
    })
    expect(check('cert 기본 문의', { message: '가'.repeat(10) }).ok).toBe(true)
    expect(check('cert 기본 문의', { message: '가'.repeat(2000) }).ok).toBe(true)
    expect(errorsOf('cert 기본 문의', { message: '가'.repeat(2001) }).errors).toEqual({
      message: '문의 내용을 2000자 안으로 줄여 주세요.',
    })
    expect(errorsOf('기업 인력 요청', { message: '가'.repeat(2001) }).errors).toEqual({
      message: '요청 내용을 2000자 안으로 줄여 주세요.',
    })
  })

  it('다른 칸도 길이를 넘으면 오류다', () => {
    expect(errorsOf('cert 기본 문의', { company: '가'.repeat(81) }).errors).toEqual({
      company: '회사명을 80자 안으로 줄여 주세요.',
    })
    expect(errorsOf('cert 기본 문의', { name: '가'.repeat(41) }).errors).toEqual({
      name: '담당자 이름을 40자 안으로 줄여 주세요.',
    })
    expect(errorsOf('긴급 접수', { safeContact: 'a'.repeat(101) }).errors).toHaveProperty('safeContact')
    expect(errorsOf('전문가 등록', { availability: '가'.repeat(201) }).errors).toHaveProperty('availability')
  })

  it('적지 않아도 되는 칸은 비워도 된다', () => {
    expect(check('cert 기본 문의', { domain: '' }).ok).toBe(true)
    expect(check('긴급 접수', { safeContact: 'signal: rocket01' }).ok).toBe(true)
    expect(check('전문가 등록', { licenseNumber: 'ISMS-P-2024-001', availability: '수도권, 1월 중순부터' }).ok).toBe(true)
  })

  it('하나만 고르는 항목과 여럿 고르는 항목을 구분한다', () => {
    expect(errorsOf('기업 인력 요청', { role: [] }).errors).toEqual({ role: '필요한 직무를 하나 이상 골라 주세요.' })
    expect(errorsOf('기업 인력 요청', { workStyle: '' }).errors).toEqual({ workStyle: '근무 형태를 골라 주세요.' })
    expect(errorsOf('긴급 접수', { incident: '' }).errors).toEqual({ incident: '사고 유형을 골라 주세요.' })
    // 같은 항목을 두 번 보내면 받지 않는다.
    expect(errorsOf('기업 인력 요청', { role: ['보안·QA', '보안·QA'] }).errors).toEqual({
      role: FORM_MESSAGES.unknownOption,
    })
    // 하나만 고르는 항목에 배열을 보내면 받지 않는다.
    expect(check('기업 인력 요청', { workStyle: ['상주'] }).ok).toBe(false)
  })

  it('동의 값은 true만 받는다', () => {
    const { form, values } = VALID['긴급 접수']
    for (const consent of ['on', 'true', 1, null, undefined]) {
      expect(checkForm(form, { ...values, consent }).ok, String(consent)).toBe(false)
    }
  })

  it('값이 객체가 아니면 통과하지 못한다', () => {
    for (const input of [null, undefined, 'x', 3, []]) {
      const result = checkForm(emergencyForm, input)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.first).toBe('phone')
    }
  })

  it('전화번호와 이메일 판별', () => {
    expect(isPhone('010-1234-5678')).toBe(true)
    expect(isPhone('1588-1234')).toBe(true) // 대표번호 8자리
    expect(isPhone('588-1234')).toBe(false)
    expect(isPhone('+821012345678')).toBe(true)
    expect(isPhone('010-1234-5678-')).toBe(false)
    expect(isEmail('a@b.co')).toBe(true)
    expect(isEmail('a@b')).toBe(false)
    expect(isEmail(`${'a'.repeat(250)}@b.co`)).toBe(false)
  })

  it('조사를 받침에 맞춘다', () => {
    expect(objectParticle('이름')).toBe('을')
    expect(objectParticle('연락처')).toBe('를')
    expect(objectParticle('직무')).toBe('를')
    expect(objectParticle('API')).toBe('을(를)')
  })

  it('종류별 스키마는 그 양식의 칸만 가진다', () => {
    expect(Object.keys(buildFormSchema(emergencyForm).shape)).toEqual(['phone', 'incident', 'safeContact', 'consent'])
    expect(Object.keys(buildFormSchema(homeForm).shape)).not.toContain('domain')
    expect(Object.keys(buildFormSchema(certForm, { domain: true }).shape)).toContain('domain')
  })

  it('고르는 항목의 이름이 입력 칸과 겹치면 스키마를 만들지 않는다', () => {
    const broken: ApplyForm = { ...certForm, choices: [{ ...certForm.choices[0], name: 'company' }] }
    expect(() => buildFormSchema(broken)).toThrow(/company/)
    const consent: ApplyForm = { ...certForm, choices: [{ ...certForm.choices[0], name: 'consent' }] }
    expect(() => buildFormSchema(consent)).toThrow(/consent/)
  })
})

describe('동의 안내', () => {
  it('목적, 항목, 보유 기간을 보여준다', () => {
    const rows = consentRows({ purpose: '상담과 견적 연락', items: '회사명, 연락처', retention: '상담 종료 후 1년' })
    expect(rows).toEqual([
      { term: '목적', detail: '상담과 견적 연락' },
      { term: '항목', detail: '회사명, 연락처' },
      { term: '보유 기간', detail: '상담 종료 후 1년' },
    ])
  })

  it('보유 기간이 확인 전이면 기간을 지어내지 않고 처리방침을 따른다고 적는다', () => {
    for (const name of names) {
      const rows = consentRows(VALID[name].form.consent)
      expect(rows.map((row) => row.term)).toEqual(['목적', '항목', '보유 기간'])
      for (const row of rows) expect(row.detail, name).not.toContain(UNVERIFIED)
      expect(rows[2].detail).toBe('개인정보처리방침에 따릅니다')
      expect(rows[2].detail).not.toMatch(/\d/)
    }
  })
})

describe('제출 (S1 미리보기)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('아무것도 보내지 않고 미리보기라고 답한다', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const { form, values } = VALID['긴급 접수']
    await expect(submitApplication({ kind: form.kind, source: 'response', values })).resolves.toEqual({
      status: 'preview',
    })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
