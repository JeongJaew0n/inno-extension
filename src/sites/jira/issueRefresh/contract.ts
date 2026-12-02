/**
 * 업무 새로고침을 MAIN world 에 맡기는 계약.
 *
 * Jira 업무 화면은 Relay 로 그린다. 업무 하나를 다시 받는 `refetch` 함수가 React 트리 안 `WorkItem`
 * 컴포넌트의 hook 에 있고, content script(ISOLATED)에서는 보이지 않는다. MAIN world 브리지가 그 함수를
 * 찾아 부르고 결과만 돌려준다.
 *
 * **우리가 요청을 만들지 않는다.** Jira 자기 `refetch` 가 조회 1건(`WorkItemRefetchQuery`)을 보낸다.
 *
 * 대상 업무는 우리가 붙이는 임시 표식(`ISSUE_REFRESH_TARGET_ATTRIBUTE`)으로 지정한다. 표식이 붙은
 * 요소에서 위로 올라가 찾으므로, 화면에 업무가 둘이어도(보드 모달 · 백로그 패널) 버튼이 있는 쪽을 고른다.
 *
 * docs/plans/jira-issue-refresh/context.md
 */

export const ISSUE_REFRESH_REQUEST_EVENT = 'inno-extension:jira:refresh-issue';
export const ISSUE_REFRESH_RESPONSE_EVENT = 'inno-extension:jira:refresh-issue-result';

/** 요청 동안만 대상 요소에 붙인다. 값은 요청 id 다 */
export const ISSUE_REFRESH_TARGET_ATTRIBUTE = 'data-inno-issue-refresh-target';

/**
 * | 이유 | 뜻 |
 * | --- | --- |
 * | `not-found` | 표식 요소나 `refetch` 함수를 못 찾았다. Jira 구조가 바뀐 것이다 |
 * | `failed` | `refetch` 가 오류로 끝났다(네트워크 · 권한 등) |
 * | `timeout` | 정해진 시간 안에 응답이 없었다. 브리지가 없거나 `refetch` 가 끝을 알리지 않았다 |
 */
export type IssueRefreshFailure = 'not-found' | 'failed' | 'timeout';

export type IssueRefreshResult =
  | { ok: true }
  | { ok: false; reason: IssueRefreshFailure; message?: string };

export interface IssueRefreshResponse {
  requestId?: unknown;
  ok?: unknown;
  reason?: unknown;
  message?: unknown;
}

const FAILURES: readonly IssueRefreshFailure[] = ['not-found', 'failed', 'timeout'];

/** 브리지 응답을 결과로 읽는다. 모양이 깨졌으면 `failed` 로 본다 */
export function readIssueRefreshResponse(detail: IssueRefreshResponse): IssueRefreshResult {
  if (detail.ok === true) return { ok: true };
  const reason = FAILURES.includes(detail.reason as IssueRefreshFailure)
    ? detail.reason as IssueRefreshFailure
    : 'failed';
  return typeof detail.message === 'string'
    ? { ok: false, reason, message: detail.message }
    : { ok: false, reason };
}
