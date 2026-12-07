// 코어: 네 서비스가 함께 쓰는 공통 기능이 고객에게 주는 것.
// 분해도 바로 다음에 놓고, 같은 그림에서 빛나는 코어를 크게 잘라 보여준 뒤 거기서 선을 이어 내용에 닿는다.
// 코어 색(--core)은 이 칸에만 쓴다.

import { Container, Panel, SectionTitle } from '@/components/ui'
import type { HomeModel } from './model'
import { RocketStill } from './RocketStill'
import styles from './CoreSection.module.css'

const TITLE_ID = 'home-core-title'

export function CoreSection({ core }: { core: HomeModel['core'] }) {
  return (
    <section className={styles.section} aria-labelledby={TITLE_ID}>
      <Container className={styles.grid}>
        <SectionTitle id={TITLE_ID} className={styles.head} title={core.title} lead={core.lead ?? undefined} />
        {/* 분해된 그림은 무대에서 이미 설명했다. 여기서는 꾸밈이다. */}
        <div className={styles.figure} aria-hidden="true">
          <RocketStill className={styles.image} frame="exploded" focus={core.point} />
          <span className={styles.glow} />
          <span className={styles.ring} />
          <span className={styles.wire} />
        </div>
        <Panel as="dl" tone="core" className={styles.panel}>
          {core.items.map((item) => (
            <div key={item.key} className={styles.row}>
              <dt className={styles.name}>{item.name}</dt>
              <dd className={styles.benefit}>{item.benefit}</dd>
            </div>
          ))}
        </Panel>
      </Container>
    </section>
  )
}
