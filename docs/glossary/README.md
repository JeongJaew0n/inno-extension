# glossary

이 프로젝트 안에서만 통하는 도메인 용어를 정의한다. **새로 합류한 사람(과 AI)이
코드를 읽기 전에 먼저 읽는 문서**다.

용어가 흔들리면 코드도 흔들린다. 같은 것을 어디서는 `order`, 어디서는 `purchase`,
어디서는 `transaction` 이라 부르기 시작하면 그때부터 대화도 코드도 어긋난다.

## 무엇을 적나

**일반적인 뜻과 이 프로젝트에서의 뜻이 다른 것**만 적는다.

| 적는다 | 적지 않는다 |
|---|---|
| 이 프로젝트에서만 특별한 뜻인 말 | 일반 기술 용어 (`캐시`, `마이그레이션`) |
| 업계 용어인데 우리가 좁게/넓게 쓰는 말 | 코드를 보면 바로 아는 것 |
| 비슷한데 구분해서 써야 하는 두 말 | 한 번 쓰고 마는 말 |
| 팀이 합의한 약어 | |

판단 기준 — **"이 말을 처음 듣는 사람이 코드에서 만나면 헷갈릴까?"**

## 형식

용어 표를 이 파일에 유지한다. 설명이 길어지는 용어만 따로 파일로 뺀다.

| 용어 | 정의 | 비고 |
|---|---|---|
| **prefix 태그** | Jira 업무 제목 앞에 붙여 영역을 구분하는 대괄호 표기. `[INFRA]`, `[CI/CD]` 등. 백로그에서 `/`로 골라 넣는다 | **내장**(확장 제공, 삭제 불가·숨김 가능)과 **커스텀**(사용자 추가, 수정·삭제 가능)으로 나뉜다 |
| **사이트 (site)** | 기능을 묶는 단위. 아마란스·Jira·Confluence·GitHub Enterprise·GitLab·ERDCloud 여섯 개다. ERDCloud 만 사내 사이트가 아니다. 코드에서 `src/sites/<siteId>/`, `SiteId`, `SiteDescriptor` | 새 기능은 기존 사이트에 넣을지 새 사이트를 만들지 먼저 정한다 |
| **기능 (feature)** | 사이트 안의 개별 동작 단위. Popup에서 따로 켜고 끈다. 코드에서 `FeatureId`, `FeatureRuntime` | 카탈로그에 등록하지 않으면 Popup에 나타나지 않는다 |
| **카탈로그 (catalog)** | 사이트·기능 목록의 정본. `src/catalog/` | 설정 기본값·Popup·content script 매칭이 전부 여기서 파생된다 |
| **reconcile** | "지금 화면에 무엇이 있어야 하는가"를 판단해 맞추는 동작. `FeatureRuntime.reconcile(context)` | 여러 번 불려도 결과가 같아야 한다(멱등) |
| **host** | 사이트 화면에 주입하는 Shadow DOM 컨테이너. `data-inno-extension-feature` 속성으로 표시한다 | 사이트 스타일과 섞이지 않게 격리하는 것이 목적 |
| **MAIN world 브리지** | content script(ISOLATED)가 닿을 수 없는 페이지 내부 객체를 다루려고 MAIN world에 심는 스크립트. `CustomEvent`로 주고받는다 | Confluence·Jira의 ProseMirror 조작에 쓴다. 대상 노드는 우리가 붙이는 **임시 표식 속성**으로 지정한다 |
| **ADF** | Atlassian Document Format. Confluence·Jira 편집기가 공유하는 문서 표현 | Markdown과 상호 변환 대상. 변환기는 `src/platform/adf/` 에 있다 |
| **미변환 Markdown** | Confluence 본문에 Markdown 문법이 문단 텍스트로 남아 있는 상태 | 변환되면 문법 문자가 소비돼 사라진다. 그 차이로 판정한다 |
| **새 보드 · 예전 보드** | Jira 활성 스프린트 보드의 두 구현. **새 보드**(2026-11~)는 주소에 `c/` 가 없고(`/jira/software/projects/…/boards/<id>`) 컨트롤 바 · `SPA_STATE` 가 없으며 보드 데이터를 Relay 저장소에 둔다. **예전 보드**는 `/jira/software/c/projects/…` 에 컨트롤 바와 `SPA_STATE.UIF_BOARD` 가 있다 | 둘 다 받는다. 백로그는 아직 `c/` 주소다(2026-11-03). [기록](../troubleshootings/project-specific/2026-11-03-new-jira-board-features-missing.md) |
| **업무 새로고침 · 페이지 새로고침** | **업무 새로고침**은 열린 업무 하나(보드 모달 · 업무 화면 · 백로그 패널)만 Jira 자기 Relay `refetch` 로 다시 불러오는 우리 기능이다(`issueRefresh`). **페이지 새로고침**은 브라우저 새로고침으로 보드 · 목록까지 전부 다시 읽는다 | 문서에서 그냥 '새로고침'이라 쓰지 않는다. 어느 쪽인지 밝힌다 |
| **도구 줄 (board tool row)** | 보드 필터 아래에 우리가 따로 만드는 한 줄. 지난 스프린트 선택기와 활성 스프린트 정보가 들어간다. `ensureBoardToolSlot` | Jira 필터 줄에 끼우지 않는다 — 좁아지면 밀려 안 보인다 |
| **압축해제 확장** | Chrome 웹 스토어가 아니라 폴더에서 직접 로드한 확장 | `manifest.json`에 `key`가 없어 **확장 ID가 폴더 경로에서 파생된다.** 경로가 바뀌면 저장한 설정을 잃는다 |

## 규칙

- **코드의 이름과 일치시킨다.** 용어집에 `Draft` 라고 적었으면 코드에서도 `Draft` 다.
  적어놓고 코드에서 다르게 부르면 용어집이 거짓말이 된다.
- **이름을 바꾸면 용어집부터 고친다.** 코드만 바꾸고 두면 다음 사람이 낡은 정의를 믿는다.
- **혼동하기 쉬운 짝은 함께 적는다.** `Draft` 와 `Temp` 처럼 구분이 중요한 것은
  비고에 "무엇과 다른지" 를 쓴다. 정의만 있으면 경계가 안 보인다.
