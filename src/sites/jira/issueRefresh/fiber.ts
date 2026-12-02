/**
 * React fiber 에서 Relay `refetch` 함수를 찾는다. MAIN world 에서만 쓴다.
 *
 * 2026-12 업무 화면의 `WorkItem` 컴포넌트는 `useRefetchableFragment` 로 업무 전체를 읽는다. 그 hook 이
 * 돌려주는 `refetch(variables, options)` 가 `useCallback` 으로 hook 목록에 남아 있다. 이것을
 * `{ fetchPolicy: 'network-only' }` 로 부르면 업무 하나만 서버에서 다시 받아 제자리에서 다시 그린다
 * (실측 2026-12-02, NPT-669 — 보드 모달 · 업무 화면 · 백로그 미리보기 패널).
 *
 * | 실측 | 값 |
 * | --- | --- |
 * | 설명 라벨에서 `WorkItem` 까지 | 334 ~ 373단계(화면마다 다르다) |
 * | 그 사이 `refetch` 모양 함수 | `WorkItem` 의 것 **하나뿐** |
 * | 요청 | `WorkItemRefetchQuery` 1건(GraphQL, POST, persisted query). 응답에 제목 · 설명 · 상태 · 담당자 · 댓글이 다 있다 |
 *
 * **이름이 아니라 모양으로 찾는다.** 컴포넌트 이름(`WorkItem`)은 빌드가 바뀌면 사라질 수 있다. Relay
 * `refetch` 는 인자가 둘이고 옵션 키 `UNSTABLE_renderPolicy` 를 읽는다 — 속성 이름이라 압축해도 남는다.
 * 대상 요소에서 위로 올라가 **가장 가까운** 것을 쓴다.
 *
 * **Jira 내부 구조다.** 못 찾으면 `null` 을 돌려주고 버튼이 실패를 알린다. 페이지를 망가뜨리지 않는다.
 *
 * docs/plans/jira-issue-refresh/context.md
 */

export interface RelayRefetchOptions {
  fetchPolicy?: 'network-only' | 'store-or-network' | 'store-and-network';
  onComplete?: (error: Error | null) => void;
}

export type RelayRefetch = (variables: Record<string, unknown>, options: RelayRefetchOptions) => unknown;

interface Hook {
  memoizedState?: unknown;
  next?: Hook | null;
}

interface Fiber {
  memoizedState?: unknown;
  return?: Fiber | null;
}

/** 실측은 373단계였다. 끝없이 오르지 않게 막는다 */
const MAX_FIBER_STEPS = 2000;
/** `WorkItem` 은 hook 40개 남짓이었다(refetch 는 36번째) */
const MAX_HOOKS = 200;

/** Relay `useRefetchableFragment` 의 `refetch` 모양인가 */
export function isRelayRefetch(value: unknown): value is RelayRefetch {
  if (typeof value !== 'function' || value.length !== 2) return false;
  try {
    return Function.prototype.toString.call(value).includes('UNSTABLE_renderPolicy');
  } catch {
    return false;
  }
}

/** `useCallback` 은 hook 에 `[함수, 의존성]` 으로 남는다. 함수 그대로인 경우도 받는다 */
function refetchInHook(state: unknown): RelayRefetch | null {
  if (isRelayRefetch(state)) return state;
  if (Array.isArray(state) && isRelayRefetch(state[0])) return state[0];
  return null;
}

function refetchInFiber(fiber: Fiber): RelayRefetch | null {
  // class 컴포넌트나 DOM 요소는 hook 목록이 아니다. 객체가 아니면 건너뛴다
  let hook = fiber.memoizedState as Hook | null | undefined;
  for (let count = 0; hook && typeof hook === 'object' && count < MAX_HOOKS; count += 1) {
    const found = refetchInHook(hook.memoizedState);
    if (found) return found;
    hook = hook.next;
  }
  return null;
}

/** `element` 의 React fiber 에서 위로 올라가 가장 가까운 Relay `refetch` 를 찾는다 */
export function findNearestRelayRefetch(element: Element | null): RelayRefetch | null {
  if (!element) return null;
  const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
  let fiber = key ? (element as unknown as Record<string, Fiber | undefined>)[key] : undefined;

  for (let steps = 0; fiber && steps < MAX_FIBER_STEPS; steps += 1) {
    const found = refetchInFiber(fiber);
    if (found) return found;
    fiber = fiber.return ?? undefined;
  }
  return null;
}
