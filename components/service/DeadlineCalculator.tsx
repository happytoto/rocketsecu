'use client'

// 선택 칸(해킹대응): 신고 기한 계산기.
// 사고를 안 일시를 넣으면 규칙마다 기한을 보여준다. 계산은 이 화면 안에서만 하고 아무것도 보내지 않는다.
// 규칙의 문구와 근거는 전부 콘텐츠(extra.rules)에서 읽는다.

import { useEffect, useId, useState } from 'react'
import fields from '@/components/forms/forms.module.css'
import { Container } from '@/components/ui/Container'
import { Panel } from '@/components/ui/Panel'
import { SectionTitle } from '@/components/ui/SectionTitle'
import type { DeadlineRule, ServiceExtra } from '@/content/schema'
import { SERVICE_COPY } from './copy'
import { deadlineAt, formatDuration, formatKst, isoKst, parseKst, timeLeft } from './deadline'
import styles from './service.module.css'

type CalculatorExtra = Extract<ServiceExtra, { kind: 'deadlineCalculator' }>

const COPY = SERVICE_COPY.deadline

export function DeadlineCalculator({ extra }: { extra: CalculatorExtra }) {
  // 남은 시간을 보여줄 기준 시각. 값을 넣기 전에는 쓰지 않는다(서버가 그린 화면과 달라지지 않게).
  const [now, setNow] = useState<number | null>(null)

  const started = now !== null

  // 값을 넣은 뒤로는 남은 시간을 30초마다 다시 계산한다.
  useEffect(() => {
    if (!started) return
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [started])

  return (
    <section className={styles.section} aria-labelledby="extra-title">
      <Container>
        <SectionTitle id="extra-title" title={extra.title} lead={extra.lead} />
        <div className={styles.rules}>
          {extra.rules.map((rule) => (
            <RulePanel key={rule.id} rule={rule} now={now} onInput={() => setNow(Date.now())} />
          ))}
        </div>
        <p className={styles.disclaimer}>{extra.disclaimer}</p>
      </Container>
    </section>
  )
}

function RulePanel({ rule, now, onInput }: { rule: DeadlineRule; now: number | null; onInput: () => void }) {
  const uid = useId()
  const [value, setValue] = useState('')
  const start = value === '' ? null : parseKst(value)
  const invalid = value !== '' && start === null
  const due = start === null ? null : deadlineAt(start, rule.hours)
  const left = due === null || now === null ? null : timeLeft(due, now)

  return (
    <Panel as="article" className={styles.rule} aria-labelledby={`${uid}-title`} data-rule={rule.id}>
      <p className={styles.ruleHours}>
        <span className={styles.ruleNumber}>{rule.hours}</span>
        {COPY.hoursUnit}
      </p>
      <h3 id={`${uid}-title`} className={styles.ruleTitle}>
        {rule.title}
      </h3>
      <p className={styles.ruleScope}>{rule.scope}</p>
      <div className={fields.field}>
        <label htmlFor={`${uid}-start`} className={fields.label}>
          {rule.startLabel}
          <span className={fields.optional}>{COPY.kst}</span>
        </label>
        <input
          id={`${uid}-start`}
          type="datetime-local"
          className={fields.input}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            onInput()
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${uid}-error` : undefined}
        />
        {invalid ? (
          <p id={`${uid}-error`} className={fields.error}>
            {COPY.invalid}
          </p>
        ) : null}
      </div>

      {/* 기한은 값을 넣을 때만 바뀌므로 이 줄만 낭독기에 알린다. 남은 시간은 계속 바뀌어 알리지 않는다. */}
      <div className={styles.due} data-due="">
        <p className={styles.dueLine} aria-live="polite">
          <span className={styles.dueTerm}>{COPY.due}</span>
          {due !== null ? (
            <>
              <time dateTime={isoKst(due)} className={styles.dueTime}>
                {formatKst(due)}
              </time>
              <span className={styles.dueZone}>{COPY.kst}</span>
            </>
          ) : null}
        </p>
        {left ? (
          <p className={styles.dueLeft} data-overdue={left.overdue || undefined}>
            {left.overdue ? `${COPY.overdue} (${formatDuration(left)})` : `${COPY.left} ${formatDuration(left)}`}
          </p>
        ) : null}
      </div>

      {/* 여기까지는 옆 칸과 줄을 맞춘다. 아래는 칸마다 길이가 다르다. */}
      <div className={styles.ruleRest}>
        {rule.conditions.length > 0 ? (
          <ul className={styles.ruleList}>
            {rule.conditions.map((condition) => (
              <li key={condition}>{condition}</li>
            ))}
          </ul>
        ) : null}

        <div className={styles.ruleDetails}>
          {rule.details.map((detail) => (
            <p key={detail}>{detail}</p>
          ))}
        </div>
        <p className={styles.ruleLaws}>
          <span className={styles.dueTerm}>{COPY.basis}</span> {rule.laws.join(', ')}
        </p>
        <a href={rule.channel.href} className={styles.ruleLink} target="_blank" rel="noopener noreferrer">
          {rule.channel.label}
        </a>
      </div>
    </Panel>
  )
}
