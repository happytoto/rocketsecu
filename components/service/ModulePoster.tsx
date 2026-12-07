// 서비스 화면 맨 위의 큰 그림. 분해된 로켓의 마지막 프레임에서 이 서비스의 모듈 둘레를 확대해 보여준다.
//
// S4에서 바꿀 자리: 이 정지 그림 대신 모듈에서 시작하는 10초 안팎의 장면 영상
// (PC 16:9, 휴대폰 9:16, WebM과 MP4)을 틀고, 지금 그림은 포스터로 남긴다.
// 라벨과 제목은 영상에 굽지 않고 지금처럼 DOM 글자로 올린다.

import type { CSSProperties } from 'react'
import { ROCKET_MODULES } from '@/content/rocket-map'
import type { ServiceModule } from '@/content/schema'
import { ROCKET_MAP_ID, modulePoster } from './module-view'
import styles from './service.module.css'

/** 이 폭 아래에서는 휴대폰용 프레임을 쓴다. service.module.css의 미디어 쿼리와 같은 값이다. */
const MOBILE_MEDIA = '(max-width: 767px)'

const percent = (value: number) => `${Math.round(value * 1000) / 1000}%`

export interface ModulePosterProps {
  module: ServiceModule
  /** 그림 설명(콘텐츠의 motion.posterAlt) */
  alt: string
  /** 그림 위에 올리는 장면 라벨(콘텐츠의 motion.labels) */
  labels: readonly string[]
  className?: string
}

export function ModulePoster({ module, alt, labels, className }: ModulePosterProps) {
  const { pc, mobile } = modulePoster(module)
  const part = ROCKET_MODULES[ROCKET_MAP_ID[module]].part
  const style = {
    '--rk-pc-aspect': pc.aspect,
    '--rk-pc-w': percent(pc.image.width),
    '--rk-pc-h': percent(pc.image.height),
    '--rk-pc-x': percent(pc.image.left),
    '--rk-pc-y': percent(pc.image.top),
    '--rk-pc-fx': percent(pc.focus.x * 100),
    '--rk-pc-fy': percent(pc.focus.y * 100),
    '--rk-m-aspect': mobile.aspect,
    '--rk-m-w': percent(mobile.image.width),
    '--rk-m-h': percent(mobile.image.height),
    '--rk-m-x': percent(mobile.image.left),
    '--rk-m-y': percent(mobile.image.top),
    '--rk-m-fx': percent(mobile.focus.x * 100),
    '--rk-m-fy': percent(mobile.focus.y * 100),
  } as CSSProperties

  return (
    <figure
      className={className ? `${styles.poster} ${className}` : styles.poster}
      style={style}
      data-module={module}
    >
      <div className={styles.posterWindow}>
        <picture>
          <source media={MOBILE_MEDIA} srcSet={mobile.src} />
          <img className={styles.posterFrame} src={pc.src} alt={alt} decoding="async" fetchPriority="high" />
        </picture>
        <div className={styles.posterShade} aria-hidden="true" />
        {/* 모듈 표시 자리에 붙는 부품 이름. 그림 설명에 같은 내용이 있어 낭독에서는 뺀다. */}
        <p className={styles.posterPart} aria-hidden="true">
          <span className={styles.posterDot} />
          <span className={styles.posterChip}>{part}</span>
        </p>
      </div>
      <ul className={styles.posterLabels}>
        {labels.map((label) => (
          <li key={label} className={styles.posterLabel}>
            <span className={styles.posterChip}>{label}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
