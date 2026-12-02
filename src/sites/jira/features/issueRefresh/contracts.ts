/**
 * 업무 새로고침 버튼의 판정. DOM 과 무관한 것만 둔다.
 *
 * docs/plans/jira-issue-refresh/spec.md
 */

import type { IssueRefreshResult } from '../../issueRefresh/contract';

export const DEFAULT_LABEL = '새로고침';
export const DEFAULT_TITLE = '페이지 전체가 아니라 이 업무만 Jira 에서 다시 불러옵니다';
export const EDITING_TITLE = '편집 중에는 새로고침할 수 없습니다 — 저장하지 않은 내용이 사라집니다';

export interface RefreshFeedback {
  label: string;
  /** hover 문구. 실패 원인을 여기 남긴다 */
  title: string;
  /** 이 시간이 지나면 기본 라벨로 돌아간다 */
  holdMs: number;
}

/** 결과를 버튼 라벨로 옮긴다 */
export function describeRefreshResult(result: IssueRefreshResult): RefreshFeedback {
  if (result.ok) return { label: '새로고침됨', title: DEFAULT_TITLE, holdMs: 1500 };

  const label = {
    'not-found': '새로고침 불가',
    failed: '새로고침 실패',
    timeout: '응답 없음',
  }[result.reason];
  return { label, title: result.message ?? label, holdMs: 4000 };
}
