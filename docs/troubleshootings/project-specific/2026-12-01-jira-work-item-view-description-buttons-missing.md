# Jira 업무 화면 개편 — 클릭 편집 방지 · 설명 버튼이 사라졌다

관측: 2026-12-01 · 확장 0.18.1 · 로그인된 Jira(pms-innogrid) · ego-browser 로 DOM 실측

상태: 해결 — 실제 Jira 에 소스를 주입해 확인했다. 패키지된 확장으로는 아직 보지 못했다

## 증상

사용자 보고(원문):

> jira 지금 업데이트 되는 바람에 기존 '클릭 방지' 이런게 안먹히고 있거든. '업무 링크 복사' 이런건 잘 나와.

수정 전 코드를 실제 페이지에 주입해 재현했다(설정 기본값 + 전체 폭 켬).

| 화면 | 붙은 것 | 빠진 것 |
| --- | --- | --- |
| 보드 모달(NPT 2147, NPT-669) | 업무 링크 복사, 스프린트 칩 | 설명 3종(클릭 편집 방지 · Markdown 복사 · 저장/취소), 전체 폭 토글 |
| 업무 화면 | 댓글 Markdown 복사 | **업무 링크 복사**, 설명 3종 |

사용자가 "링크 복사는 잘 나온다"고 한 것은 보드 모달에서 본 것으로 보인다. 업무 화면에서는 링크 복사도 빠져 있었다.

## 원인 `[확정]`

Jira 가 업무 화면을 `work-item-*` 구조로 새로 그렸다. 설명이 '주요 세부 정보' 섹션 안의 필드 하나가 됐다.

| 기대던 것 | 예전 | 지금(실측) |
| --- | --- | --- |
| 업무 화면 주소 | `/browse/NPT-669` | 들어가면 `/jira/browse/NPT-669` 로 바뀐다. 업무 주소 패턴이 `/jira` 를 몰라 업무 화면 기능이 빠졌다 |
| `설명` 라벨 | `issue.views.issue-base.common.description.label` | `label[work-item-field.rich-text.description.label] > div "설명"` (둘 다 block) |
| 편집을 여는 영역 | 읽기 상태 설명 필드 | 라벨 · 본문 · 토글을 감싼 `div[work-item-field.rich-text.description.unpinned-field][role="button"][tabindex="0"]` 의 `onClick`. **라벨 글자를 눌러도 편집이 열린다** |
| 모달 | `issue.views.issue-details.issue-modal.modal-dialog(--positioner)` | `work-item-modal.modal-dialog(--positioner)`. 크기 구조는 같다(positioner 1392 · 본체 1280) |
| 모달 최소화 버튼 | `issue-view-foundation.header.minimise-button.modal-minimise-button` | `work-item-layout.layout-sidebar.minimise-button` |
| 업무 제목 | `issue.views.issue-base.foundation.summary.heading` | `h1[work.item.summary.heading]` |

**설명 3종이 빠진 이유는 첫 줄 하나다.** 라벨 선택자가 안 맞아 `findDescriptionLabelRow` 가 `null` 이었고, 세 기능 모두
그 자리에서 아무 말 없이 빠졌다. 클릭 편집 방지의 `window` capture 자체는 살아 있었다 — 설정이 켜져 있었다면 본문 클릭은
막혔을 것이다. 다만 스위치가 화면에 없어 켤 수도 끌 수도 없었다.

### 그대로인 것

| 대상 | 결과 |
| --- | --- |
| 읽기 상태 설명 필드 `issue.views.field.rich-text.description` · 렌더러 · 숨은 `설명 편집, edit` 버튼 | 그대로. 숨은 버튼 `click()` 으로 편집이 열린다 |
| 편집 컨테이너 `issue.views.field.rich-text.editor-container` · `editor-primary-toolbar` · ProseMirror | 그대로. 라벨은 편집 중에도 남는다 |
| `window` capture 에서 `click` 을 끊으면 편집이 안 열린다 | 그대로(본문 클릭으로 확인) |
| 댓글 목록 · 댓글 동작 줄 | 그대로. 모달에서는 댓글 본문이 화면에 들어올 때 그려져서 그때 버튼이 붙는다 |
| 업무 생성 모달 · 날짜 pill · 설명 편집기 | 그대로(열어서 보고 `닫기` — 확인창 없이 닫혔다) |
| 백로그 미리보기 패널 `preview-panels.preview-panel` | 그대로. 안의 업무 화면은 새 구조다 |

