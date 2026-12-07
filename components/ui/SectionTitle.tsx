import type { ComponentProps, ReactNode } from 'react'
import { Label } from './Label'
import styles from './SectionTitle.module.css'

type SectionTitleProps = {
  title: ReactNode
  /** 제목 위에 붙는 짧은 이름. 로켓 모듈 이름처럼 칸이 무엇에 대한 것인지 알려 줄 때만 쓴다. */
  label?: ReactNode
  labelTone?: ComponentProps<typeof Label>['tone']
  /** 제목 아래 한두 문장. */
  lead?: ReactNode
  level?: 1 | 2 | 3
  /** 제목 요소의 id. aria-labelledby로 칸과 잇는다. */
  id?: string
  className?: string
}

/** 칸 제목. 왼쪽 정렬이 기본이다. */
export function SectionTitle({ title, label, labelTone, lead, level = 2, id, className }: SectionTitleProps) {
  const Heading = `h${level}` as const
  return (
    <div className={[styles.root, className].filter(Boolean).join(' ')}>
      {label ? (
        <Label as="p" leader tone={labelTone}>
          {label}
        </Label>
      ) : null}
      <Heading id={id} className={styles.title}>
        {title}
      </Heading>
      {lead ? <p className={styles.lead}>{lead}</p> : null}
    </div>
  )
}
