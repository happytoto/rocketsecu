// 로켓 시퀀스 견본(/dev/rocket)을 실제 브라우저로 확인하고 캡처한다.
//
//   node scripts/verify-rocket.mjs                       개발 서버를 띄워서 확인한다
//   ROCKET_BASE_URL=http://localhost:3000 node scripts/verify-rocket.mjs   떠 있는 개발 서버를 쓴다
//
// 확인하는 것
//   1. 첫 프레임 그림이 먼저 보이고, 나머지 프레임이 오지 않아도 스크롤이 된다
//   2. 받지 못한 구간으로 스크롤하면 가장 가까운 받은 프레임을 그린다
//   3. 캔버스 실제 크기가 기기 픽셀 비율을 따르고, 화면 크기가 바뀌면 다시 맞춘다
//   4. 여러 화면 비율에서 분해도(안전 영역)가 잘리지 않는다
//   5. 움직임 줄이기 설정이면 프레임을 두 장만 받고 스크롤 연결을 불러오지 않는다
// 캡처는 shots/에 저장한다(스크롤 0%, 50%, 100%의 PC와 휴대폰, 움직임 줄이기).

import { spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { VIEWPORTS, formatTable } from './shots-lib.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shotsDir = path.join(rootDir, 'shots')
const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next')
const ROUTE = '/dev/rocket'
const manifest = JSON.parse(
  await readFile(path.join(rootDir, 'components', 'rocket', 'manifest.json'), 'utf8'),
)

// content/rocket-map.ts의 안전 영역과 같은 값이어야 한다(단위 테스트가 CSS와 함께 맞춰 본다).
const SAFE = {
  x0: manifest.sets.mobile.cropX / manifest.source.width,
  x1: (manifest.sets.mobile.cropX + manifest.sets.mobile.cropWidth) / manifest.source.width,
  y0: 0.03,
  y1: 0.94,
}

/** gsap 코드가 왔는지 가르는 크기. 주소만 담은 조각은 1KB쯤이고 코드는 수십 KB 이상이다. */
const GSAP_CODE_BYTES = 20_000

/** @type {{ name: string, ok: boolean, detail: string }[]} */
const checks = []
/**
 * @param {string} name
 * @param {boolean} ok
 * @param {string} detail
 */
function check(name, ok, detail) {
  checks.push({ name, ok, detail })
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

async function startServer() {
  if (process.env.ROCKET_BASE_URL) return { baseUrl: process.env.ROCKET_BASE_URL, stop: () => {} }
  const port = await freePort()
  // 개발 서버는 localhost가 아닌 주소에서 온 HMR 연결을 막는다.
  const baseUrl = `http://localhost:${port}`
  const child = spawn(process.execPath, [nextBin, 'dev', '-p', String(port)], {
    cwd: rootDir,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', (chunk) => (log += chunk))
  child.stderr.on('data', (chunk) => (log += chunk))
  let exited = false
  child.once('exit', () => (exited = true))
  const stop = () => {
    if (exited || child.pid === undefined) return
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      // 이미 끝난 프로세스
    }
  }
  const deadline = Date.now() + 90_000
  while (Date.now() < deadline && !exited) {
    try {
      await fetch(baseUrl + ROUTE)
      return { baseUrl, stop }
    } catch {
      await wait(400)
    }
  }
  stop()
  process.stderr.write(`${log}\n`)
  throw new Error('개발 서버가 뜨지 않았습니다.')
}

/** @param {string} url */
function frameOf(url) {
  const match = new URL(url).pathname.match(/^\/rocket\/(pc|mobile)\/(\d{4})\.webp$/)
  return match ? { variant: match[1], number: Number(match[2]) } : null
}

/**
 * @param {import('@playwright/test').Browser} browser
 * @param {import('./shots-lib.mjs').ShotViewport} viewport
 * @param {import('@playwright/test').BrowserContextOptions} [extra]
 */
async function open(browser, viewport, extra = {}) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
    ...extra,
  })
  const page = await context.newPage()
  /** @type {string[]} */
  const errors = []
  /** @type {string[]} */
  const requests = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => requests.push(request.url()))
  // 이름에 gsap이 든 스크립트의 크기. 불러오는 주소만 담은 1KB쯤의 조각은 처음부터 오고,
  // 실제 코드는 스크롤 연결을 켤 때만 온다.
  const gsap = { bytes: 0 }
  page.on('response', (response) => {
    if (!/gsap/i.test(response.url())) return
    response
      .body()
      .then((body) => (gsap.bytes += body.length))
      .catch(() => undefined)
  })
  return { context, page, errors, requests, gsap }
}

