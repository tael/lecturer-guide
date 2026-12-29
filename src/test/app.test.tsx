import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '@/App'
import { tagsOf } from '@/fit'
import { thumbOf } from '@/images'
import { badge, notices, search, splitNote, statusOf } from '@/notices'
import { useStore } from '@/store'

const at = (s: string) => new Date(`${s}+09:00`)
const all = { query: '', field: '', region: '', view: 'all' as const, hidden: [] }
const dankook = notices.find((n) => n.id === 'dankook')!

test('마감 시각을 기준으로 상태가 바뀐다', () => {
  expect(badge(dankook, at('2026-12-29T01:00:00'))).toBe('마감 D-2')
  expect(badge(dankook, at('2026-12-31T11:59:00'))).toBe('오늘 마감')
  expect(statusOf(dankook, at('2026-12-31T12:00:00'))).toBe('closed')
  expect(statusOf(dankook, at('2026-12-24T11:59:00'))).toBe('upcoming')
})

test('분야로 거르면 맞는 과목만 남고 마감된 공고는 뒤로 간다', () => {
  const r = search(notices, { ...all, field: '교육공학·디지털' }, at('2027-01-05T00:00:00'))
  expect(r.map((n) => n.id)).toEqual(['dnue', 'dnue-grad', 'dankook'])
  expect(r.every((n) => n.courses.every((c) => c.field === '교육공학·디지털'))).toBe(true)
})

test('검색과 저장이 화면에 반영된다', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /전체 보기/ }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '평생교육' } })
  expect(screen.getByRole('article', { name: /전주교육대학교/ })).toBeInTheDocument()
  expect(screen.queryByRole('article', { name: /학부 교육학과/ })).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: '저장' }).at(-1)!)
  fireEvent.click(screen.getByRole('button', { name: /저장 1/ }))
  expect(screen.getAllByRole('article')).toHaveLength(1)
})

test('추천 보기는 우대 조건이 맞는 과목을 먼저 보이고 무관한 과목을 가린다', () => {
  const r = search(notices, { ...all, view: 'fit' }, at('2026-12-29T12:00:00'))
  expect(r.map((n) => n.id)).toEqual(['dankook', 'inu', 'jnue', 'dnue', 'dnue-grad'])
  expect(r[1].courses.map((c) => c.fit!.tier)).toEqual(['best', 'best', 'strong', 'strong'])
  expect(r.flatMap((n) => n.courses).every((c) => tagsOf(c).length > 0)).toBe(true)
})

test('가린 분야는 전체 보기에서 빠지고 분야를 직접 고르면 다시 보인다', () => {
  const now = at('2026-12-29T12:00:00')
  const names = (f: object) => search(notices, { ...all, hidden: ['유아·보육'], ...f }, now).flatMap((n) => n.courses.map((c) => c.name))
  expect(names({})).not.toContain('어린이집운영관리')
  expect(names({ field: '유아·보육' })).toContain('어린이집운영관리')
})

test('첫 화면은 추천 보기이고 한 번 눌러 전체 보기로 바뀐다', () => {
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  render(<App />)
  expect(screen.getByText('인적자원개발 및 관리')).toBeInTheDocument()
  expect(screen.queryByText('어린이집운영관리')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /전체 보기/ }))
  expect(screen.getByText('어린이집운영관리')).toBeInTheDocument()
})

test('공고 번호는 설명과 나뉘고 내용은 빠지지 않는다', () => {
  expect(splitNote('65020015 · 창의인재개발학과')).toEqual({ code: '65020015', rest: ['창의인재개발학과'] })
  expect(splitNote('현직 초등교사 우대')).toEqual({ code: '', rest: ['현직 초등교사 우대'] })
  const notes = notices.flatMap((n) => n.courses.map((c) => c.note))
  expect(notes.every((n) => { const { code, rest } = splitNote(n); return [code, ...rest].filter(Boolean).join(' · ') === n })).toBe(true)
  expect(notes.flatMap((n) => splitNote(n).rest).filter((r) => /\d{4}/.test(r))).toEqual([])
})

test('모든 공고에 서로 다른 썸네일이 있다', () => {
  const thumbs = notices.map((n) => thumbOf(n.id))
  expect(thumbs.every(Boolean)).toBe(true)
  expect(new Set(thumbs).size).toBe(notices.length)
})
