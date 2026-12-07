import { Button, Container, Label, Panel } from '@/components/ui'
import type { Doc } from '@/content/schema'
import { renderMarkdown } from '@/lib/markdown'
import { DocToc } from './DocToc'
import { Prose } from './Prose'
import { CATEGORY_LABEL, effectiveDate, formatDate, isDraft, publicSummary } from './doc-info'
import type { DocService } from './load-doc'
import styles from './DocArticle.module.css'

export const DOC_TITLE_ID = 'doc-title'

function DateValue({ iso }: { iso: string }) {
  return <time dateTime={iso}>{formatDate(iso)}</time>
}

/** 제목 아래의 버전 표시. 약관과 방침은 버전, 시행일, 고친 날을 모두 적는다. */
function DocMeta({ doc }: { doc: Doc }) {
  const effective = effectiveDate(doc)
  return (
    <dl className={styles.meta}>
      {doc.version !== undefined ? (
        <div className={styles.fact}>
          <dt>버전</dt>
          <dd>{doc.version}</dd>
        </div>
      ) : null}
      {doc.effectiveDate !== undefined ? (
        <div className={styles.fact}>
          <dt>시행일</dt>
          <dd>{effective ? <DateValue iso={effective} /> : '확정한 뒤 알립니다'}</dd>
        </div>
      ) : null}
      <div className={styles.fact}>
        <dt>고친 날</dt>
        <dd>
          <DateValue iso={doc.updatedAt} />
        </dd>
      </div>
    </dl>
  )
}

function DraftNote({ doc }: { doc: Doc }) {
  const legal = doc.category === 'legal'
  return (
    <Panel role="note" className={styles.draft}>
      <p className={styles.draftTitle}>확정 전 초안입니다</p>
      <p className={styles.draftBody}>
        {legal
          ? '아직 시행하지 않은 문서입니다. 정하지 못한 조항은 본문에 표시해 두었습니다. 확정하면 시행일을 적고 버전을 올려 이 주소에 올립니다.'
          : '내용을 확인하고 있는 문서입니다. 확정하면 고친 날을 바꿔 이 주소에 올립니다.'}
      </p>
    </Panel>
  )
}

/**
 * 문서 한 편. `/docs/[slug]`, `/terms`, `/privacy`가 같이 쓴다.
 * 좁은 화면은 제목, 접힌 목차, 본문 순서. 넓은 화면은 본문 옆에 목차가 붙어 따라온다.
 */
export function DocArticle({ doc, service = null }: { doc: Doc; service?: DocService | null }) {
  const { body, toc } = renderMarkdown(doc.body)
  // 약관과 방침은 요약 자리에 버전 표시와 초안 안내가 온다.
  const summary = doc.category === 'legal' ? null : publicSummary(doc)
  const label = service ? `${CATEGORY_LABEL[doc.category]} · ${service.name}` : CATEGORY_LABEL[doc.category]

  return (
    <main className={styles.main}>
      <Container as="article" size="text" className={styles.article} aria-labelledby={DOC_TITLE_ID}>
        <header className={styles.header}>
          <Label as="p" leader>
            {label}
          </Label>
          <h1 id={DOC_TITLE_ID} className={styles.title}>
            {doc.title}
          </h1>
          {summary ? <p className={styles.summary}>{summary}</p> : null}
          <DocMeta doc={doc} />
          {isDraft(doc) ? <DraftNote doc={doc} /> : null}
        </header>
        {toc.length >= 2 ? <DocToc items={toc} className={styles.toc} /> : null}
        <Prose className={styles.body}>{body}</Prose>
        <footer className={styles.more}>
          {service ? (
            // 서비스 화면이 생기기 전까지는 미리 받기를 끈다(없는 주소를 미리 받으면 콘솔에 404가 남는다).
            <Button href={service.href} prefetch={false}>
              {service.name} 서비스 보기
            </Button>
          ) : null}
          <Button href="/docs" variant="ghost">
            문서 목록
          </Button>
        </footer>
      </Container>
    </main>
  )
}