/** 화면에 그려진 상태를 읽는다. */
function readState(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-rocket]')
    const view = document.querySelector('[data-rocket-view]')
    const canvas = root.querySelector('canvas')
    const frame = view.firstElementChild
    const viewBox = view.getBoundingClientRect()
    const frameBox = frame.getBoundingClientRect()
    const poster = root.querySelector('[data-rocket-poster]')
    const markers = [...root.querySelectorAll('[data-rocket-module]')].map((element) => {
      const box = element.getBoundingClientRect()
      return { id: element.getAttribute('data-rocket-module'), x: box.left, y: box.top }
    })
    return {
      mode: root.dataset.mode ?? null,
      variant: root.dataset.variant ?? null,
      frame: root.dataset.frame === undefined ? null : Number(root.dataset.frame),
      loaded: root.dataset.loaded ?? null,
      progress: Number(getComputedStyle(root).getPropertyValue('--rocket-progress') || 'NaN'),
      canvas: {
        width: canvas.width,
        height: canvas.height,
        cssWidth: canvas.getBoundingClientRect().width,
        cssHeight: canvas.getBoundingClientRect().height,
        display: getComputedStyle(canvas).display,
      },
      view: { x: viewBox.left, y: viewBox.top, width: viewBox.width, height: viewBox.height },
      frameBox: {
        x: frameBox.left - viewBox.left,
        y: frameBox.top - viewBox.top,
        width: frameBox.width,
        height: frameBox.height,
      },
      poster: {
        complete: poster.complete,
        naturalWidth: poster.naturalWidth,
        src: poster.currentSrc,
      },
      markers,
      scrollY: window.scrollY,
      scrollMax: document.documentElement.scrollHeight - window.innerHeight,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      dpr: window.devicePixelRatio,
      bodyOverflow: getComputedStyle(document.body).overflow,
      htmlOverflow: getComputedStyle(document.documentElement).overflow,
    }
  })
}

/** 시퀀스 진행도가 fraction이 되는 위치로 스크롤하고, 따라가는 시간이 지나길 기다린다. */
async function scrollToProgress(page, fraction) {
  await page.evaluate((value) => {
    const root = document.querySelector('[data-rocket]')
    const track = root.firstElementChild
    const stage = track.firstElementChild
    const start = track.getBoundingClientRect().top + window.scrollY
    window.scrollTo(0, start + (track.offsetHeight - stage.offsetHeight) * value)
  }, fraction)
  await page
    .waitForFunction(
      (value) => {
        const root = document.querySelector('[data-rocket]')
        const now = Number(getComputedStyle(root).getPropertyValue('--rocket-progress'))
        return Math.abs(now - value) < 0.002
      },
      fraction,
      { timeout: 8_000 },
    )
    .catch(() => undefined)
  await wait(250)
}

/** 안전 영역이 보이는 영역 안에 있는지, 프레임이 가능한 만큼 채우는지 본다. */
function fitProblems(state) {
  const { view, frameBox } = state
  const tolerance = 0.75
  const problems = []
  const left = frameBox.x + frameBox.width * SAFE.x0
  const right = frameBox.x + frameBox.width * SAFE.x1
  const top = frameBox.y + frameBox.height * SAFE.y0
  const bottom = frameBox.y + frameBox.height * SAFE.y1
  if (left < -tolerance) problems.push(`왼쪽 ${left.toFixed(1)}px 잘림`)
  if (right > view.width + tolerance) problems.push(`오른쪽 ${(right - view.width).toFixed(1)}px 잘림`)
  if (top < -tolerance) problems.push(`위 ${top.toFixed(1)}px 잘림`)
  if (bottom > view.height + tolerance) problems.push(`아래 ${(bottom - view.height).toFixed(1)}px 잘림`)
  // 채우지 못했다면 안전 영역이 한계까지 차 있어야 한다.
  const covers =
    frameBox.width >= view.width - tolerance && frameBox.height >= view.height - tolerance
  const safeFillsWidth = Math.abs(right - left - view.width) <= tolerance
  const safeFillsHeight = Math.abs(bottom - top - view.height) <= tolerance
  if (!covers && !safeFillsWidth && !safeFillsHeight) problems.push('채우지도, 안전 영역에 맞추지도 않음')
  if (Math.abs(frameBox.width / frameBox.height - 16 / 9) > 0.002) problems.push('프레임 비율이 16:9가 아님')
  return problems
}

