import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import styles from './Button.module.css'

type Variant = 'primary' | 'ghost' | 'alert'
type Size = 'sm' | 'md' | 'lg'

type Common = {
  /** primary는 화면의 주 행동, ghost는 보조 행동, alert는 해킹대응 긴급 접수에만 쓴다. */
  variant?: Variant
  size?: Size
  className?: string
  children: ReactNode
}

type LinkButtonProps = Common &
  Omit<ComponentProps<typeof Link>, 'className' | 'children'> & { href: string }

type PlainButtonProps = Common &
  Omit<ComponentProps<'button'>, 'className' | 'children'> & { href?: undefined }

export type ButtonProps = LinkButtonProps | PlainButtonProps

/** href가 있으면 링크, 없으면 button으로 그린다. 모양은 같다. */
export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'md', className, children, ...rest } = props
  const classes = [styles.button, styles[variant], styles[size], className].filter(Boolean).join(' ')

  if (rest.href !== undefined) {
    return (
      <Link {...rest} className={classes}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" {...rest} className={classes}>
      {children}
    </button>
  )
}
