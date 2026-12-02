/**
 * 업무 **하나만** 새로고침한다. 페이지는 다시 읽지 않는다.
 *
 * `설명` 라벨 줄 끝에 `새로고침` 버튼을 둔다. 누르면 MAIN world 브리지가 Jira 자기 Relay `refetch` 를
 * `network-only` 로 부른다. 보드 모달이면 그 모달만, 업무 화면이면 그 업무만 서버에서 다시 받아 제자리에서
 * 다시 그린다 — 보드 · 백로그 목록은 그대로다(실측 2026-12-02).
 *
 * **편집 중에는 막는다.** 설명을 편집하는 중에 부르면 편집기가 새로 만들어지면서 빈 칸으로 깨졌다
 * (실측 2026-12-02 — 페이지를 다시 열어야 돌아왔다). 기존 댓글 편집기는 재 보지 못해 같이 막는다.
 * 새 댓글 칸은 입력한 글자가 남아 막지 않는다.
 *
 * docs/plans/jira-issue-refresh/spec.md
 */

import { FEATURE_ROOT_ATTRIBUTE } from '../../../../platform/runtime/featureRoot';
import { DESIGN_TOKENS } from '../../../../platform/design/tokens';
import { BUTTON_CSS } from '../../../../platform/design/parts';
import { EDITOR_PROSEMIRROR } from '../../../../platform/editor/selectors';
import type { FeatureRuntime, PageContext } from '../../../../platform/runtime/types';
import { findDescriptionLabelRow, fitHostToLabelRow, isolateFromDescriptionField } from '../../descriptionLabel';
import { requestIssueRefresh } from '../../issueRefresh/client';
import { COMMENT_LIST, DESCRIPTION_EDITOR_CONTAINER_FIELD, ISSUE_REFRESH_ROOT } from '../../selectors';
import { DEFAULT_LABEL, DEFAULT_TITLE, EDITING_TITLE, describeRefreshResult, type RefreshFeedback } from './contracts';

/** 새로고침하면 날아갈 수 있는 편집이 열려 있는가. 설명 편집 · 기존 댓글 편집 */
function hasOpenEditor(document: Document): boolean {
  return document.querySelector(`${DESCRIPTION_EDITOR_CONTAINER_FIELD} ${EDITOR_PROSEMIRROR}`) !== null
    || document.querySelector(`${COMMENT_LIST} ${EDITOR_PROSEMIRROR}`) !== null;
}

export function createIssueRefreshRuntime(): FeatureRuntime {
  let host: HTMLSpanElement | null = null;
  let busy = false;
  /**
   * 결과 문구. **host 가 아니라 여기에 둔다.** 새로고침이 끝나면 Jira 가 라벨 줄을 다시 그려 host 가
   * 떨어지고 새로 만들어진다(실측 2026-12-02). 상태를 host 에 두면 `새로고침됨` 이 바로 사라진다.
   */
  let feedback: RefreshFeedback | null = null;
  let feedbackTimer: number | null = null;

  function clearFeedback(): void {
    if (feedbackTimer !== null) window.clearTimeout(feedbackTimer);
    feedbackTimer = null;
    feedback = null;
  }

  function dispose(): void {
    clearFeedback();
    busy = false;
    host?.remove();
    host = null;
  }

  function parts(): { button: HTMLButtonElement; label: HTMLElement } | null {
    const button = host?.shadowRoot?.querySelector<HTMLButtonElement>('button');
    const label = host?.shadowRoot?.querySelector<HTMLElement>('[data-refresh-label]');
    return button && label ? { button, label } : null;
  }

  /** 지금 상태(진행 중 · 결과 표시 · 편집 중 · 기본)를 버튼에 옮긴다. 같으면 건드리지 않는다 */
  function sync(document: Document): void {
    const found = parts();
    if (!found) return;
    const editing = hasOpenEditor(document);
    const view = busy
      ? { label: '새로고침 중', title: DEFAULT_TITLE, disabled: true }
      : feedback
        ? { label: feedback.label, title: feedback.title, disabled: editing }
        : { label: DEFAULT_LABEL, title: editing ? EDITING_TITLE : DEFAULT_TITLE, disabled: editing };

    if (found.label.textContent !== view.label) found.label.textContent = view.label;
    if (found.button.title !== view.title) found.button.title = view.title;
    if (found.button.disabled !== view.disabled) found.button.disabled = view.disabled;
    if (busy) found.button.setAttribute('aria-busy', 'true');
    else found.button.removeAttribute('aria-busy');
  }

  async function refresh(document: Document, anchor: HTMLElement): Promise<void> {
    // 클릭 시점에 다시 본다. 그 사이 편집을 시작했을 수 있다
    if (busy || hasOpenEditor(document)) return;

    clearFeedback();
    busy = true;
    sync(document);

    const result = await requestIssueRefresh(document, anchor);
    busy = false;
    if (!result.ok) console.warn('[Inno Extension] Jira 업무 새로고침', result.reason, result.message ?? '');

    const next = describeRefreshResult(result);
    feedback = next;
    feedbackTimer = window.setTimeout(() => {
      feedbackTimer = null;
      feedback = null;
      sync(document);
    }, next.holdMs);
    sync(document);
  }

  function createHost(document: Document): HTMLSpanElement | null {
    const next = document.createElement('span');
    next.setAttribute(FEATURE_ROOT_ATTRIBUTE, ISSUE_REFRESH_ROOT);
    next.style.all = 'initial';
    next.style.display = 'inline-flex';
    next.style.alignItems = 'center';
    next.style.verticalAlign = 'middle';

    const shadow = next.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${DESIGN_TOKENS}${BUTTON_CSS}
        button:disabled { cursor: not-allowed; opacity: 0.5; }
      </style>
      <button type="button" class="inno-btn" aria-label="업무 새로고침" title="${DEFAULT_TITLE}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
          <path d="M21 3v6h-6"></path>
        </svg>
        <span data-refresh-label>${DEFAULT_LABEL}</span>
      </button>
    `;

    const button = shadow.querySelector<HTMLButtonElement>('button');
    if (!button) return null;
    // 라벨 줄이 `role="button"` 필드 안이다. 안 끊으면 누를 때 설명 편집이 열린다
    isolateFromDescriptionField(next);
    button.addEventListener('click', () => {
      const anchor = next.parentElement;
      if (anchor) void refresh(document, anchor);
    });
    return next;
  }

  /**
   * 줄 끝에 둔다. 다른 설명 버튼(Markdown 복사 · 편집 중 취소/저장)이 뒤에 붙으면 다시 끝으로 옮긴다.
   * 그 버튼들은 만들 때 한 번 붙고 스스로 자리를 옮기지 않으므로 서로 밀어내지 않는다.
   */
  function place(anchor: HTMLElement, element: HTMLElement): void {
    const followedByOurs = element.parentElement === anchor
      && [...anchor.children].slice([...anchor.children].indexOf(element) + 1)
        .some((sibling) => sibling.hasAttribute(FEATURE_ROOT_ATTRIBUTE));
    if (element.parentElement !== anchor || followedByOurs) anchor.append(element);
    fitHostToLabelRow(anchor, element);
  }

  return {
    id: 'issueRefresh',

    reconcile(context: PageContext): void {
      const anchor = findDescriptionLabelRow(context.document);
      if (!anchor) {
        dispose();
        return;
      }

      if (!host?.isConnected) {
        host?.remove();
        host = createHost(context.document);
        if (!host) return;
      }
      place(anchor, host);
      sync(context.document);
    },

    dispose,
  };
}