/**
 * 프레임 요청을 붙잡아 두고 로딩 중 동작을 본 뒤, 풀어서 캡처한다.
 * @param {import('@playwright/test').Browser} browser
 * @param {string} baseUrl
 * @param {import('./shots-lib.mjs').ShotViewport} viewport
 */
async function verifyScrub(browser, baseUrl, viewport) {
  const tag = viewport.name
  const expectedVariant = viewport.mobile ? 'mobile' : 'pc'
  const count = manifest.sets[expectedVariant].count
  const { context, page, errors, requests, gsap } = await open(browser, viewport)

  /** @type {Map<number, () => void>} */
  const held = new Map()
  let holding = true
  await page.route('**/rocket/**', async (route) => {
    const info = frameOf(route.request().url())
    if (!holding || !info || info.number === 1) {
      await route.continue()
      return
    }
    await new Promise((resolve) => held.set(info.number, () => resolve(undefined)))
    await route.continue()
  })
  /** @param {number} number */
  const release = async (number) => {
    for (let tries = 0; tries < 50 && !held.has(number); tries += 1) await wait(100)
    held.get(number)?.()
    held.delete(number)
  }

  const response = await page.goto(baseUrl + ROUTE, { waitUntil: 'domcontentloaded' })
  check(`${tag}: 응답 200`, response?.status() === 200, String(response?.status()))

  // 1. 첫 프레임 그림과 로딩 중 스크롤
  await page.waitForFunction(() => {
    const poster = document.querySelector('[data-rocket-poster]')
    return poster && poster.complete && poster.naturalWidth > 0
  })
  await page.waitForFunction(() => document.querySelector('[data-rocket]')?.dataset.frame === '0')
  let state = await readState(page)
  check(
    `${tag}: 첫 프레임 그림이 먼저 보인다`,
    state.poster.naturalWidth === manifest.sets[expectedVariant].width &&
      state.poster.src.includes(`/rocket/${expectedVariant}/0001.webp`),
    `${state.poster.src.replace(baseUrl, '')} ${state.poster.naturalWidth}px`,
  )
  check(
    `${tag}: 화면 비율에 맞는 벌을 쓴다`,
    state.mode === 'scrub' && state.variant === expectedVariant,
    `mode=${state.mode} variant=${state.variant}`,
  )
  check(
    `${tag}: 로더가 스크롤을 막지 않는다`,
    state.bodyOverflow === 'visible' && state.htmlOverflow === 'visible' && state.scrollMax > viewport.height,
    `body overflow=${state.bodyOverflow}, html overflow=${state.htmlOverflow}, 스크롤 가능 ${Math.round(state.scrollMax)}px`,
  )

  // 2. 나머지가 오지 않은 채로 중간까지 스크롤: 받은 프레임은 첫 장뿐이다.
  await scrollToProgress(page, 0.5)
  state = await readState(page)
  check(
    `${tag}: 받는 중에도 스크롤이 된다`,
    state.scrollY > viewport.height && Math.abs(state.progress - 0.5) < 0.01,
    `scrollY=${Math.round(state.scrollY)} 진행도=${state.progress}`,
  )
  check(
    `${tag}: 받은 것이 첫 장뿐이면 첫 장을 그린다`,
    state.frame === 0 && state.loaded === `${expectedVariant}:1`,
    `그린 프레임=${state.frame} 받은 수=${state.loaded}`,
  )

  // 마지막 프레임만 풀어 준다. 진행도 50%의 목표는 가운데 프레임이다.
  await release(count)
  await page.waitForFunction((value) => document.querySelector('[data-rocket]')?.dataset.loaded === value, `${expectedVariant}:2`)
  await scrollToProgress(page, 0.8)
  state = await readState(page)
  check(
    `${tag}: 진행도 80%에서 가까운 쪽(마지막 장)을 그린다`,
    state.frame === count - 1,
    `그린 프레임=${state.frame} (받은 것: 0, ${count - 1})`,
  )
  await scrollToProgress(page, 0.2)
  state = await readState(page)
  check(
    `${tag}: 진행도 20%에서 가까운 쪽(첫 장)을 그린다`,
    state.frame === 0,
    `그린 프레임=${state.frame} (받은 것: 0, ${count - 1})`,
  )

  // 전부 풀고 다 받을 때까지 기다린다.
  holding = false
  for (const resolve of held.values()) resolve()
  held.clear()
  await page.waitForFunction(
    (value) => document.querySelector('[data-rocket]')?.dataset.loaded === value,
    `${expectedVariant}:${count}`,
    { timeout: 60_000 },
  )
  const frameRequests = requests.map(frameOf).filter(Boolean)
  const wrongVariant = frameRequests.filter((info) => info.variant !== expectedVariant)
  check(
    `${tag}: 한 벌만 받는다`,
    wrongVariant.length === 0 && new Set(frameRequests.map((info) => info.number)).size === count,
    `요청 ${frameRequests.length}건, 다른 벌 ${wrongVariant.length}건`,
  )
  check(
    `${tag}: 스크롤 연결(gsap) 코드를 불러온다`,
    gsap.bytes > GSAP_CODE_BYTES,
    `${gsap.bytes.toLocaleString('en-US')}바이트`,
  )

  // 3. 캔버스 실제 크기
  state = await readState(page)
  const expectedWidth = Math.round(state.view.width * state.dpr)
  const expectedHeight = Math.round(state.view.height * state.dpr)
  check(
    `${tag}: 캔버스가 기기 픽셀 비율을 따른다`,
    state.canvas.width === expectedWidth && state.canvas.height === expectedHeight,
    `CSS ${state.canvas.cssWidth}x${state.canvas.cssHeight}, 실제 ${state.canvas.width}x${state.canvas.height}, 비율 ${state.dpr}`,
  )
  check(`${tag}: 가로 넘침 없음`, state.overflowX <= 0, `${state.overflowX}px`)
  const fit = fitProblems(state)
  check(`${tag}: 분해도가 잘리지 않는다`, fit.length === 0, fit.join(', ') || `프레임 ${Math.round(state.frameBox.width)}x${Math.round(state.frameBox.height)} @ ${Math.round(state.frameBox.x)},${Math.round(state.frameBox.y)}`)

  // 캡처: 0%, 50%, 100%
  for (const [fraction, expectedFrame] of [
    [0, 0],
    [0.5, Math.round((count - 1) / 2)],
    [1, count - 1],
  ]) {
    await scrollToProgress(page, fraction)
    state = await readState(page)
    const label = String(Math.round(fraction * 100)).padStart(3, '0')
    check(
      `${tag}: 진행도 ${label}%에서 프레임 ${expectedFrame + 1}/${count}`,
      state.frame === expectedFrame,
      `그린 프레임=${state.frame + 1}`,
    )
    await page.screenshot({ path: path.join(shotsDir, `dev-rocket-${tag}-${label}.png`) })
  }

  // 표시가 화면 안에 있는가(분해가 끝난 화면에서)
  state = await readState(page)
  const outside = state.markers.filter(
    (marker) => marker.x < 0 || marker.x > viewport.width || marker.y < 0 || marker.y > viewport.height,
  )
  check(
    `${tag}: 모듈 표시 다섯 개가 화면 안에 있다`,
    state.markers.length === 5 && outside.length === 0,
    state.markers.map((marker) => `${marker.id}(${Math.round(marker.x)},${Math.round(marker.y)})`).join(' '),
  )

  // 시퀀스 뒤 내용까지 스크롤이 이어진다.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await wait(400)
  const atEnd = await page.evaluate(() => {
    const heading = document.querySelector('h1')
    // 견본 아래에 공통 하단이 있어, 문서 끝에서는 제목이 화면 위로 지나가 있다. 끝까지 내려간 것을 확인한 뒤 제목 자리로 돌아가 본다.
    const reachedEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
    heading.scrollIntoView({ block: 'center', behavior: 'instant' })
    const box = heading.getBoundingClientRect()
    // 붙어 있던 로켓 화면이나 헤더가 제목을 덮고 있지 않아야 한다.
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    const shown = box.top >= 0 && box.bottom <= window.innerHeight && Boolean(hit && heading.contains(hit))
    return { visible: reachedEnd && shown, text: heading.textContent }
  })
  check(`${tag}: 시퀀스 뒤 내용으로 넘어간다`, atEnd.visible, atEnd.text ?? '')

  check(`${tag}: 콘솔 오류 없음`, errors.length === 0, errors.join(' | ') || '0건')
  await context.close()
}

