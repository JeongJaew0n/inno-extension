# 맥락 — GitHub Enterprise 토큰 권한 프리셋

## 요청 (2026-12-14)

fine-grained 토큰 생성 화면에서 권한을 자동으로 고르는 기능. 고를 권한은
"개발에 필요한 모든 과정(저장소 생성 · 코드 관리 · 배포 · 러너)" 과 "GitHub 관리에 필요한 것 모두".
사용자 말: "안 쓰는 권한을 찾는 게 더 빠를 것" → 전부 최대로 켜고 제외 목록만 둔다.

## 실측 (2026-12-14, GitHub Enterprise Server 3.20.10)

- 경로 `/settings/personal-access-tokens/new`. 제목은 `.Subhead > h2.Subhead-heading` 의 `New fine-grained personal access token`.
- 폼은 `form[action="/settings/personal-access-tokens"]`. 제목 블록(`.Subhead`)은 폼 밖이다.
- 권한은 행마다 Primer `action-menu`(`data-select-variant="single"`) 하나.
  - 제출 값: `span[data-list-inputs] > input[type=hidden][name="integration[default_permissions][<키>]"]`, 값 `none` · `read` · `write` (일부 `admin`)
  - 메뉴 항목: `button[role=menuitemradio][data-value][data-resource][data-resource-parent]`. `data-resource` 가 숨은 값의 키와 같다(불일치 0).
  - `data-resource-parent` 는 `repository` · `user` · `organization`. 구역 판정에 쓴다.
  - 메뉴를 열지 않고 항목에 `.click()` 하면 숨은 값 · 버튼 글자(`Access: Read and write`) · `Selected` 표시가 같이 바뀐다. Metadata 는 필수 Read 로 자동 선택된다.
- 소유자가 나일 때 Repository 31 · Account 19, 조직일 때 Repository 31 · Organization 33.
  `admin` 값은 조직의 `organization_projects` · `organization_custom_properties` 둘.
- 접근 범위 라디오 `input[name=install_target]` 값 `none`(공개만) · `all` · `selected`(조직일 때만). `.click()` 으로 `all` 이 골라진다.
- 페이지에서 같은 알고리즘을 돌린 결과(조직 소유자): 64개 중 어긋남 0, 0.3초. 화면 요약은
  `Repository permissions 22 selected · 1 mandatory`, `Organization permissions 21 selected`.
- 조사한 조직 하나는 소유자로 고르면 `Request message` 칸과 `Generate token and request access` 버튼이 나왔다 — 그 조직은 관리자 승인을 받는다.
- 조직을 고르면 권한 구역이 다시 그려진다(조각을 받아 갈아끼움). 그 조각 주소는 일반 GET 으로 부르면 406 이었다 — 쓰지 않는다.

## 결정

- **클릭으로 고른다.** 숨은 값을 직접 쓰면 버튼 글자 · 선택 수 요약 · 필수 표시가 화면과 어긋난다. 클릭은 GitHub 자기 처리기를 탄다.
  GitLab 처럼 MAIN world 브리지가 필요 없다 — DOM 이벤트는 isolated world 에서도 페이지 처리기에 닿는다.
- **구역은 화면에 있는 것만.** 소유자를 우리가 바꾸지 않는다(사용자 결정 2026-12-14 "지금 보이는 구역에만").
- **제외 목록 방식.** 새 권한은 최대값으로 켜진다. 최소 권한 원칙과 반대지만 사용자가 고른 방식이다. 넓은 권한이라 만료일을 짧게 두라고 안내한다.
- 기능 ID 는 `githubTokenPermissionPreset`. 기능 ID 는 전 사이트에서 하나의 목록이라 GitLab 의 `tokenPermissionPreset` 을 다시 쓸 수 없다.
- 버튼 자리: `.Subhead` 바로 뒤. 폼 밖이라 눌러도 제출로 번지지 않는다.
