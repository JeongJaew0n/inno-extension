/**
 * MAIN world 에서 업무 하나를 Jira 자기 `refetch` 로 다시 불러온다.
 *
 * 요청마다 한 번 응답한다. `refetch` 가 끝을 알리지 않으면 응답하지 않고, 호출부가 시간 초과로 끝낸다.
 *
 * docs/plans/jira-issue-refresh/context.md
 */

import {
  ISSUE_REFRESH_REQUEST_EVENT,
  ISSUE_REFRESH_RESPONSE_EVENT,
  ISSUE_REFRESH_TARGET_ATTRIBUTE,
  type IssueRefreshFailure,
} from './contract';
import { findNearestRelayRefetch } from './fiber';

const BRIDGE_FLAG = '__innoExtensionJiraIssueRefreshBridgeInstalled';

interface BridgeWindow extends Window {
  [BRIDGE_FLAG]?: boolean;
}

function respond(requestId: string, payload: { ok: true } | { ok: false; reason: IssueRefreshFailure; message?: string }): void {
  document.dispatchEvent(new CustomEvent(ISSUE_REFRESH_RESPONSE_EVENT, {
    detail: JSON.stringify({ requestId, ...payload }),
  }));
}

export function installIssueRefreshBridge(): void {
  const bridgeWindow = window as BridgeWindow;
  if (bridgeWindow[BRIDGE_FLAG]) return;
  bridgeWindow[BRIDGE_FLAG] = true;

  document.addEventListener(ISSUE_REFRESH_REQUEST_EVENT, (event) => {
    let requestId = '';
    if (event instanceof CustomEvent && typeof event.detail === 'string') {
      try {
        const detail = JSON.parse(event.detail) as { requestId?: unknown };
        if (typeof detail.requestId === 'string') requestId = detail.requestId;
      } catch {
        return;
      }
    }
    if (!requestId) return;

    const target = [...document.querySelectorAll(`[${ISSUE_REFRESH_TARGET_ATTRIBUTE}]`)]
      .find((element) => element.getAttribute(ISSUE_REFRESH_TARGET_ATTRIBUTE) === requestId) ?? null;
    target?.removeAttribute(ISSUE_REFRESH_TARGET_ATTRIBUTE);

    const refetch = findNearestRelayRefetch(target);
    if (!refetch) {
      respond(requestId, {
        ok: false,
        reason: 'not-found',
        message: target ? '업무 화면에서 Jira 새로고침 함수를 찾지 못했습니다.' : '새로고침할 업무를 찾지 못했습니다.',
      });
      return;
    }

    let answered = false;
    const once = (payload: Parameters<typeof respond>[1]): void => {
      if (answered) return;
      answered = true;
      respond(requestId, payload);
    };

    try {
      refetch({}, {
        // 저장소에 있는 값을 쓰지 않고 반드시 서버에서 다시 받는다
        fetchPolicy: 'network-only',
        onComplete: (error) => {
          once(error
            ? { ok: false, reason: 'failed', message: error.message || '업무를 다시 불러오지 못했습니다.' }
            : { ok: true });
        },
      });
    } catch (error) {
      once({
        ok: false,
        reason: 'failed',
        message: error instanceof Error ? error.message : '업무를 다시 불러오지 못했습니다.',
      });
    }
  });
}
