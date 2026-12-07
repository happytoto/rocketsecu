'use client'

// 신청 양식 하나. 양식 정의(콘텐츠의 `form`)와 어느 화면의 양식인지만 받는다.
// 서비스 화면에 묶여 있지 않아 첫 화면의 신청 칸에서도 그대로 쓴다.
//
// - 입력 칸은 양식 종류가 정하고(lib/forms/fields.ts), 고르는 항목과 문구는 양식 정의에서 읽는다.
// - 검증은 lib/forms의 스키마 하나로 한다. 서버 저장(S2)이 같은 스키마를 쓴다.
// - 제출은 `action`으로 넘긴다. 기본값은 lib/forms/submit.ts의 submitApplication이고,
//   S1에서는 아무것도 보내지 않고 "미리보기"를 돌려준다.

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Label } from '@/components/ui/Label'
import type { ApplyForm as ApplyFormDef } from '@/content/schema'
import {
  CONSENT_FIELD,
  PRIVACY_HREF,
  asksDomain,
  checkForm,
  consentRows,
  formControls,
  readFormData,
  submitApplication,
} from '@/lib/forms'
import type { FieldDef, FormChoice, FormErrors, SubmitAction, SubmitResult } from '@/lib/forms'
import { FORM_COPY } from './copy'
import styles from './forms.module.css'

export interface ApplyFormProps {
  form: ApplyFormDef
  /** 어느 화면의 양식인지. 서비스 화면이면 서비스 ID, 첫 화면이면 `home` */
  source: string
  /** 검증을 통과한 값을 넘길 곳. 기본은 lib/forms의 submitApplication */
  action?: SubmitAction
  /** 양식 이름과 안내를 양식 위에 보여줄지. 바깥에서 이미 보여줬으면 끈다. */
  header?: boolean
  className?: string
}

const join = (...ids: Array<string | false | undefined>) => ids.filter(Boolean).join(' ') || undefined

