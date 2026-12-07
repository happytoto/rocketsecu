// 서비스 넷의 링크 목록. 좁은 화면에서는 무대 바로 다음에 이 목록이 온다.
// 넓은 화면에서는 그림 위 라벨이 같은 링크를 맡으므로 숨긴다(스크립트가 꺼진 브라우저에서는 다시 보인다).
// 줄마다 분해도 축소판에서 그 부품만 밝혀, 그림 위 이름표와 짝이 보이게 한다.

import Link from 'next/link'
import { Container, Label } from '@/components/ui'
import { FRAME_SETS } from '@/components/rocket/sequence'
import type { HomeService } from './model'
import { RocketStill } from './RocketStill'
import styles from './ServiceList.module.css'

/** 축소판은 휴대폰용 그림의 범위(전체 프레임의 가운데 띠)를 통째로 보여준다 */
const STRIP_FOCUS = {
  x: (FRAME_SETS.mobile.cropX0 + FRAME_SETS.mobile.cropX1) / 2,
  y: 0.5,
}

/** 넓은 화면에서 프레임 전체를 보여줄 때의 중심 */
const FRAME_FOCUS = { x: 0.5, y: 0.5 }

export interface ServiceListProps {
  services: HomeService[]
  /** 스크립트가 꺼진 브라우저에서 목록 위에 보여줄 분해도의 설명 */
  explodedAlt: string
}

export function ServiceList({ services, explodedAlt }: ServiceListProps) {
  return (
    <Container className={styles.wrap} data-home-services="">
      {/* 스크립트가 꺼지면 로켓이 분해되지 않는다. 분해된 그림을 목록 위에 한 장 둔다. */}
      <noscript>
        <RocketStill className={styles.fallbackWide} frame="exploded" focus={FRAME_FOCUS} alt={explodedAlt} />
        <RocketStill className={styles.fallbackTall} frame="exploded" focus={STRIP_FOCUS} alt={explodedAlt} />
      </noscript>
      <ul className={styles.list}>
        {services.map((service) => (
          <li key={service.id} className={styles.item}>
            <Link className={styles.link} href={service.href} prefetch={false}>
              <RocketStill className={styles.thumb} frame="exploded" focus={STRIP_FOCUS} highlight={service.box} />
              <span className={styles.text}>
                <Label>{service.part}</Label>
                <span className={styles.name}>{service.name}</span>
                {service.line ? <span className={styles.line}>{service.line}</span> : null}
              </span>
              <span className={styles.chevron} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  )
}
