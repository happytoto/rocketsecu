// 로켓 시퀀스의 계산 부분. 브라우저 API를 쓰지 않아 단위 테스트가 그대로 불러 쓴다.

import manifest from './manifest.json'

export type RocketVariant = 'pc' | 'mobile'

export interface RocketFrameSet {
  variant: RocketVariant
  count: number
  width: number
  height: number
  /** 원본 프레임에서 이 벌이 차지하는 가로 범위(비율) */
  cropX0: number
  cropX1: number
  bytes: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

function frameSet(variant: RocketVariant): RocketFrameSet {
  const set = manifest.sets[variant]
  return {
    variant,
    count: set.count,
    width: set.width,
    height: set.height,
    cropX0: set.cropX / manifest.source.width,
    cropX1: (set.cropX + set.cropWidth) / manifest.source.width,
    bytes: set.bytes,
  }
}

export const FRAME_SETS: Record<RocketVariant, RocketFrameSet> = {
  pc: frameSet('pc'),
  mobile: frameSet('mobile'),
}

/** 프레임 파일 주소. index는 0부터. */
export function frameUrl(variant: RocketVariant, index: number): string {
  const number = String(index + 1).padStart(4, '0')
  return `${manifest.sets[variant].path}/${number}.webp?v=${manifest.rev}`
}

/**
 * 보이는 영역의 비율로 어느 벌을 쓸지 고른다.
 * 휴대폰용 자르기 범위(3:4)보다 좁거나 같으면 화면에 보이는 부분이 전부 휴대폰용 프레임 안에 들어온다.
 */
export function pickVariant(viewWidth: number, viewHeight: number): RocketVariant {
  if (viewWidth <= 0 || viewHeight <= 0) return 'pc'
  const cropAspect = manifest.sets.mobile.cropWidth / manifest.source.height
  return viewWidth / viewHeight <= cropAspect + 0.001 ? 'mobile' : 'pc'
}

/**
 * 진행도(0~1)에 맞는 프레임 번호(0부터).
 * sequenceEnd가 1보다 작으면 그 진행도에서 마지막 프레임에 닿고, 뒤로는 마지막 프레임에 머문다.
 */
export function frameIndexForProgress(progress: number, count: number, sequenceEnd = 1): number {
  if (count <= 1 || !Number.isFinite(progress)) return 0
  const end = Number.isFinite(sequenceEnd) && sequenceEnd > 0 ? Math.min(1, sequenceEnd) : 1
  const local = Math.min(1, Math.max(0, progress) / end)
  return Math.round(local * (count - 1))
}

/**
 * target에 가장 가까운 받은 프레임 번호. 받은 것이 없으면 -1.
 * 거리가 같으면 앞쪽 프레임을 고른다.
 */
export function nearestLoaded(frames: ArrayLike<unknown>, target: number): number {
  const count = frames.length
  if (count === 0) return -1
  const start = Math.min(count - 1, Math.max(0, Math.round(target)))
  for (let distance = 0; distance < count; distance += 1) {
    const before = start - distance
    if (before >= 0 && frames[before]) return before
    const after = start + distance
    if (after < count && frames[after]) return after
  }
  return -1
}

/**
 * 프레임을 받는 순서. 첫 프레임과 마지막 프레임을 먼저 받고, 그 사이를 절반씩 채운다.
 * 전부 받기 전에 스크롤해도 어느 구간이든 가까운 프레임이 있게 된다.
 */
export function loadOrder(count: number): number[] {
  if (count <= 0) return []
  const order = [0]
  const seen = new Set(order)
  const push = (index: number) => {
    if (index < 0 || index >= count || seen.has(index)) return
    seen.add(index)
    order.push(index)
  }
  push(count - 1)
  let step = 1
  while (step * 2 < count) step *= 2
  for (; step >= 1; step /= 2) {
    for (let index = step; index < count; index += step * 2) push(index)
  }
  return order
}

/** 캔버스가 한 번에 다루는 픽셀 수의 상한. 넘으면 배율을 낮춘다. */
export const MAX_CANVAS_PIXELS = 6_000_000

/**
 * 캔버스 픽셀 배율. 기기 픽셀 비율을 따르되 3배까지, 전체 픽셀 수는 상한까지만 쓴다.
 * 화면 크기(CSS px)에 이 값을 곱한 것이 캔버스의 실제 크기다.
 */
export function backingScale(cssWidth: number, cssHeight: number, devicePixelRatio: number): number {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  let scale = Math.min(3, Math.max(1, ratio))
  const pixels = cssWidth * cssHeight * scale * scale
  if (pixels > MAX_CANVAS_PIXELS) {
    scale = Math.max(1, Math.sqrt(MAX_CANVAS_PIXELS / (cssWidth * cssHeight)))
  }
  return scale
}

/**
 * 전체 프레임이 놓인 자리(frame) 안에서 이 벌의 그림을 그릴 자리.
 * 휴대폰용은 전체 프레임의 가운데 일부만 담고 있어 그만큼만 차지한다.
 */
export function drawRect(frame: Rect, set: Pick<RocketFrameSet, 'cropX0' | 'cropX1'>): Rect {
  return {
    x: frame.x + frame.width * set.cropX0,
    y: frame.y,
    width: frame.width * (set.cropX1 - set.cropX0),
    height: frame.height,
  }
}
