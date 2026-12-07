// 신청 양식의 검증 규칙. 화면(제출 전 검사)과 서버 저장(S2)이 같은 스키마를 쓴다.
// 양식 종류가 입력 칸을 정하고(fields.ts), 시드의 양식 정의가 고르는 항목을 정한다.

import { z } from 'zod'
import type { ApplyForm } from '@/content/schema'
import { CONSENT_FIELD, formControls } from './fields'
import type { FieldDef, FieldOptions, FormChoice } from './fields'
import { FORM_MESSAGES } from './messages'

export type FormValue = string | string[] | boolean
export type FormValues = Record<string, FormValue>
export type FormErrors = Record<string, string>

// 숫자 8~15자리(대표번호 1588-0000이 8자리, 국제 표기가 15자리까지).
// 사이에 공백, 붙임표, 괄호, 점을 쓸 수 있고 맨 앞에 +나 여는 괄호가 올 수 있다.
const PHONE = /^\+?\(?[0-9](?:[0-9\s().-]*[0-9])?$/
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/

export function isPhone(value: string): boolean {
  if (!PHONE.test(value)) return false
  const digits = value.replace(/\D/g, '').length
  return digits >= 8 && digits <= 15
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && EMAIL.test(value)
}

const FORMATS = {
  contact: { test: (value: string) => isPhone(value) || isEmail(value), message: FORM_MESSAGES.contact },
  phone: { test: isPhone, message: FORM_MESSAGES.phone },
  email: { test: isEmail, message: FORM_MESSAGES.email },
} as const

/** 글자 수는 눈에 보이는 글자 단위로 센다(이모지나 조합 문자를 여러 글자로 세지 않는다). */
function length(value: string): number {
  return [...value].length
}

function fieldSchema(field: FieldDef) {
  return z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value === '') {
        if (field.required) ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.required(field.label) })
        return
      }
      if (length(value) > field.max) {
        ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.tooLong(field.label, field.max) })
        return
      }
      if (field.min !== undefined && length(value) < field.min) {
        ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.tooShort(field.label, field.min) })
        return
      }
      if (field.format && !FORMATS[field.format].test(value)) {
        ctx.addIssue({ code: 'custom', message: FORMATS[field.format].message })
      }
    })
}

function choiceSchema(choice: FormChoice) {
  const known = new Set(choice.options)
  if (choice.multiple) {
    return z.array(z.string()).superRefine((values, ctx) => {
      if (values.some((value) => !known.has(value)) || new Set(values).size !== values.length) {
        ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.unknownOption })
        return
      }
      if (choice.required && values.length === 0) {
        ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.chooseSome(choice.label) })
      }
    })
  }
  return z.string().superRefine((value, ctx) => {
    if (value === '') {
      if (choice.required) ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.chooseOne(choice.label) })
      return
    }
    if (!known.has(value)) ctx.addIssue({ code: 'custom', message: FORM_MESSAGES.unknownOption })
  })
}

/**
 * 양식 정의에 맞는 검증 스키마. 모르는 값이 섞여 있으면 실패한다.
 * 통과한 값은 앞뒤 공백을 뗀 문자열, 고른 항목(문자열 또는 배열), `consent: true`다.
 */
export function buildFormSchema(form: ApplyForm, options: FieldOptions = {}) {
  const shape: Record<string, z.ZodType> = {}
  for (const control of formControls(form, options)) {
    const name = control.kind === 'field' ? control.field.name : control.choice.name
    if (name === CONSENT_FIELD || Object.hasOwn(shape, name)) {
      throw new Error(`양식 ${form.kind}에 이름 "${name}"이 두 번 쓰였습니다.`)
    }
    shape[name] = control.kind === 'field' ? fieldSchema(control.field) : choiceSchema(control.choice)
  }
  shape[CONSENT_FIELD] = z.boolean().refine((value) => value === true, FORM_MESSAGES.consent)
  return z.strictObject(shape)
}

/** 브라우저의 FormData나 서버가 받은 FormData를 검증에 넣을 값으로 바꾼다. 없는 칸은 빈 값이 된다. */
export function readFormData(form: ApplyForm, data: FormData, options: FieldOptions = {}): FormValues {
  const text = (name: string) => {
    const value = data.get(name)
    return typeof value === 'string' ? value : ''
  }
  const values: FormValues = {}
  for (const control of formControls(form, options)) {
    if (control.kind === 'field') {
      values[control.field.name] = text(control.field.name)
    } else if (control.choice.multiple) {
      values[control.choice.name] = data
        .getAll(control.choice.name)
        .filter((value): value is string => typeof value === 'string')
    } else {
      values[control.choice.name] = text(control.choice.name)
    }
  }
  values[CONSENT_FIELD] = data.get(CONSENT_FIELD) !== null
  return values
}

export type FormCheck =
  | { ok: true; values: FormValues }
  | { ok: false; errors: FormErrors; /** 화면 순서로 첫 오류 칸의 이름 */ first: string }

/** 값을 검사한다. 오류는 칸마다 첫 번째 것 하나만 남긴다. */
export function checkForm(form: ApplyForm, values: unknown, options: FieldOptions = {}): FormCheck {
  const result = buildFormSchema(form, options).safeParse(values)
  if (result.success) return { ok: true, values: result.data as FormValues }

  const errors: FormErrors = {}
  for (const issue of result.error.issues) {
    const name = typeof issue.path[0] === 'string' ? issue.path[0] : ''
    if (name !== '' && !Object.hasOwn(errors, name)) errors[name] = issue.message
  }
  const order = [
    ...formControls(form, options).map((control) =>
      control.kind === 'field' ? control.field.name : control.choice.name,
    ),
    CONSENT_FIELD,
  ]
  const first = order.find((name) => Object.hasOwn(errors, name))
  if (first !== undefined) return { ok: false, errors, first }
  // 칸에 붙일 수 없는 오류(모르는 값이 섞였거나 값의 모양이 다름)는 첫 칸에 알린다.
  return { ok: false, errors: { [order[0]]: FORM_MESSAGES.invalid }, first: order[0] }
}
