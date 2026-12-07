// 마지막 신청 칸. 로켓이 다시 조립된 모습 옆에서 무엇이 필요한지 적어 보낸다.
//
// 주인공은 일반 문의 양식이다(설정은 site.home.closing.form). 어느 서비스가 맞는지 모르는 방문자가 쓴다.
// 서비스를 이미 정한 방문자를 위해 그 서비스의 신청 칸으로 가는 짧은 목록을 옆에 둔다.
// 해킹대응은 목록에 넣지 않고 긴급 접수 버튼 하나가 맡는다(같은 곳으로 가는 길을 두 번 놓지 않는다. model.ts).
//
// 읽는 순서와 Tab 순서: 제목, 안내, 양식, 서비스 목록, 긴급 접수.

import Link from 'next/link'
import { ApplyForm } from '@/components/forms'
import { Button, Container, Label, Panel, SectionTitle } from '@/components/ui'
import type { HomeModel } from './model'
import { RocketStill } from './RocketStill'
import styles from './ApplySection.module.css'

/** 메뉴와 긴급 접수 바가 /#apply로 온다 */
export const APPLY_ID = 'apply'
const TITLE_ID = 'home-apply-title'
const DIRECT_ID = 'home-apply-direct'

/** 조립된 로켓의 한가운데(프레임 1에서 가로 846~1073px, 세로 92~1013px) */
const ASSEMBLED_FOCUS = { x: 0.4997, y: 0.512 }

export function ApplySection({ closing }: { closing: HomeModel['closing'] }) {
  const { direct } = closing
  return (
    <section id={APPLY_ID} className={styles.section} aria-labelledby={TITLE_ID}>
      <Container className={styles.grid}>
        <SectionTitle
          id={TITLE_ID}
          className={styles.head}
          label={closing.eyebrow ?? undefined}
          title={closing.title}
        />
        {closing.lead ? <p className={styles.lead}>{closing.lead}</p> : null}

        {/* 양식 자리. 양식 부품은 서비스 화면의 신청 칸과 같은 것이다(components/forms). */}
        <div className={styles.form} data-apply-form-slot="">
          <Panel>
            <ApplyForm form={closing.form} source="home" header={false} />
          </Panel>
        </div>

        {/* 좁은 화면에서는 이 묶음이 풀려(display: contents) 로켓은 제목 옆에, 목록은 양식 아래에 놓인다. */}
        <div className={styles.side}>
          {/* 조립된 로켓은 첫 화면 맨 위에서 이미 설명했다. 여기서는 꾸밈이다. */}
          <div className={styles.figure} aria-hidden="true">
            <RocketStill className={styles.image} frame="assembled" focus={ASSEMBLED_FOCUS} />
          </div>
          <div className={styles.direct}>
            {direct.choices.length > 0 ? (
              <nav aria-labelledby={DIRECT_ID}>
                <Label as="h3" leader className={styles.directTitle} id={DIRECT_ID}>
                  {direct.title}
                </Label>
                <ul className={styles.choices}>
                  {direct.choices.map((choice) => (
                    <li key={choice.id} className={styles.choice}>
                      <Link className={styles.link} href={choice.href}>
                        <span className={styles.name}>{choice.name}</span>
                        <span className={styles.action}>
                          {choice.action}
                          <span className={styles.chevron} aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
            <Button className={styles.emergency} variant="alert" size="lg" href={closing.emergency.href}>
              {closing.emergency.label}
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
