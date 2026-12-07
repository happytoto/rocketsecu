import type { Metadata } from 'next'
import { Button, Container, SectionTitle } from '@/components/ui'
import styles from './not-found.module.css'

export const metadata: Metadata = {
  title: '없는 화면',
}

// 기본 404 화면은 기기의 밝은 테마를 따라 흰 바탕으로 바뀐다. 공통 틀과 같은 어두운 화면으로 직접 그린다.
export default function NotFound() {
  return (
    <main className={styles.main}>
      <Container>
        <SectionTitle
          level={1}
          label="404"
          title="찾는 화면이 없습니다"
          lead="주소가 바뀌었거나 없는 화면입니다. 주소를 다시 확인하거나 첫 화면에서 찾아 주세요."
        />
        <div className={styles.actions}>
          <Button href="/">첫 화면으로 가기</Button>
        </div>
      </Container>
    </main>
  )
}
