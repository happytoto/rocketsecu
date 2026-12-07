import type { ReactNode } from 'react'
import { LAYOUT_COPY } from './chrome'
import styles from './SiteMain.module.css'

export const CONTENT_ID = 'content'

/** 키보드 사용자가 헤더를 건너뛰는 링크. body의 첫 요소로 둔다. */
export function SkipLink() {
  return (
    <a href={`#${CONTENT_ID}`} className={styles.skip}>
      {LAYOUT_COPY.skip}
    </a>
  )
}

/** 헤더와 하단 사이의 본문 자리. 각 화면이 이 안에 main을 둔다. */
export function SiteMain({ children }: { children: ReactNode }) {
  return (
    <div id={CONTENT_ID} tabIndex={-1} className={styles.content}>
      {children}
    </div>
  )
}
