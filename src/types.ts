export type Tier = 'best' | 'strong' | 'related'
/** 과목명과 공고문의 자격·우대 조건을 함께 보고 정한 교육공학 전공 적합도. why 는 그 근거. 관심 계열로 교육을 고른 사람에게만 보인다 */
export interface Fit { tier: Tier; why: string }
/** 과목의 계열. 이름이 화면과 저장 값에 그대로 쓰이므로 바꾸지 않는다 */
export const AREAS = ['인문', '사회·경영', '교육', '자연', '공학·IT', '의약·보건', '예체능', '외국어', '교양'] as const
export type Area = (typeof AREAS)[number]
/** 관심 계열. 빈 문자열은 계열을 고르지 않고 전체를 보는 것이고, null 은 아직 묻지 않은 것이다 */
export type Interest = Area | '' | null
/** area 는 계열, field 는 그 안의 세부 분야. hours 는 첫 학기의 주당 시수로, 여러 과목을 함께 맡으면 합계, 일부 주만 맡으면 공고에 적힌 인정 시수다. 공고에 없으면 적지 않는다 */
export interface Course { name: string; area: Area; field: string; degree: string; when: string; hours?: number; note: string; count: number; fit?: Fit }
/** 해당하는 사람만 내는 서류. doc 은 docs 에 있는 이름 그대로 적고, note 는 공고에 적힌 대상이나 대체 방법 */
export interface ConditionalDoc { doc: string; note?: string }
/** 모두 내지만 정해진 사유가 있으면 빠지는 서류. doc 은 docs 에 있는 이름 그대로 적고, label 은 그 사유이자 체크 저장 값의 열쇠다 */
export interface Waiver { doc: string; label: string }
export type DocKind = 'degree' | 'career' | 'plan' | 'intro' | 'foreign'
/** 다른 대학도 함께 요구하는 서류. doc 은 docs 에 있는 이름 그대로 적고, issuedWithin 은 공고에 적힌 발급 기한(개월). same 이 같은 서류끼리만 한 번에 체크할 수 있다 */
export interface SharedDoc { doc: string; kind: DocKind; same?: string; issuedWithin?: number }
/** 접수 뒤의 전형 단계. date 와 endDate 는 공고에 날짜가 있을 때만 2027-01-15 꼴로 적고, "1월 말 예정" 같은 표현은 note 에 적는다 */
export interface ProcessStep { step: string; date?: string; endDate?: string; note?: string }
/** cautions 는 어기면 접수가 안 되거나 심사에서 빠지는 조건. 카드에 바로 보이므로 how, requirements 에 다시 적지 않는다 */
export interface Notice {
  id: string; univ: string; unit: string; region: string; start: string; end: string
  /** 모집 유형. 강사, 겸임교원, 초빙교원처럼 공고에 적힌 직급 */
  jobType: string
  /** 이 공고의 원문을 마지막으로 확인한 한국 날짜. 2026-12-29 꼴 */
  checkedAt: string
  applyUrl: string; sourceUrl: string; how: string; cautions: string[]; requirements: string[]; docs: string[]; conditionalDocs?: ConditionalDoc[]; waivers?: Waiver[]; sharedDocs?: SharedDoc[]; courses: Course[]
  /** 접수가 끝나려면 따로 마쳐야 하는 단계. 한 번에 끝나는 공고에는 적지 않는다 */
  steps?: string[]
  /** 보수, 복리후생, 임용 기간. 공고에 있는 내용만 적고 없으면 적지 않는다. 보수는 원문 표현을 살린다 */
  pay?: string; benefits?: string[]; term?: string
  process?: ProcessStep[]
}
/** waiting 은 제출을 마치고 결과를 기다리는 것이라, 제출을 마쳤는지 볼 때는 submitted 와 함께 센다 */
export type Progress = 'preparing' | 'submitted' | 'waiting'
/** 캘린더 파일에 고르는 내용. process 는 날짜가 적힌 전형 일정, alarm 은 마감 하루 전 알림 */
export interface IcsOptions { process: boolean; alarm: boolean }
export type Status = 'open' | 'upcoming' | 'closed'
export type View = 'fit' | 'all'
