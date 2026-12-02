export const ISSUE_LINK_COPY_ROOT = 'jira-issue-link-copy';

/**
 * 보드의 업무 모달. 2026-12 구조는 `work-item-modal.modal-dialog` 다(실측 2026-12-01, NPT 보드 2147).
 * 예전 구조도 받는다.
 */
export const ISSUE_DIALOG =
  '[role="dialog"][data-testid="issue.views.issue-details.issue-modal.modal-dialog"], '
  + '[role="dialog"][data-testid="work-item-modal.modal-dialog"]';
export const ISSUE_PREVIEW_PANEL =
  'section[data-testid="preview-panels.preview-panel"]';
export const CURRENT_ISSUE_LINK =
  '[data-testid="issue.views.issue-base.foundation.breadcrumbs.current-issue.item"][href^="/browse/"]';
/** 업무 제목. 2026-12 구조는 `h1[work.item.summary.heading]` 다(실측 2026-12-01). 예전 구조도 받는다 */
export const CURRENT_ISSUE_TITLE =
  '[data-testid="issue.views.issue-base.foundation.summary.heading"], [data-testid="work.item.summary.heading"]';

/** 업무 모달 전체 폭 기능. */
export const ISSUE_MODAL_WIDTH_ROOT = 'jira-issue-modal-width';
export const ISSUE_MODAL_WIDTH_STYLE_ID = 'inno-jira-issue-modal-width-style';
/** 전체 폭 상태를 나타내는 `<html>` 속성. CSS가 이 속성 아래에서만 동작한다. */
export const ISSUE_MODAL_WIDE_ATTRIBUTE = 'data-inno-jira-wide';

/**
 * 모달 폭을 제한하는 두 요소.
 *
 * 모달은 세 겹이다. 바깥부터 `--blanket`(오버레이, 이미 뷰포트 전체), `--positioner`(위치
 * 컨테이너), 그리고 본체다. 폭을 막는 것은 **뒤의 둘**이다.
 *
 * | 요소 | 뷰포트 1512에서 | 뷰포트 1920에서 |
 * | --- | --- | --- |
 * | `--blanket` | 1512 | 1920 |
 * | `--positioner` | 1392 (max-width) | 1800 |
 * | 본체 | 1280 (고정) | 1280 |
 *
 * 본체의 `width: 1280px`는 **뷰포트와 무관한 고정값**이라 화면을 넓혀도 그대로다.
 *
 * 2026-12 구조는 testid 가 `work-item-modal.modal-dialog--positioner` 로 바뀌었고 크기는 같다
 * (뷰포트 1512 에서 positioner 1392 · 본체 1280, 실측 2026-12-01).
 *
 * **선택자 목록(쉼표)이다.** CSS 에서 앞에 다른 선택자를 붙일 때는 `:is()` 로 감싼다.
 *
 * docs/plans/jira-issue-modal-fullwidth/spec.md
 */
export const ISSUE_MODAL_POSITIONER =
  '[data-testid="issue.views.issue-details.issue-modal.modal-dialog--positioner"], '
  + '[data-testid="work-item-modal.modal-dialog--positioner"]';

/**
 * 모달 우상단의 `사이드바로 전환` 버튼. 토글 버튼을 이 왼쪽에 붙인다.
 * 2026-12 구조는 `work-item-layout.layout-sidebar.minimise-button` 이다(실측 2026-12-01).
 */
export const ISSUE_MODAL_MINIMISE_BUTTON =
  '[data-testid="issue-view-foundation.header.minimise-button.modal-minimise-button"], '
  + '[data-testid="work-item-layout.layout-sidebar.minimise-button"]';

/** 백로그 슬래시 템플릿 기능. */
export const BACKLOG_SLASH_TEMPLATE_ROOT = 'jira-backlog-slash-template';

/**
 * 백로그 인라인 생성의 제목 입력창.
 *
 * `data-testid`가 없어 `aria-label`로 잡는다. UI 언어가 한글인데 이 값은 영문이라 locale과
 * 무관해 보이지만 계약은 아니다. 그래서 카드 리스트 컨테이너 안에 있는지도 함께 본다.
 *
 * **인라인 생성은 백로그 영역에만 있다.** 스프린트 컨테이너에는 생성 버튼도 입력창도 없는
 * 것을 실측으로 확인했다.
 *
 * docs/plans/jira-backlog-slash-template/context.md
 */
export const BACKLOG_SUMMARY_INPUT = 'input[aria-label="Work item summary"]';
export const BACKLOG_CARD_LIST_CONTAINER = '[data-testid^="software-backlog.card-list.container"]';

/** 설명·댓글 Markdown 변환 기능. */
export const EDITOR_MARKDOWN_TO_ADF_ROOT = 'jira-editor-markdown-to-adf';

