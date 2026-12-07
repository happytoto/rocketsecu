'use client'

// 신청 칸에 놓는 양식 묶음. 양식이 하나면 그대로 보여주고,
// 둘이면 무엇을 할지 먼저 고르게 한 뒤 고른 양식만 보여준다(탭이 아니라 라디오 묶음).

import { useId, useState } from 'react'
import { Panel } from '@/components/ui/Panel'
import type { ApplyForm as ApplyFormDef, FormKind } from '@/content/schema'
import type { SubmitAction } from '@/lib/forms'
import { ApplyForm } from './ApplyForm'
import styles from './forms.module.css'

export interface ApplyChooserProps {
  forms: ApplyFormDef[]
  source: string
  action?: SubmitAction
  /** 고르는 묶음의 이름과 설명이 되는 요소의 id(신청 칸의 제목과 안내) */
  labelledBy?: string
  describedBy?: string
}

export function ApplyChooser({ forms, source, action, labelledBy, describedBy }: ApplyChooserProps) {
  const name = useId()
  const [picked, setPicked] = useState<FormKind | null>(null)

  if (forms.length === 1) {
    return (
      <Panel>
        <ApplyForm form={forms[0]} source={source} action={action} />
      </Panel>
    )
  }

  return (
    <div className={styles.chooser}>
      <fieldset
        className={styles.picker}
        role="radiogroup"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
      >
        {forms.map((form) => (
          <label key={form.kind} className={styles.pick}>
            <input
              type="radio"
              name={name}
              value={form.kind}
              checked={picked === form.kind}
              onChange={() => setPicked(form.kind)}
              className={styles.tick}
              aria-describedby={form.lead ? `${name}-${form.kind}-lead` : undefined}
            />
            <span className={styles.pickText}>
              <span className={styles.pickLabel}>{form.label}</span>
              {form.lead ? (
                <span id={`${name}-${form.kind}-lead`} className={styles.pickLead}>
                  {form.lead}
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </fieldset>
      {/* 고르지 않은 양식도 그려 두고 숨긴다. 오갈 때 적어 둔 내용이 사라지지 않는다. */}
      {forms.map((form) => (
        <Panel key={form.kind} hidden={picked !== form.kind} data-apply-form={form.kind}>
          <ApplyForm form={form} source={source} action={action} header={false} />
        </Panel>
      ))}
    </div>
  )
}
