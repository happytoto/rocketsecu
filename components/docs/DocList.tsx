import Link from 'next/link'
import { Label } from '@/components/ui'
import type { Doc, DocCategory } from '@/content/schema'
import { CATEGORY_LABEL, CATEGORY_ORDER, FIXED_DOC_PATHS, docPath, formatDate, publicSummary } from './doc-info'
import styles from './DocList.module.css'

export type DocListService = { id: string; name: string }

type Group = { category: DocCategory; docs: Doc[] }

/** 분류별로 묶는다. 가이드는 서비스 순서대로 모으고, 문서가 없는 분류는 뺀다. */
export function groupDocs(docs: readonly Doc[], services: readonly DocListService[]): Group[] {
  const serviceOrder = new Map(services.map((service, index) => [service.id, index]))
  const fixedOrder = Object.keys(FIXED_DOC_PATHS)
  // 서비스에 묶인 글은 서비스 순서, 고정 주소 문서는 약관, 처리방침 순서, 나머지는 그 뒤.
  const rank = (doc: Doc) => {
    if (doc.service) return serviceOrder.get(doc.service) ?? services.length
    const fixed = fixedOrder.indexOf(doc.id)
    return services.length + (fixed === -1 ? fixedOrder.length : fixed)
  }
  return CATEGORY_ORDER.map((category) => ({
    category,
    docs: docs
      .filter((doc) => doc.category === category)
      .sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'ko')),
  })).filter((group) => group.docs.length > 0)
}

function DocRow({ doc, serviceName }: { doc: Doc; serviceName: string | undefined }) {
  const summary = publicSummary(doc)
  // 왼쪽 칸에는 가이드가 어느 서비스의 글인지, 약관과 방침은 버전을 적는다.
  const tag = doc.category === 'legal' ? doc.version : serviceName
  return (
    <li className={styles.row}>
      <Label as="p" className={styles.tag}>
        {tag}
      </Label>
      <div className={styles.text}>
        <h3 className={styles.title}>
          <Link href={docPath(doc.id)} className={styles.link}>
            {doc.title}
          </Link>
        </h3>
        {summary ? <p className={styles.summary}>{summary}</p> : null}
      </div>
      <p className={styles.date}>
        <span className={styles.dateLabel}>고친 날</span> <time dateTime={doc.updatedAt}>{formatDate(doc.updatedAt)}</time>
      </p>
    </li>
  )
}

/** `/docs` 목록. 분류마다 제목 하나와 줄 목록. */
export function DocList({ docs, services }: { docs: readonly Doc[]; services: readonly DocListService[] }) {
  const names = new Map(services.map((service) => [service.id, service.name]))
  return (
    <div className={styles.groups}>
      {groupDocs(docs, services).map(({ category, docs: items }) => (
        <section key={category} aria-labelledby={`docs-${category}`} className={styles.group}>
          <h2 id={`docs-${category}`} className={styles.heading}>
            {CATEGORY_LABEL[category]}
          </h2>
          <ul className={styles.list}>
            {items.map((doc) => (
              <DocRow key={doc.id} doc={doc} serviceName={doc.service ? names.get(doc.service) : undefined} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