/**
 * 업무 **설명** 편집기를 담은 컨테이너.
 *
 * Jira는 한 화면에 편집기가 여럿이다. 설명과 댓글이 동시에 열릴 수 있고 **각각 자기
 * `editor-primary-toolbar`를 만든다.** 문서 전체에서 툴바를 찾으면 댓글 편집기에 버튼이 붙는다.
 *
 * | 편집기 | 구분되는 조상 |
 * | --- | --- |
 * | 설명 | `issue.views.field.rich-text.editor-container` |
 * | 댓글 | `issue.activity.comment` |
 *
 * `aria-label`("설명 영역입니다…")은 한국어라 언어 설정에 따라 바뀐다. 앵커로 쓰지 않는다.
 *
 * docs/plans/jira-editor-markdown-to-adf/context.md
 */
export const DESCRIPTION_EDITOR_CONTAINER =
  '[data-testid="issue.views.field.rich-text.editor-container"]';

/**
 * 편집기 **하나**와 그 툴바·저장/취소를 함께 담는 조상.
 *
 * 설명 편집기와 댓글 편집기 모두 이 요소 아래에 편집기가 하나씩 있다. 편집기 단위로 툴바와
 * 짝을 지을 때 쓴다(실측 2026-10-06, NPT-316 새 댓글 칸).
 *
 * docs/plans/jira-comment-markdown-to-adf/context.md
 */
export const ISSUE_EDITOR = '[data-testid="issue.component.editor.default-editor"]';

/** 새 댓글 작성 칸. 화면에 하나다 */
export const COMMENT_COMPOSER = '[data-testid="issue.activity.comment"]';

/**
 * 기존 댓글 목록. 댓글마다 `issue-comment-base.ui.comment.ak-comment.<id>` 로 감싸져 있다.
 * 기존 댓글을 **편집**할 때 뜨는 편집기도 이 안에 있을 것으로 본다 — 직접 열어 보지는 못했다.
 */
export const COMMENT_LIST = '[data-testid="issue.activity.comments-list"]';

/**
 * 댓글 하나의 `data-testid` 접두사. 뒤에 숫자 id 가 붙는다.
 *
 * 같은 접두사로 `<id>-header` · `<id>-body` · `<id>-footer` 도 잡힌다. 댓글 루트는 접미사가 없는
 * 것이다. 본문(`-body`)에 `.ak-renderer-document` 가 하나 있다(실측 2026-10-16, NPT-630).
 */
export const COMMENT_ITEM_TESTID_PREFIX = 'issue-comment-base.ui.comment.ak-comment.';

/** 댓글 아래 동작 줄(답글 · 반응 · 편집 · 더보기). `display: flex`, 간격 8px(실측 2026-10-16) */
export function commentActionsSelector(commentId: string): string {
  return `[data-testid="issue-comment-base.ui.comment.custom-comment.${commentId}.comment-actions"]`;
}

/** 댓글 본문 영역 */
export function commentBodySelector(commentId: string): string {
  return `[data-testid="${COMMENT_ITEM_TESTID_PREFIX}${commentId}-body"]`;
}

/** 설명 Markdown 복사 기능. */
export const DESCRIPTION_MARKDOWN_COPY_ROOT = 'jira-description-markdown-copy';

/** 댓글 Markdown 복사 기능. 댓글마다 하나 */
export const COMMENT_MARKDOWN_COPY_ROOT = 'jira-comment-markdown-copy';

/**
 * 업무 **설명** 필드. 읽기 화면과 편집 화면을 모두 담는다.
 *
 * 본문 렌더러를 **이 안에서만** 찾는다. 댓글도 같은 `.ak-renderer-document` 를 쓰므로 문서
 * 전체에서 찾으면 댓글 본문을 복사하게 된다.
 */
export const DESCRIPTION_FIELD = '[data-testid="issue.views.field.rich-text.description"]';

/** 설명 읽기 화면의 본문. Confluence 문서 본문과 같은 렌더러다. */
export const DESCRIPTION_RENDERER = '.ak-renderer-document';

/**
 * 본문 렌더러 안의 첨부 미디어 카드. 이 요소의 `onClick` 이 이미지 뷰어(`media-viewer-popup`)를 연다.
 * `role="none"` 인 `div` 라 역할로는 조작 요소로 잡히지 않는다.
 * 실측(2026-10-15, NPT-670): 클릭 편집 방지를 끈 상태에서 눌러도 편집으로 넘어가지 않는다.
 */
export const RENDERER_MEDIA_CARD = '[data-testid="media-card-view"]';

/**
 * 읽기 상태 설명 필드 안의 Jira 자체 편집 버튼. 화면에 보이지 않는 접근성용 버튼이다.
 * 라벨은 `설명 편집, edit`(내용 있음) · `설명 추가, edit`(비어 있음) — 끝의 `edit` 로 잡는다.
 * 실측(2026-10-01, NPT-170 · NPT-92): `click()` 한 번으로 두 경우 모두 편집이 열린다.
 */
