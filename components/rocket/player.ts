// 로켓 시퀀스의 브라우저 쪽 동작: 프레임 받기, 캔버스 그리기, 스크롤 연결.
// React와 떨어져 있다. RocketSequence가 화면에 붙을 때 만들고, 떨어질 때 정리한다.

import {
  FRAME_SETS,
  backingScale,
  drawRect,
  frameIndexForProgress,
  frameUrl,
  loadOrder,
  nearestLoaded,
  pickVariant,
} from './sequence'
import type { Rect, RocketVariant } from './sequence'

export interface RocketPlayerState {
  /** 지금 그려진 프레임 번호(0부터) */
  frame: number
  frameCount: number
  variant: RocketVariant
}

export interface RocketPlayerElements {
  root: HTMLElement
  /** 스크롤 구간. 이 높이만큼 스크롤하는 동안 진행도가 0에서 1로 간다 */
  track: HTMLElement
  /** 화면에 붙어 있는 칸 */
  stage: HTMLElement
  /** 캔버스가 채우는 영역 */
  view: HTMLElement
  /** 전체 프레임이 놓이는 자리(CSS가 정한다) */
  frame: HTMLElement
  canvas: HTMLCanvasElement
}

export interface RocketPlayerOptions {
  sequenceEnd: number
  onProgress?: (progress: number, state: RocketPlayerState) => void
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
/** 한 번에 받는 프레임 수 */
const CONCURRENCY = 4
/** 스크롤을 따라가는 시간(초). 프레임이 뚝뚝 끊기지 않게 한다 */
const SCRUB_SECONDS = 0.3

interface FrameStore {
  variant: RocketVariant
  images: (HTMLImageElement | undefined)[]
  queue: number[]
  pending: Set<HTMLImageElement>
  started: boolean
  firstDone: boolean
  loaded: number
}

function createStore(variant: RocketVariant): FrameStore {
  return {
    variant,
    images: new Array<HTMLImageElement | undefined>(FRAME_SETS[variant].count).fill(undefined),
    queue: [],
    pending: new Set(),
    started: false,
    firstDone: false,
    loaded: 0,
  }
}

/**
 * 움직임 줄이기 설정이면 아무것도 받지 않고 정지 그림에 맡긴다.
 * 설정이 바뀌면 그때 맞춰 켜거나 끈다. 돌려주는 함수는 정리용이다.
 */
export function createRocketPlayer(
  elements: RocketPlayerElements,
  options: RocketPlayerOptions,
): () => void {
  const media = window.matchMedia(REDUCED_MOTION)
  let stop: (() => void) | null = null

  const apply = () => {
    stop?.()
    stop = null
    if (media.matches) {
      elements.root.dataset.mode = 'still'
      return
    }
    elements.root.dataset.mode = 'scrub'
    stop = startScrub(elements, options)
  }

  media.addEventListener('change', apply)
  apply()

  return () => {
    media.removeEventListener('change', apply)
    stop?.()
    stop = null
    delete elements.root.dataset.mode
  }
}

function startScrub(elements: RocketPlayerElements, options: RocketPlayerOptions): () => void {
  const { root, track, stage, view, frame, canvas } = elements
  const found = canvas.getContext('2d')
  if (!found) return () => {}
  const context: CanvasRenderingContext2D = found

  let alive = true
  let progress = 0
  let variant: RocketVariant = 'pc'
  let viewWidth = 0
  let viewHeight = 0
  let frameRect: Rect = { x: 0, y: 0, width: 0, height: 0 }
  let layoutVersion = 0
  let drawnKey = ''
  let emittedKey = ''
  let drawQueued = 0
  let current: RocketPlayerState = { frame: 0, frameCount: FRAME_SETS.pc.count, variant: 'pc' }
  const stores: Record<RocketVariant, FrameStore> = {
    pc: createStore('pc'),
    mobile: createStore('mobile'),
  }

  function emit() {
    const key = `${progress}:${current.variant}:${current.frame}`
    if (key === emittedKey) return
    emittedKey = key
    options.onProgress?.(progress, current)
  }

  function draw() {
    if (!alive || viewWidth === 0 || viewHeight === 0) return
    let store = stores[variant]
    if (store.loaded === 0) {
      // 화면 비율이 바뀐 직후에는 새 벌이 아직 없다. 그동안은 받아 둔 다른 벌로 그린다.
      const other = stores[variant === 'pc' ? 'mobile' : 'pc']
      if (other.loaded === 0) return
      store = other
    }
    const set = FRAME_SETS[store.variant]
    const target = frameIndexForProgress(progress, set.count, options.sequenceEnd)
    const index = nearestLoaded(store.images, target)
    const image = index >= 0 ? store.images[index] : undefined
    if (!image) return

    const key = `${store.variant}:${index}:${layoutVersion}`
    if (key === drawnKey) return
    drawnKey = key

    const rect = drawRect(frameRect, set)
    // 좌표는 CSS px로 쓰고, 캔버스 실제 픽셀과의 배율은 변환에 맡긴다.
    context.setTransform(canvas.width / viewWidth, 0, 0, canvas.height / viewHeight, 0, 0)
    context.clearRect(0, 0, viewWidth, viewHeight)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height)

    current = { frame: index, frameCount: set.count, variant: store.variant }
    root.dataset.variant = store.variant
    root.dataset.frame = String(index)
    root.dataset.drawn = 'true'
  }

