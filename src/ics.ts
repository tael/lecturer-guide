import { kstIso } from './notices'
import type { Notice } from './types'

const TZID = 'Asia/Seoul'
const LINE_BYTES = 75
const encoder = new TextEncoder()

const escapeText = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
/** 20261231T120000 꼴의 날짜와 시각 */
const compact = (iso: string) => iso.slice(0, 19).replace(/[-:]/g, '')

/** 한 줄은 75바이트까지라 넘치면 다음 줄로 접는다. 한글이 중간에서 끊기지 않게 글자 단위로 센다 */
function fold(line: string): string {
  let out = ''
  let bytes = 0
  for (const ch of line) {
    const size = encoder.encode(ch).length
    if (bytes + size > LINE_BYTES) {
      out += '\r\n '
      bytes = 1
    }
    out += ch
    bytes += size
  }
  return out
}

function deadlineEvent(n: Notice, stamp: Date): string[] {
  const title = escapeText(`${n.univ} 강사 접수 마감 (${n.unit})`)
  const description = [...n.cautions, `접수 사이트 ${n.applyUrl}`, `공고 원문 ${n.sourceUrl}`].join('\n')
  return [
    'BEGIN:VEVENT',
    // 마감이 연장된 뒤 다시 받아도 같은 일정으로 읽히도록 마감일이 아니라 접수 시작일로 구분한다
    `UID:${n.id}-${compact(kstIso(new Date(n.start))).slice(0, 8)}-deadline@lecturer-guide`,
    `DTSTAMP:${compact(stamp.toISOString())}Z`,
    `DTSTART;TZID=${TZID}:${compact(kstIso(new Date(n.end)))}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${n.sourceUrl}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${title}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
  ]
}

/** 공고 마감을 담은 캘린더 파일(RFC 5545) 내용. stamp 는 파일을 만든 시각 */
export function deadlineIcs(list: Notice[], stamp: Date): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//lecturer-guide//deadlines//KO',
    'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE',
    `TZID:${TZID}`,
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0900',
    'TZOFFSETTO:+0900',
    'TZNAME:KST',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...list.flatMap((n) => deadlineEvent(n, stamp)),
    'END:VCALENDAR',
  ].map((line) => `${fold(line)}\r\n`).join('')
}