export const DESCRIPTION_EDIT_BUTTON = 'button[aria-label$="edit"]';

/** 2026-12 구조의 `설명` 라벨. `<label>` 요소이고 첫 자식 div 에 글자가 있다 */
export const WORK_ITEM_DESCRIPTION_LABEL = '[data-testid="work-item-field.rich-text.description.label"]';

/**
 * `설명` 라벨 줄. 버튼을 이 안쪽 flex 줄에 붙인다.
 *
 * 라벨 자신은 `display: block` 이고, 그 첫 자식이 `display: flex` 줄이다. 실측에서 라벨 텍스트가
 * x 261 에서 끝나고 706 까지 445px 가 비어 있었다.
 *
 * 2026-11 구조에서는 라벨이 글자뿐인 `h2` 이고 부모(`…description.heading-with-draft`)가 flex 줄이다.
 * 2026-12 구조에서는 `label[work-item-field.rich-text.description.label] > div "설명"` 이다. 둘 다 block 이라
 * flex 줄이 없다(실측 2026-12-01). 줄 고르기는 `descriptionLabel.ts` 가 한다.
 */
export const DESCRIPTION_LABEL = '[data-testid="issue.views.issue-base.common.description.label"], '
  + `${WORK_ITEM_DESCRIPTION_LABEL}`;

/**
 * 설명 **필드 전체**를 덮는 클릭 영역(2026-12 구조).
 *
 * `div[work-item-field.rich-text.description.unpinned-field][role="button"][tabindex="0"]` 가 라벨 · 본문 ·
 * `전체 설명 표시` 토글을 모두 감싸고 `onClick` 으로 편집을 연다. 라벨 `설명` 글자를 눌러도 편집이 열린다
 * (실측 2026-12-01, NPT-669). 편집 중에도 이 요소는 남고 그 안에 편집기가 들어온다.
 *
 * 고정(pin)한 필드는 testid 끝이 다를 수 있어 접두사로 잡는다 `[미정]`.
 */
export const DESCRIPTION_CLICK_AREA = '[data-testid^="work-item-field.rich-text.description."][role="button"]';

/** 설명 편집 취소 기능. */
export const DESCRIPTION_EDIT_ACTIONS_ROOT = 'jira-description-edit-actions';

/** 업무 새로고침 버튼. `설명` 라벨 줄 끝에 둔다 */
export const ISSUE_REFRESH_ROOT = 'jira-issue-refresh';

/** `클릭 편집 방지` 스위치와 `편집` 버튼. `Markdown 복사` 왼쪽에 둔다 */
export const DESCRIPTION_EDIT_LOCK_ROOT = 'jira-description-edit-lock';

/**
 * 설명 **편집** 상태를 담는 컨테이너. 읽기 상태의 `DESCRIPTION_FIELD` 와 다른 요소다.
 *
 * | 상태 | 나타나는 `data-testid` |
 * | --- | --- |
 * | 읽기 | `issue.views.field.rich-text.description` |
 * | 편집 | `issue.views.field.rich-text.editor-container` |
 */
export const DESCRIPTION_EDITOR_CONTAINER_FIELD =
  '[data-testid="issue.views.field.rich-text.editor-container"]';

/**
 * 편집기 아래쪽 `취소` 버튼.
 *
 * **`comment-` 접두사지만 댓글 것이 아니다.** Jira 가 설명 편집에도 댓글 편집기 컴포넌트를
 * 재사용해서 붙은 이름이다. 그래서 반드시 **설명 편집 컨테이너 안에서** 찾아야 한다. 문서
 * 전체에서 찾으면 진짜 댓글 편집기의 취소 버튼을 누르게 된다.
 */
export const DESCRIPTION_EDITOR_CANCEL_BUTTON = '[data-testid="comment-cancel-button"]';

/** 편집기 아래쪽 `저장` 버튼. 이름이 `comment-` 인 이유는 위와 같다. */
export const DESCRIPTION_EDITOR_SAVE_BUTTON = '[data-testid="comment-save-button"]';

/** 보드 활성 스프린트 정보 기능. */
export const BOARD_SPRINT_INFO_ROOT = 'jira-board-sprint-info';

/**
 * 페이지 본문 칸. 새 보드의 Relay 저장소를 이 요소의 React fiber 에서 찾아 올라간다.
 *
 * sprintState/relay.ts
 */
export const PAGE_LAYOUT_MAIN = '[data-testid="page-layout.main"]';


/** 지난 스프린트 보기 기능. */
export const PAST_SPRINT_VIEW_ROOT = 'jira-past-sprint-view';
export const PAST_SPRINT_PANEL_ROOT = 'jira-past-sprint-panel';

