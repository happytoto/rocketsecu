'use client'

import { useState } from 'react'
import { RocketMarker } from '@/components/rocket/RocketMarker'
import { RocketSequence } from '@/components/rocket/RocketSequence'
import type { RocketProgressState } from '@/components/rocket/RocketSequence'
import { FRAME_SETS } from '@/components/rocket/sequence'
import {
  ROCKET_MAP_FRAME,
  ROCKET_MOBILE_CROP,
  ROCKET_MODULES,
  ROCKET_MODULE_IDS,
  toMobileCrop,
} from '@/content/rocket-map'
import styles from './page.module.css'

const SERVICE_PATH = {
  check: '/check 취약점점검',
  cert: '/cert 보안인증컨설팅',
  response: '/response 해킹대응',
  talent: '/talent 기술인력',
} as const

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

export function RocketDemo() {
  const [progress, setProgress] = useState(0)
  const [state, setState] = useState<RocketProgressState | null>(null)

  const markers = ROCKET_MODULE_IDS.map((id) => {
    const { box, part } = ROCKET_MODULES[id]
    return (
      <div key={id} className={styles.mark}>
        <div
          className={styles.box}
          style={{
            left: percent(box.x0),
            top: percent(box.y0),
            width: percent(box.x1 - box.x0),
            height: percent(box.y1 - box.y0),
          }}
        />
        <RocketMarker module={id}>
          <span className={styles.dot} />
          <span className={styles.tag}>{part}</span>
        </RocketMarker>
      </div>
    )
  })

  return (
    <main>
      <RocketSequence
        markers={markers}
        onProgress={(value, next) => {
          setProgress(value)
          setState(next)
        }}
      >
        <p className={styles.hud} data-testid="rocket-hud">
          진행 {Math.round(progress * 100)}%
          {state
            ? ` · 프레임 ${state.frame + 1}/${state.frameCount} · ${state.variant === 'pc' ? 'PC용' : '휴대폰용'}`
            : ''}
        </p>
        <p className={styles.stillNote}>
          움직임 줄이기 설정이 켜져 있습니다. 프레임을 미리 받지 않고 정지 그림 두 장만 보여줍니다.
        </p>
      </RocketSequence>

      <section className={styles.notes}>
        <h1 className={styles.title}>로켓 시퀀스 견본</h1>
        <p className={styles.lead}>
          위로 스크롤하면 로켓이 다시 조립됩니다. 표시와 점선 상자는 분해가 끝난 프레임({ROCKET_MAP_FRAME}번)에서
          잰 좌표라서 진행도 90%부터 나타납니다.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>모듈 좌표(프레임에 대한 비율)</caption>
            <thead>
              <tr>
                <th scope="col">부품</th>
                <th scope="col">연결</th>
                <th scope="col">전체 프레임 x, y</th>
                <th scope="col">휴대폰용 프레임 x, y</th>
              </tr>
            </thead>
            <tbody>
              {ROCKET_MODULE_IDS.map((id) => {
                const { part, service, point } = ROCKET_MODULES[id]
                const mobile = toMobileCrop(point)
                return (
                  <tr key={id}>
                    <th scope="row">{part}</th>
                    <td>{service ? SERVICE_PATH[service] : '공통 코어'}</td>
                    <td>
                      {point.x.toFixed(3)}, {point.y.toFixed(3)}
                    </td>
                    <td>
                      {mobile.x.toFixed(3)}, {mobile.y.toFixed(3)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className={styles.lead}>
          프레임은 PC용 {FRAME_SETS.pc.count}장({FRAME_SETS.pc.width}x{FRAME_SETS.pc.height}), 휴대폰용{' '}
          {FRAME_SETS.mobile.count}장({FRAME_SETS.mobile.width}x{FRAME_SETS.mobile.height})입니다. 휴대폰용은 전체
          프레임의 가로 {percent(ROCKET_MOBILE_CROP.x0)}~{percent(ROCKET_MOBILE_CROP.x1)} 구간을 세로로 자른 것입니다.
        </p>
      </section>
    </main>
  )
}
