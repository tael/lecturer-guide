import { isDated, isStepOver, kstIso, statusOf, type DatedStep } from './notices'
import type { IcsOptions, Notice } from './types'

export const DEFAULT_ICS: IcsOptions = { process: false, alarm: true }
const DAY = 86_400_000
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

/** 접수 시작일(20261224 꼴). UID 에서 같은 id 를 쓰는 다른 학기 공고를 구분한다 */
const startDay = (n: Notice) => compact(kstIso(new Date(n.start))).slice(0, 8)

function deadlineEvent(n: Notice, stamp: Date, alarm: boolean): string[] {
  const title = escapeText(`${n.univ} ${n.jobType} 접수 마감 (${n.unit})`)
  const description = [...n.cautions, `접수 사이트 ${n.applyUrl}`, `공고 원문 ${n.sourceUrl}`].join('\n')
  return [
    'BEGIN:VEVENT',
    // 마감이 연장된 뒤 다시 받아도 같은 일정으로 읽히도록 마감일이 아니라 접수 시작일로 구분한다
    `UID:${n.id}-${startDay(n)}-deadline@lecturer-guide`,
    `DTSTAMP:${compact(stamp.toISOString())}Z`,
    `DTSTART;TZID=${TZID}:${compact(kstIso(new Date(n.end)))}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${n.sourceUrl}`,
    'TRANSP:TRANSPARENT',
    ...(alarm ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:-P1D', 'END:VALARM'] : []),
    'END:VEVENT',
  ]
}

/** 전형 일정. 공고에 시각이 없어 종일 일정으로 적는다 */
function processEvent(n: Notice, p: DatedStep, stamp: Date): string[] {
  // 날짜가 바뀐 뒤 다시 받아도 같은 일정으로 읽히도록 날짜가 아니라 단계 이름으로 구분한다. 이름이 같은 단계는 몇 번째인지 붙인다
  const nth = n.process!.filter((x) => x.step === p.step).indexOf(p)
  const key = encodeURIComponent(p.step) + (nth > 0 ? `-${nth + 1}` : '')
  // 종일 일정의 DTEND 는 마지막 날의 다음 날이다
  const until = new Date(Date.parse(p.endDate ?? p.date) + DAY).toISOString().slice(0, 10)
  const description = [...(p.note ? [p.note] : []), `공고 원문 ${n.sourceUrl}`].join('\n')
  return [
    'BEGIN:VEVENT',
    `UID:${n.id}-${startDay(n)}-process-${key}@lecturer-guide`,
    `DTSTAMP:${compact(stamp.toISOString())}Z`,
    `DTSTART;VALUE=DATE:${compact(p.date)}`,
    `DTEND;VALUE=DATE:${compact(until)}`,
    `SUMMARY:${escapeText(`${n.univ} ${p.step} (${n.unit})`)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${n.sourceUrl}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ]
}

/** 파일에 들어갈 일정. 지난 마감과 끝난 전형은 뺀다. 마감된 공고도 남은 전형은 넣는다 */
export function icsItems(list: Notice[], now: Date, { process }: Pick<IcsOptions, 'process'>) {
  return {
    deadlines: list.filter((n) => statusOf(n, now) !== 'closed'),
    steps: process ? list.flatMap((n) => (n.process ?? []).filter(isDated).filter((p) => !isStepOver(p, now)).map((p) => ({ n, p }))) : [],
  }
}

/** 공고 마감과 고른 전형 일정을 담은 캘린더 파일(RFC 5545) 내용. stamp 는 파일을 만든 시각 */
export function deadlineIcs(list: Notice[], stamp: Date, options = DEFAULT_ICS): string {
  const { deadlines, steps } = icsItems(list, stamp, options)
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
    ...deadlines.flatMap((n) => deadlineEvent(n, stamp, options.alarm)),
    ...steps.flatMap(({ n, p }) => processEvent(n, p, stamp)),
    'END:VCALENDAR',
  ].map((line) => `${fold(line)}\r\n`).join('')
}
