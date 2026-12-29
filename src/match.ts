/** 규칙으로 줄여지지 않는 별칭. 정식 명칭을 열쇠로 쓴다 */
const ALIASES: Record<string, string[]> = {
  서울여자대학교: ['서울여대', '여대', '설여대', 'SWU'],
  단국대학교: ['단국대', '단대', 'DKU'],
  인천대학교: ['인천대', '인대', 'INU'],
  대구교육대학교: ['대구교대', 'DNUE'],
  전주교육대학교: ['전주교대', 'JNUE'],
  한양사이버대학교: ['한양사이버대', '한사대', 'HYCU'],
  부산대학교: ['PNU'],
  강원대학교: ['KNU'],
  서울교육대학교: ['SNUE'],
}
const SHORT: Record<string, string> = { 여자: '여', 교육: '교', 과학기술: '과기', 외국어: '외' }
const CHOSEONG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'

const compact = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, '')
/** 여자대학교는 여대, 교육대학교는 교대, 그 밖의 대학교는 대로 줄인다. 공백과 대소문자는 무시한다 */
export const shorten = (s: string) =>
  compact(s).replace(/(여자|교육|과학기술|외국어)?대학교/g, (_, kind?: string) => `${kind ? SHORT[kind] : ''}대`)
const initials = (s: string) =>
  s.replace(/[가-힣]/g, (ch) => CHOSEONG[Math.floor((ch.charCodeAt(0) - 0xac00) / 588)])

function univHas(univ: string, q: string): boolean {
  const names = [univ, ...(ALIASES[univ] ?? [])]
  return names.some((n) => compact(n).includes(compact(q)) || shorten(n).includes(shorten(q))) ||
    (/^[ㄱ-ㅎ]+$/.test(compact(q)) && names.some((n) => initials(compact(n)).includes(compact(q))))
}

/** 검색어 전체가 들어 있거나, 띄어 쓴 낱말이 모두 들어 있으면 맞는 것으로 본다 */
export function matches(query: string, univ: string, texts: string[] = []): boolean {
  const has = (q: string) => univHas(univ, q) || texts.some((t) => compact(t).includes(compact(q)))
  return has(query) || query.trim().split(/\s+/).every(has)
}
