// 로켓 프레임 위의 좌표. 모든 값은 원본 프레임(1920x1080)에 대한 비율(0~1)이다.
//
// 재는 방법: 분해가 끝난 마지막 프레임(frame_0121.jpg)을 열어 눈금을 겹쳐 읽었다.
// 프레임 111~121 사이에도 화면이 조금씩 커진다(분해도 왼쪽 끝 548 → 524px).
// 그래서 좌표는 마지막 프레임에서만 정확하고, 프레임 111에서는 가로로 1.3%쯤 어긋난다.
// 모듈에 표시를 붙일 때는 마지막 프레임에 멈춘 뒤에 보여준다.

import manifest from '@/components/rocket/manifest.json'
import type { RocketModule as RocketModuleName } from './schema'

/** 모듈 이름. 콘텐츠 스키마(ROCKET_MODULES)와 같은 이름을 쓴다. */
export type RocketModuleId = RocketModuleName

/** 모듈이 가리키는 서비스 주소 조각. 코어는 공통 기능이라 서비스가 없다. */
export type RocketService = 'check' | 'cert' | 'response' | 'talent'

export interface RocketPoint {
  x: number
  y: number
}

export interface RocketBox {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface RocketModule {
  id: RocketModuleId
  /** 로켓 부품 이름 */
  part: string
  service: RocketService | null
  /** 표시를 붙일 자리 */
  point: RocketPoint
  /** 부품이 차지하는 영역 */
  box: RocketBox
  /** 이 원본 프레임 번호부터 부품이 떨어져 보인다(6프레임 간격으로 확인) */
  separatedFromFrame: number
}

export const ROCKET_FRAME = {
  width: manifest.source.width,
  height: manifest.source.height,
  count: manifest.source.count,
} as const

/** 좌표를 잰 원본 프레임 번호 */
export const ROCKET_MAP_FRAME = 121

const at = (x: number, y: number): RocketPoint => ({
  x: x / ROCKET_FRAME.width,
  y: y / ROCKET_FRAME.height,
})

const area = (x0: number, y0: number, x1: number, y1: number): RocketBox => ({
  x0: x0 / ROCKET_FRAME.width,
  y0: y0 / ROCKET_FRAME.height,
  x1: x1 / ROCKET_FRAME.width,
  y1: y1 / ROCKET_FRAME.height,
})

/**
 * 모듈 다섯 곳. 괄호 안 숫자는 프레임 121에서 읽은 픽셀 좌표다.
 * 노즈 덮개는 프레임 74쯤 화면 위로 빠져나가고, 마지막에는 그 아래 링 묶음이 맨 위에 남는다.
 */
export const ROCKET_MODULES: Record<RocketModuleId, RocketModule> = {
  nose: {
    id: 'nose',
    part: '노즈와 링',
    service: 'check',
    point: at(957, 120),
    box: area(838, 38, 1075, 198),
    separatedFromFrame: 40,
  },
  shellLeft: {
    id: 'shellLeft',
    part: '좌측 외피',
    service: 'cert',
    point: at(653, 680),
    box: area(524, 183, 782, 920),
    separatedFromFrame: 74,
  },
  shellRight: {
    id: 'shellRight',
    part: '우측 외피',
    service: 'response',
    point: at(1200, 680),
    box: area(1126, 215, 1273, 895),
    separatedFromFrame: 74,
  },
  engine: {
    id: 'engine',
    part: '엔진과 핀',
    service: 'talent',
    point: at(975, 1005),
    box: area(655, 930, 1225, 1080),
    separatedFromFrame: 1,
  },
  core: {
    id: 'core',
    part: '코어',
    service: null,
    point: at(957, 705),
    box: area(862, 572, 1050, 848),
    separatedFromFrame: 86,
  },
}

export const ROCKET_MODULE_IDS = Object.keys(ROCKET_MODULES) as RocketModuleId[]

/**
 * 분해도 전체의 가로 범위(프레임 121에서 524~1273px).
 * 휴대폰용 자르기 범위는 이 범위에 양쪽 30px쯤 여백을 둔 것이다.
 */
export const ROCKET_EXPLODED_EXTENT = {
  x0: 524 / ROCKET_FRAME.width,
  x1: 1273 / ROCKET_FRAME.width,
} as const

/** 휴대폰용 프레임이 원본에서 잘라낸 가로 범위. 세로는 전체다. */
export const ROCKET_MOBILE_CROP = {
  x0: manifest.sets.mobile.cropX / ROCKET_FRAME.width,
  x1: (manifest.sets.mobile.cropX + manifest.sets.mobile.cropWidth) / ROCKET_FRAME.width,
} as const

/**
 * 어떤 화면 비율에서도 잘리지 않아야 하는 영역.
 * 가로는 휴대폰용 자르기 범위와 같다. 세로는 위쪽 링(38px)과 조립된 로켓의 아래 끝(1013px)을 기준으로 잡았다.
 */
export const ROCKET_SAFE_AREA = {
  x0: ROCKET_MOBILE_CROP.x0,
  x1: ROCKET_MOBILE_CROP.x1,
  y0: 0.03,
  y1: 0.94,
} as const

/** 원본 프레임 번호(1부터)를 스크롤 진행도(0~1)로 바꾼다. */
export function progressAtFrame(frame: number): number {
  const clamped = Math.min(ROCKET_FRAME.count, Math.max(1, frame))
  return (clamped - 1) / (ROCKET_FRAME.count - 1)
}

/** 전체 프레임 비율 좌표를 휴대폰용 프레임 비율 좌표로 바꾼다. 범위 밖이면 0~1을 벗어난다. */
export function toMobileCrop(point: RocketPoint): RocketPoint {
  const { x0, x1 } = ROCKET_MOBILE_CROP
  return { x: (point.x - x0) / (x1 - x0), y: point.y }
}

/** 휴대폰용 프레임 비율 좌표를 전체 프레임 비율 좌표로 되돌린다. */
export function fromMobileCrop(point: RocketPoint): RocketPoint {
  const { x0, x1 } = ROCKET_MOBILE_CROP
  return { x: x0 + point.x * (x1 - x0), y: point.y }
}

/** 영역을 휴대폰용 프레임 비율 좌표로 바꾼다. */
export function boxToMobileCrop(box: RocketBox): RocketBox {
  const start = toMobileCrop({ x: box.x0, y: box.y0 })
  const end = toMobileCrop({ x: box.x1, y: box.y1 })
  return { x0: start.x, y0: start.y, x1: end.x, y1: end.y }
}
