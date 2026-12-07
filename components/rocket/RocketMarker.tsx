// 로켓 모듈 위치에 놓는 기준점. RocketSequence의 markers 안에서 쓴다.
// 기준점은 크기가 없다. 안에 넣은 것을 이 점에서부터 배치한다(예: transform: translate(-50%, -50%)).

import type { CSSProperties, ReactNode } from 'react'
import { ROCKET_MODULES } from '@/content/rocket-map'
import type { RocketModuleId, RocketPoint } from '@/content/rocket-map'
import styles from './RocketSequence.module.css'

export interface RocketMarkerProps {
  /** 모듈 이름. point를 주면 그 좌표를 쓴다 */
  module?: RocketModuleId
  /** 전체 프레임에 대한 비율 좌표 */
  point?: RocketPoint
  children?: ReactNode
  className?: string
  style?: CSSProperties
}

export function RocketMarker({ module, point, children, className, style }: RocketMarkerProps) {
  const target = point ?? (module ? ROCKET_MODULES[module].point : null)
  if (!target) return null
  return (
    <div
      className={className ? `${styles.marker} ${className}` : styles.marker}
      style={{ ...style, left: `${target.x * 100}%`, top: `${target.y * 100}%` }}
      data-rocket-module={module}
    >
      {children}
    </div>
  )
}
