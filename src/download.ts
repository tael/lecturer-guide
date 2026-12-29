/** 브라우저에서 만든 내용을 파일로 내려받는다 */
export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // 바로 해제하면 내려받기가 취소되는 브라우저가 있어 잠시 뒤에 해제한다
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
