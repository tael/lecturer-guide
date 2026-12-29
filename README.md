# 강사 노트

교육학 박사가 지원할 수 있는 대학 강사 공고를 과목, 지역, 마감일로 보는 정적 사이트.

- 스택 : React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Vitest (interior-guide 와 같음)
- 공고 데이터 : `src/data/notices.json`. 공고를 바꾸면 맨 위 `checkedAt` 도 바꾼다
- 공고별 확인일 : 원문을 다시 확인하면 바뀐 내용이 없어도 그 공고의 `checkedAt` 을 확인한 날짜로 바꾼다. 접수 중인데 확인한 지 3일이 넘으면 카드가 원문 재확인을 권한다
- 접수 주의사항 : 어기면 접수가 안 되거나 심사에서 빠지는 조건은 `cautions` 에 적는다. 카드에 바로 보이므로 `how`, `requirements` 에 다시 적지 않고, 공고에 없으면 빈 배열로 둔다
- 준비 서류 : 해당하는 사람만 내는 서류는 `docs` 에 두고 같은 이름을 `conditionalDocs` 에도 적는다. 진행률에서 빠지고 따로 묶여 보인다. `docs` 의 이름은 체크 저장 값의 열쇠라 바꾸지 않는다
- 면제되는 서류 : 모두 내지만 정해진 사유가 있으면 빠지는 서류는 `conditionalDocs` 가 아니라 `waivers` 에 서류 이름(`doc`)과 사유(`label`)를 적는다. 사유를 체크한 사람만 진행률에서 빠진다. `label` 도 체크 저장 값의 열쇠라 바꾸지 않는다
- 함께 준비할 서류 : 졸업증명서나 강의계획서처럼 여러 대학이 요구하는 서류는 `sharedDocs` 에 서류 이름(`doc`)과 종류(`kind`)를 적는다. 공고에 발급 기한이 있으면 `issuedWithin` 에 개월 수를 적는다. 저장 탭이 종류별로 모아 보인다. 종류는 `src/prep.ts`
- 접수 단계 : 온라인과 이메일처럼 따로 제출해야 접수가 끝나는 공고만 `steps` 에 단계 이름을 적는다. 모두 체크해야 제출 완료가 된다. 이름은 체크 저장 값의 열쇠라 바꾸지 않는다
- 캘린더 파일 : 내용은 `src/ics.ts` 의 `deadlineIcs` 가 만든다. 일정 구분 값(UID)은 공고 `id` 와 접수 시작일로 정하므로, 마감이 연장되면 `end` 만 바꾼다
- 썸네일 : `src/assets/notices/<공고 id>.webp` (640px 폭). 공고를 추가하면 같은 이름으로 넣는다
- 추천 : 과목의 `fit` 에 적합도(`best`, `strong`, `related`)와 근거를 적는다. 과목명만 보지 않고 공고문의 자격·우대 조건까지 보고 정한다. 분야 뱃지 낱말은 `src/fit.ts`
- 검색 : 여자대학교→여대 같은 줄임 규칙과 별칭 표는 `src/match.ts`. 규칙으로 안 줄여지는 별칭이 있는 대학을 추가하면 표에도 넣는다
- 실행 : `npm install`, `npm run dev`
- 검사 : `npm run lint`, `npm test`, `npm run build`
