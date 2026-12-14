# GitHub Enterprise 토큰 권한 프리셋

## 목적

fine-grained 토큰을 만들 때마다 권한 50~60개를 하나씩 메뉴로 골라야 한다. 늘 쓰는 묶음이 정해져 있으니
**선택을 한 번에** 끝낸다. 묶음은 "개발 전 과정(저장소 생성 · 코드 · 배포 · 러너) + GitHub 관리, 안 쓰는 것만 뺀다" 이다.
**토큰 생성은 사용자가 한다.**

## 적용 화면

`https://github.nhnent.com/settings/personal-access-tokens/new`

토큰 목록 화면(`/settings/personal-access-tokens`)과 클래식 토큰 화면(`/settings/tokens/…`)에는 붙지 않는다.

## 행동 계약

| 시점 | 동작 |
| --- | --- |
| 화면을 열 때 | 제목 블록(`.Subhead`) 아래에 **권한 프리셋 적용** 버튼이 생긴다. 아무것도 바꾸지 않는다 |
| 버튼을 누를 때 | ① 저장소 접근 범위를 `All repositories` 로 고른다 ② **지금 화면에 있는** 권한마다 값을 고른다 ③ 결과를 버튼 아래에 적는다 |
| 그 뒤 | 이름 · 만료일 입력과 `Generate token`(조직이면 `Generate token and request access`)은 사용자가 한다 |

- 리소스 소유자를 바꾸지 않는다. 소유자를 먼저 고르고 누른다. 소유자가 나면 Repository · Account, 조직이면 Repository · Organization 구역이 보인다.
- 이미 골라 둔 값은 프리셋으로 **덮어쓴다.**
- 폼을 제출하지 않는다. `Generate token` · `Cancel` 을 누르지 않는다.
- 누르는 동안 버튼이 잠겨 연달아 눌러도 한 번만 돈다.

### 값 고르기

| 권한 | 값 |
| --- | --- |
| 제외 목록에 있는 것 | `No access` |
| 나머지 | 그 권한이 고를 수 있는 가장 넓은 값 — `Admin` > `Read and write` > `Read-only` |
| 알아보지 못하는 값만 있는 것 | 건드리지 않고 경고 |

제외 목록(31개, 코드 상수 `EXCLUDED_PERMISSIONS`): Codespaces, Copilot · AI, 보안 알림 예외 승인 절차,
공급망 증명(`artifact_metadata` · `attestations`), 계정의 사람 사이 기능(`blocking` · `followers` · `starring` ·
`watching` · `interaction_limits` · `profile`), 조직의 보안 캠페인 · 마이그레이션 · 호스팅 러너 사설망.
전체 목록과 이유는 [계획서](../../docs/plans/github-token-permission-preset/spec.md) '제외 목록'.

화면에 새 권한이 생기면 제외 목록에 없으니 **가장 넓은 값으로 켜진다.** 넓은 권한이므로 만료일을 짧게 둔다.

실측(2026-12-14, GHES 3.20.10) 기대 결과:

| 소유자 | 결과 |
| --- | --- |
| 나 | Repository 23/31 (화면 요약 `22 selected · 1 mandatory`) · Account 9/19 |
| 조직 | Repository 23/31 · Organization 21/33 (화면 요약 `21 selected`) |

### 결과 문구

| 경우 | 문구 |
| --- | --- |
| 성공 | `권한 N개 선택 — Repository a/b · Account c/d` |
| 경고 (주황) | 접근 범위 라디오를 못 찾음 · 눌렀는데 값이 안 바뀐 권한 · 알 수 없는 값이라 건너뛴 권한 |
| 실패 (빨강) | 폼을 못 찾음 · 권한 목록이 없음. **아무것도 바꾸지 않는다** |

## 구조

- 권한 행마다 Primer `action-menu` 가 있고, 제출 값은 그 안의 `input[type=hidden][name="integration[default_permissions][<키>]"]` 다.
- 메뉴 항목 `[role=menuitemradio][data-value]` 를 **클릭**해서 고른다. 숨은 값을 직접 쓰지 않는다 —
  버튼 글자 · `N selected` 요약 · Metadata 필수 표시는 GitHub 처리기가 클릭을 받아 고친다.
- 구역은 메뉴 항목의 `data-resource-parent`(`repository` · `user` · `organization`)로 판정한다. 제목 글자를 쓰지 않는다.
- MAIN world 브리지가 없다. 클릭 이벤트는 content script 에서도 페이지 처리기에 닿는다.
- **네트워크 요청 없음.** `usesNetwork` 대상이 아니다.

## 위험

- GitHub 내부 마크업(`action-menu`, `data-list-inputs`, `data-resource-parent`, 숨은 값 이름)에 기댄다. GHES 업그레이드에서 바뀌면 실패 문구가 뜬다.
- 제외 목록은 권한 키로 맞춘다. GitHub 가 키 이름을 바꾸면 그 권한은 제외되지 않고 켜진다.

## 검증

- 단위: 경로 판정, 값 고르기(제외 · 최대값 · admin · 알 수 없는 값), 키 · 구역 읽기, 구역별 계산, 결과 문구, 제출 · 네트워크 코드 없음
- e2e: 가짜 토큰 화면 — 목록 화면 미주입, 누르기 전 무변화, 숨은 값, 메뉴 버튼 글자, 접근 범위, 제출 0회, 결과 문구
- 실제 GHES: 같은 알고리즘을 페이지에서 직접 돌려 조직 소유자 화면 64개 중 어긋남 0을 확인했다(2026-12-14). 확장 버튼으로 누르는 확인은 사용자가 한다

## 변경 이력

- 2026-12-14: 처음 만듦.
