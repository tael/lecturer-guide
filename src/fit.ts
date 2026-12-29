import type { Course, Interest, Tier } from './types'

/** 교육공학 적합도와 추천 보기는 관심 계열로 교육을 고른 사람에게만 보인다 */
export const showsFit = (interest?: Interest) => interest === '교육'

export const TIERS: Record<Tier, { label: string; rank: number }> = {
  best: { label: '1순위', rank: 0 },
  strong: { label: '강력 추천', rank: 1 },
  related: { label: '관련', rank: 2 },
}

const AXES: Record<string, string[]> = {
  '교육공학·교수설계': ['교육공학', '교수설계', '수업설계', '에듀테크', '교육방법', '학습플랫폼'],
  'HRD·경력개발': ['인적자원', 'HRD', '교육훈련', '역량개발', '경력개발', '진로교육', '학습동기', '학습전이', '적응수행', '직무만족', '직무열의', '번아웃', '조직문화', '리더십'],
  '연구방법·평가': ['교육통계', '교육평가', '교육연구', '연구방법', '질적연구', '자료분석', '잠재프로파일', '잠재성장', '구조방정식', '랜덤포레스트', '타당화'],
  'AI·디지털': ['AI', '인공지능', '디지털', '빅데이터', '직무성과'],
}

/** 과목명과 자격·우대 조건에 나온 낱말로 붙이는 분야 뱃지 */
export function tagsOf(c: Course): string[] {
  const text = `${c.name} ${c.degree} ${c.note}`
  return Object.keys(AXES).filter((axis) => AXES[axis].some((k) => text.includes(k)))
}

export const rankOf = (c: Course) => (c.fit ? TIERS[c.fit.tier].rank : Infinity)
