import { useEffect, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { noticeUrl } from '@/address'
import type { Notice } from '@/types'

/** 공고 하나로 바로 가는 링크를 복사하는 버튼. 복사가 막힌 브라우저에서는 주소를 띄워 직접 복사하게 한다 */
export function LinkButton({ notice: n }: { notice: Notice }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2_000)
    return () => clearTimeout(t)
  }, [copied])
  const copy = async () => {
    const url = noticeUrl(n.id)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      window.prompt('이 주소를 복사하세요', url)
    }
  }
  const Icon = copied ? Check : Link2
  return (
    <>
      <button type="button" aria-label={`${n.univ} ${n.unit} 링크 복사`} title="공고 링크 복사" onClick={copy}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold whitespace-nowrap text-ink-soft hover:bg-canvas hover:text-ink">
        <Icon size={18} aria-hidden />{copied ? '복사됨' : '링크'}
      </button>
      <span role="status" className="sr-only">{copied && '공고 링크를 복사했습니다'}</span>
    </>
  )
}
