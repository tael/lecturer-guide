export type Tier = 'best' | 'strong' | 'related'
/** 과목명과 공고문의 자격·우대 조건을 함께 보고 정한 교육공학 전공 적합도. why 는 그 근거 */
export interface Fit { tier: Tier; why: string }
export interface Course { name: string; field: string; degree: string; when: string; note: string; count: number; fit?: Fit }
/** 해당하는 사람만 내는 서류. doc 은 docs 에 있는 이름 그대로 적고, note 는 공고에 적힌 대상이나 대체 방법 */
export interface ConditionalDoc { doc: string; note?: string }
/** 모두 내지만 정해진 사유가 있으면 빠지는 서류. doc 은 docs 에 있는 이름 그대로 적고, label 은 그 사유이자 체크 저장 값의 열쇠다 */
export interface Waiver { doc: string; label: string }
export type DocKind = 'degree' | 'career' | 'plan' | 'intro' | 'foreign'
/** 다른 대학도 함께 요구하는 서류. doc 은 docs 에 있는 이름 그대로 적고, issuedWithin 은 공고에 적힌 발급 기한(개월). same 이 같은 서류끼리만 한 번에 체크할 수 있다 */
export interface SharedDoc { doc: string; kind: DocKind; same?: string; issuedWithin?: number }
/** cautions 는 어기면 접수가 안 되거나 심사에서 빠지는 조건. 카드에 바로 보이므로 how, requirements 에 다시 적지 않는다 */
export interface Notice {
  id: string; univ: string; unit: string; region: string; start: string; end: string
  /** 이 공고의 원문을 마지막으로 확인한 한국 날짜. 2026-12-29 꼴 */
  checkedAt: string
  applyUrl: string; sourceUrl: string; how: string; cautions: string[]; requirements: string[]; docs: string[]; conditionalDocs?: ConditionalDoc[]; waivers?: Waiver[]; sharedDocs?: SharedDoc[]; courses: Course[]
  /** 접수가 끝나려면 따로 마쳐야 하는 단계. 한 번에 끝나는 공고에는 적지 않는다 */
  steps?: string[]
}
export type Progress = 'preparing' | 'submitted'
export type Status = 'open' | 'upcoming' | 'closed'
export type View = 'fit' | 'all'
