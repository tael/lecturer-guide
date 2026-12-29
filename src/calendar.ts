/** 달은 2026-12, 날짜는 2026-12-31 꼴의 문자열로 다룬다 */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}

/** 2026-12-31 을 12월 31일로 적는다 */
export const dayLabel = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`

/** 일요일부터 시작하는 주 단위 날짜. 그 달이 아닌 칸은 빈 문자열이다 */
export function weeksOf(month: string): string[][] {
  const [y, m] = month.split('-').map(Number)
  const blank = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: Math.ceil((blank + days) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = w * 7 + d - blank + 1
      return day < 1 || day > days ? '' : `${month}-${String(day).padStart(2, '0')}`
    }))
}