/**
 * 화면 크기를 바꿔 가며 다시 맞추는지 본다.
 * @param {import('@playwright/test').Browser} browser
 * @param {string} baseUrl
 */
async function verifyResize(browser, baseUrl) {
  const { context, page, errors } = await open(browser, VIEWPORTS[0])
  await page.goto(baseUrl + ROUTE, { waitUntil: 'load' })
  await page.waitForFunction(() => document.querySelector('[data-rocket]')?.dataset.frame !== undefined)
  await scrollToProgress(page, 1)

  const sizes = [
    [1440, 900],
    [1920, 1080],
    [1920, 969],
    [2560, 1080],
    [1024, 768],
    [900, 1100],
    [768, 1024],
    [820, 1180],
    [390, 844],
    [360, 640],
    [844, 390],
  ]
  /** @type {string[][]} */
  const rows = []
  let allOk = true
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await scrollToProgress(page, 1)
    const expectedVariant = width / height <= 0.751 ? 'mobile' : 'pc'
    await page
      .waitForFunction(
        (value) => document.querySelector('[data-rocket]')?.dataset.variant === value,
        expectedVariant,
        { timeout: 15_000 },
      )
      .catch(() => undefined)
    await wait(150)
    const state = await readState(page)
    const problems = fitProblems(state)
    const scale = state.canvas.width / state.view.width
    const pixels = state.canvas.width * state.canvas.height
    if (state.variant !== expectedVariant) problems.push(`벌이 ${state.variant}`)
    if (Math.abs(state.canvas.cssWidth - state.view.width) > 0.5) problems.push('캔버스 CSS 크기 불일치')
    if (scale < 0.999 || pixels > 6_050_000) problems.push(`캔버스 배율 ${scale.toFixed(2)}`)
    if (state.overflowX > 0) problems.push(`가로 넘침 ${state.overflowX}px`)
    if (problems.length > 0) allOk = false
    const visible = [
      Math.max(0, -state.frameBox.x / state.frameBox.width),
      Math.min(1, (state.view.width - state.frameBox.x) / state.frameBox.width),
    ]
    rows.push([
      `${width}x${height}`,
      String(state.variant),
      `${Math.round(state.frameBox.width)}x${Math.round(state.frameBox.height)}`,
      `${(visible[0] * 100).toFixed(1)}~${(visible[1] * 100).toFixed(1)}%`,
      `${state.canvas.width}x${state.canvas.height}`,
      problems.join(', ') || '통과',
    ])
  }
  check('크기 변경: 모든 크기에서 다시 맞춘다', allOk, `${sizes.length}개 크기`)
  check('크기 변경: 콘솔 오류 없음', errors.length === 0, errors.join(' | ') || '0건')
  await context.close()
  return formatTable(['화면', '벌', '프레임 자리', '보이는 가로 범위', '캔버스', '결과'], rows)
}

