'use client'

// 첫 화면의 로켓 무대. 한 화면에 움직이는 것은 로켓 하나다.
//
//   진행도 0          조립된 로켓 위에 제목과 한 줄 소개
//   0 ~ HERO_END      글자가 물러난다(진행도에 맞춘 불투명도와 짧은 이동)
//   ~ SEQUENCE_END    로켓만 분해된다
//   REVEAL_START ~ 1  마지막 프레임에 멈춘 뒤 모듈 넷에 서비스가 붙는다
//
// 넓은 화면에서는 부품 바깥 여백의 라벨이 서비스 화면으로 가는 링크다.
// 좁은 화면에서는 그림 위에 짧은 이름표만 두고(낭독기에는 숨김), 링크는 무대 다음의 목록(ServiceList)이 맡는다.
// 어느 쪽을 보일지는 HomeRocket.module.css와 ServiceList.module.css의 같은 미디어 조건이 정한다.

import { useState } from 'react'
import type { CSSProperties, FocusEvent } from 'react'
import Link from 'next/link'
import { RocketMarker } from '@/components/rocket/RocketMarker'
import { RocketSequence } from '@/components/rocket/RocketSequence'
import { Label } from '@/components/ui'
import type { HomeModel } from './model'
import styles from './HomeRocket.module.css'

/** 장면이 이어지는 스크롤 길이(무대 높이의 배수) */
export const SCROLL_SCREENS = 3.4
/** 이 진행도에서 마지막 프레임에 닿는다. 모듈 좌표는 마지막 프레임에서만 맞는다 */
export const SEQUENCE_END = 0.76
/** 제목이 다 물러나는 진행도 */
export const HERO_END = 0.09
/** 라벨이 나타나기 시작하는 진행도. SEQUENCE_END보다 뒤다 */
export const REVEAL_START = 0.78
/** 이 진행도부터 라벨을 누를 수 있다 */
export const REVEAL_ACTIVE = 0.8
/** 키보드 초점이 숨은 라벨에 오면 이 진행도까지 스크롤한다 */
export const FOCUS_PROGRESS = 0.92

const SIDE_CLASS = { left: styles.left, right: styles.right } as const
const HANG_CLASS = { above: styles.above, below: styles.below } as const

/**
 * 키보드로 라벨에 초점이 왔는데 아직 분해가 끝나지 않았거나 무대가 지나갔으면,
 * 라벨이 보이는 스크롤 위치로 옮긴다. 마우스로 누를 때는 건드리지 않는다.
 */
function revealFocused(event: FocusEvent<HTMLElement>) {
  if (!(event.target instanceof HTMLElement) || !event.target.matches('a:focus-visible')) return
  const root = event.currentTarget.closest<HTMLElement>('[data-rocket]')
  // 움직임 줄이기(still)에서는 일반 스크롤이라 브라우저가 알아서 보여준다.
  if (!root || root.dataset.mode !== 'scrub') return
  const track = root.firstElementChild
  const stage = track?.firstElementChild
  if (!(track instanceof HTMLElement) || !(stage instanceof HTMLElement)) return

  const stickyTop = Number.parseFloat(getComputedStyle(stage).top) || 0
  const start = track.getBoundingClientRect().top + window.scrollY - stickyTop
  const length = track.offsetHeight - stage.offsetHeight
  if (length <= 0) return
  const y = window.scrollY
  if (y >= start + length * REVEAL_ACTIVE && y <= start + length) return
  window.scrollTo({ top: Math.round(start + length * FOCUS_PROGRESS), behavior: 'instant' })
}

export interface HomeRocketProps {
  hero: HomeModel['hero']
  services: HomeModel['services']
  extent: HomeModel['extent']
  /** 제목 요소의 id. 바깥 section이 aria-labelledby로 잇는다 */
  titleId: string
}

export function HomeRocket({ hero, services, extent, titleId }: HomeRocketProps) {
  const [revealed, setRevealed] = useState(false)

  const markers = (
    <div
      className={styles.marks}
      data-revealed={revealed}
      data-home-marks=""
      onFocus={revealFocused}
      style={
        {
          '--home-ex0': extent.x0,
          '--home-ex1': extent.x1,
          '--home-reveal-start': REVEAL_START,
        } as CSSProperties
      }
    >
      {services.map((service) => (
        <RocketMarker
          key={service.id}
          module={service.module}
          className={`${styles.anchor} ${SIDE_CLASS[service.placement.side]} ${HANG_CLASS[service.placement.hang]}`}
          style={{ '--home-px': service.point.x } as CSSProperties}
        >
          <span className={styles.rule} aria-hidden="true" />
          <span className={styles.dot} aria-hidden="true" />
          {/* 넓은 화면: 부품 바깥 여백의 라벨. 서비스 화면으로 가는 링크다. */}
          <Link className={styles.callout} href={service.href}>
            <Label>{service.part}</Label>
            <span className={styles.name}>{service.name}</span>
            {service.line ? <span className={styles.line}>{service.line}</span> : null}
          </Link>
          {/* 좁은 화면: 그림 위의 짧은 이름표. 링크는 무대 다음의 목록에 있다. */}
          <span className={styles.pin} aria-hidden="true">
            {service.name}
          </span>
        </RocketMarker>
      ))}
    </div>
  )

  return (
    <RocketSequence
      className={styles.rocket}
      scrollScreens={SCROLL_SCREENS}
      sequenceEnd={SEQUENCE_END}
      onProgress={(progress) => setRevealed(progress >= REVEAL_ACTIVE)}
      markers={markers}
    >
      <div className={styles.hero} style={{ '--home-hero-end': HERO_END } as CSSProperties}>
        <div className={styles.heroInner}>
          <h1 id={titleId} className={styles.title}>
            {hero.title}
          </h1>
          <div className={styles.sub}>
            {hero.lead ? <p className={styles.lead}>{hero.lead}</p> : null}
            {/* 스크립트가 꺼진 브라우저에서는 data-home-hint로 찾아 숨긴다 */}
            <p className={styles.hint} data-home-hint="">
              <Label leader className={styles.hintLabel}>
                {hero.scrollHint}
              </Label>
            </p>
          </div>
        </div>
      </div>
    </RocketSequence>
  )
}