### 새로 알게 된 것

- 숨은 `comment-cancel-button` · `comment-save-button` 은 `display: none` 인 `ak-editor-secondary-toolbar` 안에 있다. 보이는
  `저장` · `취소` 는 testid 가 없다. 숨은 취소의 `click()` 은 동작했다(읽기 상태 복귀, 대화상자 없음).
- 설명은 길면 접힌다(`description-field.description-truncation.content`, 높이 240). 접혀 있어도 렌더러에 본문이 전부 있다
  (`scrollHeight` 2067, 글자 594 — 펼친 뒤와 같음). `전체 설명 표시` 토글은 펼치기만 하고 편집을 열지 않는다.

## 해결

| 무엇을 | 어떻게 |
| --- | --- |
| 선택자 | 라벨 · 모달 · positioner · 최소화 버튼 · 제목에 새 testid 를 더했다. 예전 것도 남겼다 |
| 주소 | 업무 주소 패턴이 `/jira/` 접두사를 선택으로 받는다 |
| 버튼 자리 | 새 라벨은 flex 줄이 없다. 라벨 글자 div 안, 글자 뒤에 inline 으로 붙이고 `margin-left: 8px` 를 준다. `<label>` 자체에 붙이면 글자 div 가 block 이라 다음 줄로 떨어진다 |
| 전파 차단 | 세 기능의 host 에서 `click` · `keydown` 전파를 끊는다. 라벨까지 `role="button"` 필드 안이라 우리 버튼 클릭이 필드 `onClick` 에 닿으면 편집이 열린다 |
| 막는 범위 | 클릭 편집 방지가 필드 클릭 영역 전체를 본다. 읽는 중일 때만 막고(편집 중엔 툴바가 같은 영역 안), 본문 바깥 조작 요소(`전체 설명 표시`)는 통과 |
| 모달 CSS | 선택자가 목록이 돼서 `html[data-inno-jira-wide] :is(…)` 로 감쌌다 |

## 실사용 확인 (2026-12-01, ego 브라우저 · 소스 주입)

ego 브라우저에는 확장을 올리지 못한다. 2026-11-03 과 같이 **Jira 기능 소스와 MAIN 브리지를 번들로 묶어 실제 페이지에 주입**했다
(`chrome.storage` 는 메모리 흉내). 패키지된 확장으로 본 것은 아니다.

| 항목 | 결과 |
| --- | --- |
| 업무 화면(NPT-669) | 브레드크럼에 업무 링크 복사, `설명` 뒤에 `클릭 편집 방지` · `Markdown 복사`. 라벨 줄 높이 16 → 24px |
| 방지 꺼짐 · Markdown 복사 | `복사됨 · 이미지 3/3`, 편집 안 열림 |
| 방지 꺼짐 · 스위치 켜기 | 저장되고 편집 안 열림, `편집` 버튼 나타남 |
| 방지 켜짐 · 본문 글자 / 라벨 `설명` / 라벨 줄 빈 곳 | 셋 다 편집 안 열림 |
| 방지 켜짐 · `전체 설명 표시` | 펼쳐짐(`전체 설명 숨기기`), 편집 안 열림 |
| 방지 켜짐 · 본문 이미지 | 뷰어(`media-viewer-popup`) 열림, Escape 로 닫음, 편집 안 열림 |
| 우리 `편집` | 편집 열림. `저장` · `취소` 가 라벨 줄에, `Markdown 변환` 이 툴바에 |
| 방지 켜짐 · 편집 중 툴바 | `normal 텍스트 스타일` 메뉴가 열림(막히지 않음). 다시 눌러 닫음 |
| 우리 `취소` | 읽기 상태, 대화상자 없음 |
| 방지 끄기 → 본문 클릭 | Jira 기본대로 편집 열림 → 우리 `취소` 로 닫음 |
| 보드 모달 | 전체 폭 토글이 새 최소화 버튼 왼쪽. 1280 → 1500(뷰포트) → 1280. 제목 포함 복사에 업무 키와 화면 제목이 함께 들어감(클립보드 쓰기를 가로채 확인) |
| 백로그 미리보기 패널 | 같은 라벨 줄에 붙음 |

