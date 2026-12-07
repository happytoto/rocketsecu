import type { ComponentProps, ElementType, ReactNode } from 'react'
import styles from './Panel.module.css'

type PanelProps = {
  /**
   * core는 공통 기능(결제, 인증, 암호화, 콘텐츠 관리)을 나타낼 때만 쓴다.
   * veil은 로켓 영상이나 조명 위에 놓을 때 쓴다. 바탕을 어둡게 깔아 글자 대비를 지킨다.
   */
  tone?: 'default' | 'core' | 'veil'
  as?: ElementType
  className?: string
  children: ReactNode
} & Omit<ComponentProps<'div'>, 'className' | 'children'>

export function Panel({ tone = 'default', as: Tag = 'div', className, children, ...rest }: PanelProps) {
  const classes = [styles.panel, tone === 'default' ? undefined : styles[tone], className]
    .filter(Boolean)
    .join(' ')
  return (
    <Tag {...rest} className={classes}>
      {children}
    </Tag>
  )
}
