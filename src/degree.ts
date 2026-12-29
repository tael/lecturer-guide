import type { Course, Notice } from './types'

/** 학위·경력 조건. 이름이 화면과 주소에 그대로 쓰이므로 바꾸지 않는다. 한 과목이 여럿에 들어갈 수 있다 */
export const DEGREES = ['박사 필수', '석사 가능', '학사 가능', '실무 경력 인정', '원문 확인 필요'] as const
export type Degree = (typeof DEGREES)[number]

/** 쉼표나 괄호로 나뉜 구절 중 우대 조건과 안 된다는 내용은 자격이 아니므로 뺀다 */
const qualifying = (text: string) => text.split(/[,;()]/).filter((c) => !/우대|불가|제외|않|불인정|미인정/.test(c)).join(',')

function levelsOf(text: string): Degree[] {
  const t = qualifying(text)
  const bachelor = /학사/.test(t)
  const master = bachelor || /석사|석·박사|박사\s*(과정\s*)?수료/.test(t)
  // "박사 또는 동등 자격" 처럼 박사 말고 다른 길이 있으면 필수가 아니다. "박사+경력 2년 또는 동등 경력" 은 박사가 필수다
  const otherWay = /박사(?![^+]*박사)[^+,]*또는/.test(t)
  const levels: Degree[] = []
  if (/박사/.test(t) && !master && !otherWay) levels.push('박사 필수')
  if (master) levels.push('석사 가능')
  if (bachelor) levels.push('학사 가능')
  return levels
}

const PAPERS = /증명|증빙|신고|번역|제출|첨부|논문/
/** 공고 전체 자격 중 학위를 요구하는 문장. 서류 안내나 "박사학위 소지자는" 처럼 일부에게만 해당하는 문장은 뺀다 */
const asksDegree = (r: string) => /(학사|석사|박사)\s*(학위|이상|소지|취득)/.test(r) && !PAPERS.test(r) && !/외국|자는 /.test(r)
/** 강의가 아닌 일의 경력. 겸임의 "근무경력", 의료·상담의 "임상경력", 학위와 함께 요구하는 "관련 분야 경력" 도 들어간다 */
const WORK = /(실무|산업체|현장|직무|근무|임상|관련 분야)\s*경력/
const acceptsWork = (r: string) => WORK.test(qualifying(r)) && !PAPERS.test(r)

/** 과목의 학위 문장과 공고의 자격에서 확인되는 조건. 과목에 학위가 적혀 있으면 공고 전체 자격보다 앞선다 */
export function degreesOf(n: Pick<Notice, 'requirements'>, c: Pick<Course, 'degree'>): Degree[] {
  const own = levelsOf(c.degree)
  const levels = own.length > 0 ? own : levelsOf(n.requirements.filter(asksDegree).join(','))
  const ownText = qualifying(c.degree)
  const work = /실무|산업체|현장|현직|교사\s*\d+년/.test(ownText) || WORK.test(ownText) || n.requirements.some(acceptsWork)
  if (levels.length === 0) levels.push('원문 확인 필요')
  return work ? [...levels, '실무 경력 인정'] : levels
}
