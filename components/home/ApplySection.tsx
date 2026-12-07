// 마지막 신청 칸. 로켓이 다시 조립된 모습 옆에서 신청할 서비스를 고른다.
// 양식은 여기서 만들지 않는다. 각 서비스 화면의 신청 칸으로 보내고, 긴급 접수는 따로 눈에 띄게 둔다.

import Link from 'next/link'
import { Button, Container, SectionTitle } from '@/components/ui'
import type { HomeModel } from './model'
import { RocketStill } from './RocketStill'
import styles from './ApplySection.module.css'

/** 메뉴와 긴급 접수 바가 /#apply로 온다 */
export const APPLY_ID = 'apply'
const TITLE_ID = 'home-apply-title'

/** 조립된 로켓의 한가운데(프레임 1에서 가로 846~1073px, 세로 92~1013px) */
const ASSEMBLED_FOCUS = { x: 0.4997, y: 0.512 }

export function ApplySection({ closing }: { closing: HomeModel['closing'] }) {
  return (
    <section id={APPLY_ID} className={styles.section} aria-labelledby={TITLE_ID}>
      <Container className={styles.grid}>
        <SectionTitle
          id={TITLE_ID}
          className={styles.head}
          label={closing.eyebrow ?? undefined}
          title={closing.title}
        />
        {/* 조립된 로켓은 첫 화면 맨 위에서 이미 설명했다. 여기서는 꾸밈이다. */}
        <div className={styles.figure} aria-hidden="true">
          <RocketStill className={styles.image} frame="assembled" focus={ASSEMBLED_FOCUS} />
        </div>
        <div className={styles.body}>
          {closing.lead ? <p className={styles.lead}>{closing.lead}</p> : null}
          <ul className={styles.choices}>
            {closing.choices.map((choice) => (
              <li key={choice.id} className={styles.choice}>
                <Link className={styles.link} href={choice.href} prefetch={false}>
                  <span className={styles.text}>
                    <span className={styles.name}>{choice.name}</span>
                    {choice.summary ? <span className={styles.summary}>{choice.summary}</span> : null}
                  </span>
                  <span className={styles.action}>
                    {choice.action}
                    <span className={styles.chevron} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Button className={styles.emergency} variant="alert" size="lg" href={closing.emergency.href} prefetch={false}>
            {closing.emergency.label}
          </Button>
          {/* 양식 자리: 총괄이 S1-6의 양식 부품을 이 div 안에 끼운다(설정은 site.home.closing.form). */}
          <div className={styles.formSlot} data-apply-form-slot="" />
        </div>
      </Container>
    </section>
  )
}
