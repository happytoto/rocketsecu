import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DocArticle, docMetadata, loadDocView } from '@/components/docs'
import { getContent } from '@/lib/content'

// 고정 주소. 본문은 docs 컬렉션의 terms 문서다. `/docs/terms`는 이 주소로 넘어온다.
const DOC_ID = 'terms'

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getContent('docs', DOC_ID)
  return doc ? docMetadata(doc) : {}
}

export default async function TermsPage() {
  const view = await loadDocView(DOC_ID)
  if (!view) notFound()
  return <DocArticle doc={view.doc} service={view.service} />
}
