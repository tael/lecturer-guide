import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '@/App'
import { badge, notices, search, statusOf } from '@/notices'

const at = (s: string) => new Date(`${s}+09:00`)
const dankook = notices.find((n) => n.id === 'dankook')!

test('마감 시각을 기준으로 상태가 바뀐다', () => {
  expect(badge(dankook, at('2026-12-29T01:00:00'))).toBe('마감 D-2')
  expect(badge(dankook, at('2026-12-31T11:59:00'))).toBe('오늘 마감')
  expect(statusOf(dankook, at('2026-12-31T12:00:00'))).toBe('closed')
  expect(statusOf(dankook, at('2026-12-24T11:59:00'))).toBe('upcoming')
})

test('분야로 거르면 맞는 과목만 남고 마감된 공고는 뒤로 간다', () => {
  const r = search(notices, { query: '', field: '교육공학·디지털', region: '' }, at('2027-01-05T00:00:00'))
  expect(r.map((n) => n.id)).toEqual(['dnue', 'dnue-grad', 'dankook'])
  expect(r.every((n) => n.courses.every((c) => c.field === '교육공학·디지털'))).toBe(true)
})

test('검색과 저장이 화면에 반영된다', () => {
  render(<App />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '평생교육' } })
  expect(screen.getByRole('article', { name: /전주교육대학교/ })).toBeInTheDocument()
  expect(screen.queryByRole('article', { name: /학부 교육학과/ })).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: '저장' }).at(-1)!)
  fireEvent.click(screen.getByRole('button', { name: /저장 1/ }))
  expect(screen.getAllByRole('article')).toHaveLength(1)
})
