# 체크리스트 — GitHub Enterprise 토큰 권한 프리셋

상태: 진행 중

- [ ] 카탈로그 · 설정 기본값
- [ ] `contracts.ts` — 경로 판정, 제외 목록, 값 고르기, 결과 문구
- [ ] `runtime.ts` — 버튼 · 클릭 적용 · 결과 표시
- [ ] 단위 테스트
- [ ] e2e — 가짜 토큰 화면
- [ ] `npm run check` · `npm run test:e2e` (D6)
- [ ] spec · README
- [ ] 실제 화면에서 누르기 (D5) — 사람이 확장 ↻ 뒤 확인

## 사람이 확인할 것

- D5: 확장을 다시 로드하고 실제 생성 화면에서 버튼을 눌러, 소유자 나 · 조직 각각에서 선택 수가 기대값과 맞는지 본다.
  기대값: 나 — Repository 22 selected · 1 mandatory, Account 9 selected / 조직 — Repository 22 · 1 mandatory, Organization 21.
