import type { ComponentProps, ElementType, ReactNode } from 'react'
import styles from './Container.module.css'

type ContainerProps = {
  /**
   * page는 화면 틀(좌우 여백을 포함해 최대 1200px).
   * text는 같은 틀 안에서 한 줄 길이를 본문 폭으로 묶는다. 왼쪽 끝은 page와 같다.
   */
  size?: 'page' | 'text'
  as?: ElementType
  className?: string
  children: ReactNode
} & Omit<ComponentProps<'div'>, 'className' | 'children'>

export function Container({ size = 'page', as: Tag = 'div', className, children, ...rest }: ContainerProps) {
  const classes = [styles.container, size === 'text' ? styles.text : undefined, className]
    .filter(Boolean)
    .join(' ')
  return (
    <Tag {...rest} className={classes}>
      {children}
    </Tag>
  )
}
