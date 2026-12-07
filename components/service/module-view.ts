// 서비스 화면의 큰 그림: 분해가 끝난 마지막 프레임에서 그 서비스의 모듈 둘레만 확대해 보여준다.
// 새 그림 파일을 만들지 않고, 이미 있는 프레임(PC용, 휴대폰용)을 CSS로 잘라 쓴다.
// 좌표는 content/rocket-map.ts의 모듈 표시 자리(point)를 기준으로 계산한다.

import { FRAME_SETS, frameUrl } from '@/components/rocket/sequence'
import type { RocketVariant } from '@/components/rocket/sequence'
import { ROCKET_FRAME, ROCKET_MODULES } from '@/content/rocket-map'
import type { RocketBox, RocketModuleId, RocketPoint } from '@/content/rocket-map'
import type { ServiceModule } from '@/content/schema'

/** 콘텐츠 스키마의 모듈 이름을 좌표표의 이름으로 바꾼다(외피의 이름이 서로 다르다). */
export const ROCKET_MAP_ID: Record<ServiceModule, RocketModuleId> = {
  nose: 'nose',
  shellLeft: 'skinLeft',
  shellRight: 'skinRight',
  engine: 'engine',
}

export interface ModuleWindow {
  /** 창의 크기. 원본 프레임(1920x1080) 픽셀이다. 작을수록 크게 확대된다. */
  width: number
  height: number
  /** 모듈 표시 자리가 창 안에서 놓일 곳(0~1). 프레임 밖으로 나가면 창을 안으로 민다. */
  focusX: number
  focusY: number
}

/**
 * 잘라 보여줄 창의 기본값. 원본 해상도가 낮아 이보다 많이 좁히면 그림이 흐려진다.
 *  - PC는 창 왼쪽이 글자 쪽으로 흐려지므로 모듈을 가운데보다 오른쪽에 둔다.
 *  - 휴대폰은 창 아래쪽이 흐려지고 그 위에 라벨이 놓이므로 모듈을 가운데보다 위에 둔다.
 */
export const MODULE_WINDOW: Record<RocketVariant, ModuleWindow> = {
  pc: { width: 560, height: 540, focusX: 0.58, focusY: 0.5 },
  mobile: { width: 470, height: 470, focusX: 0.5, focusY: 0.42 },
}

/**
 * 모듈마다 기본값에서 바꾸는 것.
 * 휴대폰용 프레임은 가운데 810px만 담고 있어서, 좌우 외피를 기본 창으로 자르면 두 화면 모두
 * 가운데 코어가 그림을 차지해 서로 비슷해 보인다. 창을 좁혀 프레임의 왼쪽 끝과 오른쪽 끝에 붙인다
 * (focusX가 창을 프레임 밖으로 밀면 안쪽 끝에 붙는다). 왼쪽 외피에는 코어가 들지 않고,
 * 오른쪽 외피에는 코어의 빛이 왼쪽 가장자리에만 걸린다. 외피의 윗단이 보이도록 창을 조금 올린다
 * (윗단이 잘리면 원통인지 알아보기 어렵다).
 */
const MODULE_WINDOW_OVERRIDES: Partial<Record<ServiceModule, Partial<Record<RocketVariant, Partial<ModuleWindow>>>>> = {
  shellLeft: { mobile: { width: 350, height: 420, focusX: 0.6, focusY: 0.6 } },
  shellRight: { mobile: { width: 350, height: 420, focusX: 0.3, focusY: 0.6 } },
  // 엔진은 프레임 아래 끝에 걸려 있다. 창을 낮춰 코어보다 엔진이 크게 보이게 한다.
  engine: { pc: { height: 460 }, mobile: { height: 400 } },
}

export function moduleWindow(module: ServiceModule, variant: RocketVariant): ModuleWindow {
  return { ...MODULE_WINDOW[variant], ...MODULE_WINDOW_OVERRIDES[module]?.[variant] }
}

export interface ModuleView {
  /** 창이 원본 프레임에서 차지하는 영역(비율) */
  box: RocketBox
  /** 창의 가로세로 비 */
  aspect: number
  /** 모듈 표시 자리가 창 안에서 놓인 곳(0~1) */
  focus: RocketPoint
  /** 프레임 그림 주소 */
  src: string
  /** 창을 100%로 볼 때 프레임 그림의 크기와 위치(%) */
  image: { width: number; height: number; left: number; top: number }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** 모듈 하나를 한 벌(PC용 또는 휴대폰용)의 마지막 프레임에서 잘라 보여줄 창을 계산한다. */
export function moduleView(module: ServiceModule, variant: RocketVariant): ModuleView {
  const set = FRAME_SETS[variant]
  const { point } = ROCKET_MODULES[ROCKET_MAP_ID[module]]
  const window = moduleWindow(module, variant)
  const width = window.width / ROCKET_FRAME.width
  const height = window.height / ROCKET_FRAME.height

  // 이 벌의 프레임이 담고 있는 범위 밖으로 창이 나가지 않게 민다.
  const x0 = clamp(point.x - width * window.focusX, set.cropX0, set.cropX1 - width)
  const y0 = clamp(point.y - height * window.focusY, 0, 1 - height)
  const box: RocketBox = { x0, y0, x1: x0 + width, y1: y0 + height }

  const setWidth = set.cropX1 - set.cropX0
  return {
    box,
    aspect: window.width / window.height,
    focus: { x: (point.x - x0) / width, y: (point.y - y0) / height },
    src: frameUrl(variant, set.count - 1),
    image: {
      width: (setWidth / width) * 100,
      height: (1 / height) * 100,
      left: (-(x0 - set.cropX0) / width) * 100,
      top: (-y0 / height) * 100,
    },
  }
}

/** 화면에 쓰는 두 벌. 휴대폰 폭에서는 휴대폰용 프레임을 쓴다. */
export function modulePoster(module: ServiceModule): Record<RocketVariant, ModuleView> {
  return { pc: moduleView(module, 'pc'), mobile: moduleView(module, 'mobile') }
}

/** 두 창이 겹치는 넓이를 작은 쪽 창의 넓이로 나눈 값(0~1). 네 화면의 그림이 서로 다른지 볼 때 쓴다. */
export function viewOverlap(a: RocketBox, b: RocketBox): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
  if (w <= 0 || h <= 0) return 0
  const smaller = Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))
  return (w * h) / smaller
}
