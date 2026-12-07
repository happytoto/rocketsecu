import type { ElementType, ReactNode } from 'react'
import styles from './Label.module.css'

type LabelProps = {
  /** core는 공통 기능 표시에만, alert는 해킹대응 긴급 접수에만 쓴다. */
  tone?: 'dim' | 'blue' | 'core' | 'alert'
  /** 분해도의 지시선처럼 앞에 짧은 선을 붙인다. */
  leader?: boolean
  as?: ElementType
  /** 이 글자가 다른 요소의 이름이 될 때(aria-labelledby) */
  id?: string
  className?: string
  children: ReactNode
}

/** 부품 이름, 단계 번호, 단위처럼 짧게 붙는 글자. */
export function Label({ tone = 'dim', leader = false, as: Tag = 'span', id, className, children }: LabelProps) {
  const classes = [styles.label, styles[tone], leader ? styles.leader : undefined, className]
    .filter(Boolean)
    .join(' ')
  return (
    <Tag id={id} className={classes}>
      {children}
    </Tag>
  )
}