/**
 * @param {import('@playwright/test').Browser} browser
 * @param {string} baseUrl
 * @param {import('./shots-lib.mjs').ShotViewport} viewport
 */
async function verifyReduced(browser, baseUrl, viewport) {
  const tag = `${viewport.name} 움직임 줄이기`
  const variant = viewport.mobile ? 'mobile' : 'pc'
  const count = manifest.sets[variant].count
  const { context, page, errors, requests, gsap } = await open(browser, viewport, {
    reducedMotion: 'reduce',
  })
  await page.goto(baseUrl + ROUTE, { waitUntil: 'load' })
  await page.waitForFunction(() => document.querySelector('[data-rocket]')?.dataset.mode === 'still')
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined)
  await wait(1_200)

  const frames = requests.map(frameOf).filter(Boolean)
  const numbers = [...new Set(frames.map((info) => `${info.variant}/${info.number}`))].sort()
  check(
    `${tag}: 프레임을 두 장만 받는다`,
    numbers.length === 2 && numbers.includes(`${variant}/1`) && numbers.includes(`${variant}/${count}`),
    numbers.join(', '),
  )
  check(
    `${tag}: 스크롤 연결(gsap) 코드를 불러오지 않는다`,
    gsap.bytes < GSAP_CODE_BYTES,
    `${gsap.bytes.toLocaleString('en-US')}바이트`,
  )

  const state = await page.evaluate(() => {
    const root = document.querySelector('[data-rocket]')
    const stills = [...root.querySelectorAll('img')]
      .filter((image) => getComputedStyle(image).display !== 'none' && image.offsetParent !== null)
      .map((image) => {
        const box = image.getBoundingClientRect()
        return {
          src: image.currentSrc,
          naturalWidth: image.naturalWidth,
          alt: image.alt,
          left: box.left,
          right: box.right,
          top: box.top + window.scrollY,
          height: box.height,
        }
      })
    const markers = [...root.querySelectorAll('[data-rocket-module]')].map((element) => {
      const box = element.getBoundingClientRect()
      return { x: box.left, y: box.top + window.scrollY }
    })
    return {
      mode: root.dataset.mode,
      canvasDisplay: getComputedStyle(root.querySelector('canvas')).display,
      stills,
      markers,
      trackHeight: root.firstElementChild.getBoundingClientRect().height,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      width: window.innerWidth,
    }
  })
  check(
    `${tag}: 정지 그림 두 장(조립, 분해)이 차례로 보인다`,
    state.stills.length === 2 &&
      state.stills.every((still) => still.naturalWidth > 1) &&
      state.stills[0].src.includes(`/${variant}/0001.webp`) &&
      state.stills[1].src.includes(`/${variant}/${String(count).padStart(4, '0')}.webp`) &&
      state.stills[0].top < state.stills[1].top,
    state.stills.map((still) => `${still.src.replace(baseUrl, '')} (${still.alt.slice(0, 8)})`).join(' → '),
  )
  check(`${tag}: 캔버스를 쓰지 않는다`, state.canvasDisplay === 'none', `display=${state.canvasDisplay}`)
  check(
    `${tag}: 스크롤 구간을 늘리지 않는다`,
    state.stills.length === 2 &&
      state.trackHeight <= state.stills[0].height + state.stills[1].height + 200,
    `구간 높이 ${Math.round(state.trackHeight)}px`,
  )
  // 정지 그림이 좌우로 잘리지 않고, 표시가 분해 그림 위에 있다.
  const exploded = state.stills[1]
  check(
    `${tag}: 분해 그림과 표시가 화면 폭 안에 있다`,
    Boolean(exploded) &&
      exploded.left >= -0.5 &&
      exploded.right <= state.width + 0.5 &&
      state.markers.length === 5 &&
      state.markers.every(
        (marker) =>
          marker.x >= 0 &&
          marker.x <= state.width &&
          marker.y >= exploded.top &&
          marker.y <= exploded.top + exploded.height,
      ),
    exploded ? `그림 ${Math.round(exploded.left)}~${Math.round(exploded.right)}px` : '그림 없음',
  )
  check(`${tag}: 가로 넘침 없음`, state.overflowX <= 0, `${state.overflowX}px`)
  check(`${tag}: 콘솔 오류 없음`, errors.length === 0, errors.join(' | ') || '0건')

  await page.screenshot({
    path: path.join(shotsDir, `dev-rocket-${viewport.name}-reduced.png`),
    fullPage: true,
  })
  await context.close()
}

async function main() {
  await mkdir(shotsDir, { recursive: true })
  const server = await startServer()
  let resizeTable = ''
  try {
    const browser = await chromium.launch()
    try {
      for (const viewport of VIEWPORTS) await verifyScrub(browser, server.baseUrl, viewport)
      resizeTable = await verifyResize(browser, server.baseUrl)
      for (const viewport of VIEWPORTS) await verifyReduced(browser, server.baseUrl, viewport)
    } finally {
      await browser.close()
    }
  } finally {
    server.stop()
  }

  console.log(
    formatTable(
      ['확인', '결과', '값'],
      checks.map((item) => [item.name, item.ok ? '통과' : '실패', item.detail]),
    ),
  )
  console.log(`\n화면 크기별 배치\n${resizeTable}`)
  const failed = checks.filter((item) => !item.ok)
  console.log(`\n확인 ${checks.length}건 중 실패 ${failed.length}건. 캡처: ${shotsDir}/dev-rocket-*.png`)
  if (failed.length > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
