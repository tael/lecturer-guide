import { download } from './download'
import { kstIso } from './notices'
import { useStore } from './store'
import { recordsFile } from './transfer'

/** 지금 화면의 지원 기록을 다른 기기나 새 창에서 불러올 수 있는 파일로 받는다 */
export function downloadRecords() {
  const now = new Date()
  download(`강사노트-저장목록-${kstIso(now).slice(0, 10)}.json`, recordsFile(useStore.getState(), now), 'application/json')
}
