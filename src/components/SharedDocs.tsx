import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { sharedGroups, type SharedEntry, type SharedGroup } from '@/prep'
import { useStore } from '@/store'
import type { Notice } from '@/types'

const CHECK = 'size-5 shrink-0 accent-primary'

const univsOf = (entries: SharedEntry[]) => [...new Set(entries.map((e) => e.n.univ))].join(', ')

/** 같은 서류를 요구하는 공고 묶음. 두 건 이상이면 한 번에 체크할 수 있다. whole 은 그 종류의 공고가 모두 이 묶음인지 */
function Bundle({ entries, whole }: { entries: SharedEntry[]; whole: boolean }) {
  const { toggleDone, setDone } = useStore()
  const on = entries.filter((e) => e.on).length
  const allOn = on === entries.length
  return (
    <div>
      {entries.length > 1 && (
        <label className="flex min-h-11 items-center gap-3 border-b border-line py-1.5 font-semibold">
          <input type="checkbox" className={CHECK} checked={allOn}
            ref={(el) => { if (el) el.indeterminate = !allOn && on > 0 }}
            onChange={() => setDone(entries.map((e) => e.key), !allOn)} />
          {`${whole ? '' : `${univsOf(entries)} `}${entries.length}건 모두 준비됨`}
        </label>
      )}
      {entries.map((e) => (
        <label key={e.key} className="flex min-h-11 items-center gap-3 py-1.5">
          <input type="checkbox" className={CHECK} checked={e.on} onChange={() => toggleDone(e.key)} />
          <span className="min-w-0">
            <span className="block font-medium">{e.n.univ} {e.n.unit}</span>
            <span className={clsx('block text-ink-soft', e.on && 'line-through')}>{e.doc}</span>
            {e.note && <span className="block text-ink-soft">{e.note}</span>}
          </span>
        </label>
      ))}
    </div>
  )
}

function Group({ group: g }: { group: SharedGroup }) {
  const allOn = g.left.length === 0
  return (
    <li>
      <details className="group/doc">
        <summary className="flex min-h-11 items-center gap-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold">{g.label}</span>
              {g.conditional && <span className="tag border border-line text-ink-soft">해당자만</span>}
              <span className="tag border border-line text-ink-soft">준비 {g.entries.length - g.left.length}/{g.entries.length}</span>
            </span>
            {!allOn && <span className="mt-1 block text-sm text-ink-soft">남은 곳 {univsOf(g.left)}</span>}
            {g.strictest && <span className="mt-1 block text-sm">공고에 적힌 가장 짧은 발급 기한 {g.strictest.issuedWithin}개월 이내({g.strictest.n.univ})</span>}
          </span>
          <ChevronDown size={18} aria-hidden className="shrink-0 text-ink-soft transition-transform group-open/doc:rotate-180" />
        </summary>
        <div role="group" aria-label={g.label} className="mb-3 divide-y divide-line rounded-lg bg-canvas px-3 py-1 text-sm">
          {g.bundles.map((b) => <Bundle key={b[0].key} entries={b} whole={b.length === g.entries.length} />)}
        </div>
      </details>
    </li>
  )
}

/** 저장한 공고 두 건 이상이 함께 요구하는 서류. 체크는 공고 카드의 준비 서류와 같은 값을 쓴다 */
export function SharedDocs({ list, now }: { list: Notice[]; now: Date }) {
  const groups = sharedGroups(list, useStore(), now)
  if (groups.length === 0) return null
  return (
    <section aria-label="함께 준비할 서류" className="mb-6">
      <h2 className="text-lg font-bold">함께 준비할 서류</h2>
      <p className="mt-0.5 mb-2 text-sm text-ink-soft">여러 공고에 내는 서류입니다. 체크하면 아래 공고에도 반영됩니다.</p>
      <ul className="surface divide-y divide-line px-4">{groups.map((g) => <Group key={g.kind} group={g} />)}</ul>
    </section>
  )
}
