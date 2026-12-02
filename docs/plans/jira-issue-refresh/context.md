# Jira 업무 새로고침 — 실측

관측: 2026-12-02 · 로그인된 Jira · ego-browser 로 페이지 안에서 실측. 업무는 NPT-669 하나로 봤다.

## 업무 화면은 Relay 로 그린다

보드 모달을 열 때 나가는 업무 요청은 GraphQL(`/gateway/api/graphql/pq/…`)이다 — `WorkItemLazyQueryWrapperQuery`,
`workItemViewResourcesQuery` 등. REST 로 업무를 받지 않는다.

## `refetch` 는 `WorkItem` 의 hook 에 있다

설명 라벨(`work-item-field.rich-text.description.label`)의 fiber 에서 `.return` 으로 올라갔다.

| 화면 | `WorkItem` 까지 | 비고 |
| --- | --- | --- |
| 보드 2147 모달 | 334 · 340단계 | |
| 업무 화면 `/jira/browse/NPT-669` | 340단계 | |
| 백로그 미리보기 패널 | 373단계 | |

`WorkItem` 의 hook 40개 중 36번째가 `[함수, 의존성]`(useCallback)이고, 그 함수가 Relay
`useRefetchableFragment` 의 `refetch(variables, options)` 다. 인자가 둘이고 소스에 `fetchPolicy` ·
`UNSTABLE_renderPolicy` · `onComplete` 옵션 키와 `PluralReaderSelector` 가 보인다. 13번째 hook 은 그 내부
상태(`fetchPolicy, refetchEnvironment, refetchQuery, renderPolicy …`)다.

설명 라벨에서 끝까지(2000단계) 올라가며 같은 모양의 함수를 찾으면 **`WorkItem` 의 것 하나뿐**이었다. 그래서
이름 대신 모양으로 가장 가까운 것을 찾는다.

## 부르면 업무 하나만 다시 받는다

`refetch({}, { fetchPolicy: 'network-only', onComplete })`:

| 항목 | 결과 |
| --- | --- |
| 요청 | `WorkItemRefetchQuery` 1건. **POST**(persisted query, 본문 약 15KB). 뒤이어 Jira 가 상태 전이 목록 등을 따로 읽는다 |
| 응답 | 약 420KB. 제목 · 설명 · 상태 · 담당자 필드와 댓글이 모두 들어 있다 |
| 완료 | `onComplete(null)`, 0.7초 |
| 화면 | 설명 필드 · 제목 노드를 **그대로 두고** 값만 바뀐다. 모달은 열린 채, 페이지 표식(`window` 변수)도 남는다 |
| 세 화면 | 보드 모달 · 업무 화면 · 백로그 패널 모두 같은 요청이 나갔다 |

백로그 화면은 리소스 타이밍 버퍼(250개)가 차 있어 `performance` 로는 요청이 안 보였다. `fetch` 를 감싸서 봤다.

### 새 값으로 덮어쓰는지

서버 업무를 고치지 않고 확인했다. 페이지 안 Relay 저장소에서만 제목을 `LOCAL-ONLY 가짜 제목` 으로 바꿨다
(`environment.commitUpdate`, 화면에 그대로 반영됨) → `refetch` → 화면 제목이 서버 값으로 돌아왔다. 우리 버튼으로도
같은 결과였다. 설명 · 댓글은 저장소가 객체 값 쓰기를 막아(`setValue` 예외) 같은 방법으로 못 봤고, 대신 응답 본문에
설명 필드와 댓글이 들어 있는 것을 확인했다.

## 편집 중에는 깨진다

| 상황 | 결과 |
| --- | --- |
| 설명 편집 중 `refetch` | 편집기가 새로 만들어지고 컨테이너가 **빈 칸**이 됐다. 취소 버튼도 사라졌다. 페이지를 다시 열어야 돌아왔다. 서버 설명은 그대로(594자)였다 |
| 그 뒤 | 브라우저 localStorage 에 `issue-drafts_…NPT-669.description` 초안이 남아 라벨 옆에 `저장하지 않은 변경 사항` 이 떴다. 서버 값과 비교하니 끝의 빈 문단 하나만 달랐다 — 백업 후 지웠다 |
| 설명 편집을 열고 그냥 취소 | 초안이 생기지 않았다. 초안은 위 `refetch` 때문이다 |
| 새 댓글 칸에 글자를 넣은 채 `refetch` | 편집기는 새로 만들어졌지만 글자가 남았다. 글자를 지우고 취소했다(초안 없음 확인) |

## 우리 버튼 실측 (소스 주입)

| 화면 | 결과 |
| --- | --- |
| 보드 모달 | 라벨 줄 끝, 글자와 같은 높이. `새로고침 중` → `새로고침됨` → `새로고침`. 가짜 제목이 서버 값으로 돌아옴. 편집 안 열림. 임시 표식 남지 않음 |
| 업무 화면 · 백로그 패널 | 같은 결과. 백로그 패널(좁음)에서는 버튼이 다음 줄로 내려간다(잘리지 않음) |
| 설명 편집 중 | 버튼이 막히고 hover 에 이유. 취소하면 다시 풀린다 |

새로고침이 끝나면 Jira 가 라벨 줄을 다시 그려 우리 설명 버튼들이 0.4초쯤 빠졌다가 다시 붙는다. 그래서 결과 문구는
host 가 아니라 런타임에 둔다 — 처음 구현은 host 에 둬서 `새로고침됨` 이 바로 사라졌다.
