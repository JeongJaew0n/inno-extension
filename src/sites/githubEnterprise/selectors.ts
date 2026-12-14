export const PULL_REQUEST_TITLE_COPY_ROOT = 'github-pull-request-title-copy';

/** PR 목록의 각 행. */
export const PULL_REQUEST_ROW = '.js-issue-row';

/** 목록 행의 제목 링크. */
export const PULL_REQUEST_ROW_TITLE_LINK = 'a[data-hovercard-type="pull_request"]';

/**
 * PR 상세의 제목.
 *
 * 상세 화면에는 `.js-issue-title`이 두 개 있다. 하나는 본문 제목(`bdi`), 다른 하나는 스크롤 시
 * 나타나는 sticky 헤더의 링크(`a`)다. `bdi`로 좁혀 sticky 쪽 중복 주입을 막는다.
 */
export const PULL_REQUEST_DETAIL_TITLE = 'bdi.js-issue-title';

export const COMMIT_SHA_COPY_ROOT = 'github-commit-sha-copy';

/**
 * Conversation 탭 타임라인 항목.
 *
 * Commits 탭에도 같은 형태의 커밋 링크가 있지만 `.TimelineItem`은 없다. route 판정과 함께
 * 이중으로 Commits 탭을 배제한다.
 */
export const TIMELINE_ITEM = '.TimelineItem';

/** 타임라인 커밋 행의 커밋 번호 셀. 우측 정렬이며 자식은 `code` 하나다. */
export const TIMELINE_COMMIT_SHA_CELL = '.text-right';

/** 커밋 번호 셀 안의 커밋 링크. */
export const TIMELINE_COMMIT_LINK = 'a[href]';

export const TOKEN_PERMISSION_PRESET_ROOT = 'github-token-permission-preset';

/**
 * fine-grained 토큰 생성 화면의 제목 블록. 버튼을 이 바로 뒤에 붙인다.
 *
 * 폼(`form[action="/settings/personal-access-tokens"]`) 밖이라 버튼을 눌러도 제출로 번지지 않는다.
 * 실측(2026-12-14, GHES 3.20.10): `div.Subhead > h2.Subhead-heading`.
 */
export const TOKEN_PAGE_SUBHEAD = '.Subhead';

/** 토큰 생성 폼. 권한 메뉴와 접근 범위 라디오를 이 안에서만 찾는다. */
export const TOKEN_FORM = 'form[action="/settings/personal-access-tokens"]';

/** 권한 행마다 하나 있는 Primer ActionMenu. */
export const TOKEN_PERMISSION_MENU = 'action-menu';

/** 메뉴의 제출 값. 이름이 `integration[default_permissions][<키>]` 다. */
export const TOKEN_PERMISSION_INPUT = '[data-list-inputs] input[type="hidden"][name^="integration[default_permissions]["]';

/** 메뉴 항목. `data-value` 가 값, `data-resource-parent` 가 구역이다. */
export const TOKEN_PERMISSION_ITEM = '[role="menuitemradio"][data-value]';

/** 저장소 접근 범위 라디오. 값 `none` · `all` · `selected` */
export const TOKEN_REPOSITORY_ACCESS_RADIO = 'input[type="radio"][name="install_target"]';