export function ApplyForm({ form, source, action = submitApplication, header = true, className }: ApplyFormProps) {
  const uid = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [focusOn, setFocusOn] = useState<{ name: string } | null>(null)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<SubmitResult | null>(null)

  const options = { domain: asksDomain(form) }
  const controls = formControls(form, options)
  const emergency = form.kind === 'emergency'
  const idOf = (name: string) => `${uid}-${name}`
  const errorIdOf = (name: string) => `${uid}-${name}-error`

  // 검사에서 걸리면 화면 순서로 첫 오류 칸에 초점을 옮긴다.
  useEffect(() => {
    if (!focusOn) return
    const item = formRef.current?.elements.namedItem(focusOn.name)
    const target = item instanceof RadioNodeList ? item[0] : item
    if (target instanceof HTMLElement) target.focus()
  }, [focusOn])

  // 제출 결과가 나오면 그 안내로 초점을 옮겨 읽게 한다.
  useEffect(() => {
    if (result) resultRef.current?.focus()
  }, [result])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const check = checkForm(form, readFormData(form, new FormData(event.currentTarget), options), options)
    if (!check.ok) {
      setErrors(check.errors)
      setResult(null)
      setFocusOn({ name: check.first })
      return
    }
    setErrors({})
    setPending(true)
    try {
      setResult(await action({ kind: form.kind, source, values: check.values }))
    } finally {
      setPending(false)
    }
  }

  // 오류가 난 칸을 고치면 그 칸의 오류만 다시 본다.
  function handleChange(event: FormEvent<HTMLFormElement>) {
    const name = (event.target as { name?: string }).name
    if (!name || !Object.hasOwn(errors, name)) return
    const check = checkForm(form, readFormData(form, new FormData(event.currentTarget), options), options)
    const next = { ...errors }
    if (check.ok || !Object.hasOwn(check.errors, name)) delete next[name]
    else next[name] = check.errors[name]
    setErrors(next)
  }

  const renderField = (field: FieldDef) => {
    const id = idOf(field.name)
    const error = errors[field.name]
    const hintId = field.hint ? `${id}-hint` : undefined
    const shared = {
      id,
      name: field.name,
      required: field.required,
      autoComplete: field.autoComplete,
      inputMode: field.inputMode,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': join(hintId, error && errorIdOf(field.name)),
      className: styles.input,
    } as const
    return (
      <div key={field.name} className={styles.field}>
        <label htmlFor={id} className={styles.label}>
          {field.label}
          {field.required ? null : <span className={styles.optional}>{FORM_COPY.optional}</span>}
        </label>
        {field.hint ? (
          <p id={hintId} className={styles.hint}>
            {field.hint}
          </p>
        ) : null}
        {field.control === 'textarea' ? (
          <textarea {...shared} rows={5} />
        ) : (
          <input {...shared} type={field.type} />
        )}
        <FieldError id={errorIdOf(field.name)} message={error} />
      </div>
    )
  }

  const renderChoice = (choice: FormChoice) => {
    const error = errors[choice.name]
    const errorId = errorIdOf(choice.name)
    const legendId = `${idOf(choice.name)}-legend`
    return (
      <fieldset
        key={choice.name}
        className={styles.group}
        role={choice.multiple ? 'group' : 'radiogroup'}
        aria-labelledby={legendId}
        aria-required={choice.multiple ? undefined : choice.required}
        aria-invalid={!choice.multiple && error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      >
        <legend id={legendId} className={styles.label}>
          {choice.label}
          {choice.multiple ? <span className={styles.optional}>{FORM_COPY.multiple}</span> : null}
          {choice.required ? null : <span className={styles.optional}>{FORM_COPY.optional}</span>}
        </legend>
        <div className={styles.options}>
          {choice.options.map((option) => (
            <label key={option} className={styles.option}>
              <input
                type={choice.multiple ? 'checkbox' : 'radio'}
                name={choice.name}
                value={option}
                className={styles.tick}
                aria-invalid={choice.multiple && error ? true : undefined}
                aria-describedby={choice.multiple && error ? errorId : undefined}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        <FieldError id={errorId} message={error} />
      </fieldset>
    )
  }

  const consentError = errors[CONSENT_FIELD]
  const consentTitleId = `${idOf(CONSENT_FIELD)}-title`

  return (
    <div className={className ? `${styles.root} ${className}` : styles.root} data-form-kind={form.kind}>
      {header ? (
        <div className={styles.header}>
          <Label as="p" leader tone={emergency ? 'alert' : 'dim'}>
            {form.label}
          </Label>
          {form.lead ? <p className={styles.lead}>{form.lead}</p> : null}
        </div>
      ) : null}
      <p className={styles.notice}>{form.notice}</p>

      <form
        ref={formRef}
        className={styles.form}
        aria-label={form.label}
        noValidate
        onSubmit={handleSubmit}
        onChange={handleChange}
      >
        {controls.map((control) =>
          control.kind === 'field' ? renderField(control.field) : renderChoice(control.choice),
        )}

        <div className={styles.consent} role="group" aria-labelledby={consentTitleId}>
          <p id={consentTitleId} className={styles.label}>
            {FORM_COPY.consentTitle}
          </p>
          <dl className={styles.facts}>
            {consentRows(form.consent).map((row) => (
              <div key={row.term} className={styles.fact}>
                <dt>{row.term}</dt>
                <dd>{row.detail}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.hint}>{FORM_COPY.consentRefuse}</p>
          <Link href={PRIVACY_HREF} prefetch={false} className={styles.link}>
            {FORM_COPY.privacyLink}
          </Link>
          <label className={styles.option}>
            <input
              type="checkbox"
              name={CONSENT_FIELD}
              required
              className={styles.tick}
              aria-invalid={consentError ? true : undefined}
              aria-describedby={consentError ? errorIdOf(CONSENT_FIELD) : undefined}
            />
            <span>{FORM_COPY.consentCheck}</span>
          </label>
          <FieldError id={errorIdOf(CONSENT_FIELD)} message={consentError} />
        </div>

        <div className={styles.actions}>
          <Button type="submit" size="lg" variant={emergency ? 'alert' : 'primary'} aria-disabled={pending || undefined}>
            {pending ? FORM_COPY.sending : form.submitLabel}
          </Button>
        </div>
      </form>

      {result ? (
        <div ref={resultRef} className={styles.result} role="status" tabIndex={-1} data-form-result={result.status}>
          {result.status === 'preview' ? (
            <>
              <p className={styles.resultTitle}>{FORM_COPY.preview.title}</p>
              <p>{FORM_COPY.preview.body}</p>
            </>
          ) : result.status === 'received' ? (
            <>
              <p className={styles.resultTitle}>{FORM_COPY.received.title}</p>
              <p>
                {FORM_COPY.received.receipt} {result.receipt}
              </p>
            </>
          ) : (
            <>
              <p className={styles.resultTitle}>{FORM_COPY.failed.title}</p>
              <p>{result.message}</p>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null
  return (
    <p id={id} className={styles.error}>
      {message}
    </p>
  )
}
