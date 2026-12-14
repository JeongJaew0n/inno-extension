# 체크리스트 — GitHub Enterprise 토큰 권한 프리셋

상태: 확인 대기

- [x] 카탈로그 · 설정 기본값
- [x] `contracts.ts` — 경로 판정, 제외 목록, 값 고르기, 결과 문구
- [x] `runtime.ts` — 버튼 · 클릭 적용 · 결과 표시
- [x] 단위 테스트
- [x] e2e — 가짜 토큰 화면
- [x] `npm run check` · `npm run test:e2e` (D6)
- [x] spec · README
- [ ] 실제 화면에서 누르기 (D5) — 사람이 확장 ↻ 뒤 확인

## 사람이 확인할 것

- D5: 확장을 다시 로드하고 실제 생성 화면에서 버튼을 눌러, 소유자 나 · 조직 각각에서 선택 수가 기대값과 맞는지 본다.
  기대값: 나 — Repository 22 selected · 1 mandatory, Account 9 selected / 조직 — Repository 22 · 1 mandatory, Organization 21.

## 결과 (2026-12-14)

- `npm run check`: 타입 검사 통과, 단위 241/241. 새 검사는 `pickAccess` 를 일부러 망가뜨려 2건이 깨지는 것을 확인했다.
- `npm run test:e2e`: 첫 실행 216 중 실패 1 — ERDCloud '기능을 끄면 스타일을 걷고 경고가 보임'(이 기능과 무관). 다시 돌리니 216/216. GitHub 토큰 프리셋 8건은 두 번 다 통과.
- e2e 가 `dist/` 를 다시 빌드했다. 실제 화면 확인(D5) 전에 `chrome://extensions` 에서 ↻ 해야 한다.
