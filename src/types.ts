export interface Course { name: string; field: string; degree: string; when: string; note: string; count: number }
export interface Notice {
  id: string; univ: string; unit: string; region: string; start: string; end: string
  applyUrl: string; sourceUrl: string; how: string; requirements: string[]; docs: string[]; courses: Course[]
}
export type Status = 'open' | 'upcoming' | 'closed'
