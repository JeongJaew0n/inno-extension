/** ISOLATED world 쪽 호출부. 응답이 없으면 시간 초과로 끝낸다 — 버튼을 붙잡아 두지 않는다. */

import {
  ISSUE_REFRESH_REQUEST_EVENT,
  ISSUE_REFRESH_RESPONSE_EVENT,
  ISSUE_REFRESH_TARGET_ATTRIBUTE,
  readIssueRefreshResponse,
  type IssueRefreshResponse,
  type IssueRefreshResult,
} from './contract';

/** 실측은 0.7초였다. 느린 망을 생각해 넉넉히 둔다 */
const TIMEOUT_MS = 15000;

/**
 * `target` 이 속한 업무를 Jira 에서 다시 불러온다.
 *
 * `target` 은 Jira(React)가 그린 요소여야 한다 — MAIN world 가 그 요소의 fiber 에서 위로 올라간다.
 * 우리 Shadow DOM host 는 React 요소가 아니라 쓸 수 없다.
 */
export function requestIssueRefresh(document: Document, target: Element): Promise<IssueRefreshResult> {
  const requestId = crypto.randomUUID();
  target.setAttribute(ISSUE_REFRESH_TARGET_ATTRIBUTE, requestId);

  return new Promise((resolve) => {
    const finish = (result: IssueRefreshResult): void => {
      document.removeEventListener(ISSUE_REFRESH_RESPONSE_EVENT, onResponse);
      window.clearTimeout(timer);
      // 브리지가 없으면 표식이 남는다. 다음 요청과 섞이지 않게 지운다
      if (target.getAttribute(ISSUE_REFRESH_TARGET_ATTRIBUTE) === requestId) {
        target.removeAttribute(ISSUE_REFRESH_TARGET_ATTRIBUTE);
      }
      resolve(result);
    };
    const onResponse = (event: Event): void => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'string') return;
      let detail: IssueRefreshResponse;
      try {
        detail = JSON.parse(event.detail) as IssueRefreshResponse;
      } catch {
        return;
      }
      if (detail.requestId !== requestId) return;
      finish(readIssueRefreshResponse(detail));
    };
    const timer = window.setTimeout(() => finish({
      ok: false,
      reason: 'timeout',
      message: 'Jira 가 정해진 시간 안에 응답하지 않았습니다.',
    }), TIMEOUT_MS);

    document.addEventListener(ISSUE_REFRESH_RESPONSE_EVENT, onResponse);
    document.dispatchEvent(new CustomEvent(ISSUE_REFRESH_REQUEST_EVENT, {
      detail: JSON.stringify({ requestId }),
    }));
  });
}
