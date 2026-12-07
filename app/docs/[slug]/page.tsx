import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { DocArticle, docMetadata, docPath, hasFixedPath, loadDocView } from '@/components/docs'
import { getContent, listContent } from '@/lib/content'

type Props = { params: Promise<{ slug: string }> }

// 문서마다 정적 화면을 만든다. 약관과 처리방침도 넣어 `/docs/terms`가 `/terms`로 넘어가게 한다.
export async function generateStaticParams() {
  const docs = await listContent('docs')
  return docs.map((doc) => ({ slug: doc.id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const doc = await getContent('docs', slug)
  return doc && !hasFixedPath(doc.id) ? docMetadata(doc) : {}
}

export default async function DocPage({ params }: Props) {
  const { slug } = await params
  const view = await loadDocView(slug)
  if (!view) notFound()
  // 고정 주소가 있는 문서는 주소를 하나로 모은다.
  if (hasFixedPath(view.doc.id)) permanentRedirect(docPath(view.doc.id))
  return <DocArticle doc={view.doc} service={view.service} />
}
