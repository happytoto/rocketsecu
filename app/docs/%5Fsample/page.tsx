import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DocArticle } from '@/components/docs'
import { sampleDoc } from './sample'

export const metadata: Metadata = {
  title: '문서 틀 견본',
  robots: { index: false, follow: false },
}

// 주소는 `/docs/_sample`. 밑줄로 시작해 문서 slug와 겹치지 않는다. 운영 빌드에서는 404다.
export default function DocSamplePage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <DocArticle doc={sampleDoc} service={{ name: '해킹대응', href: '/response' }} />
}
