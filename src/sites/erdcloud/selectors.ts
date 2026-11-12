/**
 * ERD 편집 화면을 덮는 광고 차단 경고 레이어.
 *
 * 사이트가 `document.body` 에 직접 붙이는 `div` 다. 빌드 해시가 아니라 손으로 지은 클래스 이름이라
 * 선택자로 쓴다(번들 `erd.ts` 실측, 2026-11-12).
 */
export const AD_BLOCK_WARNING_OVERLAY = '.ads-block-warning-overlay';

export const AD_BLOCK_WARNING_HIDE_STYLE_ID = 'inno-erdcloud-ad-block-warning-hide-style';
