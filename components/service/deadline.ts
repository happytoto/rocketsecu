// 신고 기한 계산. 입력과 표시는 항상 한국 시각(UTC+9, 서머타임 없음)이다.
// 방문자 기기의 시간대와 무관하게 같은 결과가 나오도록 Date의 현지 시각 함수를 쓰지 않는다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/

/**
 * `<input type="datetime-local">`의 값("2026-12-07T09:30")을 한국 시각으로 읽어 시각(ms)으로 바꾼다.
 * 형식이 다르거나 없는 날짜(2월 30일)면 null.
 */
export function parseKst(value: string): number | null {
  const match = LOCAL.exec(value)
  if (!match) return null
  const [year, month, day, hour, minute] = match.slice(1).map(Number)
  if (hour > 23 || minute > 59) return null
  const asUtc = Date.UTC(year, month - 1, day, hour, minute)
  const check = new Date(asUtc)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null
  }
  return asUtc - KST_OFFSET_MS
}

/** 안 때부터 hours 시간 뒤 */
export function deadlineAt(startMs: number, hours: number): number {
  return startMs + hours * HOUR_MS
}

function kstParts(ms: number) {
  const shifted = new Date(ms + KST_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: WEEKDAYS[shifted.getUTCDay()],
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  }
}

const two = (value: number) => String(value).padStart(2, '0')

/** "2026년 12월 8일 (화) 09:30" */
export function formatKst(ms: number): string {
  const { year, month, day, weekday, hour, minute } = kstParts(ms)
  return `${year}년 ${month}월 ${day}일 (${weekday}) ${two(hour)}:${two(minute)}`
}

/** `<time dateTime>`에 넣는 값. "2026-12-08T09:30+09:00" */
export function isoKst(ms: number): string {
  const { year, month, day, hour, minute } = kstParts(ms)
  return `${year}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}+09:00`
}

export interface TimeLeft {
  /** 기한이 지났는지. 기한 시각 정각은 지나지 않은 것으로 본다. */
  overdue: boolean
  days: number
  hours: number
  minutes: number
}

/** 지금부터 기한까지 남은(또는 지난) 시간. 분 아래는 버린다. */
export function timeLeft(deadlineMs: number, nowMs: number): TimeLeft {
  const diff = deadlineMs - nowMs
  const overdue = diff < 0
  const totalMinutes = Math.floor(Math.abs(diff) / MINUTE_MS)
  return {
    overdue,
    days: Math.floor(totalMinutes / (24 * 60)),
    hours: Math.floor(totalMinutes / 60) % 24,
    minutes: totalMinutes % 60,
  }
}

/** "2일 3시간 5분". 0인 앞자리는 뺀다. 전부 0이면 "0분". */
export function formatDuration(left: Pick<TimeLeft, 'days' | 'hours' | 'minutes'>): string {
  const parts: string[] = []
  if (left.days > 0) parts.push(`${left.days}일`)
  if (left.hours > 0) parts.push(`${left.hours}시간`)
  if (left.minutes > 0 || parts.length === 0) parts.push(`${left.minutes}분`)
  return parts.join(' ')
}
