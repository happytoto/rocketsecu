import type { ReactNode } from 'react'
import styles from './Prose.module.css'

/** 마크다운 본문의 꾸밈. `renderMarkdown`이 만든 요소를 감싼다. 관리자 미리보기도 이 부품을 쓴다. */
export function Prose({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={[styles.prose, className].filter(Boolean).join(' ')}>{children}</div>
}