설명은 바꾸지 않았다. `저장` 은 누르지 않았다 — 우리 `저장` 이 숨은 `comment-save-button` 으로 저장하는지는 실측하지 않았다 `[가정]`
(같은 자리의 숨은 `취소` 는 동작했다).

## 재발 방지

- e2e 에 2026-12 구조 픽스처 둘을 넣었다 — 업무 화면(`/jira/browse/…`, `role="button"` 필드, `label > div`, 접기 토글)과
  `work-item-modal` 모달. 수정을 하나씩 되돌리면 실패하는 것을 확인했다.

  | 되돌린 것 | 실패한 검사 |
  | --- | --- |
  | host 전파 차단 | Markdown 복사 클릭으로 편집 진입 외 5건 |
  | 필드 클릭 영역 판정 | 라벨 글자 · 라벨 줄 빈 곳 클릭으로 편집 진입 외 1건 |
  | `/jira/` 주소 | 업무 링크 복사 주입 0개 |
  | CSS `:is()` | 전체 폭을 켜기 전부터 뷰포트 폭, 끄기 후에도 그대로 |

- 단위 테스트: `/jira/browse/…` 주소 파싱.

## 남은 것

- 패키지된 확장으로 실제 Jira 에서 보는 것 — 위 확인은 소스 주입이다
- 설명 필드를 고정(pin)했을 때 testid — 접두사(`work-item-field.rich-text.description.`)로 잡았지만 보지 못했다 `[미정]`
- 키보드(`Enter`)로 필드에 들어가는 편집은 여전히 막지 않는다(기존 비목표). 새 필드는 `tabindex="0"` 이라 Tab 으로 닿는다

## 덧붙임 — 좁은 패널에서 링크 복사 버튼이 잘린다 `[확정]`

같은 날 사용자 요청으로 함께 고쳤다. 백로그 미리보기 패널(400px)에서 `업무 링크 복사(제목포함)` 의 오른쪽 60px 쯤이 잘렸다.

| 요소 | 실측 |
| --- | --- |
| breadcrumb `nav` | `overflow: hidden`, 폭 348 · 높이 37 |
| 우리 버튼 묶음 | `nav > ol > li` 안, 폭 225. 버튼이 `white-space: nowrap` 이라 줄지 않는다 |
| `nav` 를 담은 줄 | `display: flex; flex-wrap: wrap; gap: 4px 12px` (`nav` 위 4단계) |

버튼 묶음에 줄바꿈을 주는 방법은 실패했다. 버튼은 두 줄로 내려갔지만 `nav` 높이가 그대로라 위아래가 잘리고, `li` 가 줄면서
업무 키가 `NPT-…` 로 말줄임됐다. 버튼을 `nav` 밖, wrap 줄의 형제로 옮겼다. 패널에서는 breadcrumb 아래 줄로 내려가 다 보이고,
모달 · 업무 화면에서는 예전처럼 breadcrumb 옆에 있다(간격 8px — 줄 gap 은 12px 인데 `nav` 가 줄보다 조금 넓다). 세 화면 모두 버튼 양 끝 `elementFromPoint` 가 우리 host 였고,
패널에서 제목 포함 복사를 눌러 클립보드 쓰기를 확인했다. 3초 동안 host 가 다시 붙지 않았다(소스 주입).

e2e 의 좁은 breadcrumb 검사는 처음에 옛 코드로도 통과했다. 헤드리스 Chrome 글꼴이 실제보다 좁아 260px 줄에 버튼이 다 들어갔다.
줄을 200px 로 줄이니 옛 코드에서 잘림(`seen: false`)까지 재현됐다.
