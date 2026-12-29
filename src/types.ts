export type Tier = 'best' | 'strong' | 'related'
/** 과목명과 공고문의 자격·우대 조건을 함께 보고 정한 교육공학 전공 적합도. why 는 그 근거 */
export interface Fit { tier: Tier; why: string }
export interface Course { name: string; field: string; degree: string; when: string; note: string; count: number; fit?: Fit }
/** 해당하는 사람만 내는 서류. doc 은 docs 에 있는 이름 그대로 적고, note 는 공고에 적힌 대상이나 대체 방법 */
export interface ConditionalDoc { doc: string; note?: string }
/** cautions 는 어기면 접수가 안 되거나 심사에서 빠지는 조건. 카드에 바로 보이므로 how, requirements 에 다시 적지 않는다 */
export interface Notice {
  id: string; univ: string; unit: string; region: string; start: string; end: string
  applyUrl: string; sourceUrl: string; how: string; cautions: string[]; requirements: string[]; docs: string[]; conditionalDocs?: ConditionalDoc[]; courses: Course[]
  /** 접수가 끝나려면 따로 마쳐야 하는 단계. 한 번에 끝나는 공고에는 적지 않는다 */
  steps?: string[]
}
export type Progress = 'preparing' | 'submitted'
export type Status = 'open' | 'upcoming' | 'closed'
export type View = 'fit' | 'all'
