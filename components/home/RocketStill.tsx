// 로켓 프레임 한 장의 일부를 잘라 보여주는 정지 그림.
// 첫 프레임(조립)과 마지막 프레임(분해)만 쓴다. 시퀀스가 이미 받은 파일과 주소가 같아 다시 받지 않는다.
//
// 좌표는 전체 프레임(16:9)에 대한 비율이다. 보여줄 중심(focus)과 배율(--still-zoom: 틀 폭에 대한 프레임 폭)을 정하면
// 그 자리가 틀 가운데에 온다. 세로로 긴 화면에서는 휴대폰용 그림(전체 프레임의 가운데 띠)을 쓰므로,
// 보이는 범위가 그 띠를 벗어나지 않게 배율을 잡는다.

import type { CSSProperties, ReactNode } from 'react'
import { frameUrl, FRAME_SETS } from '@/components/rocket/sequence'
import type { RocketBox, RocketPoint } from '@/content/rocket-map'
import styles from './RocketStill.module.css'

/** RocketSequence와 같은 조건. 세로로 긴 화면에서는 휴대폰용 그림을 고른다. */
const PORTRAIT = '(max-aspect-ratio: 3/4)'

const SOURCES = {
  assembled: { pc: frameUrl('pc', 0), mobile: frameUrl('mobile', 0) },
  exploded: {
    pc: frameUrl('pc', FRAME_SETS.pc.count - 1),
    mobile: frameUrl('mobile', FRAME_SETS.mobile.count - 1),
  },
} as const

export interface RocketStillProps {
  frame: keyof typeof SOURCES
  /** 틀 가운데에 올 자리(전체 프레임에 대한 비율) */
  focus: RocketPoint
  /** 이 영역만 밝게 남기고 나머지를 어둡게 덮는다 */
  highlight?: RocketBox
  alt?: string
  /** 화면에 처음부터 보이는 그림이면 eager */
  loading?: 'lazy' | 'eager'
  className?: string
  children?: ReactNode
}

const percent = (value: number) => `${(value * 100).toFixed(3)}%`

export function RocketStill({
  frame,
  focus,
  highlight,
  alt = '',
  loading = 'lazy',
  className,
  children,
}: RocketStillProps) {
  const source = SOURCES[frame]
  const style = {
    '--still-fx': focus.x,
    '--still-fy': focus.y,
    '--still-sx0': FRAME_SETS.mobile.cropX0,
    '--still-sx1': FRAME_SETS.mobile.cropX1,
  } as CSSProperties

  return (
    <div className={className ? `${styles.still} ${className}` : styles.still} style={style}>
      <div className={styles.frame}>
        <picture>
          <source media={PORTRAIT} srcSet={source.mobile} />
          <img className={styles.image} src={source.pc} alt={alt} loading={loading} decoding="async" />
        </picture>
        {highlight ? (
          <span
            className={styles.highlight}
            aria-hidden="true"
            style={{
              left: percent(highlight.x0),
              top: percent(highlight.y0),
              width: percent(highlight.x1 - highlight.x0),
              height: percent(highlight.y1 - highlight.y0),
            }}
          />
        ) : null}
      </div>
      {children}
    </div>
  )
}
