// 신청 양식의 입력 칸. 양식 종류마다 코드가 정한다(콘텐츠는 문구, 고르는 항목, 동의 안내만 가진다).
// 칸을 바꾸면 시드의 `consent.items`와 개인정보처리방침 1조도 같이 고친다.

import type { ApplyForm, FormKind } from '@/content/schema'

export type FieldFormat = 'contact' | 'phone' | 'email'

export interface FieldDef {
  /** 제출 값의 이름. 고르는 항목의 name, `consent`와 겹치지 않는다. */
  name: string
  label: string
  control: 'input' | 'textarea'
  /** input의 type */
  type: 'text' | 'tel' | 'email'
  inputMode: 'text' | 'tel' | 'email' | 'url'
  autoComplete: string
  required: boolean
  /** 글자 수 */
  min?: number
  max: number
  format?: FieldFormat
  /** 라벨 아래에 항상 보이는 안내. placeholder로 쓰지 않는다. */
  hint?: string
}

/** 화면에 놓는 순서. `choice`는 그 이름의 고르는 항목, `choices`는 아직 놓지 않은 나머지 전부. */
export type LayoutItem = { field: FieldDef } | { choice: string } | { choices: 'rest' }

const company: FieldDef = {
  name: 'company',
  label: '회사명',
  control: 'input',
  type: 'text',
  inputMode: 'text',
  autoComplete: 'organization',
  required: true,
  max: 80,
}

const contactName: FieldDef = {
  name: 'name',
  label: '담당자 이름',
  control: 'input',
  type: 'text',
  inputMode: 'text',
  autoComplete: 'name',
  required: true,
  max: 40,
}

const contact: FieldDef = {
  name: 'contact',
  label: '연락처',
  control: 'input',
  type: 'text',
  inputMode: 'text',
  autoComplete: 'tel',
  required: true,
  max: 100,
  format: 'contact',
  hint: '전화번호 또는 이메일',
}

const domain: FieldDef = {
  name: 'domain',
  label: '대상 도메인',
  control: 'input',
  type: 'text',
  inputMode: 'url',
  autoComplete: 'url',
  required: false,
  max: 200,
}

const message = (label: string): FieldDef => ({
  name: 'message',
  label,
  control: 'textarea',
  type: 'text',
  inputMode: 'text',
  autoComplete: 'off',
  required: true,
  min: 10,
  max: 2000,
})

export interface FieldOptions {
  /** 기본 문의에서 대상 도메인을 받는다(보안인증컨설팅, 취약점점검). */
  domain?: boolean
}

/**
 * 기본 문의가 대상 도메인을 받는지.
 * 스키마에 칸 구성이 없어서, 동의 안내의 수집 항목에 도메인이 적혀 있는지로 정한다.
 * 동의받지 않은 항목을 받지 않기 위한 규칙이다. 스키마에 칸 설정이 생기면 그쪽을 읽는다.
 */
export function asksDomain(form: ApplyForm): boolean {
  return form.kind === 'inquiry' && form.consent.items.includes('도메인')
}

const LAYOUTS: Record<FormKind, (options: FieldOptions) => LayoutItem[]> = {
  // 기본 문의: 회사명, 담당자 이름, 연락처, (대상 도메인), 고르는 항목, 문의 내용
  inquiry: (options) => [
    { field: company },
    { field: contactName },
    { field: contact },
    ...(options.domain ? [{ field: domain }] : []),
    { choices: 'rest' },
    { field: message('문의 내용') },
  ],
  // 긴급 접수: 급한 사람이 쓴다. 칸을 가장 적게 둔다.
  emergency: () => [
    {
      field: {
        name: 'phone',
        label: '담당자 휴대전화',
        control: 'input',
        type: 'tel',
        inputMode: 'tel',
        autoComplete: 'tel',
        required: true,
        max: 20,
        format: 'phone',
      },
    },
    { choices: 'rest' },
    {
      field: {
        name: 'safeContact',
        label: '회사망 밖에서 쓰는 이메일 또는 메신저',
        control: 'input',
        type: 'text',
        inputMode: 'text',
        // 침해됐을 수 있는 업무 메일이 자동으로 채워지지 않게 한다.
        autoComplete: 'off',
        required: false,
        max: 100,
      },
    },
  ],
  // 기업 인력 요청
  staffing: () => [
    { field: company },
    { field: contactName },
    { field: contact },
    { choices: 'rest' },
    { field: message('요청 내용') },
  ],
  // 전문가 등록: 기존 등록 양식의 문항 순서를 따른다.
  expert: () => [
    { field: { ...contactName, label: '성명' } },
    {
      field: {
        name: 'phone',
        label: '휴대전화번호',
        control: 'input',
        type: 'tel',
        inputMode: 'tel',
        autoComplete: 'tel',
        required: true,
        max: 20,
        format: 'phone',
      },
    },
    {
      field: {
        name: 'email',
        label: '이메일',
        control: 'input',
        type: 'email',
        inputMode: 'email',
        autoComplete: 'email',
        required: true,
        max: 100,
        format: 'email',
      },
    },
    { choice: 'grade' },
    {
      field: {
        name: 'licenseNumber',
        label: '심사원 자격번호',
        control: 'input',
        type: 'text',
        inputMode: 'text',
        autoComplete: 'off',
        required: false,
        max: 40,
      },
    },
    { choices: 'rest' },
    {
      field: {
        name: 'availability',
        label: '참여 가능 지역과 시기',
        control: 'input',
        type: 'text',
        inputMode: 'text',
        autoComplete: 'off',
        required: false,
        max: 200,
        hint: '예: 수도권, 1월 중순부터',
      },
    },
  ],
}

export type FormChoice = ApplyForm['choices'][number]

export type FormControl =
  | { kind: 'field'; field: FieldDef }
  | { kind: 'choice'; choice: FormChoice }

/** 화면에 놓는 순서대로 푼 입력 칸과 고르는 항목. 오류가 났을 때 초점을 옮길 순서이기도 하다. */
export function formControls(form: ApplyForm, options: FieldOptions = {}): FormControl[] {
  const placed = new Set<string>()
  const layout = LAYOUTS[form.kind](options)
  const named = new Set(layout.flatMap((item) => ('choice' in item ? [item.choice] : [])))
  const controls: FormControl[] = []
  for (const item of layout) {
    if ('field' in item) {
      controls.push({ kind: 'field', field: item.field })
    } else if ('choice' in item) {
      const choice = form.choices.find((candidate) => candidate.name === item.choice)
      if (choice) {
        placed.add(choice.name)
        controls.push({ kind: 'choice', choice })
      }
    } else {
      for (const choice of form.choices) {
        if (placed.has(choice.name) || named.has(choice.name)) continue
        placed.add(choice.name)
        controls.push({ kind: 'choice', choice })
      }
    }
  }
  return controls
}

/** 동의 체크 칸의 이름 */
export const CONSENT_FIELD = 'consent'