/**
 * 보드 본문. 패널을 이 위에 덮는다.
 *
 * 실측으로 고른 값이다. 처음에 `software-board.board-container.board` 로 넣었다가 **그런 요소가
 * 없어서** 패널이 조용히 안 뜨는 버그를 만들었다. 실제로 있는 것은 `software-board.board` 와
 * `software-board.board-area` 둘이고, 뒤가 이미 `position: relative` 라 덮기에 알맞다.
 *
 * **보드 DOM 을 건드리지 않는다.** 카드를 지우면 React 의 가상 DOM 과 실제 화면이 어긋난 채
 * 남아서, 나중에 드래그나 `스프린트 완료` 가 보이는 것과 다른 대상에 걸린다.
 *
 * **새 보드(2026-11)에는 둘 다 없다.** 그 자리는 `board.content.board-wrapper` 다 — 역시
 * `position: relative` 이고 보드 칸 전체(실측 1272×618)를 덮는다. 둘 중 있는 것을 쓴다.
 *
 * docs/plans/jira-past-sprint-view/spec.md
 */
export const BOARD_CONTENT =
  '[data-testid="software-board.board-area"], [data-testid="board.content.board-wrapper"]';

/** 보드 상단 컨트롤 바. 우리 UI 줄을 이 바로 뒤에 넣는다. 새 보드(2026-11)에는 없다. */
export const BOARD_CONTROLS_BAR = '[data-testid="software-board.header.controls-bar"]';

/**
 * 새 보드의 검색칸. 컨트롤 바가 없는 새 보드에서 머리 영역을 찾는 실마리로 쓴다.
 *
 * 실측(2026-11-03): 검색칸에서 위로 올라가면 보드 grid(`header` · `content` · `sidebar` 칸)의
 * `header` 칸 요소가 나온다. 그 요소는 `display: flex; flex-wrap: wrap` 이다.
 */
export const BOARD_SEARCH_FIELD = '[data-testid="filter-refinement.ui.search-field-container"]';

/**
 * 우리 UI 전용 줄.
 *
 * Jira 필터 줄에 끼워 넣으면 화면이 좁을 때 밀려서 **아예 안 보이는 수준까지** 줄어든다.
 * Jira 는 자기 필터를 `더 보기` 로 접어 버티지만 우리 것은 그럴 수 없다.
 */
export const BOARD_TOOL_ROW_ROOT = 'jira-board-tool-row';

/* ============================================================
 * 업무 생성 모달
 *
 * 실측 기록은 docs/plans/jira-create-helpers/context.md 에 있다.
 * ============================================================ */

/** 업무 생성 모달. 같은 컨테이너를 다른 모달도 쓰므로 안쪽 필드까지 확인해야 한다 */
export const CREATE_MODAL = '[data-testid="minimizable-modal.ui.modal-container.modal"][role="dialog"]';

/** 필드 컨테이너의 testid 접두사. 뒤에 필드 ID 가 붙는다 */
export const CREATE_MODAL_FIELD_PREFIX = 'issue-create-modernised.field-renderer.field.';

/**
 * 날짜 필드의 pill 버튼. 2026-11 생성 모달은 날짜 필드를 `<label>` 없이 이 버튼 하나로 그린다.
 * 버튼 글자가 라벨(`시작 날짜` · `기한`)이고, 값을 넣으면 그 자리에 날짜(`2026년 11월 03일`)가 들어간다
 * (실측 2026-11-03).
 */
export const CREATE_MODAL_DATE_TRIGGER = '[data-testid="issue-create-commons.ui.pill-date-field.date-trigger"]';

/** 헤더의 `더 보기`. 사용자가 말하는 '더보기'가 이것이다 */
export const CREATE_MODAL_EXPAND_BUTTON = '[data-testid="issue-create-modernised.ui.header.toggle-expand-button"]';

/** `추가 필드(N개)` 아코디언 머리말 */
export const CREATE_MODAL_ADDITIONAL_FIELDS = '[data-testid="issue-create.ui.modal.create-form.layout-renderer.fields-container.collapsible-area-header.collapsible-area-header"]';

/** 설명 편집기 */
export const CREATE_MODAL_DESCRIPTION = '[data-testid="issue-create-modernised.field-renderer.field.description"]';

/** 우리 UI 를 넣는 자리 */
export const CREATE_QUICK_DATES_ROOT = 'jira-create-quick-dates';
export const CREATE_TEMPLATE_INSERT_ROOT = 'jira-create-template-insert';

/** 요약 입력 필드. 우리 버튼 줄을 이 앞에 넣는다 */
export const CREATE_MODAL_SUMMARY_FIELD = '[data-testid="issue-create-modernised.field-renderer.field.summary"]';
