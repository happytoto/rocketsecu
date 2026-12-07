'use client'

// 스크롤에 맞춰 로켓이 분해되는 장면.
//
// - 첫 프레임 그림이 먼저 보이고, 나머지 프레임은 뒤에서 받는다. 받는 동안에도 스크롤은 그대로 된다.
// - 움직임 줄이기 설정이면 프레임을 받지 않고 정지 그림 두 장(조립, 분해)을 차례로 보여준다.
// - 진행도(0~1)는 onProgress와 CSS 변수 --rocket-progress로 바깥에 알린다.
// - markers에 넣은 것은 프레임 좌표 위에 놓인다(RocketMarker 참고). 분해가 끝난 프레임 기준이다.
// - children은 화면에 붙는 칸 위에 겹친다. 움직임 줄이기에서는 두 그림 사이에 일반 흐름으로 놓인다.

import { useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ROCKET_FRAME, ROCKET_SAFE_AREA } from '@/content/rocket-map'
import { createRocketPlayer } from './player'
import type { RocketPlayerState } from './player'
import { FRAME_SETS, frameUrl } from './sequence'
import styles from './RocketSequence.module.css'

export type RocketProgressState = RocketPlayerState

export interface RocketSequenceProps {
  /** 장면이 이어지는 스크롤 길이(화면에 붙는 칸 높이의 배수). 기본 3 */
  scrollScreens?: number
  /** 이 진행도에서 마지막 프레임에 닿는다. 그 뒤로는 분해된 모습에 머문다. 기본 1 */
  sequenceEnd?: number
  /** 진행도(0~1)나 그려진 프레임이 바뀔 때 부른다. 움직임 줄이기에서는 부르지 않는다 */
  onProgress?: (progress: number, state: RocketProgressState) => void
  /** 캔버스 설명 */
  label?: string
  /** 조립된 정지 그림 설명 */
  assembledLabel?: string
  /** 분해된 정지 그림 설명 */
  explodedLabel?: string
  /** 프레임 좌표 위에 놓을 것 */
  markers?: ReactNode
  /** 화면에 붙는 칸 위에 겹칠 것 */
  children?: ReactNode
  className?: string
}

/** 세로로 긴 화면에서는 휴대폰용 그림을 고른다. CSS의 같은 조건과 짝을 이룬다. */
const PORTRAIT = '(max-aspect-ratio: 3/4)'
const REDUCED = '(prefers-reduced-motion: reduce)'
/** 1x1 투명 그림. 조건에 맞는 source가 없을 때 아무것도 받지 않게 한다. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

const FIRST = {
  pc: frameUrl('pc', 0),
  mobile: frameUrl('mobile', 0),
}
const LAST = {
  pc: frameUrl('pc', FRAME_SETS.pc.count - 1),
  mobile: frameUrl('mobile', FRAME_SETS.mobile.count - 1),
}

export function RocketSequence({
  scrollScreens = 3,
  sequenceEnd = 1,
  onProgress,
  label = '로켓이 분해되는 장면',
  assembledLabel = '조립된 로켓',
  explodedLabel = '분해된 로켓. 위에 노즈와 링, 양옆에 외피, 가운데에 코어, 아래에 엔진이 있다.',
  markers,
  children,
  className,
}: RocketSequenceProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onProgressRef = useRef(onProgress)

  useEffect(() => {
    onProgressRef.current = onProgress
  }, [onProgress])

  useEffect(() => {
    const root = rootRef.current
    const track = trackRef.current
    const stage = stageRef.current
    const view = viewRef.current
    const frame = frameRef.current
    const canvas = canvasRef.current
    if (!root || !track || !stage || !view || !frame || !canvas) return
    return createRocketPlayer(
      { root, track, stage, view, frame, canvas },
      {
        sequenceEnd,
        onProgress: (progress, state) => onProgressRef.current?.(progress, state),
      },
    )
  }, [sequenceEnd])

  const style = {
    '--rocket-scroll-screens': Math.max(0, scrollScreens),
    '--rk-frame-w': ROCKET_FRAME.width,
    '--rk-frame-h': ROCKET_FRAME.height,
    '--rk-safe-x0': ROCKET_SAFE_AREA.x0,
    '--rk-safe-x1': ROCKET_SAFE_AREA.x1,
    '--rk-safe-y0': ROCKET_SAFE_AREA.y0,
    '--rk-safe-y1': ROCKET_SAFE_AREA.y1,
  } as CSSProperties

  return (
    <div
      ref={rootRef}
      className={className ? `${styles.root} ${className}` : styles.root}
      style={style}
      data-rocket=""
    >
      <div ref={trackRef} className={styles.track}>
        <div ref={stageRef} className={styles.stage}>
          {/* 조립된 정지 그림. 움직임 줄이기에서만 보인다. 첫 그림과 주소가 같아 따로 받지 않는다. */}
          <div className={`${styles.view} ${styles.viewAssembled}`} data-rocket-still="assembled">
            <div className={styles.frame}>
              <picture>
                <source media={PORTRAIT} srcSet={FIRST.mobile} />
                <img className={styles.image} src={FIRST.pc} alt={assembledLabel} decoding="async" />
              </picture>
            </div>
            <div className={`${styles.frame} ${styles.fade}`} aria-hidden="true" />
          </div>

          {children ? <div className={styles.overlay}>{children}</div> : null}

          <div ref={viewRef} className={styles.view} data-rocket-view="">
            <div ref={frameRef} className={styles.frame}>
              {/* 캔버스가 그리기 전에 먼저 보이는 첫 프레임 */}
              <picture>
                <source media={PORTRAIT} srcSet={FIRST.mobile} />
                <img
                  className={`${styles.image} ${styles.poster}`}
                  src={FIRST.pc}
                  alt=""
                  aria-hidden="true"
                  fetchPriority="high"
                  decoding="async"
                  data-rocket-poster=""
                />
              </picture>
              {/* 분해된 정지 그림. 움직임 줄이기일 때만 주소가 정해져 그때만 받는다. */}
              <picture>
                <source media={`${REDUCED} and ${PORTRAIT}`} srcSet={LAST.mobile} />
                <source media={REDUCED} srcSet={LAST.pc} />
                <img
                  className={`${styles.image} ${styles.exploded}`}
                  src={BLANK}
                  alt={explodedLabel}
                  decoding="async"
                  data-rocket-still="exploded"
                />
              </picture>
            </div>
            <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label={label} />
            <div className={`${styles.frame} ${styles.fade}`} aria-hidden="true" />
            {markers ? (
              <div className={`${styles.frame} ${styles.markers}`} data-rocket-markers="">
                {markers}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
