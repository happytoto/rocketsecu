import { getContent } from '@/lib/content'
import type { Doc } from '@/content/schema'

export type DocService = { name: string; href: string }
export type DocView = { doc: Doc; service: DocService | null }

/** 문서와, 문서가 묶인 서비스의 이름과 주소를 읽는다. 문서가 없으면 null. */
export async function loadDocView(id: string): Promise<DocView | null> {
  const doc = await getContent('docs', id)
  if (!doc) return null
  const service = doc.service ? await getContent('services', doc.service) : null
  return { doc, service: service ? { name: service.name, href: `/${service.id}` } : null }
}
