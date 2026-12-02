# Jira 업무 새로고침 — 구현 체크리스트

## 1. 실측

- [x] 업무 데이터 경로(GraphQL · Relay)
- [x] `refetch` 위치와 알아보는 법(모양)
- [x] 세 화면(보드 모달 · 업무 화면 · 백로그 패널)에서 요청 1건, 제자리 갱신
- [x] 새 값으로 덮어쓰는지(브라우저 안 가짜 제목)
- [x] 편집 중 동작(설명 깨짐 → 막기, 새 댓글 칸은 유지)

## 2. 구현

- [x] `FEATURE_IDS` · 카탈로그(`usesNetwork: true`) · 기본값 ON
- [x] MAIN world 브리지 `issueRefresh/mainBridge.ts` · `main.ts` 에 설치
- [x] 호출부 `issueRefresh/client.ts` (임시 표식 · 시간 초과 15초)
- [x] 런타임: 라벨 줄 끝, 전파 차단, 편집 중 막기, 결과 문구를 런타임에 보관
- [x] content entry 에 연결

## 3. 테스트

- [x] 단위: `refetch` 모양 판정, fiber 탐색, 응답 읽기, 라벨 문구, 누를 때만 · `network-only`
- [x] e2e: 가짜 fiber · refetch 로 자리 · 호출 · 전파 차단 · 편집 중 막기
- [x] 보호 장치를 빼면 e2e 가 실패하는지(전파 차단 · 편집 중 막기 → 3건 실패)
- [x] `npm run check` · `npm run test:e2e`

## 4. 실사용 확인

- [x] 소스 주입으로 세 화면
- [ ] 패키지된 확장으로 실제 Jira

## 5. 문서

- [x] `spec/features/jira-issue-refresh.md`
- [x] `spec/product-overview.md` 변경 이력
- [x] `README.md` 기능 표 · 네트워크 표
- [x] `docs/glossary/README.md` — 업무 새로고침 · 페이지 새로고침
