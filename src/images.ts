const files = import.meta.glob<string>('./assets/notices/*.webp', { eager: true, import: 'default' })

/** 공고 id 와 같은 이름의 썸네일. 그림이 없는 공고는 undefined 라 카드가 같은 크기의 아이콘을 대신 그린다 */
export const thumbOf = (id: string): string | undefined => files[`./assets/notices/${id}.webp`]
