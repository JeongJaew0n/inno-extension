import type { FeatureRuntime, PageContext } from '../../../../platform/runtime/types';
import { AD_BLOCK_WARNING_HIDE_STYLE_ID, AD_BLOCK_WARNING_OVERLAY } from '../../selectors';

/**
 * 경고 레이어를 숨기는 규칙.
 *
 * **지우지 않고 숨긴다.** 사이트는 1~61초마다 레이어가 "보이는지"(`width() > 0 && height() > 0`)를
 * 보고, 안 보이면 지운 뒤 새로 붙인다. 그래서 DOM 에서 지우면 다음 주기에 그대로 돌아온다.
 * 스타일 시트는 새로 붙은 레이어에도 그대로 걸리므로 몇 번을 다시 붙여도 화면에는 안 나온다.
 *
 * `!important` 가 필요하다. 사이트가 `style.cssText` 로 `display: flex` 를 인라인으로 준다.
 * 인라인 선언은 일반 선언을 이기지만, `!important` 가 붙은 시트 선언에는 진다.
 *
 * spec/features/erdcloud-ad-block-warning-hide.md
 */
export const AD_BLOCK_WARNING_HIDE_CSS = `
${AD_BLOCK_WARNING_OVERLAY} {
  display: none !important;
}
`;

export function ensureAdBlockWarningHideStyle(document: Document): void {
  if (document.getElementById(AD_BLOCK_WARNING_HIDE_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = AD_BLOCK_WARNING_HIDE_STYLE_ID;
  style.textContent = AD_BLOCK_WARNING_HIDE_CSS;
  (document.head ?? document.documentElement).appendChild(style);
}

export function removeAdBlockWarningHideStyle(document: Document): void {
  document.getElementById(AD_BLOCK_WARNING_HIDE_STYLE_ID)?.remove();
}

/**
 * ERD 편집 화면의 `Ad Blocker Detected` 경고 레이어를 숨긴다.
 *
 * 감지 코드·광고 영역·사이트 요청은 건드리지 않는다. 경고가 화면을 덮는 것만 막는다.
 */
export function createAdBlockWarningHideRuntime(): FeatureRuntime {
  let activeDocument: Document | null = null;

  return {
    id: 'adBlockWarningHide',

    reconcile(context: PageContext): void {
      activeDocument = context.document;
      ensureAdBlockWarningHideStyle(context.document);
    },

    dispose(): void {
      if (activeDocument) removeAdBlockWarningHideStyle(activeDocument);
      activeDocument = null;
    },
  };
}
