import type { Course, ProcessStep } from './types'

/** 공고 원문에 없는 값. 추정하지 않고 이대로 보인다 */
export const NOT_IN_NOTICE = '공고에 없음'

/** 과목들의 주당 시수. 과목마다 다르면 가장 적은 것과 많은 것을 적고, 시수가 적히지 않은 과목 수(missing)를 함께 돌려준다 */
export function hoursOf(courses: Course[]): { text: string; missing: number } | undefined {
  const hours = courses.flatMap((c) => c.hours ?? [])
  if (hours.length === 0) return undefined
  const [min, max] = [Math.min(...hours), Math.max(...hours)]
  return { text: min === max ? `${min}시수` : `과목별 ${min}-${max}시수`, missing: courses.length - hours.length }
}

/** 과목 줄에 붙이는 시수. 시간표 문장에 이미 있으면 되풀이하지 않는다 */
export const courseHours = (c: Course) => (c.hours === undefined || c.when.includes('시수') ? undefined : `주 ${c.hours}시수`)

/** 날짜가 없고, 설명에도 "1월 말 예정" 같은 시기가 없는 전형 단계 */
export const lacksDate = (p: ProcessStep) => p.date === undefined && !/\d+월/.test(p.note ?? '')

const SHOWN = 5
/** 처음에 보일 과목과 접을 과목. 하나만 남을 때는 접지 않는다 */
export function splitCourses(courses: Course[]): { first: Course[]; more: Course[] } {
  const at = courses.length > SHOWN + 1 ? SHOWN : courses.length
  return { first: courses.slice(0, at), more: courses.slice(at) }
}
