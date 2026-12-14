# 계획 — GitHub Enterprise 토큰 권한 프리셋

## 만드는 것

GitHub Enterprise `New fine-grained personal access token` 화면에 **권한 프리셋 적용** 버튼을 붙인다.
누르면 개발 전 과정(저장소 생성 · 코드 · 배포 · 러너)과 GitHub 관리에 쓰는 권한을 한 번에 **선택**한다.
토큰 **생성은 하지 않는다.** 이름 · 만료일 · 리소스 소유자와 `Generate token` 은 사용자가 한다.

| 항목 | 값 |
| --- | --- |
| 사이트 | `githubEnterprise` |
| 기능 ID | `githubTokenPermissionPreset` (GitLab 의 `tokenPermissionPreset` 과 겹치지 않게) |
| 이름 | 토큰 권한 프리셋 |
| 기본값 | ON — 이 화면에서만 버튼이 보이고, 누르기 전에는 아무것도 하지 않는다 |
| 적용 화면 | `/settings/personal-access-tokens/new` |
| 네트워크 | 없음. 화면에 이미 그려진 메뉴 항목을 누른다 (`usesNetwork` 아님) |

## 누르면 일어나는 일

1. 저장소 접근 범위를 **All repositories**(`install_target=all`)로 고른다.
2. **지금 화면에 있는** 권한마다 값을 정한다.
   - 제외 목록에 있으면 `No access`
   - 아니면 그 권한이 고를 수 있는 가장 높은 값 (`admin` > `write` > `read`)
3. 버튼 옆에 결과를 적는다 — 구역별 선택 수, 경고.

사용자가 이미 고른 값은 **덮어쓴다.** 프리셋은 "이 묶음으로 맞춘다" 는 뜻이다.

### 리소스 소유자와 구역

토큰 하나는 소유자 하나만 가진다. 소유자에 따라 권한 구역이 바뀐다(2026-12-14 실측).

| 소유자 | 구역 |
| --- | --- |
| 나(개인) | Repository · Account |
| 조직 | Repository · Organization (Account 는 사라진다) |

프리셋은 소유자를 바꾸지 않는다. 사용자가 소유자를 고른 뒤 누른다. 조직 관리 권한(러너 · 멤버 · 조직 웹훅)이
필요하면 조직마다 토큰을 따로 만든다.

### 제외 목록 (2026-12-14 사용자 확정)

| 구역 | 키 | 이유 |
| --- | --- | --- |
| Repository | `codespaces` · `codespaces_lifecycle_admin` · `codespaces_metadata` · `codespaces_secrets` | Codespaces |
| Repository | `repo_secret_scanning_dismissal_requests` · `secret_scanning_bypass_requests` | 보안 알림 예외 승인 절차 |
| Repository | `artifact_metadata` · `attestations` | 공급망 증명 |
| Account | `copilot_messages` · `copilot_editor_context` · `user_models` · `knowledge_bases` | Copilot · AI |
| Account | `codespaces_user_secrets` | Codespaces |
| Account | `blocking` · `followers` · `starring` · `watching` · `interaction_limits` · `profile` | 사람 사이 기능 |
| Organization | `organization_copilot_seat_management` · `organization_knowledge_bases` · `organization_models` | Copilot · AI |
| Organization | `organization_codespaces` · `organization_codespaces_secrets` · `organization_codespaces_settings` | Codespaces |
| Organization | `organization_secret_scanning_bypass_requests` · `organization_code_scanning_dismissal_requests` · `secret_scanning_dismissal_requests` | 보안 예외 승인 절차 |
| Organization | `organization_campaigns` · `organization_elm_exporter_secrets` | 보안 캠페인 · 마이그레이션 |
| Organization | `organization_network_configurations` | GitHub 호스팅 러너 사설망 |

목록은 코드 상수다. 화면에 새 권한이 생기면 제외 목록에 없으니 **최대값으로 켜진다** — "안 쓰는 것만 뺀다" 는 결정을 따른다.

## 하지 않는 것

- `Generate token` · `Cancel` 을 누르지 않는다. 폼을 제출하지 않는다.
- 리소스 소유자 · 만료일 · 이름을 건드리지 않는다.
- 토큰 목록 화면 · 클래식 토큰 화면에서는 돌지 않는다.

## 완료 조건

| ID | 끝난 상태 | 확인 방법 |
| --- | --- | --- |
| D1 | 생성 화면에만 버튼이 하나 붙는다 | e2e: 생성 화면 1개, 목록 화면 0개 |
| D2 | 누르면 제외 목록은 `none`, 나머지는 최대값, 접근 범위는 `all` 이 된다 | 단위(값 계산) + e2e(가짜 화면의 숨은 값) |
| D3 | 폼을 제출하지 않고 네트워크를 쓰지 않는다 | e2e 제출 0회 + 단위(네트워크 코드 검사) |
| D4 | 결과 문구가 구역별 수를 적고, 못 찾으면 실패로 적는다 | 단위 |
| D5 | 실제 화면에서 누르면 기대한 수가 선택된다 | 사람: 확장 ↻ 뒤 실제 화면에서 누른다 |
| D6 | `npm run check` · `npm run test:e2e` 통과 | 명령 출력 |
