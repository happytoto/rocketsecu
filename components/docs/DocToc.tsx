import { Label } from '@/components/ui'
import type { TocItem } from '@/lib/markdown'
import styles from './DocToc.module.css'

function TocList({ items }: { items: TocItem[] }) {
  return (
    <ol className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={item.level === 3 ? styles.sub : undefined}>
          <a href={`#${item.id}`} className={styles.link}>
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  )
}

/**
 * 목차. 좁은 화면에서는 본문 위에 접힌 목록, 넓은 화면에서는 본문 옆에 붙어 따라온다.
 * 같은 목록을 두 번 그리고 화면 폭에 따라 하나만 보여 준다. 움직임은 넣지 않는다.
 */
export function DocToc({ items, className }: { items: TocItem[]; className?: string }) {
  return (
    <div className={[styles.toc, className].filter(Boolean).join(' ')}>
      <nav className={styles.fold} aria-label="목차">
        <details>
          <summary className={styles.summary}>
            목차 <span className={styles.count}>{items.length}개 항목</span>
          </summary>
          <TocList items={items} />
        </details>
      </nav>
      <nav className={styles.side} aria-label="목차">
        <Label as="p">목차</Label>
        <TocList items={items} />
      </nav>
    </div>
  )
}