  function queueDraw() {
    if (drawQueued !== 0) return
    drawQueued = window.requestAnimationFrame(() => {
      drawQueued = 0
      draw()
      emit()
    })
  }

  function request(store: FrameStore, index: number) {
    const image = new Image()
    image.decoding = 'async'
    store.pending.add(image)
    const done = (ok: boolean) => {
      store.pending.delete(image)
      image.onload = null
      image.onerror = null
      if (!alive) return
      if (index === 0) store.firstDone = true
      if (ok) {
        store.images[index] = image
        store.loaded += 1
        root.dataset.loaded = `${store.variant}:${store.loaded}`
        queueDraw()
      }
      pump(store)
    }
    image.onload = () => done(true)
    // 받지 못한 프레임은 비워 둔다. 그 구간에서는 가까운 프레임을 그린다.
    image.onerror = () => done(false)
    image.src = frameUrl(store.variant, index)
  }

  function pump(store: FrameStore) {
    // 첫 프레임이 끝난 뒤에, 지금 쓰는 벌만 이어서 받는다.
    if (!alive || !store.firstDone || store.variant !== variant) return
    while (store.pending.size < CONCURRENCY && store.queue.length > 0) {
      const next = store.queue.shift()
      if (next !== undefined) request(store, next)
    }
  }

  function ensureLoading(store: FrameStore) {
    if (store.started) {
      pump(store)
      return
    }
    store.started = true
    store.queue = loadOrder(FRAME_SETS[store.variant].count).slice(1)
    request(store, 0)
  }

  function measure() {
    if (!alive) return
    const viewBox = view.getBoundingClientRect()
    const frameBox = frame.getBoundingClientRect()
    if (viewBox.width === 0 || viewBox.height === 0) return

    viewWidth = viewBox.width
    viewHeight = viewBox.height
    frameRect = {
      x: frameBox.left - viewBox.left,
      y: frameBox.top - viewBox.top,
      width: frameBox.width,
      height: frameBox.height,
    }

    const scale = backingScale(viewWidth, viewHeight, window.devicePixelRatio || 1)
    const width = Math.max(1, Math.round(viewWidth * scale))
    const height = Math.max(1, Math.round(viewHeight * scale))
    // 크기를 다시 넣으면 캔버스가 지워진다. 바뀔 때만 넣는다.
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    layoutVersion += 1

    variant = pickVariant(viewWidth, viewHeight)
    ensureLoading(stores[variant])
    draw()
    emit()
  }

  const observer = new ResizeObserver(measure)
  observer.observe(view)

  // 창을 다른 모니터로 옮기면 크기는 그대로인데 픽셀 비율만 바뀐다.
  let ratioMedia: MediaQueryList | null = null
  const onRatioChange = () => {
    watchRatio()
    measure()
  }
  function watchRatio() {
    ratioMedia?.removeEventListener('change', onRatioChange)
    ratioMedia = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    ratioMedia.addEventListener('change', onRatioChange)
  }
  watchRatio()
  measure()

  function setProgress(value: number) {
    const next = Math.min(1, Math.max(0, value))
    if (next === progress) return
    progress = next
    root.style.setProperty('--rocket-progress', progress.toFixed(4))
    draw()
    emit()
  }
  root.style.setProperty('--rocket-progress', '0')

  let killScroll: (() => void) | null = null
  void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
    .then(([{ gsap }, { ScrollTrigger }]) => {
      if (!alive) return
      gsap.registerPlugin(ScrollTrigger)
      const state = { value: 0 }
      const tween = gsap.to(state, {
        value: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: track,
          // 칸이 화면에 붙는 순간부터, 구간 끝이 칸 아래에 닿을 때까지.
          start: () => `top ${Number.parseFloat(getComputedStyle(stage).top) || 0}px`,
          end: () => `+=${Math.max(1, track.offsetHeight - stage.offsetHeight)}`,
          scrub: SCRUB_SECONDS,
          invalidateOnRefresh: true,
        },
        onUpdate: () => setProgress(state.value),
      })
      killScroll = () => {
        tween.scrollTrigger?.kill()
        tween.kill()
      }
    })
    .catch((error: unknown) => {
      console.error('로켓 시퀀스: 스크롤 연결을 불러오지 못했습니다.', error)
    })

  return () => {
    alive = false
    observer.disconnect()
    ratioMedia?.removeEventListener('change', onRatioChange)
    killScroll?.()
    if (drawQueued !== 0) window.cancelAnimationFrame(drawQueued)
    for (const store of Object.values(stores)) {
      for (const image of store.pending) {
        image.onload = null
        image.onerror = null
        image.src = ''
      }
      store.pending.clear()
    }
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    root.style.removeProperty('--rocket-progress')
    delete root.dataset.variant
    delete root.dataset.frame
    delete root.dataset.drawn
    delete root.dataset.loaded
  }
}
