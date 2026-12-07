import type { Metadata } from 'next'
import { DocList } from '@/components/docs'
import { Container, SectionTitle } from '@/components/ui'
import { listContent } from '@/lib/content'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: '문서',
  description: '로켓시큐 서비스를 신청하기 전에 읽어 둘 가이드와 약관, 개인정보처리방침입니다.',
}

export default async function DocsPage() {
  const [docs, services] = await Promise.all([listContent('docs'), listContent('services')])
  return (
    <main className={styles.main}>
      <Container>
        <SectionTitle
          level={1}
          title="문서"
          lead="서비스를 신청하기 전에 읽어 둘 가이드와 약관을 모았습니다."
        />
        <div className={styles.list}>
          <DocList docs={docs} services={services.map((service) => ({ id: service.id, name: service.name }))} />
        </div>
      </Container>
    </main>
  )
}
