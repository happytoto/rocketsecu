import { afterEach, describe, expect, it } from 'vitest'
import {
  deadlineAt,
  formatDuration,
  formatKst,
  isoKst,
  parseKst,
  timeLeft,
} from '@/components/service/deadline'

const originalTz = process.env.TZ

afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ
  else process.env.TZ = originalTz
})

describe('신고 기한 계산', () => {
  it('입력값을 한국 시각으로 읽는다', () => {
    // 한국 2026-12-07 09:30 = UTC 2026-12-07 00:30
    expect(parseKst('2026-12-07T09:30')).toBe(Date.UTC(2026, 11, 7, 0, 30))
    // 한국 자정 직후는 UTC로 전날이다.
    expect(parseKst('2026-12-07T00:00')).toBe(Date.UTC(2026, 11, 6, 15, 0))
    // 초가 붙어 와도 분까지만 쓴다.
    expect(parseKst('2026-12-07T09:30:45')).toBe(Date.UTC(2026, 11, 7, 0, 30))
  })

  it.each(['', '2026-12-07', '2026-12-07 09:30', '2026-02-30T10:00', '2026-13-01T10:00', '2026-12-07T24:00', '2026-12-07T09:60', 'abc'])(
    '읽을 수 없는 값은 null이다: %s',
    (value) => {
      expect(parseKst(value)).toBeNull()
    },
  )

  it('24시간과 72시간 뒤를 한국 시각으로 보여준다', () => {
    const start = parseKst('2026-12-07T09:30')!
    expect(formatKst(deadlineAt(start, 24))).toBe('2026년 12월 8일 (화) 09:30')
    expect(formatKst(deadlineAt(start, 72))).toBe('2026년 12월 10일 (목) 09:30')
    expect(isoKst(deadlineAt(start, 24))).toBe('2026-12-08T09:30+09:00')
  })

  it('달, 해, 윤일의 경계를 넘는다', () => {
    expect(formatKst(deadlineAt(parseKst('2026-12-31T23:59')!, 24))).toBe('2027년 1월 1일 (금) 23:59')
    expect(formatKst(deadlineAt(parseKst('2026-12-30T00:00')!, 72))).toBe('2027년 1월 2일 (토) 00:00')
    expect(formatKst(deadlineAt(parseKst('2028-02-28T12:00')!, 24))).toBe('2028년 2월 29일 (화) 12:00')
    expect(formatKst(deadlineAt(parseKst('2027-02-28T12:00')!, 24))).toBe('2027년 3월 1일 (월) 12:00')
    expect(formatKst(deadlineAt(parseKst('2026-11-30T23:00')!, 72))).toBe('2026년 12월 3일 (목) 23:00')
  })

  it.each(['UTC', 'America/New_York', 'Pacific/Kiritimati', 'Europe/London', 'Asia/Seoul'])(
    '기기 시간대가 %s여도 결과가 같다',
    (tz) => {
      process.env.TZ = tz
      // 미국과 영국의 서머타임이 바뀌는 날에도 한국 시각 계산은 그대로다.
      const start = parseKst('2026-03-08T01:30')
      expect(start).toBe(Date.UTC(2026, 2, 7, 16, 30))
      expect(formatKst(deadlineAt(start!, 24))).toBe('2026년 3월 9일 (월) 01:30')
      expect(formatKst(deadlineAt(parseKst('2026-03-29T00:30')!, 72))).toBe('2026년 4월 1일 (수) 00:30')
      expect(isoKst(start!)).toBe('2026-03-08T01:30+09:00')
    },
  )

  it('남은 시간: 기한 정각까지는 지나지 않은 것으로 본다', () => {
    const due = deadlineAt(parseKst('2026-12-07T09:30')!, 24)
    expect(timeLeft(due, due - 24 * 3600_000)).toEqual({ overdue: false, days: 1, hours: 0, minutes: 0 })
    expect(timeLeft(due, due - 90 * 60_000)).toEqual({ overdue: false, days: 0, hours: 1, minutes: 30 })
    expect(timeLeft(due, due - 59_999)).toEqual({ overdue: false, days: 0, hours: 0, minutes: 0 })
    expect(timeLeft(due, due)).toEqual({ overdue: false, days: 0, hours: 0, minutes: 0 })
    expect(timeLeft(due, due + 1)).toEqual({ overdue: true, days: 0, hours: 0, minutes: 0 })
    expect(timeLeft(due, due + 49 * 3600_000 + 5 * 60_000)).toEqual({ overdue: true, days: 2, hours: 1, minutes: 5 })
  })

  it('시간을 일, 시간, 분으로 적는다', () => {
    expect(formatDuration({ days: 2, hours: 3, minutes: 5 })).toBe('2일 3시간 5분')
    expect(formatDuration({ days: 0, hours: 23, minutes: 0 })).toBe('23시간')
    expect(formatDuration({ days: 1, hours: 0, minutes: 0 })).toBe('1일')
    expect(formatDuration({ days: 0, hours: 0, minutes: 7 })).toBe('7분')
    expect(formatDuration({ days: 0, hours: 0, minutes: 0 })).toBe('0분')
  })
})
