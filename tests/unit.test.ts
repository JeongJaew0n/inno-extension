import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { findFeatureDescriptor, SITES } from '../src/catalog/sites';
import {
  addCustomTag,
  buildInsertion,
  BUILT_IN_PREFIX_TAGS,
  filterTags,
  moveActiveIndex,
  normalizePrefixTagOptions,
  readSlashToken,
  removeCustomTag,
  renameCustomTag,
  resolvePrefixTags,
  setBuiltInVisibility,
  setCustomVisibility,
  visibleTagLabels,
} from '../src/sites/jira/features/backlogSlashTemplate/contracts';
import { isExtensionContextValid } from '../src/platform/runtime/createSiteRuntime';
import { marked } from 'marked';
import { listContentIndent } from '../src/platform/markdown/format';
import { bytesToBase64, isMediaImageUrl, toDataUri } from '../src/sites/jira/api/media';
import { describeCopyResult } from '../src/sites/jira/rendererMarkdown';
import { parseCommentId } from '../src/sites/jira/features/commentMarkdownCopy/contracts';
import { findNearestRelayRefetch, isRelayRefetch } from '../src/sites/jira/issueRefresh/fiber';
import { readIssueRefreshResponse } from '../src/sites/jira/issueRefresh/contract';
import { describeRefreshResult } from '../src/sites/jira/features/issueRefresh/contracts';
import { createUpdateScheduler } from '../src/platform/runtime/updateScheduler';
import { createDefaultSettings } from '../src/platform/settings/defaults';
import { getSettings, saveSettings } from '../src/platform/settings/repository';
import { isFeatureEffectivelyEnabled, normalizeSettings } from '../src/platform/settings/schema';
import {
  applyTitleTextEdits,
  filterFormNames,
  formNamesForSettings,
  isTitleAutofillRoute,
  KNOWN_FORM_NAMES,
  normalizeTitleAutofillOptions,
  normalizeTitleAutofillText,
  resolveTitleText,
  TITLE_AUTOFILL_MAX_LENGTH,
} from '../src/sites/amaranth/features/titleAutofill/contracts';
import {
  parseAttendanceTimeText,
  readTodayCheckinTime,
} from '../src/sites/amaranth/features/attendanceHeader/checkinTime';
import {
  formatCheckinGreeting,
  resolveCheckinClickTime,
} from '../src/sites/amaranth/features/attendanceHeader/greeting';
import {
  extractVerificationCode,
  findVerificationCodeInNotification,
} from '../src/sites/amaranth/features/notificationTools/contracts';
import {
  escapeMarkdownText,
  isRedundantHeaderOnlyTable,
} from '../src/platform/editor/renderer-to-markdown';
import { adfToMarkdown, markdownToAdf } from '../src/platform/adf';
import {
  closedSprintsNewestFirst,
  groupIssuesByAssignee,
  groupIssuesByStatus,
} from '../src/sites/jira/features/pastSprintView/columns';
import {
  parseConfluenceEditPageUrl,
  parseConfluencePageUrl,
} from '../src/sites/confluence/routes';
import {
  describeConversionResult,
  matchesCodeBlockSource,
  readCodeBlockSources,
  summarizeConversionFailure,
} from '../src/platform/editor/markdown-to-adf-runtime';
import {
  DRAFT_WAIT_TIMEOUT_MS,
  mayBeMermaidCodeBlock,
  waitForDraftToCatchUp,
} from '../src/sites/confluence/features/editorMarkdownToAdf/mermaid-phase';
import { collectCodeBlockTexts } from '../src/sites/confluence/api/draft';
import {
  describeUnconvertedMarkdown,
  findUnconvertedMarkdown,
  looksLikeMarkdownDocument,
} from '../src/platform/editor/markdown-detection';
import { adfDocumentToEditorHtml } from '../src/platform/editor/adf-to-editor-html';
import { codeBlockMarkdownToAdfPayload } from '../src/platform/editor/code-block-to-adf';
import {
  buildCollapsedMermaidSourceHtml,
  buildConfluenceMermaidExtensionHtml,
  buildConfluenceMermaidReplacementHtml,
  CONFLUENCE_MERMAID_EXTENSION_KEY,
  draftHasMermaidSourcesAt,
  isMermaidCodeBlockSource,
} from '../src/sites/confluence/features/editorMarkdownToAdf/mermaid';
import {
  describeSprintChip,
  parseJiraIsoDate,
  summarizeSprint,
} from '../src/sites/jira/features/boardSprintInfo/format';
import { fetchActiveSprint, fetchSprintRemainingDays } from '../src/sites/jira/api/sprints';
import { readSprintsEnabled } from '../src/sites/jira/sprintState/contract';
import {
  findRelaySource,
  readRelayBoardState,
  sprintNumberFromAri,
  type RelayRecord,
} from '../src/sites/jira/sprintState/relay';
import { resolveCopyTargets } from '../src/sites/gitlab/features/commitShaCopy/runtime';
import {
  buildMergeRequestMarkdown,
  buildMergeRequestTitleText,
} from '../src/sites/gitlab/features/mergeRequestTitleCopy/clipboard';
import {
  buildMergeRequestUrl,
  normalizeCommitSha,
  parseMergeRequestOverviewUrl,
  parseMergeRequestTitleRoute,
} from '../src/sites/gitlab/routes';
import { resolveCopyTargets as resolveGithubCommitTargets } from '../src/sites/githubEnterprise/features/commitShaCopy/runtime';
import {
  extractCommitShaFromHref,
  parsePullRequestConversationUrl,
} from '../src/sites/githubEnterprise/routes';
import {
  buildPullRequestClipboardContent,
  buildPullRequestTitleText,
} from '../src/sites/githubEnterprise/features/pullRequestTitleCopy/clipboard';
import {
  buildPullRequestUrl,
  parseGithubEnterpriseRoute,
} from '../src/sites/githubEnterprise/routes';
import { buildIssueClipboardContent } from '../src/sites/jira/features/issueLinkCopy/clipboard';
import type { IssueViewTarget } from '../src/sites/jira/features/issueLinkCopy/runtime';
import {
  findBoardIssueScope,
  isIssueHostCurrent,
} from '../src/sites/jira/features/issueLinkCopy/runtime';
import {
  extractIssueKeyFromHref,
  isJiraBoardRoute,
  parseJiraBoardUrl,
  parseJiraIssueUrl,
} from '../src/sites/jira/routes';
import {
  CURRENT_ISSUE_LINK,
  ISSUE_DIALOG,
  ISSUE_PREVIEW_PANEL,
} from '../src/sites/jira/selectors';
import './adf.test';
import {
  addDays,
  calendarCellPattern,
  showsCalendarDate,
  parseVisibleMonth,
  planFromToday,
} from '../src/sites/jira/features/createQuickDates/contracts';
import {
  BUILT_IN_TEMPLATES,
  addCustomTemplate,
  createDefaultTemplateOptions,
  filterTemplates,
  normalizeTemplateOptions,
  readTemplateToken,
  removeCustomTemplate,
  // `backlogSlashTemplate` 에도 같은 이름이 있다. 덮어쓰지 않게 별칭을 준다.
  setBuiltInVisibility as setTemplateVisibility,
  updateCustomTemplate,
  visibleTemplates,
} from '../src/sites/jira/features/createTemplateInsert/contracts';
import {
  normalizeEditLockOptions,
  shouldBlockDescriptionClick,
} from '../src/sites/jira/features/descriptionEditLock/contracts';
import {
  describeResult as describeTokenPresetResult,
  isTokenCreateRoute,
  normalizeResult as normalizeTokenPresetResult,
  PRESET_CATEGORIES,
  selectPresetPermissions,
} from '../src/sites/gitlab/features/tokenPermissionPreset/contracts';
import {
  describeResult as describeGithubTokenPresetResult,
  EXCLUDED_PERMISSIONS as GITHUB_TOKEN_EXCLUDED,
  isTokenCreateRoute as isGithubTokenCreateRoute,
  permissionKeyFromInputName,
  pickAccess,
  planPreset as planGithubTokenPreset,
  toSection as toGithubTokenSection,
} from '../src/sites/githubEnterprise/features/tokenPermissionPreset/contracts';

function createFakeIssueLink(href: string): HTMLAnchorElement {
  return {
    getAttribute(name: string) {
      return name === 'href' ? href : null;
    },
  } as HTMLAnchorElement;
}

function createFakeIssueScope(hrefs: string[]): ParentNode {
  const links = hrefs.map(createFakeIssueLink);
  return {
    querySelector(selector: string) {
      return selector === CURRENT_ISSUE_LINK ? (links[0] ?? null) : null;
    },
    querySelectorAll(selector: string) {
      return selector === 'a[href]' ? links : [];
    },
  } as unknown as ParentNode;
}

/**
 * breadcrumb이 아직 렌더되지 않은 preview panel을 흉내낸다.
 * 이 상태에서는 헤더의 `Open in new tab` 앵커만 업무 번호를 가리킨다.
 */
function createFakeScopeWithoutBreadcrumb(hrefs: string[]): ParentNode {
  const links = hrefs.map(createFakeIssueLink);
  return {
    querySelector() {
      return null;
    },
    querySelectorAll(selector: string) {
      return selector === 'a[href]' ? links : [];
    },
  } as unknown as ParentNode;
}

function createFakeIssueDocument(options: {
  dialog?: ParentNode | null;
  panel?: ParentNode | null;
  dialogs?: ParentNode[];
}): Document {
  return {
    querySelector(selector: string) {
      if (selector === ISSUE_DIALOG) return options.dialog ?? null;
      if (selector === ISSUE_PREVIEW_PANEL) return options.panel ?? null;
      return null;
    },
    querySelectorAll(selector: string) {
      return selector === '[role="dialog"]' ? (options.dialogs ?? []) : [];
    },
  } as unknown as Document;
}

// Jira 모달 전체 폭. Jira에 해당 기능이 없어 CSS로 폭 제한을 푼다.
// docs/plans/jira-issue-modal-fullwidth/spec.md
// 백로그 슬래시 템플릿. `/` 로 제목 접두사를 골라 넣는다.
// docs/plans/jira-backlog-slash-template/spec.md
test('슬래시 토큰은 입력 첫 글자가 / 일 때만 인식한다', () => {
  assert.equal(readSlashToken('/'), '');
  assert.equal(readSlashToken('/Dev'), 'Dev');
  // 문장 중간의 / 는 경로·날짜에 흔하다. 트리거하면 정상 입력을 방해한다.
  assert.equal(readSlashToken('버그 수정 src/sites/jira'), null);
  assert.equal(readSlashToken('9/16 배포'), null);
  assert.equal(readSlashToken(''), null);
});

test('슬래시 토큰은 공백이 나오면 끝난다', () => {
  // 공백을 쳤다는 것은 접두사 선택을 끝내고 본문을 쓰기 시작했다는 뜻이다.
  assert.equal(readSlashToken('/Dev 작업'), null);
  assert.equal(readSlashToken('[DevOpsit][BE] 작업'), null);
});

test('prefix 태그 필터는 대소문자·대괄호·슬래시를 무시한다', () => {
  const all = ['[INFRA]', '[IAM]', '[CI/CD]', '[GitOps]', '[개발환경]', '[점검/배포]'];
  assert.deepEqual(filterTags(all, ''), all);
  assert.deepEqual(filterTags(all, 'ia'), ['[IAM]']);
  assert.deepEqual(filterTags(all, 'git'), ['[GitOps]']);
  assert.deepEqual(filterTags(all, '개발'), ['[개발환경]']);
  // 태그 안에 / 가 들어가는 경우가 실제로 있다. 토큰의 / 와 서로 방해하면 안 된다.
  assert.deepEqual(filterTags(all, 'ci/cd'), ['[CI/CD]']);
  assert.deepEqual(filterTags(all, 'cicd'), ['[CI/CD]']);
  assert.deepEqual(filterTags(all, '없는것'), []);
});

test('삽입은 슬래시 토큰을 치환하고 뒤에 공백을 붙인다', () => {
  assert.deepEqual(buildInsertion('/Git', '[GitOps]'), {
    value: '[GitOps] ',
    caret: '[GitOps] '.length,
  });
  assert.deepEqual(buildInsertion('/', '[IAM]'), { value: '[IAM] ', caret: '[IAM] '.length });
  assert.equal(buildInsertion('작업 제목', '[IAM]'), null);
});

test('삽입 결과가 최대 길이를 넘으면 넣지 않는다', () => {
  assert.equal(buildInsertion('/x', 'A'.repeat(255), 255), null);
  assert.ok(buildInsertion('/x', 'A'.repeat(254), 255));
});

test('목록 커서는 끝에서 반대편으로 돈다', () => {
  assert.equal(moveActiveIndex(0, 3, 1), 1);
  assert.equal(moveActiveIndex(2, 3, 1), 0);
  assert.equal(moveActiveIndex(0, 3, -1), 2);
  assert.equal(moveActiveIndex(0, 0, 1), 0);
});

test('내장 prefix 태그는 설정이 비어도 전부 보인다', () => {
  const options = normalizePrefixTagOptions(undefined);
  assert.deepEqual(visibleTagLabels(options), [...BUILT_IN_PREFIX_TAGS]);
  assert.ok(resolvePrefixTags(options).every((tag) => tag.builtIn && tag.visible));
});

test('내장 prefix 태그에 팀 공용 태그가 들어 있다', () => {
  // 요청받은 세 개다. 목록에서 빠지면 사용자가 커스텀으로 다시 만들어야 한다.
  for (const label of ['[공통]', '[DevOpsit]', '[DevOpsit][BE]']) {
    assert.ok(
      (BUILT_IN_PREFIX_TAGS as readonly string[]).includes(label),
      `${label} 가 내장 목록에 없다`,
    );
  }
});

test('내장 prefix 태그는 숨길 수 있지만 삭제할 수 없다', () => {
  let options = normalizePrefixTagOptions(undefined);
  options = setBuiltInVisibility(options, '[IAM]', false);
  assert.ok(!visibleTagLabels(options).includes('[IAM]'));
  // 숨겨도 목록에는 남아 있어야 다시 켤 수 있다.
  assert.ok(resolvePrefixTags(options).some((tag) => tag.label === '[IAM]' && !tag.visible));

  // 삭제 시도는 아무 일도 하지 않는다.
  const after = removeCustomTag(options, '[IAM]');
  assert.ok(resolvePrefixTags(after).some((tag) => tag.label === '[IAM]'));

  options = setBuiltInVisibility(options, '[IAM]', true);
  assert.ok(visibleTagLabels(options).includes('[IAM]'));
});

test('커스텀 prefix 태그는 추가·수정·삭제할 수 있다', () => {
  let options = normalizePrefixTagOptions(undefined);
  options = addCustomTag(options, '[플랫폼]');
  assert.ok(visibleTagLabels(options).includes('[플랫폼]'));

  options = renameCustomTag(options, '[플랫폼]', '[플랫폼팀]');
  assert.ok(visibleTagLabels(options).includes('[플랫폼팀]'));
  assert.ok(!visibleTagLabels(options).includes('[플랫폼]'));

  options = setCustomVisibility(options, '[플랫폼팀]', false);
  assert.ok(!visibleTagLabels(options).includes('[플랫폼팀]'));

  options = removeCustomTag(options, '[플랫폼팀]');
  assert.ok(!resolvePrefixTags(options).some((tag) => tag.label === '[플랫폼팀]'));
});

test('prefix 태그는 중복을 만들지 않는다', () => {
  let options = normalizePrefixTagOptions(undefined);
  // 내장과 같은 라벨은 커스텀으로 추가되지 않는다.
  options = addCustomTag(options, '[IAM]');
  assert.equal(resolvePrefixTags(options).filter((tag) => tag.label === '[IAM]').length, 1);

  options = addCustomTag(options, '[내것]');
  options = addCustomTag(options, '[내것]');
  assert.equal(resolvePrefixTags(options).filter((tag) => tag.label === '[내것]').length, 1);

  // 내장 라벨로 이름을 바꿀 수도 없다.
  options = renameCustomTag(options, '[내것]', '[INFRA]');
  assert.ok(resolvePrefixTags(options).some((tag) => tag.label === '[내것]'));
});

test('prefix 태그 설정은 형식이 깨져도 안전하게 복구한다', () => {
  assert.deepEqual(normalizePrefixTagOptions('문자열'), { hiddenBuiltInTags: [], customTags: [] });
  assert.deepEqual(
    normalizePrefixTagOptions({ hiddenBuiltInTags: ['없는태그'], customTags: 'x' }),
    { hiddenBuiltInTags: [], customTags: [] },
  );
  // visible 이 없으면 켜진 것으로 본다.
  assert.deepEqual(
    normalizePrefixTagOptions({ customTags: [{ label: '  [A]  ' }] }).customTags,
    [{ label: '[A]', visible: true }],
  );
});

test('슬래시 템플릿은 목록이 닫혀 있으면 Enter 를 가로채지 않는다', async () => {
  const runtime = await readFile(
    'src/sites/jira/features/backlogSlashTemplate/runtime.ts',
    'utf8',
  );
  // 이 입력창의 Enter 는 이슈 생성이다. 잘못 가로채면 생성이 막힌다.
  assert.match(runtime, /if \(!isListOpen\(\)\) return;/);
  // IME 조합 중의 Enter 는 후보 확정이다.
  assert.match(runtime, /event\.isComposing \|\| event\.keyCode === 229/);
  // Jira 의 onKeyDown 에 닿지 않게 capture 단계에서 듣고 전파를 막는다.
  assert.match(runtime, /addEventListener\('keydown', onKeyDown, true\)/);
  assert.match(runtime, /event\.stopPropagation\(\)/);
});

test('슬래시 템플릿은 React controlled input 에 native setter 로 넣는다', async () => {
  const runtime = await readFile(
    'src/sites/jira/features/backlogSlashTemplate/runtime.ts',
    'utf8',
  );
  // DOM 값만 바꾸면 React 가 다음 렌더에서 되돌린다.
  assert.match(runtime, /getOwnPropertyDescriptor/);
  assert.match(runtime, /new Event\('input', \{ bubbles: true \}\)/);
});

test('Jira 모달 전체 폭 기능은 기본이 꺼짐이다', () => {
  const descriptor = findFeatureDescriptor('jira', 'issueModalWidth');
  assert.ok(descriptor, '카탈로그에 기능이 있어야 한다');
  assert.equal(descriptor?.defaultEnabled, false);
  assert.equal(createDefaultSettings().sites.jira.features.issueModalWidth?.enabled, false);
});

test('Jira 모달 폭 선택자는 해시 클래스를 쓰지 않는다', async () => {
  const selectors = await readFile('src/sites/jira/selectors.ts', 'utf8');
  const styles = await readFile('src/sites/jira/features/issueModalWidth/styles.ts', 'utf8');

  // Atlassian 컴파일 CSS의 원자 클래스는 빌드마다 해시가 바뀐다.
  assert.doesNotMatch(selectors + styles, /\.__?[0-9a-z]{4}[0-9a-z]{4}\b/);
  // 폭을 막는 두 요소를 모두 겨냥해야 한다.
  assert.match(selectors, /modal-dialog--positioner/);
  assert.match(styles, /ISSUE_MODAL_POSITIONER/);
  assert.match(styles, /ISSUE_DIALOG/);
});

test('Jira 모달 크기 규칙은 속성 아래에서만 동작한다', async () => {
  const styles = await readFile('src/sites/jira/features/issueModalWidth/styles.ts', 'utf8');
  // 속성이 없으면 Jira 기본 크기 그대로여야 한다.
  assert.match(styles, /html\[\$\{ISSUE_MODAL_WIDE_ATTRIBUTE\}\]/);
  // 원자 클래스를 이기려면 !important 가 필요하다.
  assert.match(styles, /width: 100vw !important/);
  assert.match(styles, /max-width: 100vw !important/);
});

test('Jira 모달은 상하 여백까지 푼다', async () => {
  const styles = await readFile('src/sites/jira/features/issueModalWidth/styles.ts', 'utf8');
  // 위치 컨테이너가 top 60px / bottom 59px 로 잡고 있어 오프셋을 0으로 만들어야 한다.
  assert.match(styles, /top: 0 !important/);
  assert.match(styles, /bottom: 0 !important/);
  assert.match(styles, /max-height: 100vh !important/);
  assert.match(styles, /height: 100vh !important/);
  // 본체 높이를 100% 로 주면 본문 전체 높이까지 늘어나 화면 밖으로 넘친다.
  assert.doesNotMatch(styles, /height: 100% !important/);
});

test('Jira 모달 폭 토글은 기존 버튼 왼쪽에 붙는다', async () => {
  const runtime = await readFile('src/sites/jira/features/issueModalWidth/runtime.ts', 'utf8');
  // 사이트 기본 버튼 순서를 바꾸지 않는다.
  assert.match(runtime, /insertAdjacentElement\('beforebegin'/);
  assert.match(runtime, /ISSUE_MODAL_MINIMISE_BUTTON/);
  // 우측 필드 컬럼은 건드리지 않기로 했다.
  assert.doesNotMatch(runtime, /issue-view-layout/);
});

test('catalog의 사이트와 기능 ID는 중복되지 않고 기본 설정이 존재한다', () => {
  const defaults = createDefaultSettings();
  assert.equal(new Set(SITES.map((site) => site.id)).size, SITES.length);

  for (const site of SITES) {
    assert.ok(defaults.sites[site.id]);
    assert.equal(new Set(site.features.map((feature) => feature.id)).size, site.features.length);
    for (const feature of site.features) {
      assert.equal(
        defaults.sites[site.id].features[feature.id]?.enabled,
        feature.defaultEnabled,
      );
    }
  }
});

test('업무는 상태 분류 순서로 묶인다', () => {
  const issue = (key: string, statusName: string, statusCategory: string) => ({
    key, summary: key, statusName, statusCategory,
    issueTypeName: '', issueTypeIconUrl: '', assigneeName: '', assigneeAvatarUrl: '',
    parentKey: '', parentSummary: '',
  });

  const columns = groupIssuesByStatus([
    issue('A-1', '완료', 'done'),
    issue('A-2', 'IN-PROGRESS', 'indeterminate'),
    issue('A-3', '해야 할 일', 'new'),
    issue('A-4', '완료', 'done'),
  ]);

  // 진행 순서대로 왼쪽에서 오른쪽으로 읽혀야 한다.
  assert.deepEqual(columns.map((c) => c.name), ['해야 할 일', 'IN-PROGRESS', '완료']);
  assert.deepEqual(columns.map((c) => c.issues.length), [1, 1, 2]);
});

test('상태 이름이 없으면 따로 모은다', () => {
  const columns = groupIssuesByStatus([{
    key: 'A-1', summary: '', statusName: '', statusCategory: '',
    issueTypeName: '', issueTypeIconUrl: '', assigneeName: '', assigneeAvatarUrl: '',
    parentKey: '', parentSummary: '',
  }]);
  assert.equal(columns[0].name, '(상태 없음)');
});

test('종료된 스프린트만 최근 순으로 고른다', () => {
  const list = [
    { id: 1, state: 'closed', endDate: '2026-08-01T00:00:00.000Z' },
    { id: 2, state: 'active', endDate: '2026-09-30T00:00:00.000Z' },
    { id: 3, state: 'closed', endDate: '2026-09-01T00:00:00.000Z' },
  ];
  assert.deepEqual(closedSprintsNewestFirst(list).map((s) => s.id), [3, 1]);
});

test('담당자별 보기는 담당자 없는 업무를 맨 뒤로 보낸다', () => {
  const issue = (key: string, assigneeName: string, statusName: string) => ({
    key, summary: key, statusName, statusCategory: 'new',
    issueTypeName: '', issueTypeIconUrl: '', assigneeName, assigneeAvatarUrl: '',
    parentKey: '', parentSummary: '',
  });

  const groups = groupIssuesByAssignee([
    issue('A-1', '', '해야 할 일'),
    issue('A-2', '정재원', '해야 할 일'),
    issue('A-3', '고세미', '해야 할 일'),
    issue('A-4', '정재원', '해야 할 일'),
  ]);

  assert.deepEqual(groups.map((g) => g.name), ['고세미', '정재원', '']);
  assert.deepEqual(groups.map((g) => g.total), [1, 2, 1]);
  // 담당자 안에서 다시 상태별로 나뉜다.
  assert.deepEqual(groups[1].columns.map((c) => c.name), ['해야 할 일']);
});

test('업무는 새 탭이 아니라 Jira 모달로 연다', async () => {
  const source = await readFile(
    'src/sites/jira/features/pastSprintView/runtime.ts',
    'utf8',
  );

  // 주소만 바꾸면 SPA 라우터가 알아채지 못한다. popstate 를 함께 쏴야 모달이 뜬다.
  assert.match(source, /history\.pushState/);
  assert.match(source, /new PopStateEvent\('popstate'/);
  assert.match(source, /selectedIssue/);
  // 새 탭을 띄우지 않는다.
  assert.doesNotMatch(source, /target="_blank"/);
  assert.doesNotMatch(source, /window\.open\(/);
});

test('보기 방식을 바꿔도 요청을 새로 보내지 않는다', async () => {
  const source = await readFile(
    'src/sites/jira/features/pastSprintView/runtime.ts',
    'utf8',
  );
  const handler = source.slice(source.indexOf("'[data-panel-group]'"));
  const next = handler.slice(0, handler.indexOf('[data-panel-close]'));
  // 이미 받아 둔 업무로 다시 그린다.
  assert.match(next, /renderIssues\(context, shadow\)/);
  assert.doesNotMatch(next, /fetchSprintIssues/);
});

test('Jira API 클라이언트는 읽기만 하고 상대 경로만 쓴다', async () => {
  const source = await readFile('src/sites/jira/api/sprints.ts', 'utf8');

  // 쓰기를 열어두면 사고의 폭이 달라진다.
  assert.doesNotMatch(source, /method:\s*'(POST|PUT|PATCH|DELETE)'/);
  assert.match(source, /method: 'GET'/);
  // 절대 URL 을 받지 않는다. 다른 호스트로 나갈 길을 두지 않는다.
  assert.match(source, /if \(!path\.startsWith\('\/rest\/'\)\)/);
  // 토큰을 저장하지 않는다.
  assert.doesNotMatch(source, /chrome\.storage/);
});

test('지난 스프린트 보기는 보드 DOM 을 건드리지 않는다', async () => {
  const source = await readFile('src/sites/jira/features/pastSprintView/runtime.ts', 'utf8');

  // 카드를 지우면 React 가상 DOM 과 어긋나 드래그·스프린트 완료가 엉뚱한 대상에 걸린다.
  assert.doesNotMatch(source, /card-with-icc/);
  assert.doesNotMatch(source, /\.remove\(\)\s*;?\s*\/\/\s*카드/);
  // 보드를 여는 것만으로 요청하지 않는다.
  assert.match(source, /메뉴를 처음 열 때만/);
  // 앵커를 못 찾으면 조용히 끝나지 않는다. 그 버그로 아무 일도 안 일어난 적이 있다.
  assert.match(source, /console\.error\('\[Inno Extension\] 지난 스프린트 패널을 붙일 보드 영역/);
});

test('네트워크를 쓰는 기능은 카탈로그에 표시돼 있어야 한다', async () => {
  // 문장만 있으면 지켜지지 않는다. 표시 없이 API 를 부르면 여기서 걸린다.
  const { readdir } = await import('node:fs/promises');
  const { join } = await import('node:path');

  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) out.push(...await walk(full));
      else if (entry.name.endsWith('.ts')) out.push(full);
    }
    return out;
  }

  const NETWORK = /\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|new\s+WebSocket|EventSource/;
  /** 네트워크를 써도 되는 자리. 여기 말고는 안 된다. */
  const ALLOWED = [
    'src/sites/jira/api/',
    'src/sites/confluence/api/',
  ];

  const files = await walk('src');
  const offenders: string[] = [];
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    if (!NETWORK.test(source)) continue;
    const path = file.replace(/\\/g, '/');
    if (!ALLOWED.some((prefix) => path.startsWith(prefix))) offenders.push(path);
  }

  assert.deepEqual(
    offenders,
    [],
    `네트워크 호출은 허용된 자리에만 둔다. 새로 필요하면 ALLOWED 와 카탈로그 usesNetwork 를 함께 고친다.`,
  );

  // 표시된 기능이 실제로 있는지도 본다. 표시만 해두고 안 쓰면 배지가 거짓말이 된다.
  const networkFeatures = SITES.flatMap((site) => site.features.filter((f) => f.usesNetwork));
  for (const feature of networkFeatures) {
    assert.ok(feature.description.length > 0, `${feature.id} 설명이 비어 있다`);
  }
});

test('Manifest origin과 catalog origin이 일치한다', async () => {
  const manifest = JSON.parse(await readFile('manifest.json', 'utf8')) as {
    content_scripts: Array<{ matches: string[]; world?: string; js?: string[] }>;
    host_permissions?: string[];
    permissions?: string[];
    background?: { service_worker?: string; type?: string };
  };
  const manifestOrigins = Array.from(new Set(
    manifest.content_scripts.flatMap((entry) => entry.matches),
  )).sort();
  const catalogMatches = SITES.flatMap((site) => site.contentMatches).sort();
  assert.deepEqual(manifestOrigins, catalogMatches);
  assert.equal(
    manifest.content_scripts.some((entry) => (
      entry.world === 'MAIN'
      && entry.js?.includes('src/sites/confluence/main.ts')
      && entry.matches.includes('https://pms-innogrid.atlassian.net/wiki/*')
    )),
    true,
  );
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.permissions?.includes('scripting'), false);
  assert.equal(manifest.permissions?.includes('downloads'), false);
  // service worker 는 설정 창을 여는 것 하나만 한다. 다른 진입점이 늘면 여기서 걸린다.
  assert.deepEqual(manifest.background, {
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  });
});

test('서비스 아이콘 asset은 정사각형 PNG이며 표시 크기 이상의 해상도를 가진다', async () => {
  for (const [assetPath, minimumSize] of [
    ['src/popup/assets/amaranth-favicon.png', 256],
    ['src/popup/assets/jira-favicon.png', 32],
    ['src/popup/assets/confluence-favicon.png', 128],
  ] as const) {
    const image = await readFile(assetPath);
    const width = image.readUInt32BE(16);
    const height = image.readUInt32BE(20);

    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(width, height);
    assert.ok(width >= minimumSize);
  }
});

test('사이트 마스터 토글은 하위 기능 값을 보존하면서 실행 여부만 차단한다', () => {
  const settings = createDefaultSettings();
  settings.sites.jira.enabled = false;

  assert.equal(settings.sites.jira.features.issueLinkCopy?.enabled, true);
  assert.equal(isFeatureEffectivelyEnabled(settings, 'jira', 'issueLinkCopy'), false);

  settings.sites.jira.enabled = true;
  assert.equal(isFeatureEffectivelyEnabled(settings, 'jira', 'issueLinkCopy'), true);
});

test('부분 설정을 기본값과 병합하고 알 수 없는 값을 무시한다', () => {
  const settings = normalizeSettings({
    schemaVersion: 1,
    sites: {
      jira: {
        enabled: false,
        features: {
          issueLinkCopy: { enabled: false, options: { ignored: true } },
        },
      },
    },
  });

  assert.equal(settings.sites.jira.enabled, false);
  assert.equal(settings.sites.jira.features.issueLinkCopy?.enabled, false);
  assert.equal(
    'boardInspector' in settings.sites.jira.features,
    false,
    '제거된 기능은 정규화 결과에 남지 않는다',
  );
  assert.equal(settings.sites.amaranth.features.attendanceHeader?.enabled, true);
  assert.equal(settings.sites.confluence.features.pageMarkdownCopy?.enabled, true);
  assert.equal(settings.sites.confluence.features.pageMarkdownAppend?.enabled, false);
});

test('제거된 기능이 저장된 설정에 남아 있어도 무시하고 정규화한다', () => {
  const settings = normalizeSettings({
    schemaVersion: 1,
    sites: {
      jira: {
        enabled: true,
        features: {
          issueLinkCopy: { enabled: true, options: {} },
          boardInspector: { enabled: true, options: { supportedBoardIds: ['2146'] } },
        },
      },
    },
  });

  assert.equal('boardInspector' in settings.sites.jira.features, false);
  assert.equal(settings.sites.jira.features.issueLinkCopy?.enabled, true);
});

test('아마란스 신청서 제목 자동채움은 대상 화면과 입력 길이를 제한한다', () => {
  const targetUrl = new URL(
    'https://gw.innogrid.com/#/HP/HPD0110/HPD0110?MicroModuleCode=eap&formId=36',
  );
  assert.equal(isTitleAutofillRoute(targetUrl), true);
  assert.equal(
    isTitleAutofillRoute(new URL('https://gw.innogrid.com/#/UD/UDA/UDA0000')),
    false,
  );
  assert.equal(normalizeTitleAutofillText('  연차휴가 신청  '), '연차휴가 신청');
  assert.equal(
    normalizeTitleAutofillText('가'.repeat(TITLE_AUTOFILL_MAX_LENGTH + 10)).length,
    TITLE_AUTOFILL_MAX_LENGTH,
  );
  assert.equal(normalizeTitleAutofillText(null), '');
});

test('아마란스 출근 인사말은 클릭 시각의 시와 분을 자연어로 만든다', () => {
  assert.equal(formatCheckinGreeting({ hours: 9, minutes: 5 }), '9시 5분 출근입니다.');
  assert.equal(formatCheckinGreeting({ hours: 18, minutes: 0 }), '18시 0분 출근입니다.');
  assert.equal(formatCheckinGreeting({ hours: 8, minutes: 58 }), '8시 58분 출근입니다.');
});

test('출근 버튼을 누른 순간의 인사말은 기록이 있으면 기록을, 없으면 누른 시각을 쓴다', () => {
  const now = new Date(2026, 10, 18, 8, 57, 41);
  // 오늘 기록이 이미 있다 — 다시 누른 경우. 기록이 이긴다.
  assert.deepEqual(resolveCheckinClickTime({ hours: 8, minutes: 3 }, now), {
    time: { hours: 8, minutes: 3 }, source: 'recorded',
  });
  // 아직 기록이 없다 — 누른 순간의 시와 분. 초는 버린다(반올림하지 않는다).
  assert.deepEqual(resolveCheckinClickTime(null, now), {
    time: { hours: 8, minutes: 57 }, source: 'clock',
  });
  assert.equal(formatCheckinGreeting(resolveCheckinClickTime(null, now).time), '8시 57분 출근입니다.');
});

test('출근 버튼은 원본보다 먼저 복사를 시작하고, 원본이 없으면 복사하지 않는다', async () => {
  const runtime = await readFile('src/sites/amaranth/features/attendanceHeader/runtime.ts', 'utf8');
  const handler = runtime.slice(runtime.indexOf('const original = findOriginal(kind);'));
  assert.ok(handler.indexOf('copyGreetingOnCheckin(document)') < handler.indexOf('original?.click()'));
  assert.match(handler, /if \(original && kind === ATTENDANCE_KIND\.checkin\) copyGreetingOnCheckin/);
});

test('아마란스 인증번호는 독립된 4~6자리 문자열만 추출한다', () => {
  assert.equal(extractVerificationCode('인증번호 1234'), '1234');
  assert.equal(extractVerificationCode('OTP: 12345'), '12345');
  assert.equal(extractVerificationCode('AuthCode: 039911'), '039911');
  assert.equal(extractVerificationCode('123'), null);
  assert.equal(extractVerificationCode('1234567'), null);
  assert.equal(extractVerificationCode('앞1234567뒤'), null);
});

test('아마란스 메일 알림은 인증 문맥에서 제목 우선으로 번호를 찾는다', () => {
  assert.deepEqual(findVerificationCodeInNotification({
    source: '[메일]',
    title: 'AuthCode: 629528',
    body: 'Your authentication token code is 629528.',
  }), { code: '629528', location: 'title' });

  assert.deepEqual(findVerificationCodeInNotification({
    source: ' [메일] ',
    title: '로그인 확인',
    body: '인증번호는 039911 입니다.',
  }), { code: '039911', location: 'body' });
});

test('아마란스 인증번호 감지는 메일 출처와 인증 문맥을 모두 요구한다', () => {
  assert.equal(findVerificationCodeInNotification({
    source: '[업무보고]',
    title: 'OTP: 123456',
    body: '',
  }), null);

  assert.equal(findVerificationCodeInNotification({
    source: '[메일]',
    title: '[WBlock] 메일 리스트 - 2026/08/12 00:00:00',
    body: '',
  }), null);

  assert.equal(findVerificationCodeInNotification({
    source: '[메일]',
    title: 'AuthCode: 1234567',
    body: '',
  }), null);
});

test('아마란스 통합알림 도구는 기본 활성 기능으로 등록된다', () => {
  const descriptor = findFeatureDescriptor('amaranth', 'notificationTools');
  const settings = createDefaultSettings();

  assert.equal(descriptor.name, '통합알림 새로고침·인증번호 복사');
  assert.equal(descriptor.defaultEnabled, true);
  assert.equal(settings.sites.amaranth.features.notificationTools?.enabled, true);
});

test('Jira board URL과 selectedIssue를 파싱한다', () => {
  const nptBoard = parseJiraBoardUrl(
    'https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2147?selectedIssue=npt-38',
  );
  assert.deepEqual(nptBoard, {
    boardId: '2147',
    projectKey: 'NPT',
    selectedIssueKey: 'NPT-38',
    viewPath: '',
    url: 'https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2147?selectedIssue=npt-38',
  });
  assert.equal(isJiraBoardRoute(nptBoard), true);

  const otherProjectBoard = parseJiraBoardUrl(
    'https://pms-innogrid.atlassian.net/jira/software/c/projects/OTHER/boards/999?selectedIssue=other-1',
  );
  assert.equal(isJiraBoardRoute(otherProjectBoard), true);
  const backlogBoard = parseJiraBoardUrl(
    'https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2147/backlog?selectedIssue=NPT-38',
  );
  assert.equal(backlogBoard?.viewPath, '/backlog');
  assert.equal(backlogBoard?.selectedIssueKey, 'NPT-38');
  assert.equal(isJiraBoardRoute(backlogBoard), true);
  for (const unsupportedViewPath of ['/timeline', '/calendar', '/reports', '/backlog/extra']) {
    assert.equal(
      isJiraBoardRoute(parseJiraBoardUrl(
        `https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2147${unsupportedViewPath}?selectedIssue=NPT-38`,
      )),
      false,
      `${unsupportedViewPath}는 지원 범위가 아니다`,
    );
  }
  assert.equal(parseJiraBoardUrl('https://example.com/jira/software/c/projects/NPT/boards/2146'), null);
});

test('새 보드 주소(c/ 없음)도 보드로 알아본다', () => {
  // 실측(2026-11-03): 새 보드는 `c/` 없이 열린다. 백로그는 여전히 `c/` 가 있다.
  const board = parseJiraBoardUrl(
    'https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2147?filter=&groupBy=subtask&selectedIssue=npt-216',
  );
  assert.equal(board?.boardId, '2147');
  assert.equal(board?.projectKey, 'NPT');
  assert.equal(board?.selectedIssueKey, 'NPT-216');
  assert.equal(board?.viewPath, '');
  assert.equal(isJiraBoardRoute(board), true);

  const backlog = parseJiraBoardUrl(
    'https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2147/backlog',
  );
  assert.equal(backlog?.viewPath, '/backlog');
  assert.equal(isJiraBoardRoute(backlog), true);
  assert.equal(
    isJiraBoardRoute(parseJiraBoardUrl('https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2147/timeline')),
    false,
  );
  // 비슷하게 생긴 다른 경로는 받지 않는다.
  assert.equal(parseJiraBoardUrl('https://pms-innogrid.atlassian.net/jira/software/x/projects/NPT/boards/2147'), null);
  assert.equal(parseJiraBoardUrl('https://pms-innogrid.atlassian.net/jira/software/projects/NPT/board/2147'), null);
});

test('Jira issue 링크에서 업무 번호를 추출한다', () => {
  assert.equal(extractIssueKeyFromHref('/browse/NPT-25'), 'NPT-25');
  assert.equal(extractIssueKeyFromHref('https://example.com/browse/NPT-25'), null);
});

test('Jira 직접 업무 조회 URL을 파싱한다', () => {
  assert.deepEqual(
    parseJiraIssueUrl('https://pms-innogrid.atlassian.net/browse/NPT-123'),
    {
      issueKey: 'NPT-123',
      url: 'https://pms-innogrid.atlassian.net/browse/NPT-123',
    },
  );
  assert.deepEqual(
    parseJiraIssueUrl('https://pms-innogrid.atlassian.net/issues/NPT-123'),
    {
      issueKey: 'NPT-123',
      url: 'https://pms-innogrid.atlassian.net/issues/NPT-123',
    },
  );
  assert.equal(extractIssueKeyFromHref('/issues/NPT-123'), 'NPT-123');
  assert.equal(parseJiraIssueUrl('https://example.com/browse/NPT-123'), null);
});

// 실측(2026-12-01): `/browse/NPT-669` 로 들어가면 Jira 가 `/jira/browse/NPT-669` 로 바꾼다
test('Jira 업무 주소 — `/jira` 가 앞에 붙은 것도 받는다', () => {
  assert.deepEqual(
    parseJiraIssueUrl('https://pms-innogrid.atlassian.net/jira/browse/NPT-669'),
    { issueKey: 'NPT-669', url: 'https://pms-innogrid.atlassian.net/jira/browse/NPT-669' },
  );
  assert.equal(extractIssueKeyFromHref('/jira/browse/NPT-669'), 'NPT-669');
  // 다른 `/jira/…` 화면은 업무 화면이 아니다
  assert.equal(parseJiraIssueUrl('https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2147'), null);
  assert.equal(parseJiraIssueUrl('https://pms-innogrid.atlassian.net/jira/browse/NPT-669/extra'), null);
});

test('Jira 보드 업무 scope는 modal이 없으면 우측 preview panel을 사용한다', () => {
  const panel = createFakeIssueScope(['/browse/NPT-144']);
  const target = findBoardIssueScope(createFakeIssueDocument({ panel }), 'NPT-144');

  assert.equal(target?.scope, panel);
  assert.equal(target?.mountKind, 'board-panel-link');
  assert.equal(target?.issueLink.getAttribute('href'), '/browse/NPT-144');
});

test('Jira 보드 업무 scope는 modal과 panel이 함께 있으면 modal을 우선한다', () => {
  const dialog = createFakeIssueScope(['/browse/NPT-144']);
  const panel = createFakeIssueScope(['/browse/NPT-144']);
  const target = findBoardIssueScope(
    createFakeIssueDocument({ dialog, panel, dialogs: [dialog] }),
    'NPT-144',
  );

  assert.equal(target?.scope, dialog);
  assert.equal(target?.mountKind, 'board-dialog-link');
});

test('Jira 보드 업무 scope는 현재 selectedIssue와 일치하는 link만 선택한다', () => {
  const panel = createFakeIssueScope(['/browse/NPT-29', '/browse/NPT-144']);
  const unrelatedDialog = createFakeIssueScope(['/browse/NPT-999']);
  const target = findBoardIssueScope(
    createFakeIssueDocument({ panel, dialogs: [unrelatedDialog] }),
    'NPT-144',
  );

  assert.equal(target?.scope, panel);
  assert.equal(target?.issueLink.getAttribute('href'), '/browse/NPT-144');
  assert.equal(
    findBoardIssueScope(createFakeIssueDocument({ panel }), 'NPT-999'),
    null,
  );
});

test('Jira 업무 링크 복사는 제목 포함 여부에 따라 브라우저 링크 payload를 만든다', () => {
  assert.deepEqual(buildIssueClipboardContent('npt-4'), {
    plainText: 'NPT-4',
    htmlText: '<a href="https://pms-innogrid.atlassian.net/browse/NPT-4">NPT-4</a>',
    issueUrl: 'https://pms-innogrid.atlassian.net/browse/NPT-4',
  });
  assert.deepEqual(buildIssueClipboardContent('npt-4', '  [CCP-BE] <개선> & 확인  '), {
    plainText: 'NPT-4 [CCP-BE] <개선> & 확인',
    htmlText: '<a href="https://pms-innogrid.atlassian.net/browse/NPT-4">NPT-4</a> [CCP-BE] &lt;개선&gt; &amp; 확인',
    issueUrl: 'https://pms-innogrid.atlassian.net/browse/NPT-4',
  });
  assert.equal(buildIssueClipboardContent('invalid'), null);
});

test('Confluence 문서 조회 URL만 Markdown 복사 대상으로 판별한다', () => {
  assert.deepEqual(
    parseConfluencePageUrl(new URL(
      'https://pms-innogrid.atlassian.net/wiki/spaces/PAAS/pages/2166423922/20260806+-+example',
    )),
    { spaceKey: 'PAAS', pageId: '2166423922' },
  );
  assert.equal(
    parseConfluencePageUrl(new URL('https://pms-innogrid.atlassian.net/wiki/spaces/PAAS/overview')),
    null,
  );
  assert.equal(
    parseConfluencePageUrl(new URL(
      'https://example.com/wiki/spaces/PAAS/pages/2166423922/example',
    )),
    null,
  );
});

test('Confluence edit-v2 URL만 편집기 변환 대상으로 판별한다', () => {
  assert.deepEqual(
    parseConfluenceEditPageUrl(new URL(
      'https://pms-innogrid.atlassian.net/wiki/spaces/PAAS/pages/edit-v2/2177630217',
    )),
    { spaceKey: 'PAAS', pageId: '2177630217', mode: 'edit' },
  );
  assert.equal(
    parseConfluenceEditPageUrl(new URL(
      'https://pms-innogrid.atlassian.net/wiki/spaces/PAAS/pages/2177630217/title',
    )),
    null,
  );
  assert.equal(
    parseConfluenceEditPageUrl(new URL(
      'https://example.com/wiki/spaces/PAAS/pages/edit-v2/2177630217',
    )),
    null,
  );
});

test('Confluence 편집기 toolbar는 Markdown 변환 버튼 하나만 제공한다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );

  assert.match(runtimeSource, /data-action="markdown-convert"/);
  assert.match(runtimeSource, /data-markdown-convert-label>Markdown 변환/);
  // 버튼을 하나로 합쳤으므로 이전 두 버튼의 action은 남아 있으면 안 된다.
  assert.doesNotMatch(runtimeSource, /data-action="code-block-adf"/);
  assert.doesNotMatch(runtimeSource, /data-action="mermaid"/);
  assert.equal(runtimeSource.match(/<button type="button"/g)?.length, 1);
});

test('Markdown 변환은 벗기기를 먼저 하고 사이트 전용 단계를 뒤에 한다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );

  // Markdown 원문의 mermaid 펜스는 1단계를 거쳐야 개별 코드블럭이 된다.
  assert.ok(
    runtimeSource.indexOf('await runCodeBlockPhase(')
      < runtimeSource.indexOf('await site.extraPhase.run('),
  );
  // 1단계는 조건을 만족할 때만 실행한다.
  assert.match(runtimeSource, /if \(shouldUnwrapCodeBlocks\(editor, site\.isProtectedCodeBlock\)\)/);
});

test('ADF를 Confluence 편집기 paste용 안전한 HTML로 직렬화한다', () => {
  assert.equal(
    adfDocumentToEditorHtml({
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: '배포 <계획>' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: '강조', marks: [{ type: 'strong' }] },
            { type: 'text', text: ' 링크', marks: [{ type: 'link', attrs: { href: 'https://example.com' } }] },
            { type: 'text', text: ' 차단', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
          ],
        },
        {
          type: 'bulletList',
          content: [{
            type: 'listItem',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: '항목' }] }],
          }],
        },
      ],
    }),
    '<h2>배포 &lt;계획&gt;</h2><p><strong>강조</strong><a href="https://example.com"> 링크</a> 차단</p><ul><li><p>항목</p></li></ul>',
  );
});

test('ADF 코드 언어와 expand를 Confluence schema HTML로 직렬화한다', () => {
  assert.equal(
    adfDocumentToEditorHtml({
      type: 'doc',
      version: 1,
      content: [{
        type: 'expand',
        attrs: { title: 'Mermaid <원본>' },
        content: [{
          type: 'codeBlock',
          attrs: { language: 'mermaid' },
          content: [{ type: 'text', text: 'flowchart LR\nA --> B' }],
        }],
      }],
    }),
    '<div data-node-type="expand" data-title="Mermaid &lt;원본&gt;" data-expanded="false"><pre data-language="mermaid"><code>flowchart LR\nA --&gt; B</code></pre></div>',
  );
});

test('Confluence 코드블럭 Markdown을 ADF paste payload로 만든다', () => {
  const payload = codeBlockMarkdownToAdfPayload([
    '## 제목',
    '',
    '| 항목 | 설명 |',
    '| --- | --- |',
    '| API | 첫째<br>둘째 |',
  ].join('\n'));

  assert.equal(payload.warnings.length, 0);
  assert.match(payload.html, /^<h2>제목<\/h2><table>/);
  assert.match(payload.html, /<td><p>첫째<br>둘째<\/p><\/td>/);
  assert.throws(() => codeBlockMarkdownToAdfPayload(''));
});

test('Mermaid 선언으로 시작하는 코드블럭만 변환 대상으로 판별한다', () => {
  assert.equal(isMermaidCodeBlockSource('flowchart LR\n  A --> B'), true);
  assert.equal(isMermaidCodeBlockSource('\n%% 초기화\n%%{init: {"theme": "dark"}}%%\nsequenceDiagram\nA->>B: ping'), true);
  assert.equal(isMermaidCodeBlockSource('stateDiagram-v2\n  [*] --> Ready'), true);
  assert.equal(isMermaidCodeBlockSource('const flowchart = "LR";'), false);
  assert.equal(isMermaidCodeBlockSource('graph data without direction'), false);
  assert.equal(isMermaidCodeBlockSource(''), false);
});

// 기대값은 Mermaid 11.16.1 `mermaid.parse()` 결과다. 앱이 이 버전을 쓴다(실측 2026-11-10).
test('Mermaid 가 받는 frontmatter · 방향 없는 flowchart · 추가 다이어그램도 변환 대상이다', () => {
  const accepted = [
    '---\ntitle: 배포 흐름\n---\nflowchart LR\nA-->B',
    '---\nconfig:\n  theme: dark\n---\nsequenceDiagram\nA->>B: hi',
    '\n---\ntitle: x\n---\n\n%%{init: {"theme":"dark"}}%%\nflowchart LR\nA-->B',
    '﻿---\r\ntitle: x\r\n---\r\ngantt\r\ntitle t',
    'flowchart\nA-->B',
    'graph\nA-->B',
    'flowchart-elk TD\nA-->B',
    'flowchart-elk\nA-->B',
    'block\ncolumns 3',
    'block-beta\ncolumns 3',
    'packet\n0-15: "Source"',
    'packet-beta\n0-15: "Source"',
    'xychart horizontal\nx-axis [a, b]',
    'xychart-beta\ntitle "x"',
    'sankey\n\na,b,1',
    'radar-beta\naxis a, b, c',
    'treemap\n"A"',
    'treemap-beta\n"A"',
    'ishikawa\nProblem',
    'ishikawa-beta\nProblem',
    'venn-beta\nset A',
  ];
  for (const source of accepted) {
    assert.equal(isMermaidCodeBlockSource(source), true, JSON.stringify(source));
  }
});

test('Mermaid 가 거부하는 선언과 Mermaid 가 아닌 frontmatter 문서는 변환 대상이 아니다', () => {
  const rejected = [
    // YAML 문서. frontmatter 를 걷어도 선언이 없다
    '---\nkey: value\n---\nfoo: bar',
    // Markdown 문서의 frontmatter
    '---\ntitle: 회의록\n---\n# 안건',
    // 닫히지 않은 frontmatter
    '---\ntitle: x\nflowchart LR',
    // Mermaid 는 대소문자를 구분하고, -beta 를 뗀 radar · venn 은 거부한다
    'Block\ncolumns 3',
    'radar\naxis a',
    'venn\nset A',
    'flowchart;\nA-->B',
    // 새 선언 이름으로 시작하는 다른 글
    'block: true',
    'packets: 3',
    'sankeyData = []',
  ];
  for (const source of rejected) {
    assert.equal(isMermaidCodeBlockSource(source), false, JSON.stringify(source));
  }
});

test('Mermaid 코드블럭 순번을 참조하는 Confluence extension paste HTML을 만든다', () => {
  const html = buildConfluenceMermaidExtensionHtml(8, 'local-id-&-1');

  assert.match(html, /data-node-type="extension"/);
  assert.match(html, new RegExp(`data-extension-key="${CONFLUENCE_MERMAID_EXTENSION_KEY}"`));
  assert.match(html, /data-extension-type="com\.atlassian\.ecosystem"/);
  assert.match(html, /data-local-id="local-id-&amp;-1"/);
  assert.match(html, /&quot;guestParams&quot;:\{&quot;index&quot;:8\}/);
  assert.match(html, /&quot;forgeEnvironment&quot;:&quot;PRODUCTION&quot;/);
  assert.match(html, /&quot;layout&quot;:&quot;extension&quot;/);
  assert.match(html, /&quot;localId&quot;:&quot;local-id-&amp;-1&quot;/);
  assert.match(html, /&quot;extensionId&quot;:&quot;ari:cloud:ecosystem::extension\//);
  assert.throws(() => buildConfluenceMermaidExtensionHtml(-1, 'invalid'));
});

test('Mermaid 원본 코드블럭을 접힌 Confluence source HTML로 만든다', () => {
  assert.equal(
    buildCollapsedMermaidSourceHtml('flowchart LR\r\n  A --> B\n<script>'),
    '<div data-node-type="expand" data-title="Mermaid 원본" data-expanded="false"><pre><code>flowchart LR\n  A --&gt; B\n&lt;script&gt;</code></pre></div>',
  );
});

test('Mermaid 컴포넌트와 접힌 원본을 한 번의 치환용 HTML로 만든다', () => {
  const html = buildConfluenceMermaidReplacementHtml(10, 'replacement-id', 'flowchart LR\n  A --> B');

  assert.match(html, /^<div data-node-type="extension"/);
  assert.match(html, /&quot;guestParams&quot;:\{&quot;index&quot;:10\}/);
  assert.match(html, /data-local-id="replacement-id"><\/div><div data-node-type="expand"/);
  assert.match(html, /data-title="Mermaid 원본" data-expanded="false">/);
  assert.match(html, /<pre><code>flowchart LR\n  A --&gt; B<\/code><\/pre><\/div>$/);
});

test('Confluence 본문의 Markdown 제어 문자를 이스케이프한다', () => {
  assert.equal(
    escapeMarkdownText('배포 *상태*와 [링크], `코드`, file_name'),
    '배포 \\*상태\\*와 \\[링크\\], \\`코드\\`, file\\_name',
  );
});

test('Confluence 고정 헤더용 단일행 표만 실제 표 앞에서 중복으로 판별한다', () => {
  assert.equal(
    isRedundantHeaderOnlyTable(
      [[' 프로파일 ', '핵심 특징']],
      [['프로파일', '핵심 특징'], ['공통', '기본 설정'], ['local', '로컬 설정']],
    ),
    true,
  );
  assert.equal(
    isRedundantHeaderOnlyTable(
      [['프로파일', '핵심 특징']],
      [['환경', '설명'], ['local', '로컬 설정']],
    ),
    false,
  );
  assert.equal(
    isRedundantHeaderOnlyTable(
      [['프로파일', '핵심 특징']],
      [['프로파일', '핵심 특징']],
    ),
    false,
  );
});

function createFakeTimerHost() {
  let currentTime = 0;
  let nextHandle = 1;
  const timers = new Map<number, { firesAt: number; handler: () => void }>();

  return {
    now: () => currentTime,
    setTimer(handler: () => void, delayMs: number) {
      const handle = nextHandle++;
      timers.set(handle, { firesAt: currentTime + delayMs, handler });
      return handle;
    },
    clearTimer(handle: number) {
      timers.delete(handle);
    },
    advance(ms: number) {
      const target = currentTime + ms;
      // 예약 시각 순서대로 발화시킨다.
      for (;;) {
        const due = [...timers.entries()]
          .filter(([, timer]) => timer.firesAt <= target)
          .sort((left, right) => left[1].firesAt - right[1].firesAt)[0];
        if (!due) break;
        const [handle, timer] = due;
        timers.delete(handle);
        currentTime = timer.firesAt;
        timer.handler();
      }
      currentTime = target;
    },
    pendingCount: () => timers.size,
  };
}

function createSchedulerHarness(debounceMs: number, maxWaitMs: number) {
  const host = createFakeTimerHost();
  let runCount = 0;
  const scheduler = createUpdateScheduler({
    debounceMs,
    maxWaitMs,
    run: () => { runCount += 1; },
    now: host.now,
    setTimer: host.setTimer,
    clearTimer: host.clearTimer,
  });
  return { host, scheduler, getRunCount: () => runCount };
}

test('update scheduler는 조용해질 때까지 trailing debounce로 실행을 미룬다', () => {
  const { host, scheduler, getRunCount } = createSchedulerHarness(120, 1000);

  scheduler.schedule();
  host.advance(100);
  scheduler.schedule();
  host.advance(100);
  assert.equal(getRunCount(), 0, '연속 예약 중에는 실행되지 않는다');

  host.advance(120);
  assert.equal(getRunCount(), 1);
  assert.equal(scheduler.isPending(), false);
});

test('update scheduler는 maxWait를 넘기면 연속 mutation에도 반드시 실행된다', () => {
  const { host, scheduler, getRunCount } = createSchedulerHarness(120, 500);

  // debounce보다 짧은 간격으로 계속 예약해 trailing debounce를 굶긴다.
  scheduler.schedule();
  for (let elapsed = 0; elapsed < 2000; elapsed += 50) {
    host.advance(50);
    scheduler.schedule();
  }

  assert.ok(getRunCount() >= 1, 'maxWait 이후에는 예약된 실행이 발화한다');
  assert.ok(getRunCount() <= 5, 'maxWait 주기보다 과도하게 자주 실행되지 않는다');
});

test('update scheduler의 runNow는 예약을 취소하고 즉시 한 번만 실행한다', () => {
  const { host, scheduler, getRunCount } = createSchedulerHarness(120, 1000);

  scheduler.schedule();
  scheduler.runNow();
  assert.equal(getRunCount(), 1);
  assert.equal(scheduler.isPending(), false);

  host.advance(500);
  assert.equal(getRunCount(), 1, '취소된 debounce timer가 다시 실행되지 않는다');
});

test('update scheduler의 cancel은 예약된 실행을 없앤다', () => {
  const { host, scheduler, getRunCount } = createSchedulerHarness(120, 1000);

  scheduler.schedule();
  scheduler.cancel();
  host.advance(500);

  assert.equal(getRunCount(), 0);
  assert.equal(host.pendingCount(), 0);
});

test('Jira 보드 업무 scope는 breadcrumb link를 선택하면 current-issue-link로 보고한다', () => {
  const panel = createFakeIssueScope(['/browse/NPT-144']);
  const target = findBoardIssueScope(createFakeIssueDocument({ panel }), 'NPT-144');

  assert.equal(target?.issueLinkKind, 'current-issue-link');
});

test('Jira 보드 업무 scope는 breadcrumb이 없으면 일반 anchor를 issue-anchor로 보고한다', () => {
  // preview panel 헤더의 `Open in new tab` 링크만 존재하는 초기 렌더 상태
  const panel = createFakeScopeWithoutBreadcrumb(['/browse/NPT-144']);
  const target = findBoardIssueScope(createFakeIssueDocument({ panel }), 'NPT-144');

  assert.equal(target?.mountKind, 'board-panel-link');
  assert.equal(target?.issueLinkKind, 'issue-anchor');
  assert.equal(target?.issueLink.getAttribute('href'), '/browse/NPT-144');
});

function createFakeAnchor(name: string): Element {
  return { nodeName: name } as unknown as Element;
}

function createFakeMountedHost(
  issueKey: string,
  mountKind: string,
  previousElementSibling: Element | null,
): HTMLSpanElement {
  return {
    isConnected: true,
    dataset: { issueKey, mountKind },
    previousElementSibling,
  } as unknown as HTMLSpanElement;
}

function createFakeTarget(
  issueKey: string,
  mountKind: string,
  anchor: Element,
): IssueViewTarget {
  return {
    issueKey,
    issueTitle: null,
    mountKind,
    mountAnchorKind: 'current-issue-link',
    isMountedAt(host: HTMLSpanElement) {
      return host.previousElementSibling === anchor;
    },
    mountHost() {},
  } as unknown as IssueViewTarget;
}

test('Jira host 판정은 업무 번호와 mountKind가 같아도 기준 요소가 다르면 재마운트를 요구한다', () => {
  // 실제 재현 상황: panel 헤더 anchor에 붙은 host와 breadcrumb를 가리키는 새 target.
  // 둘 다 board-panel-link이므로 기준 요소를 비교하지 않으면 오배치가 영구히 고정된다.
  const headerAnchor = createFakeAnchor('header-new-tab-link');
  const breadcrumbAnchor = createFakeAnchor('breadcrumb-current-issue');
  const host = createFakeMountedHost('NPT-143', 'board-panel-link', headerAnchor);
  const target = createFakeTarget('NPT-143', 'board-panel-link', breadcrumbAnchor);

  assert.equal(isIssueHostCurrent(host, target), false);
});

test('Jira host 판정은 업무 번호, mountKind, 기준 요소가 모두 같으면 유지한다', () => {
  const anchor = createFakeAnchor('breadcrumb-current-issue');
  const host = createFakeMountedHost('NPT-143', 'board-panel-link', anchor);

  assert.equal(isIssueHostCurrent(host, createFakeTarget('NPT-143', 'board-panel-link', anchor)), true);
});

test('Jira host 판정은 업무 번호가 바뀌거나 host가 분리되면 재마운트를 요구한다', () => {
  const anchor = createFakeAnchor('breadcrumb-current-issue');
  const target = createFakeTarget('NPT-143', 'board-panel-link', anchor);

  assert.equal(
    isIssueHostCurrent(createFakeMountedHost('NPT-166', 'board-panel-link', anchor), target),
    false,
    '다른 업무로 전환되면 재마운트한다',
  );
  assert.equal(
    isIssueHostCurrent(createFakeMountedHost('NPT-143', 'direct-link', anchor), target),
    false,
    'mountKind가 바뀌면 재마운트한다',
  );
  assert.equal(isIssueHostCurrent(null, target), false, 'host가 없으면 재마운트한다');

  const detached = { isConnected: false, dataset: { issueKey: 'NPT-143', mountKind: 'board-panel-link' }, previousElementSibling: anchor } as unknown as HTMLSpanElement;
  assert.equal(isIssueHostCurrent(detached, target), false, '분리된 host는 재마운트한다');
});

/** `.cm-content .cm-line` 구조만 흉내낸 코드블럭. readEditorCodeBlockText가 이 경로를 읽는다. */
function createFakeCodeBlock(lines: string[] | null): HTMLElement {
  const lineNodes = (lines ?? []).map((text) => ({ textContent: text }));
  return {
    dataset: { localId: 'local-1' },
    querySelectorAll(selector: string) {
      return selector === '.cm-content .cm-line' ? lineNodes : [];
    },
    querySelector(selector: string) {
      return selector === '.cm-content' && lines !== null ? { innerText: lines.join('\n') } : null;
    },
  } as unknown as HTMLElement;
}

// CodeMirror가 30줄 안팎까지만 렌더해 DOM 원문이 잘리는 문제를 견딘다.
// docs/troubleshootings/reusable/2026-09-04-mermaid-verification-reads-truncated-dom.md
test('코드블럭 원문 대조는 완전히 일치하면 통과한다', () => {
  const source = 'flowchart TD\n  A --> B';
  assert.equal(matchesCodeBlockSource(createFakeCodeBlock(['flowchart TD', '  A --> B']), source), true);
});

test('코드블럭 원문 대조는 DOM이 잘려도 통과한다', () => {
  const full = ['sequenceDiagram', '  A->>B: 1', '  B->>A: 2', '  A->>B: 3'].join('\n');
  // 렌더가 앞 2줄에서 끊긴 경우
  assert.equal(matchesCodeBlockSource(createFakeCodeBlock(['sequenceDiagram', '  A->>B: 1']), full), true);
  // 블록 내부 스크롤로 가운데만 렌더된 경우
  assert.equal(matchesCodeBlockSource(createFakeCodeBlock(['  A->>B: 1', '  B->>A: 2']), full), true);
});

test('코드블럭 원문 대조는 다른 내용을 통과시키지 않는다', () => {
  const full = 'flowchart TD\n  A --> B';
  assert.equal(matchesCodeBlockSource(createFakeCodeBlock(['flowchart LR', '  X --> Y']), full), false);
});

test('코드블럭 원문 대조는 아무것도 렌더되지 않으면 통과시키지 않는다', () => {
  // 빈 문자열은 모든 원문의 부분 문자열이라 무조건 참이 되는 것을 막는다.
  assert.equal(matchesCodeBlockSource(createFakeCodeBlock(null), 'flowchart TD'), false);
  assert.equal(matchesCodeBlockSource(createFakeCodeBlock([]), 'flowchart TD'), false);
});

// 벗기기는 코드를 산문으로 풀어버리므로 Markdown 문서일 때만 실행한다.
// docs/plans/confluence-magic-button/spec.md
test('Markdown 문서 판정은 특징 2종 이상을 요구한다', () => {
  assert.equal(looksLikeMarkdownDocument(['# 제목', '', '- 항목'].join('\n')), true);
  assert.equal(looksLikeMarkdownDocument(['## 표', '', '| A | B |', '|---|---|'].join('\n')), true);
  assert.equal(looksLikeMarkdownDocument(['> 인용', '', '```', 'code', '```'].join('\n')), true);
});

test('Markdown 문서 판정은 특징 1종만 있으면 거른다', () => {
  // YAML의 목록
  assert.equal(looksLikeMarkdownDocument(['services:', '  - name: a', '  - name: b'].join('\n')), false);
  // 셸 스크립트의 주석과 셰뱅
  assert.equal(looksLikeMarkdownDocument(['#!/bin/sh', '# 배포', 'set -e'].join('\n')), false);
  // 제목만
  assert.equal(looksLikeMarkdownDocument('# 제목뿐인 문서'), false);
});

test('Markdown 문서 판정은 실제 코드를 통과시키지 않는다', () => {
  const kotlin = [
    '@HttpExchange("/internal/clusters")',
    'interface SeClusterClient {',
    '    @GetExchange("/resolve")',
    '    fun resolve(@RequestParam name: String): Response',
    '}',
  ].join('\n');
  assert.equal(looksLikeMarkdownDocument(kotlin), false);

  const json = ['{', '  "code": "FAILED",', '  "status": 422', '}'].join('\n');
  assert.equal(looksLikeMarkdownDocument(json), false);
});

test('Markdown 문서 판정은 읽지 못한 원문을 통과시키지 않는다', () => {
  // 확신이 없으면 벗기지 않는다. 잘못 벗기면 내용을 잃는다.
  assert.equal(looksLikeMarkdownDocument(''), false);
  assert.equal(looksLikeMarkdownDocument('   \n  \n'), false);
});

// 변환되면 문법 문자가 소비돼 사라지므로, 신호와 노드를 짝지어 판정한다.
// 개수만 보면 사용자가 일부러 쓴 한 줄을 미변환으로 오판하므로 구조 증거를 요구한다.
// docs/plans/confluence-magic-button/spec.md
test('미변환 판정은 표 헤더와 구분선이 붙어 있으면 확정한다', () => {
  const findings = findUnconvertedMarkdown(['| a | b |', '|---|---|', '| 1 | 2 |'], () => 0);
  assert.deepEqual(findings.map((f) => [f.construct, f.evidence]), [['표', 'structure']]);
});

test('미변환 판정은 표처럼 보이는 한 줄을 확정하지 않는다', () => {
  // 사용자가 문단에 파이프를 쓴 경우다. 구분선이 뒤따르지 않으면 표가 아니다.
  assert.deepEqual(findUnconvertedMarkdown(['| 항목 | 값 |', '설명을 이어서 쓴다'], () => 0), []);
});

test('미변환 판정은 펜스가 짝수로 있을 때만 확정한다', () => {
  const paired = findUnconvertedMarkdown(['```', 'code', '```'], () => 0);
  assert.deepEqual(paired.map((f) => [f.construct, f.evidence]), [['코드블럭', 'structure']]);
  // 여는 것만 있으면 코드가 아니라 그냥 백틱일 수 있다.
  assert.deepEqual(findUnconvertedMarkdown(['```', 'code'], () => 0), []);
});

test('미변환 판정은 제목 한두 줄을 확정하지 않는다', () => {
  // 일반 문서에 `# TODO` 한 줄을 일부러 쓸 수 있다.
  assert.deepEqual(findUnconvertedMarkdown(['회의 정리', '# TODO 나중에', '내일 이어서'], () => 0), []);
  assert.deepEqual(findUnconvertedMarkdown(['# 하나', '본문', '# 둘'], () => 0), []);
});

test('미변환 판정은 같은 신호가 3개 이상 반복되면 확정한다', () => {
  const findings = findUnconvertedMarkdown(['# 하나', '# 둘', '# 셋'], () => 0);
  assert.deepEqual(findings.map((f) => [f.construct, f.evidence]), [['제목', 'repetition']]);
});

test('미변환 판정은 ATX 제목 문법을 엄격히 본다', () => {
  const only = (paras: string[]) => findUnconvertedMarkdown(paras, () => 0).map((f) => f.construct);
  // 문법을 만족하는 것 (반복 3회로 확정)
  assert.deepEqual(only(['# 하나', '## 둘', '###### 여섯']), ['제목']);
  assert.deepEqual(only(['   # 들여쓰기 3칸', '   ## 둘', '# 셋']), ['제목']);
  // 문법을 만족하지 않는 것
  assert.deepEqual(only(['#공백없음', '##공백없음', '###공백없음']), []);
  assert.deepEqual(only(['####### 일곱개', '####### 또', '####### 또']), []);
  assert.deepEqual(only(['    # 4칸 들여쓰기', '    # 또', '    # 또']), []);
  assert.deepEqual(only(['# ', '# ', '# ']), []);
});

test('미변환 판정은 표 헤더와 구분선의 칸 수가 같아야 확정한다', () => {
  const only = (paras: string[]) => findUnconvertedMarkdown(paras, () => 0).map((f) => f.construct);
  assert.deepEqual(only(['| a | b |', '|---|---|']), ['표']);
  assert.deepEqual(only(['| a | b |', '| :-- | --: |']), ['표']);
  // 칸 수가 다르면 표가 아니다
  assert.deepEqual(only(['| a | b | c |', '|---|---|']), []);
  // 구분선이 뒤따르지 않으면 표가 아니다
  assert.deepEqual(only(['| 항목 | 값 |', '설명을 이어서 쓴다']), []);
  // 순서가 뒤바뀌면 표가 아니다
  assert.deepEqual(only(['|---|---|', '| a | b |']), []);
});

test('미변환 판정은 펜스가 규칙대로 닫혀야 확정한다', () => {
  const only = (paras: string[]) => findUnconvertedMarkdown(paras, () => 0).map((f) => f.construct);
  assert.deepEqual(only(['```ts', 'code', '```']), ['코드블럭']);
  assert.deepEqual(only(['~~~', 'code', '~~~']), ['코드블럭']);
  // 닫는 펜스에 info string이 있으면 닫힌 것이 아니다
  assert.deepEqual(only(['```ts', 'code', '```ts']), []);
  // 문자가 다르면 짝이 아니다
  assert.deepEqual(only(['```', 'code', '~~~']), []);
  // 닫는 펜스가 더 짧으면 닫힌 것이 아니다
  assert.deepEqual(only(['````', 'code', '```']), []);
  // 열기만 하면 코드블럭이 아니다
  assert.deepEqual(only(['```', 'code']), []);
});

test('미변환 판정은 노드가 있으면 보류한다', () => {
  // Markdown 문법을 본문에서 설명하는 문서가 여기 걸린다. 확정으로 올리면 오탐이다.
  const paras = ['# 하나', '# 둘', '# 셋'];
  assert.deepEqual(findUnconvertedMarkdown(paras, (n) => (n === 'heading' ? 3 : 0)), []);
});

test('미변환 판정은 해시태그와 이슈 번호를 제목으로 보지 않는다', () => {
  assert.deepEqual(findUnconvertedMarkdown(['#긴급', '#123 이슈', '#태그'], () => 0), []);
});

test('미변환 판정은 정상 변환 결과를 건드리지 않는다', () => {
  assert.deepEqual(findUnconvertedMarkdown(['제목', '표 안의 값', '인용문입니다'], () => 0), []);
});

test('미변환 Markdown 요약은 구성과 개수를 나열한다', () => {
  assert.equal(
    describeUnconvertedMarkdown([
      { construct: '제목', signalCount: 38, evidence: 'repetition' },
      { construct: '표', signalCount: 219, evidence: 'structure' },
    ]),
    '제목 38 · 표 219',
  );
  assert.equal(describeUnconvertedMarkdown([]), '');
});

test('변환 결과 요약은 수행한 단계만 표시한다', () => {
  assert.equal(describeConversionResult(0, 0, 0), '변환할 내용이 없습니다');
  assert.equal(describeConversionResult(1, 0, 0), '코드블럭 1 변환');
  assert.equal(describeConversionResult(0, 2, 0), '문단 2 변환');
  assert.equal(describeConversionResult(0, 0, 7), 'Mermaid 7 변환');
  assert.equal(describeConversionResult(1, 2, 7), '코드블럭 1 · 문단 2 · Mermaid 7 변환');
});

test('Markdown 변환은 벗기기 · 문단 · 사이트 전용 단계 순서로 실행한다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );
  const codeBlock = runtimeSource.indexOf('await runCodeBlockPhase(');
  const paragraph = runtimeSource.indexOf('await runParagraphMarkdownPhase(');
  const extra = runtimeSource.indexOf('await site.extraPhase.run(');
  assert.ok(codeBlock < paragraph, '벗기기가 문단 변환보다 먼저여야 한다');
  assert.ok(paragraph < extra, '문단 변환이 사이트 전용 단계보다 먼저여야 한다');
  // 단계마다 본문을 다시 잡아야 순번과 노드 참조가 어긋나지 않는다.
  assert.match(runtimeSource, /if \(paragraphRuns > 0\) editor = getEditor\(\);/);
});

test('Jira 가 주는 ISO 문자열은 오프셋에 콜론이 없다', () => {
  // ES 명세의 Date.parse 는 `+09:00` 을 요구한다. V8 이 관대할 뿐이므로 정규화한다.
  const parsed = parseJiraIsoDate('2026-09-09T16:31:24+0900');
  assert.ok(parsed);
  assert.equal(parsed?.toISOString(), '2026-09-09T07:31:24.000Z');
  assert.equal(parseJiraIsoDate('말이 안 되는 값'), null);
});

test('활성 스프린트 요약은 기간을 보여주고 목표가 있으면 덧붙인다', () => {
  const base = {
    id: 2177,
    name: 'Jazz-v1.0-Sprint1',
    isoStartDate: '2026-09-09T16:31:24+0900',
    isoEndDate: '2026-09-30T13:00:00+0900',
    daysRemaining: 8,
  };

  const withoutGoal = summarizeSprint({ ...base, goal: '' });
  assert.equal(withoutGoal?.label, '9/9 ~ 9/30 · 8일 남음');
  assert.equal(withoutGoal?.hasGoal, false);
  // 목표가 없다는 것과 못 읽은 것은 구분돼야 한다.
  assert.match(withoutGoal?.title ?? '', /목표: 설정되지 않음/);

  const withGoal = summarizeSprint({ ...base, goal: '  ArgoCD\n  정리  ' });
  assert.equal(withGoal?.label, '9/9 ~ 9/30 · 8일 남음 · ArgoCD 정리');
  assert.equal(withGoal?.hasGoal, true);
  assert.match(withGoal?.title ?? '', /목표: ArgoCD 정리/);
});

test('좁아지면 덜 중요한 것부터 뺀다', () => {
  const summary = summarizeSprint({
    id: 1, name: 'S1', goal: 'ArgoCD 정리',
    isoStartDate: '2026-09-09T16:31:24+0900',
    isoEndDate: '2026-09-30T13:00:00+0900',
    daysRemaining: 8,
  });

  // 자세한 것부터 짧은 것 순서. 마지막은 아이콘만(빈 문자열)이다.
  assert.deepEqual(summary?.labels, [
    '9/9 ~ 9/30 · 8일 남음 · ArgoCD 정리',
    '9/9 ~ 9/30 · 8일 남음',
    '8일 남음',
    '',
  ]);
  assert.equal(summary?.label, summary?.labels[0]);
});

test('목표가 없으면 같은 문구가 두 번 나오지 않는다', () => {
  const summary = summarizeSprint({
    id: 1, name: 'S1', goal: '',
    isoStartDate: '2026-09-09T16:31:24+0900',
    isoEndDate: '2026-09-30T13:00:00+0900',
    daysRemaining: 8,
  });
  assert.deepEqual(summary?.labels, ['9/9 ~ 9/30 · 8일 남음', '8일 남음', '']);
});

test('보드 UI 는 Jira 필터 줄이 아니라 우리 줄에 붙는다', async () => {
  const row = await readFile('src/sites/jira/boardToolRow.ts', 'utf8');
  const info = await readFile('src/sites/jira/features/boardSprintInfo/runtime.ts', 'utf8');
  const picker = await readFile('src/sites/jira/features/pastSprintView/runtime.ts', 'utf8');

  // 필터 줄에 끼우면 화면이 좁을 때 밀려서 아예 안 보이는 수준까지 줄어든다.
  for (const source of [info, picker]) {
    assert.doesNotMatch(source, /BOARD_FILTER_CONTAINER/);
    assert.match(source, /ensureBoardToolSlot\(/);
    assert.match(source, /releaseBoardToolSlot\(/);
  }
  // 컨트롤 바 바로 뒤에 새 줄을 만든다.
  assert.match(row, /bar\.insertAdjacentElement\('afterend', row\)/);
  // 새 보드(2026-11)엔 컨트롤 바가 없다. 머리 영역 맨 끝에 한 줄을 다 차지하게 넣는다 —
  // 필터와 같은 줄에 남으면 밀려서 안 보인다.
  assert.match(row, /header\.append\(row\)/);
  assert.match(row, /row\.style\.flexBasis = '100%'/);
  assert.match(row, /style\.flexWrap === 'wrap'/);
  // DOM 순서는 reconcile 순서에 달려 있어 들쭉날쭉하다. order 로 고정한다.
  assert.match(row, /slot\.style\.order = String\(order\)/);
  // 우리가 만든 것을 남기지 않는다.
  assert.match(row, /if \(row\.children\.length === 0\) row\.remove\(\)/);
});

test('칩은 잘리지 않고 줄어들 수 있어야 한다', async () => {
  const source = await readFile(
    'src/sites/jira/features/boardSprintInfo/runtime.ts',
    'utf8',
  );

  // min-width 를 풀지 않으면 flex 항목이 내용 폭으로 버티다가 바깥에서 잘린다.
  assert.match(source, /nextHost\.style\.minWidth = '0';/);
  // 창 크기가 바뀌면 다시 고른다.
  assert.match(source, /new ResizeObserver/);

  // 말줄임 규칙은 디자인 시스템이 쥐고 있다. 기능은 그 클래스를 쓰기만 한다.
  assert.match(source, /class="inno-chip__text"/);
  const parts = await readFile('src/platform/design/parts.ts', 'utf8');
  assert.match(parts, /\.inno-chip__text\{min-width:0;overflow:hidden;text-overflow:ellipsis/);
});

test('날짜를 읽지 못하면 아무것도 보여주지 않는다', () => {
  // 절반만 맞는 기간을 띄우는 것보다 낫다.
  assert.equal(
    summarizeSprint({
      id: 1, name: 'x', goal: '', daysRemaining: 3,
      isoStartDate: '깨진 값', isoEndDate: '2026-09-30T13:00:00+0900',
    }),
    null,
  );
});

test('활성 스프린트 정보는 페이지 상태를 먼저 읽고, API 는 칩을 누를 때만 부른다', async () => {
  const bridge = await readFile('src/sites/jira/sprintState/mainBridge.ts', 'utf8');
  const relay = await readFile('src/sites/jira/sprintState/relay.ts', 'utf8');
  const runtime = await readFile('src/sites/jira/features/boardSprintInfo/runtime.ts', 'utf8');

  // 브리지는 페이지가 들고 있는 것만 읽는다.
  assert.match(bridge, /SPA_STATE/);
  for (const source of [bridge, relay, runtime]) {
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|axios/);
  }

  // API 는 load() 안에서만, load() 는 칩 클릭에서만 부른다(2026-11-03 사용자 결정: 칩을 눌렀을 때만).
  const loadBody = runtime.slice(runtime.indexOf('async function load()'), runtime.indexOf('function createHost('));
  assert.match(loadBody, /await fetchActiveSprint\(id\)/);
  assert.match(loadBody, /await fetchSprintRemainingDays\(id, sprint\.id\)/);
  const outsideLoad = runtime.replace(loadBody, '');
  assert.doesNotMatch(outsideLoad, /fetchActiveSprint\(|fetchSprintRemainingDays\(/);
  assert.equal(runtime.split('void load()').length - 1, 1, 'load() 를 부르는 곳은 한 곳');
  assert.match(runtime, /button\.addEventListener\('click', \(\) => void load\(\)\)/);

  // 네트워크를 쓰는 기능으로 표시돼 Popup 에 배지가 뜬다
  assert.equal(findFeatureDescriptor('jira', 'boardSprintInfo').usesNetwork, true);
});

test('활성 스프린트 칩은 상태마다 문구와 hover 를 바꾼다', () => {
  const idle = describeSprintChip({ kind: 'idle' });
  assert.deepEqual(idle.labels, ['스프린트 정보', '']);
  assert.equal(idle.busy, false);
  assert.match(idle.title, /누르면/);

  assert.equal(describeSprintChip({ kind: 'loading' }).busy, true);

  const summary = summarizeSprint({
    id: 1, name: 'S1', goal: '', daysRemaining: 3,
    isoStartDate: '2026-10-25T15:00:40.828Z', isoEndDate: '2026-11-08T15:00:00.000Z',
  });
  assert.ok(summary);
  const shown = describeSprintChip({ kind: 'shown', summary });
  assert.deepEqual(shown.labels, summary.labels);
  assert.ok(shown.title.startsWith(summary.title));

  assert.deepEqual(describeSprintChip({ kind: 'empty' }).labels, ['활성 스프린트 없음', '']);
  const error = describeSprintChip({ kind: 'error', message: '이 보드를 볼 권한이 없습니다.' });
  assert.deepEqual(error.labels, ['다시 시도', '']);
  assert.match(error.title, /권한이 없습니다/);
});

test('활성 스프린트 API 는 상대 경로 GET 으로 읽고 남은 일수는 Jira 가 센 값을 쓴다', async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  let responses: unknown[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(responses.shift()), { status: 200 });
  }) as typeof fetch;
  try {
    // 실측(2026-11-03) 응답 모양: values[].id · state · name · startDate · endDate · goal
    responses = [{ isLast: true, values: [
      { id: 2250, state: 'active', name: 'S6', startDate: '2026-10-25T15:00:40.828Z', endDate: '2026-11-08T15:00:00.000Z', goal: '시연' },
    ] }];
    const sprint = await fetchActiveSprint('2064');
    assert.equal(sprint?.id, 2250);
    assert.equal(sprint?.endDate, '2026-11-08T15:00:00.000Z');
    assert.equal(calls[0].url, '/rest/agile/1.0/board/2064/sprint?state=active&maxResults=10');
    assert.equal(calls[0].init?.method, 'GET');
    assert.equal(calls[0].init?.credentials, 'include');

    responses = [{ isLast: true, values: [] }];
    assert.equal(await fetchActiveSprint('2064'), null);

    responses = [{ days: 3 }, { days: 0 }, { days: -1 }, { days: '3' }, {}];
    assert.equal(await fetchSprintRemainingDays('2064', 2250), 3);
    assert.equal(calls[2].url, '/rest/greenhopper/1.0/gadgets/sprints/remainingdays?rapidViewId=2064&sprintId=2250');
    assert.equal(calls[2].init?.method, 'GET');
    assert.equal(await fetchSprintRemainingDays('2064', 2250), 0);
    // 모양이 다르면 지어내지 않는다
    assert.equal(await fetchSprintRemainingDays('2064', 2250), null);
    assert.equal(await fetchSprintRemainingDays('2064', 2250), null);
    assert.equal(await fetchSprintRemainingDays('2064', 2250), null);
  } finally {
    globalThis.fetch = original;
  }
});

test('설명 편집 버튼은 아래쪽 취소·저장을 대신 누른다', async () => {
  const source = await readFile(
    'src/sites/jira/features/descriptionEditActions/runtime.ts',
    'utf8',
  );

  // 새 동작을 만들지 않는다. 확인 대화상자 여부까지 Jira 가 정하던 대로 둔다.
  assert.match(source, /target\.click\(\);/);
  assert.match(source, /forwardClick\(DESCRIPTION_EDITOR_CANCEL_BUTTON, '취소'\)/);
  assert.match(source, /forwardClick\(DESCRIPTION_EDITOR_SAVE_BUTTON, '저장'\)/);
  // 편집 중이 아니면 붙이지 않는다.
  assert.match(source, /if \(!cancel \|\| !anchor\)/);
});

test('설명 편집 버튼은 댓글 편집기의 버튼을 누르지 않는다', async () => {
  const source = await readFile(
    'src/sites/jira/features/descriptionEditActions/runtime.ts',
    'utf8',
  );

  // `comment-cancel-button` · `comment-save-button` 은 이름과 달리 설명 편집기의 것이다.
  // 진짜 댓글 편집기에도 같은 testid 가 있어서, 문서 전체에서 찾으면 남의 댓글을 등록시킨다.
  assert.match(source, /container\?\.querySelector<HTMLButtonElement>\(selector\)/);
  assert.doesNotMatch(source, /document\.querySelector<HTMLButtonElement>\(DESCRIPTION_EDITOR_(?:CANCEL|SAVE)_BUTTON\)/);
});

test('저장 버튼은 취소와 다르게 그린다', async () => {
  const source = await readFile(
    'src/sites/jira/features/descriptionEditActions/runtime.ts',
    'utf8',
  );

  // 저장은 되돌릴 수 없다. 두 버튼이 같은 모양이면 위쪽에서 잘못 누를 위험이 커진다.
  // 채운 버튼은 디자인 시스템이 그 용도로만 두는 변형이고, 취소는 기본 버튼이다.
  assert.ok(
    source.includes('class="inno-btn inno-btn--filled" data-action="save"'),
    '저장은 채운 버튼이어야 한다',
  );
  assert.ok(
    source.includes('class="inno-btn" data-action="cancel"'),
    '취소는 기본 버튼이어야 한다',
  );
  const parts = await readFile('src/platform/design/parts.ts', 'utf8');
  assert.match(parts, /\.inno-btn--filled\{background:var\(--inno-primary\)/);
  // 순서는 아래쪽 버튼 줄과 같이 저장 다음 취소다.
  assert.ok(
    source.indexOf('data-action="save"') < source.indexOf('data-action="cancel"'),
    '저장이 취소보다 앞에 와야 한다',
  );
});

test('ADF 를 Markdown 으로 옮긴다', () => {
  const { markdown } = adfToMarkdown({
    type: 'doc',
    version: 1,
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '제목' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: '굵게', marks: [{ type: 'strong' }] },
          { type: 'text', text: ' 와 ' },
          { type: 'text', text: '링크', marks: [{ type: 'link', attrs: { href: 'https://e.com' } }] },
          { type: 'text', text: ' 와 ' },
          { type: 'text', text: 'a*b', marks: [{ type: 'code' }] },
        ],
      },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'B' }] }] },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '1' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '2' }] }] },
            ],
          },
        ],
      },
      { type: 'codeBlock', attrs: { language: 'yaml' }, content: [{ type: 'text', text: 'a: 1' }] },
    ],
  });

  assert.match(markdown, /^## 제목$/m);
  assert.match(markdown, /\*\*굵게\*\* 와 \[링크\]\(https:\/\/e\.com\) 와 `a\*b`/);
  assert.match(markdown, /^\| A \| B \|$/m);
  assert.match(markdown, /^\| --- \| --- \|$/m);
  assert.match(markdown, /^```yaml$/m);
});

test('매크로는 옮기지 않고 원본 코드블럭만 남긴다', () => {
  // Mermaid 매크로는 원본 코드블럭이 바로 옆에 남아 있다. 둘 다 옮기면 같은 내용이 두 번 나온다.
  const { markdown, warnings } = adfToMarkdown({
    type: 'doc',
    version: 1,
    content: [
      { type: 'extension', attrs: { extensionKey: 'mermaid' } },
      {
        type: 'expand',
        attrs: { title: 'Mermaid 원본' },
        content: [{ type: 'codeBlock', content: [{ type: 'text', text: 'flowchart TD' }] }],
      },
    ],
  });

  assert.doesNotMatch(markdown, /extension/);
  assert.match(markdown, /flowchart TD/);
  // expand 껍데기는 벗기고 제목만 굵은 줄로 남긴다.
  assert.match(markdown, /\*\*Mermaid 원본\*\*/);
  assert.ok(warnings.some((w) => w.includes('매크로')));
});

test('Markdown 에 대응물이 없는 노드는 글자만 남긴다', () => {
  const { markdown } = adfToMarkdown({
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'status', attrs: { text: '진행중' } },
          { type: 'text', text: ' ' },
          { type: 'mention', attrs: { text: '@정재원' } },
        ],
      },
      { type: 'panel', attrs: { panelType: 'info' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: '안내' }] }] },
      { type: 'taskList', content: [
        { type: 'taskItem', attrs: { state: 'DONE' }, content: [{ type: 'text', text: '끝' }] },
        { type: 'taskItem', attrs: { state: 'TODO' }, content: [{ type: 'text', text: '아직' }] },
      ] },
    ],
  });

  assert.match(markdown, /진행중 @정재원/);
  assert.match(markdown, /^안내$/m);
  assert.match(markdown, /^- \[x\] 끝$/m);
  assert.match(markdown, /^- \[ \] 아직$/m);
});

test('편집 중에는 ADF 를 읽고 읽기 중에는 렌더러를 옮긴다', async () => {
  const source = await readFile(
    'src/sites/jira/features/descriptionMarkdownCopy/runtime.ts',
    'utf8',
  );

  // 편집기 DOM 을 긁으면 코드블럭이 CodeMirror 라 깨지고 긴 블록은 잘린다.
  assert.match(source, /readProseMirrorDocument\(editor\)/);
  // 두 경로 모두 첨부 이미지 해석기를 함께 넘긴다
  assert.match(source, /adfToMarkdown\(doc, \{/);
  assert.match(source, /rendererToMarkdownWithImages\(body\)/);
  const shared = await readFile('src/sites/jira/rendererMarkdown.ts', 'utf8');
  assert.match(shared, /convertRendererToMarkdown\(body, \{/);
  // 읽기가 먼저다. 렌더러가 있으면 그쪽을 쓴다.
  assert.ok(
    source.indexOf('rendererToMarkdownWithImages(body)') < source.indexOf('readProseMirrorDocument(editor)'),
  );
});

test('Jira 설명 Markdown 복사는 설명 필드 안에서만 본문을 찾는다', async () => {
  const source = await readFile(
    'src/sites/jira/features/descriptionMarkdownCopy/runtime.ts',
    'utf8',
  );

  // 댓글도 같은 `.ak-renderer-document` 를 쓴다. 문서 전체에서 찾으면 댓글 본문을 복사한다.
  assert.match(source, /field\?\.querySelector<HTMLElement>\(DESCRIPTION_RENDERER\)/);
  assert.doesNotMatch(source, /document\.querySelector<HTMLElement>\(DESCRIPTION_RENDERER\)/);
  // 클릭 시점에 본문을 다시 찾아야 한다. 그 사이 다른 업무로 바뀌었을 수 있다.
  const handler = source.slice(source.indexOf("button.addEventListener('click'"));
  assert.match(handler, /findDescriptionBody\(context\.document\)/);
});

test('ADF 렌더러 변환기는 Confluence 와 Jira 가 공유한다', async () => {
  const confluence = await readFile(
    'src/sites/confluence/features/pageMarkdownCopy/runtime.ts',
    'utf8',
  );
  // Jira 는 설명·댓글이 공용 모듈 하나로 부른다
  const jira = await readFile('src/sites/jira/rendererMarkdown.ts', 'utf8');
  for (const source of [confluence, jira]) {
    assert.match(source, /convertRendererToMarkdown/);
    assert.match(source, /platform\/editor\/renderer-to-markdown/);
  }
  for (const feature of ['descriptionMarkdownCopy', 'commentMarkdownCopy']) {
    const source = await readFile(`src/sites/jira/features/${feature}/runtime.ts`, 'utf8');
    assert.match(source, /from '\.\.\/\.\.\/rendererMarkdown'/, feature);
  }
});

test('Jira 는 Mermaid 단계를 붙이지 않는다', async () => {
  const jiraSource = await readFile(
    'src/sites/jira/features/editorMarkdownToAdf/runtime.ts',
    'utf8',
  );
  const confluenceSource = await readFile(
    'src/sites/confluence/features/editorMarkdownToAdf/runtime.ts',
    'utf8',
  );

  // Jira 에는 Mermaid 앱이 없다. 같은 노드를 넣어도 그릴 주체가 없다.
  assert.doesNotMatch(jiraSource, /extraPhase/);
  assert.match(confluenceSource, /extraPhase: \{\s*name: 'Mermaid',\s*run: \(editor, onProgress, onStatus\) => runMermaidPhase\(/);
});

test('Jira 버튼은 툴바 오른쪽 끝에 붙는다', async () => {
  const jiraSource = await readFile(
    'src/sites/jira/features/editorMarkdownToAdf/runtime.ts',
    'utf8',
  );
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );

  assert.match(jiraSource, /toolbarAlign: 'end'/);
  // 툴바가 flex 라 auto 마진이 남은 공간을 먹고 버튼을 오른쪽으로 민다.
  assert.match(runtimeSource, /site\.toolbarAlign === 'end' \? 'auto' : '4px'/);
});

test('Jira 는 설명 편집기 컨테이너 안에서만 툴바를 찾는다', async () => {
  const jiraSource = await readFile(
    'src/sites/jira/features/editorMarkdownToAdf/runtime.ts',
    'utf8',
  );

  // 문서 전체에서 찾으면 동시에 열린 댓글 편집기의 툴바를 잡는다.
  assert.match(jiraSource, /container\.querySelector<HTMLElement>\(EDITOR_PRIMARY_TOOLBAR\)/);
  assert.doesNotMatch(jiraSource, /document\.querySelector<HTMLElement>\(EDITOR_PRIMARY_TOOLBAR\)/);
});

test('코드블럭 교체 판정도 노드 재사용에 기대지 않는다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );
  const fn = runtimeSource.slice(
    runtimeSource.indexOf('async function replaceCodeBlockWithAdf'),
    runtimeSource.indexOf('export async function runCodeBlockPhase'),
  );

  // 변환 결과물에 코드블럭이 들어 있으면 ProseMirror 가 원본 엘리먼트를 그쪽으로 재사용해
  // isConnected 가 영영 true 다. 내용이 달라졌는지로 판정해야 한다.
  assert.match(fn, /countEditorNodes\(editor\) !== beforeNodeCount/);
  assert.match(fn, /readEditorCodeBlockText\(codeBlock\) !== beforeSource/);
  // isConnected 단독 판정이 남아 있으면 안 된다.
  assert.doesNotMatch(fn, /\(\) => !codeBlock\.isConnected,/);
  // 원문은 선택 전에 읽어야 한다. 선택 직후에는 CodeMirror 가 다시 그려 빈 문자열이 읽힌다.
  assert.ok(
    fn.indexOf('readEditorCodeBlockText(codeBlock)') < fn.indexOf('await selectEditorNode('),
    '원문 읽기가 selectEditorNode 보다 앞서야 한다',
  );
});

test('되돌리기 판정은 innerHTML 완전 일치에만 기대지 않는다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );
  const fn = runtimeSource.slice(
    runtimeSource.indexOf('export async function rollbackEditorChange'),
    runtimeSource.indexOf('export function wrapsOnlyNode'),
  );

  // CodeMirror 가 자동 생성하는 클래스명이 다시 렌더될 때마다 바뀌어 문자열이 영영 달라진다.
  assert.match(fn, /editor\.textContent \?\? ''\) === before\.text/);
});

test('Mermaid 새로고침 안내는 서버 초안을 기다리지 못했을 때만 붙인다', async () => {
  const phase = await readFile('src/sites/confluence/features/editorMarkdownToAdf/mermaid-phase.ts', 'utf8');
  const runtime = await readFile('src/platform/editor/markdown-to-adf-runtime.ts', 'utf8');

  // 매크로는 넣는 순간 서버 초안을 순번으로 읽는다. 초안이 따라잡았으면 오류가 나지 않으니 안내도 없다.
  // docs/plans/confluence-mermaid-wait-for-draft/context.md
  assert.match(phase, /const notices = outcome === 'ready' \? \[\] : \[MERMAID_REFRESH_NOTICE\]/);
  assert.match(runtime, /notices\.push\(\.\.\.\(extra\.notices \?\? \[\]\)\)/);
});

test('Mermaid 교체 판정은 노드 재사용에 기대지 않는다', async () => {
  const runtimeSource = await readFile(
    'src/sites/confluence/features/editorMarkdownToAdf/mermaid-phase.ts',
    'utf8',
  );
  const fn = runtimeSource.slice(
    runtimeSource.indexOf('async function replaceMermaidCodeBlock'),
    runtimeSource.indexOf('export async function runMermaidPhase'),
  );

  // ProseMirror가 DOM 노드를 재사용해 교체 후에도 isConnected가 true로 남을 수 있다.
  // 접힌 원본으로 들어간 경우도 성공으로 본다.
  assert.match(fn, /!codeBlock\.isConnected \|\| isCollapsedMermaidSource\(codeBlock\)/);
  // isConnected 단독 판정이 남아 있으면 안 된다.
  assert.doesNotMatch(fn, /!codeBlock\.isConnected\s*\n\s*&&/);
});

test('실패와 진단 결과는 다음 클릭까지 남는다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );
  // 2.2초 만에 사라지면 사용자가 원인 문구를 읽지 못한다.
  assert.match(runtimeSource, /const keepUntilNextClick/);
  const handler = runtimeSource.slice(runtimeSource.indexOf("markdownButton.addEventListener('click'"));
  const failure = handler.slice(handler.indexOf('} catch (error) {'));
  assert.match(failure, /keepUntilNextClick\(\);/);
  // 실패 경로가 resetLater 로 흘러가면 안 된다.
  assert.ok(
    failure.indexOf('keepUntilNextClick();') < failure.indexOf('resetLater();'),
    '실패 경로는 resetLater 앞에서 종료해야 한다',
  );
});

test('문단 Markdown 변환은 Confluence 파서에 맡긴다', async () => {
  const runtimeSource = await readFile(
    'src/platform/editor/markdown-to-adf-runtime.ts',
    'utf8',
  );

  // 평문만 실어야 Confluence Markdown 파서가 돈다. text/html 이 있으면 그쪽이 우선한다.
  assert.match(runtimeSource, /pastePlainTextAndWaitForChange/);
  const helper = runtimeSource.slice(
    runtimeSource.indexOf('async function pastePlainTextAndWaitForChange'),
    runtimeSource.indexOf('async function pasteAndWaitForChange'),
  );
  assert.match(helper, /setData\('text\/plain'/);
  assert.doesNotMatch(helper, /setData\('text\/html'/);

  // 붙여넣기로 넣는 편집기에서는 문단 단계가 우리 변환기를 쓰지 않는다. 편집기 파서가 실제 규칙이다.
  // 우리 변환기는 붙여넣기를 받아 주지 않는 편집기(Jira 댓글)의 트랜잭션 분기에서만 쓴다.
  const phase = runtimeSource.slice(
    runtimeSource.indexOf('async function runParagraphMarkdownPhase'),
    runtimeSource.indexOf('export function describeConversionResult'),
  );
  const transactionBranch = phase.slice(
    phase.indexOf("if (insertMode === 'transaction') {"),
    phase.indexOf('} else {'),
  );
  const outsideTransaction = phase.replace(transactionBranch, '');
  assert.match(transactionBranch, /loadCodeBlockConverter/);
  assert.doesNotMatch(outsideTransaction, /loadCodeBlockConverter|convertMarkdown/);
  // 기본은 붙여넣기다
  assert.match(phase, /insertMode: EditorInsertMode = 'paste'/);
});

test('Mermaid 후보 사전 판정은 DOM 원문으로 확실히 아닌 코드블럭만 제외한다', () => {
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock(['flowchart TD', '  A --> B'])), true);
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock(['%% 주석', 'sequenceDiagram'])), true);
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock(['curl -X GET https://example.com'])), false);
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock(['{', '  "a": 1', '}'])), false);
});

test('Mermaid 후보 사전 판정은 DOM 원문을 읽을 수 없으면 후보로 남긴다', () => {
  // 렌더되지 않은 코드블럭을 잘못 제외하면 변환 대상이 사라진다.
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock(null)), true);
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock([])), true);
  assert.equal(mayBeMermaidCodeBlock(createFakeCodeBlock(['   ', ''])), true);
});

test('codeBlock 원문 읽기는 순차로 실행되고 개별 실패를 건너뛴다', async () => {
  const editor = {} as HTMLElement;
  const entries = [0, 1, 2, 3].map((index) => ({ codeBlock: createFakeCodeBlock(['x']), index }));
  const callOrder: number[] = [];
  let inFlight = 0;
  let maxInFlight = 0;

  const result = await readCodeBlockSources(editor, entries, async (_editor, codeBlock) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    const index = entries.findIndex((entry) => entry.codeBlock === codeBlock);
    callOrder.push(index);
    await new Promise((resolve) => setTimeout(resolve, 1));
    inFlight -= 1;
    if (index === 1 || index === 3) throw new Error(`원문을 읽지 못했습니다. index=${index}`);
    return `source-${index}`;
  });

  assert.equal(maxInFlight, 1, '동시 요청이 발생하지 않는다');
  assert.deepEqual(callOrder, [0, 1, 2, 3], '입력 순서대로 읽는다');
  assert.deepEqual(result.sources.map((entry) => entry.index), [0, 2]);
  assert.deepEqual(result.sources.map((entry) => entry.source), ['source-0', 'source-2']);
  assert.deepEqual(result.failures.map((entry) => entry.index), [1, 3]);
  assert.ok(result.failures[0].message.includes('원문을 읽지 못했습니다'));
});

test('codeBlock 원문 읽기는 Error가 아닌 예외도 실패로 수집한다', async () => {
  const entries = [{ codeBlock: createFakeCodeBlock(['x']), index: 0 }];
  const result = await readCodeBlockSources({} as HTMLElement, entries, async () => {
    throw 'not an error';
  });

  assert.equal(result.sources.length, 0);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].message, 'codeBlock 원문을 읽지 못했습니다.');
});

test('변환 실패 원인 요약은 각 실패 분기를 서로 다른 문구로 구분한다', () => {
  const cases: Array<[string, string | null]> = [
    ['문서 다른 위치에 Mermaid 컴포넌트 2개가 있습니다. 기존 컴포넌트를 정리한 뒤 다시 실행하세요.', '기존 컴포넌트 정리 필요'],
    ['Confluence 편집기 상태 브리지가 응답하지 않았습니다.', '편집기 응답 없음'],
    ['Mermaid 코드블럭을 원래 위치의 컴포넌트로 교체하지 못했습니다.', '교체 확인 실패'],
    ['Mermaid 변환 결과가 올바르지 않고 자동 되돌리기도 실패했습니다. Confluence 실행 취소를 한 번 눌러주세요.', '되돌리기 실패'],
    ['Confluence codeBlock 전체 원문을 읽지 못했습니다.', '원문 읽기 실패'],
    ['Confluence ProseMirror codeBlock 원문을 찾을 수 없습니다.', '원문 읽기 실패'],
    ['Confluence ProseMirror codeBlock 선택이 적용되지 않았습니다.', '블록 선택 실패'],
    ['Confluence 편집 본문을 찾을 수 없습니다.', '편집기 미발견'],
    ['Confluence ProseMirror 편집기 상태를 찾을 수 없습니다.', '편집기 미발견'],
    ['Confluence codeBlock 식별자를 찾을 수 없습니다.', '블록 식별 실패'],
    ['Confluence ProseMirror codeBlock 위치를 찾을 수 없습니다.', '블록 식별 실패'],
    ['알 수 없는 오류', null],
  ];

  for (const [message, expected] of cases) {
    assert.equal(summarizeConversionFailure(message), expected, message);
  }
});

test('GitHub Enterprise route는 저장소 PR 목록과 PR 상세만 지원한다', () => {
  assert.deepEqual(
    parseGithubEnterpriseRoute('https://github.nhnent.com/inje/some-repo/pulls'),
    { kind: 'list', owner: 'inje', repo: 'some-repo' },
  );
  assert.deepEqual(
    parseGithubEnterpriseRoute('https://github.nhnent.com/inje/some-repo/pull/292'),
    { kind: 'detail', owner: 'inje', repo: 'some-repo', pullNumber: '292' },
  );
  // 상세 하위 탭(files, commits)도 같은 PR로 취급한다.
  assert.equal(
    parseGithubEnterpriseRoute('https://github.nhnent.com/inje/some-repo/pull/292/files')?.kind,
    'detail',
  );

  // 전역 대시보드는 DOM 구조가 같아도 적용 범위 밖이다.
  assert.equal(parseGithubEnterpriseRoute('https://github.nhnent.com/pulls'), null);
  assert.equal(parseGithubEnterpriseRoute('https://github.nhnent.com/inje/some-repo'), null);
  assert.equal(parseGithubEnterpriseRoute('https://github.nhnent.com/inje/some-repo/issues'), null);
  assert.equal(parseGithubEnterpriseRoute('https://github.com/inje/some-repo/pulls'), null);
});

test('GitHub Enterprise PR URL은 쿼리와 fragment를 제거해 정규화한다', () => {
  assert.equal(
    buildPullRequestUrl('/inje/some-repo/pull/292'),
    'https://github.nhnent.com/inje/some-repo/pull/292',
  );
  assert.equal(
    buildPullRequestUrl('/inje/some-repo/pull/292/files?diff=split#r12345'),
    'https://github.nhnent.com/inje/some-repo/pull/292',
  );
  assert.equal(buildPullRequestUrl('/inje/some-repo/issues/292'), null);
  assert.equal(buildPullRequestUrl('https://github.com/inje/some-repo/pull/292'), null);
  assert.equal(buildPullRequestUrl(null), null);
});

test('GitHub Enterprise PR 제목은 Markdown 링크로 복사한다', () => {
  const content = buildPullRequestClipboardContent(
    'https://github.nhnent.com/inje/some-repo/pull/292',
    '  기능   추가 ',
  );
  assert.equal(content?.markdown, '[기능 추가](https://github.nhnent.com/inje/some-repo/pull/292)');
  assert.equal(content?.pullRequestUrl, 'https://github.nhnent.com/inje/some-repo/pull/292');

  assert.equal(buildPullRequestClipboardContent('https://github.nhnent.com/a/b/pull/1', null), null);
  assert.equal(buildPullRequestClipboardContent('https://github.nhnent.com/a/b/pull/1', '   '), null);
});

test('GitHub Enterprise PR 제목의 Markdown 구조 문자를 이스케이프한다', () => {
  // GitHub PR 제목에는 [CloudStation] 같은 대괄호 접두사가 흔하다.
  assert.equal(
    buildPullRequestClipboardContent('https://github.nhnent.com/a/b/pull/1', '[CloudStation] 관리 기능')?.markdown,
    '[\\[CloudStation\\] 관리 기능](https://github.nhnent.com/a/b/pull/1)',
  );
  assert.equal(
    buildPullRequestClipboardContent('https://github.nhnent.com/a/b/pull/1', 'back\\slash')?.markdown,
    '[back\\\\slash](https://github.nhnent.com/a/b/pull/1)',
  );
});

test('아마란스 근태 시각 표기에서 확정 시각만 읽는다', () => {
  assert.deepEqual(parseAttendanceTimeText('08:58'), { hours: 8, minutes: 58 });
  assert.deepEqual(parseAttendanceTimeText(' 9:05 '), { hours: 9, minutes: 5 });
  // 지난 날짜 행은 09:56(09:56) 형태로 표시된다. 앞쪽 확정 시각을 사용한다.
  assert.deepEqual(parseAttendanceTimeText('09:56(09:56)'), { hours: 9, minutes: 56 });
  assert.deepEqual(parseAttendanceTimeText('18:00(18:58)'), { hours: 18, minutes: 0 });
  assert.deepEqual(parseAttendanceTimeText('23:59'), { hours: 23, minutes: 59 });

  assert.equal(parseAttendanceTimeText('미등록'), null);
  assert.equal(parseAttendanceTimeText(''), null);
  assert.equal(parseAttendanceTimeText(null), null);
  assert.equal(parseAttendanceTimeText(undefined), null);
  assert.equal(parseAttendanceTimeText('24:00'), null, '24시는 유효한 시각이 아니다');
  assert.equal(parseAttendanceTimeText('08:60'), null, '60분은 유효한 시각이 아니다');
});

interface FakeRow {
  badge: string | null;
  entries: Array<{ label: string; value: string }>;
}

/**
 * 근무시간 위젯을 흉내낸다.
 * readTodayCheckinTime()이 실제로 호출하는 조회만 구현한다.
 */
function createFakeWorkTimeDocument(rows: FakeRow[]): Document {
  const dateElements = rows.map((row) => {
    const entries = row.entries.map(({ label, value }) => ({
      querySelector(selector: string) {
        if (selector === 'dt') return { textContent: label };
        if (selector === 'dd') return { textContent: value };
        return null;
      },
    }));

    const rowElement = {
      querySelectorAll(selector: string) {
        return selector === '.myWork-time dl' ? entries : [];
      },
    };

    return {
      parentElement: rowElement,
      querySelector(selector: string) {
        return selector === '.badge' && row.badge !== null ? { textContent: row.badge } : null;
      },
    };
  });

  const widget = {
    querySelectorAll(selector: string) {
      return selector === '.myWork-date' ? dateElements : [];
    },
  };

  return {
    querySelector(selector: string) {
      return selector === '.myWorkTime' ? widget : null;
    },
  } as unknown as Document;
}

test('아마란스 출근 시각은 오늘 배지가 붙은 행에서만 읽는다', () => {
  // 실측 구조: 오늘 행이 먼저, 지난 날짜 행이 뒤따른다.
  const document = createFakeWorkTimeDocument([
    { badge: '오늘', entries: [{ label: '출근', value: '08:58' }, { label: '퇴근', value: '미등록' }] },
    { badge: null, entries: [{ label: '출근', value: '09:56(09:56)' }, { label: '퇴근', value: '18:00(18:58)' }] },
  ]);
  assert.deepEqual(readTodayCheckinTime(document), { hours: 8, minutes: 58 });
});

test('아마란스 출근 시각은 오늘 행이 없으면 지난 날짜로 대체하지 않는다', () => {
  // 배지 없는 행만 있을 때 첫 행을 쓰면 어제 시각을 오늘로 복사하게 된다.
  const document = createFakeWorkTimeDocument([
    { badge: null, entries: [{ label: '출근', value: '09:56(09:56)' }] },
  ]);
  assert.equal(readTodayCheckinTime(document), null);
});

test('아마란스 출근 시각은 아직 출근 전이면 없음으로 판정한다', () => {
  const document = createFakeWorkTimeDocument([
    { badge: '오늘', entries: [{ label: '출근', value: '미등록' }, { label: '퇴근', value: '미등록' }] },
  ]);
  assert.equal(readTodayCheckinTime(document), null);
});

test('아마란스 출근 시각은 퇴근 값을 출근으로 잘못 읽지 않는다', () => {
  const document = createFakeWorkTimeDocument([
    { badge: '오늘', entries: [{ label: '퇴근', value: '18:00' }] },
  ]);
  assert.equal(readTodayCheckinTime(document), null);
});

test('아마란스 출근 시각은 위젯이 없으면 만들어내지 않는다', () => {
  const emptyDocument = {
    querySelector: () => null,
    querySelectorAll: () => [],
  } as unknown as Document;
  assert.equal(readTodayCheckinTime(emptyDocument), null);
});

interface FakeStorageLog {
  gets: number;
  sets: number;
}

/** chrome.storage.sync의 최소 동작만 흉내낸다. */
function installFakeChromeStorage(initial: unknown): FakeStorageLog {
  const log: FakeStorageLog = { gets: 0, sets: 0 };
  let store: Record<string, unknown> = initial === undefined
    ? {}
    : { extensionSettings: initial };

  (globalThis as unknown as { chrome: unknown }).chrome = {
    storage: {
      sync: {
        async get(key: string) {
          log.gets += 1;
          return key in store ? { [key]: store[key] } : {};
        },
        async set(items: Record<string, unknown>) {
          log.sets += 1;
          store = { ...store, ...items };
        },
      },
    },
  };

  return log;
}

test('설정 읽기는 저장소에 쓰지 않는다', async () => {
  // 저장된 값에 제거된 기능이 남아 있어 정규화 결과와 다른 상황.
  // 여기서 쓰기가 발생하면 storage.onChanged -> reconcile -> 다시 쓰기 순환이 생겨
  // MAX_WRITE_OPERATIONS_PER_HOUR 할당량을 소진한다.
  const log = installFakeChromeStorage({
    schemaVersion: 1,
    sites: {
      jira: {
        enabled: true,
        features: {
          issueLinkCopy: { enabled: false, options: {} },
          boardInspector: { enabled: true, options: {} },
        },
      },
    },
  });

  const first = await getSettings();
  const second = await getSettings();
  const third = await getSettings();

  assert.equal(log.sets, 0, '읽기만으로는 저장하지 않는다');
  assert.equal(log.gets, 3);
  assert.equal(first.sites.jira.features.issueLinkCopy?.enabled, false, '저장된 값을 반영한다');
  assert.equal('boardInspector' in second.sites.jira.features, false, '제거된 기능은 무시한다');
  assert.deepEqual(third, first, '정규화 결과는 결정적이다');
});

test('설정 읽기는 저장된 값이 없어도 기본값을 돌려준다', async () => {
  const log = installFakeChromeStorage(undefined);
  const settings = await getSettings();

  assert.equal(log.sets, 0);
  assert.deepEqual(settings, createDefaultSettings());
});

test('설정 저장은 명시적으로 요청할 때만 쓴다', async () => {
  const log = installFakeChromeStorage(undefined);
  await saveSettings(createDefaultSettings());

  assert.equal(log.sets, 1);
});

test('GitLab MR 개요 route는 중첩 namespace 깊이를 제한하지 않는다', () => {
  // 실측 대상은 3단이다. 중첩 그룹 때문에 깊이가 가변이므로 세그먼트 수를 고정하면 안 된다.
  assert.deepEqual(
    parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/sub/repo/-/merge_requests/1'),
    { namespacePath: 'group/sub/repo', mergeRequestIid: '1' },
  );
  assert.deepEqual(
    parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/merge_requests/42'),
    { namespacePath: 'group/repo', mergeRequestIid: '42' },
  );
  assert.deepEqual(
    parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/a/b/c/d/-/merge_requests/7'),
    { namespacePath: 'a/b/c/d', mergeRequestIid: '7' },
  );
  // 끝 슬래시 허용
  assert.equal(
    parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/merge_requests/1/')?.mergeRequestIid,
    '1',
  );
});

test('GitLab MR 개요 route는 개요 탭 외의 화면을 제외한다', () => {
  const base = 'https://rnd-app.innogrid.com/group/repo/-/merge_requests/1';
  for (const tab of ['/commits', '/diffs', '/pipelines', '/reports']) {
    assert.equal(parseMergeRequestOverviewUrl(base + tab), null, `${tab}는 대상이 아니다`);
  }
  assert.equal(parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/merge_requests'), null);
  assert.equal(parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/issues/1'), null);
  assert.equal(parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/merge_requests/abc'), null);
  // 다른 호스트는 대상이 아니다.
  assert.equal(parseMergeRequestOverviewUrl('https://gitlab.com/group/repo/-/merge_requests/1'), null);
});

test('GitLab 커밋 번호는 40자 전체 SHA만 사용한다', () => {
  const full = 'a'.repeat(40);
  assert.equal(normalizeCommitSha(full), full);
  assert.equal(normalizeCommitSha('  ' + full.toUpperCase() + '  '), full, '대소문자와 공백을 정규화한다');
  assert.equal(normalizeCommitSha('7b2946c5'), null, '화면에 보이는 8자 단축 SHA는 복사 대상이 아니다');
  assert.equal(normalizeCommitSha('a'.repeat(39)), null);
  assert.equal(normalizeCommitSha('a'.repeat(41)), null);
  assert.equal(normalizeCommitSha('g'.repeat(40)), null, '16진수가 아니면 거부한다');
  assert.equal(normalizeCommitSha(''), null);
  assert.equal(normalizeCommitSha(null), null);
  assert.equal(normalizeCommitSha(undefined), null);
});

/**
 * GitLab 개요 탭을 흉내낸다.
 * 커밋 참조 링크는 시스템 노트와 사용자 댓글 양쪽에 같은 클래스로 존재한다.
 */
function createFakeGitlabDocument(options: {
  systemNoteShas: string[];
  commentShas: string[];
}): Document {
  const makeAnchor = (sha: string) => ({
    getAttribute(name: string) {
      return name === 'data-commit' ? sha : null;
    },
  });

  const systemNotes = [{
    querySelectorAll(selector: string) {
      return selector === 'a.gfm.gfm-commit'
        ? options.systemNoteShas.map(makeAnchor)
        : [];
    },
  }];

  return {
    querySelectorAll(selector: string) {
      if (selector === '.system-note') return systemNotes;
      // 댓글 링크는 문서 전체 조회로만 잡히고 시스템 노트 조회에는 걸리지 않는다.
      if (selector === 'a.gfm.gfm-commit') {
        return [...options.systemNoteShas, ...options.commentShas].map(makeAnchor);
      }
      return [];
    },
  } as unknown as Document;
}

test('GitLab 커밋 복사 대상은 시스템 노트로 한정하고 댓글은 제외한다', () => {
  // 실측: 개요 탭 커밋 참조 12개 중 6개가 댓글 안이었다.
  const systemNoteShas = ['a'.repeat(40), 'b'.repeat(40)];
  const commentShas = ['c'.repeat(40), 'd'.repeat(40)];
  const context = {
    url: new URL('https://rnd-app.innogrid.com/group/sub/repo/-/merge_requests/1'),
    document: createFakeGitlabDocument({ systemNoteShas, commentShas }),
  };

  const targets = resolveCopyTargets(context);

  assert.deepEqual(targets.map((t) => t.sha), systemNoteShas);
  assert.equal(targets.length, 2, '댓글 커밋 참조는 대상이 아니다');
});

test('GitLab 커밋 복사 대상은 개요 탭이 아니면 비어 있다', () => {
  const document = createFakeGitlabDocument({ systemNoteShas: ['a'.repeat(40)], commentShas: [] });

  for (const url of [
    'https://rnd-app.innogrid.com/group/repo/-/merge_requests/1/commits',
    'https://rnd-app.innogrid.com/group/repo/-/issues/1',
  ]) {
    assert.deepEqual(resolveCopyTargets({ url: new URL(url), document }), [], url);
  }
});

test('GitLab 커밋 복사 대상은 전체 SHA가 아닌 항목을 건너뛴다', () => {
  const context = {
    url: new URL('https://rnd-app.innogrid.com/group/repo/-/merge_requests/1'),
    document: createFakeGitlabDocument({
      systemNoteShas: ['a'.repeat(40), '7b2946c5', '', 'b'.repeat(40)],
      commentShas: [],
    }),
  };

  assert.deepEqual(resolveCopyTargets(context).map((t) => t.sha), ['a'.repeat(40), 'b'.repeat(40)]);
});

test('GitHub PR Conversation route는 하위 탭을 제외한다', () => {
  assert.deepEqual(
    parsePullRequestConversationUrl('https://github.nhnent.com/inje/repo/pull/292'),
    { owner: 'inje', repo: 'repo', pullNumber: '292' },
  );
  assert.equal(
    parsePullRequestConversationUrl('https://github.nhnent.com/inje/repo/pull/292/')?.pullNumber,
    '292',
    '끝 슬래시를 허용한다',
  );

  // Commits 탭에는 GitHub 기본 `Copy full SHA` 버튼이 이미 있다. 여기 붙으면 중복이다.
  for (const tab of ['/commits', '/files', '/checks']) {
    assert.equal(
      parsePullRequestConversationUrl('https://github.nhnent.com/inje/repo/pull/292' + tab),
      null,
      `${tab}는 대상이 아니다`,
    );
  }
  assert.equal(parsePullRequestConversationUrl('https://github.nhnent.com/inje/repo/pulls'), null);
  assert.equal(parsePullRequestConversationUrl('https://github.com/inje/repo/pull/292'), null);
});

test('기존 PR 상세 route는 하위 탭을 계속 포함한다', () => {
  // 제목 복사는 모든 하위 탭에서 동작해야 하므로 기존 계약을 바꾸지 않는다.
  assert.equal(
    parseGithubEnterpriseRoute('https://github.nhnent.com/inje/repo/pull/292/commits')?.kind,
    'detail',
  );
  assert.equal(
    parseGithubEnterpriseRoute('https://github.nhnent.com/inje/repo/pull/292/files')?.kind,
    'detail',
  );
});

test('GitHub 커밋 SHA는 href에서 40자만 읽는다', () => {
  const full = 'b'.repeat(40);
  assert.equal(
    extractCommitShaFromHref(`/inje/repo/pull/292/commits/${full}`),
    full,
  );
  assert.equal(
    extractCommitShaFromHref(`https://github.nhnent.com/inje/repo/pull/292/commits/${full.toUpperCase()}`),
    full,
    '대문자를 정규화한다',
  );
  assert.equal(extractCommitShaFromHref('/inje/repo/pull/292/commits/1bb0ce4'), null, '7자 단축본은 거부한다');
  assert.equal(extractCommitShaFromHref('/inje/repo/pull/292'), null);
  assert.equal(extractCommitShaFromHref(`https://github.com/inje/repo/pull/292/commits/${full}`), null);
  assert.equal(extractCommitShaFromHref(null), null);
  assert.equal(extractCommitShaFromHref(undefined), null);
});

/** Conversation 탭 타임라인 커밋 행을 흉내낸다. */
function createFakeGithubTimelineDocument(shas: string[]): Document {
  const cells = shas.map((sha) => {
    const link = {
      getAttribute(name: string) {
        return name === 'href' ? `/inje/repo/pull/292/commits/${sha}` : null;
      },
      closest(selector: string) {
        return selector === 'code' ? codeElement : null;
      },
    };
    const codeElement = { _isCode: true, _sha: sha };
    return {
      querySelector(selector: string) {
        return selector === 'a[href]' ? link : null;
      },
      _code: codeElement,
    };
  });

  const timelineItems = [{
    querySelectorAll(selector: string) {
      return selector === '.text-right' ? cells : [];
    },
  }];

  return {
    querySelectorAll(selector: string) {
      return selector === '.TimelineItem' ? timelineItems : [];
    },
  } as unknown as Document;
}

test('GitHub 커밋 복사 대상은 Conversation 탭에서만 잡힌다', () => {
  const shas = ['c'.repeat(40), 'd'.repeat(40)];
  const document = createFakeGithubTimelineDocument(shas);

  assert.deepEqual(
    resolveGithubCommitTargets({
      url: new URL('https://github.nhnent.com/inje/repo/pull/292'),
      document,
    }).map((t) => t.sha),
    shas,
  );

  // Commits 탭에서는 DOM이 같아도 route가 막는다. 기본 버튼과의 중복 방지.
  assert.deepEqual(
    resolveGithubCommitTargets({
      url: new URL('https://github.nhnent.com/inje/repo/pull/292/commits'),
      document,
    }),
    [],
  );
});

test('확장 context 유효성은 chrome.runtime.id 존재로 판정한다', () => {
  const globalRef = globalThis as unknown as { chrome?: unknown };
  const original = globalRef.chrome;

  try {
    globalRef.chrome = { runtime: { id: 'abcdefghijklmnop' } };
    assert.equal(isExtensionContextValid(), true);

    // 확장을 재로드하면 이미 주입된 script에서 runtime.id가 사라진다.
    globalRef.chrome = { runtime: { id: undefined } };
    assert.equal(isExtensionContextValid(), false, 'id가 사라지면 무효');

    globalRef.chrome = { runtime: undefined };
    assert.equal(isExtensionContextValid(), false, 'runtime이 없으면 무효');

    globalRef.chrome = {};
    assert.equal(isExtensionContextValid(), false);

    globalRef.chrome = undefined;
    assert.equal(isExtensionContextValid(), false, 'chrome 자체가 없으면 무효');
  } finally {
    globalRef.chrome = original;
  }
});

test('확장 context 유효성 판정은 접근 자체가 던져도 false를 돌려준다', () => {
  const globalRef = globalThis as unknown as { chrome?: unknown };
  const original = globalRef.chrome;

  try {
    // 무효화된 context에서는 프로퍼티 접근이 예외를 던질 수 있다.
    globalRef.chrome = {
      get runtime() {
        throw new Error('Extension context invalidated.');
      },
    };
    assert.equal(isExtensionContextValid(), false);
  } finally {
    globalRef.chrome = original;
  }
});

test('GitHub PR 제목만 복사는 Markdown 이스케이프를 하지 않는다', () => {
  // 링크가 아니므로 대괄호를 그대로 둔다. 링크 복사와의 차이가 핵심이다.
  const title = '[CloudStation] 관리 기능 API 개발';
  assert.equal(buildPullRequestTitleText(title), title);

  const escaped = buildPullRequestClipboardContent('https://github.nhnent.com/a/b/pull/1', title)?.markdown;
  assert.equal(escaped, '[\\[CloudStation\\] 관리 기능 API 개발](https://github.nhnent.com/a/b/pull/1)');
});

test('GitHub PR 제목만 복사는 저장소 접두사를 유지한다', () => {
  // 화면에 보이는 제목 그대로 복사한다. 접두사도 제목의 일부다.
  const title = '#II-SL-CloudStation-Veritas-BE/411: [CloudStation] 관리 기능 API 개발';
  assert.equal(buildPullRequestTitleText(title), title);
});

test('GitHub PR 제목만 복사는 공백을 정규화하고 빈 제목을 거른다', () => {
  assert.equal(buildPullRequestTitleText('  기능   추가 '), '기능 추가');
  assert.equal(buildPullRequestTitleText('   '), null);
  assert.equal(buildPullRequestTitleText(''), null);
  assert.equal(buildPullRequestTitleText(null), null);
});

test('GitLab 제목 복사 route는 목록과 상세를 모두 지원한다', () => {
  assert.deepEqual(
    parseMergeRequestTitleRoute('https://rnd-app.innogrid.com/group/sub/repo/-/merge_requests'),
    { kind: 'list', namespacePath: 'group/sub/repo' },
  );
  assert.deepEqual(
    parseMergeRequestTitleRoute('https://rnd-app.innogrid.com/group/sub/repo/-/merge_requests/1'),
    { kind: 'detail', namespacePath: 'group/sub/repo', mergeRequestIid: '1' },
  );
  // 제목은 모든 하위 탭에 보이므로 커밋 번호 복사와 달리 하위 탭도 포함한다.
  for (const tab of ['/commits', '/diffs', '/pipelines']) {
    assert.equal(
      parseMergeRequestTitleRoute(`https://rnd-app.innogrid.com/group/repo/-/merge_requests/1${tab}`)?.kind,
      'detail',
      `${tab}도 상세로 취급한다`,
    );
  }
  assert.equal(parseMergeRequestTitleRoute('https://rnd-app.innogrid.com/group/repo/-/issues'), null);
  assert.equal(parseMergeRequestTitleRoute('https://gitlab.com/group/repo/-/merge_requests/1'), null);
});

test('커밋 번호 복사 route는 여전히 개요 탭만 지원한다', () => {
  // 제목 복사 route를 추가해도 기존 계약이 바뀌지 않아야 한다.
  assert.equal(
    parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/merge_requests/1/commits'),
    null,
  );
  assert.ok(parseMergeRequestOverviewUrl('https://rnd-app.innogrid.com/group/repo/-/merge_requests/1'));
});

test('GitLab MR URL은 하위 탭과 쿼리를 제거해 정규화한다', () => {
  assert.equal(
    buildMergeRequestUrl('/group/sub/repo/-/merge_requests/7'),
    'https://rnd-app.innogrid.com/group/sub/repo/-/merge_requests/7',
  );
  assert.equal(
    buildMergeRequestUrl('/group/repo/-/merge_requests/7/diffs?commit_id=abc#note_1'),
    'https://rnd-app.innogrid.com/group/repo/-/merge_requests/7',
  );
  assert.equal(buildMergeRequestUrl('/group/repo/-/issues/7'), null);
  assert.equal(buildMergeRequestUrl(null), null);
});

test('GitLab MR 제목 복사는 링크와 평문의 이스케이프가 다르다', () => {
  const url = 'https://rnd-app.innogrid.com/group/repo/-/merge_requests/1';
  const title = 'NPT-164 [CCP-BE] CCP -> Jazz 마이그레이션';

  assert.equal(buildMergeRequestTitleText(title), title, '평문은 그대로 둔다');
  assert.equal(
    buildMergeRequestMarkdown(url, title),
    `[NPT-164 \\[CCP-BE\\] CCP -> Jazz 마이그레이션](${url})`,
    '링크는 대괄호를 이스케이프한다',
  );

  assert.equal(buildMergeRequestTitleText('  기능   추가 '), '기능 추가');
  assert.equal(buildMergeRequestTitleText('   '), null);
  assert.equal(buildMergeRequestMarkdown(url, null), null);
});

/* ============================================================
 * 업무 생성 도우미
 * docs/plans/jira-create-helpers/spec.md
 * ============================================================ */

test('기한 계산이 달과 연을 넘는다', () => {
  // 직접 더하면 말일에서 틀린다. Date 에 맡긴 결과를 고정해 둔다.
  assert.deepEqual(addDays({ year: 2026, month: 9, day: 21 }, 3), { year: 2026, month: 9, day: 24 });
  assert.deepEqual(addDays({ year: 2026, month: 9, day: 29 }, 3), { year: 2026, month: 10, day: 2 });
  assert.deepEqual(addDays({ year: 2026, month: 12, day: 30 }, 3), { year: 2027, month: 1, day: 2 });
  // 윤년 2월
  assert.deepEqual(addDays({ year: 2028, month: 2, day: 27 }, 3), { year: 2028, month: 3, day: 1 });
  assert.deepEqual(addDays({ year: 2027, month: 2, day: 27 }, 3), { year: 2027, month: 3, day: 2 });
});

test('오늘부터 시작은 시작일과 기한 두 날짜를 만든다', () => {
  const plan = planFromToday(new Date(2026, 8, 21));
  assert.deepEqual(plan.start, { year: 2026, month: 9, day: 21 });
  assert.deepEqual(plan.due, { year: 2026, month: 9, day: 24 });
});

test('날짜를 넣은 뒤 필드에 그 날짜가 보이는지로 성공을 가린다', async () => {
  const target = { year: 2026, month: 11, day: 3 };
  // 2026-11 pill 은 0 을 채우고, 예전 모달은 채우지 않았다
  assert.equal(showsCalendarDate('2026년 11월 03일', target), true);
  assert.equal(showsCalendarDate('기한 2026년 11월 3일', target), true);
  // 필드 안에 남는 달력 글자는 걸리지 않는다
  assert.equal(showsCalendarDate('시작 날짜Previous month, 10월 2026Next month, 12월 2026일월화1 2 3', target), false);
  assert.equal(showsCalendarDate('2026년 11월 13일', target), false);
  assert.equal(showsCalendarDate('2026년 12월 03일', target), false);

  // 셀을 누른 것만으로 성공이라 하지 않는다
  const source = await readFile('src/sites/jira/features/createQuickDates/runtime.ts', 'utf8');
  const setDate = source.slice(source.indexOf('async function setDate'), source.indexOf('export function createQuickDatesRuntime'));
  assert.match(setDate, /cell\.click\(\);[\s\S]*showsCalendarDate\(field\.textContent \?\? '', target\)/);
  assert.doesNotMatch(setDate, /cell\.click\(\);\s*return true;/);
});

test('달력 셀은 일·월·연으로 고르고 요일은 맞추지 않는다', () => {
  const pattern = calendarCellPattern({ year: 2026, month: 9, day: 24 });

  assert.ok(pattern.test('24, 목요일 9월 2026'), '실측한 라벨 형식');
  assert.ok(pattern.test('24, Thursday 9월 2026'), '요일 이름이 바뀌어도 걸린다');

  // 앞뒤 달의 날짜가 같은 격자에 섞여 나온다. 월·연까지 봐야 엉뚱한 셀을 안 누른다.
  assert.ok(!pattern.test('24, 월요일 8월 2026'), '다른 달');
  assert.ok(!pattern.test('24, 목요일 9월 2025'), '다른 연');
  assert.ok(!pattern.test('4, 금요일 9월 2026'), '일이 다르다');
  assert.ok(!pattern.test('124, 목요일 9월 2026'), '일의 앞부분만 겹치는 것');
});

test('보이는 달은 다음 달 버튼 라벨에서 거꾸로 읽는다', () => {
  // `Next month, 10월 2026` 이면 지금 보이는 것은 9월이다.
  assert.deepEqual(parseVisibleMonth('Next month, 10월 2026'), { year: 2026, month: 9, day: 1 });
  assert.deepEqual(parseVisibleMonth('Next month, 1월 2027'), { year: 2026, month: 12, day: 1 });
  assert.equal(parseVisibleMonth('Next month'), null);
});

test('템플릿 토큰은 첫 글자가 $ 일 때만 읽는다', () => {
  assert.equal(readTemplateToken('$'), '');
  assert.equal(readTemplateToken('$bug'), 'bug');
  // 금액 표기가 흔하다. 중간 트리거를 허용하면 정상 입력을 방해한다.
  assert.equal(readTemplateToken('비용 $100 발생'), null);
  assert.equal(readTemplateToken('$버그 수정'), null, '공백 뒤는 본문이다');
  assert.equal(readTemplateToken(''), null);
});

test('템플릿 필터는 제목으로 거르고 대소문자를 무시한다', () => {
  const all = visibleTemplates(createDefaultTemplateOptions());
  assert.equal(all.length, 5, '내장 5종이 기본으로 켜져 있다');

  assert.deepEqual(filterTemplates(all, '버그').map((t) => t.title), ['버그']);
  assert.deepEqual(filterTemplates(all, '하위').map((t) => t.title), ['하위 작업']);
  assert.equal(filterTemplates(all, '').length, 5);
  assert.equal(filterTemplates(all, '없는것').length, 0);
});

test('내장 템플릿은 숨길 수는 있어도 지울 수 없다', () => {
  let options = createDefaultTemplateOptions();

  options = removeCustomTemplate(options, '버그');
  assert.equal(visibleTemplates(options).length, 5, '내장은 삭제되지 않는다');

  options = setTemplateVisibility(options, '버그', false);
  assert.equal(visibleTemplates(options).length, 4);
  assert.ok(!visibleTemplates(options).some((t) => t.title === '버그'));

  options = setTemplateVisibility(options, '버그', true);
  assert.equal(visibleTemplates(options).length, 5, '다시 켤 수 있다');
});

test('사용자 템플릿은 추가·수정·삭제되고 내장과 겹치지 않는다', () => {
  let options = createDefaultTemplateOptions();

  options = addCustomTemplate(options, '스프린트 회고', '## 잘된 것\n');
  assert.equal(visibleTemplates(options).length, 6);

  options = addCustomTemplate(options, '버그', '중복');
  assert.equal(visibleTemplates(options).length, 6, '내장과 같은 제목은 안 들어간다');

  options = updateCustomTemplate(options, '스프린트 회고', '## 고칠 것\n');
  assert.equal(
    visibleTemplates(options).find((t) => t.title === '스프린트 회고')?.body,
    '## 고칠 것\n',
  );

  options = removeCustomTemplate(options, '스프린트 회고');
  assert.equal(visibleTemplates(options).length, 5);
});

test('깨진 템플릿 설정은 기본값으로 떨어진다', () => {
  assert.deepEqual(normalizeTemplateOptions(null), { hiddenBuiltInTitles: [], customTemplates: [] });
  assert.deepEqual(normalizeTemplateOptions({ hiddenBuiltInTitles: '버그' }).hiddenBuiltInTitles, []);
  // 내장에 없는 제목을 숨김 목록에 넣어두면 무시한다.
  assert.deepEqual(normalizeTemplateOptions({ hiddenBuiltInTitles: ['없는것'] }).hiddenBuiltInTitles, []);

  const messy = normalizeTemplateOptions({
    customTemplates: [
      { title: '  회고  노트 ', body: 'x' },
      { title: '', body: 'y' },
      { title: '회고 노트', body: '중복' },
      { title: '본문없음' },
    ],
  });
  assert.deepEqual(
    messy.customTemplates,
    [
      { title: '회고 노트', body: 'x', visible: true },
      { title: '본문없음', body: '', visible: true },
    ],
  );
});

test('내장 템플릿은 팀 표준대로 Goal 과 Output 으로 시작한다', () => {
  // 근거는 PAAS `10. 개발 프로세스` 의 Description 조항이다.
  for (const template of BUILT_IN_TEMPLATES) {
    assert.ok(template.body.startsWith('## Goal'), `${template.title}: Goal 로 시작해야 한다`);
    assert.ok(template.body.includes('## Output'), `${template.title}: Output 이 있어야 한다`);
  }
  assert.ok(BUILT_IN_TEMPLATES.find((t) => t.title === '버그')?.body.includes('## 현상'));
  assert.ok(BUILT_IN_TEMPLATES.find((t) => t.title === '버그')?.body.includes('## 조치'));
});

/* ============================================================
 * 클릭 편집 방지
 * docs/plans/jira-description-edit-lock/spec.md
 * ============================================================ */

test('클릭 편집 방지 옵션은 불리언 true 일 때만 막는다', () => {
  assert.deepEqual(normalizeEditLockOptions({ locked: true }), { locked: true });
  assert.deepEqual(normalizeEditLockOptions({ locked: false }), { locked: false });
  // 기본은 Jira 동작 그대로다. 깨진 값에서 막히면 사용자가 이유를 모른 채 편집을 못 한다.
  assert.deepEqual(normalizeEditLockOptions({ locked: 'true' }), { locked: false });
  assert.deepEqual(normalizeEditLockOptions(undefined), { locked: false });
  assert.deepEqual(normalizeEditLockOptions(null), { locked: false });
});

test('클릭 편집 방지는 켜져 있을 때 설명 본문 클릭만 끊는다', () => {
  const base = {
    locked: true,
    bypass: false,
    insideDescription: true,
    insideOurUi: false,
    onInteractiveContent: false,
  };

  assert.equal(shouldBlockDescriptionClick(base), true, '본문 클릭은 막는다');
  assert.equal(shouldBlockDescriptionClick({ ...base, locked: false }), false, '꺼지면 Jira 기본 동작');
  assert.equal(shouldBlockDescriptionClick({ ...base, bypass: true }), false, '편집 버튼이 보낸 클릭은 통과');
  assert.equal(shouldBlockDescriptionClick({ ...base, insideDescription: false }), false, '설명 밖은 건드리지 않는다');
  assert.equal(shouldBlockDescriptionClick({ ...base, insideOurUi: true }), false, '우리 스위치·버튼은 막지 않는다');
  assert.equal(
    shouldBlockDescriptionClick({ ...base, onInteractiveContent: true }),
    false,
    '링크·펼치기·체크박스는 편집이 아니다',
  );
});

test('클릭 편집 방지는 Markdown 복사보다 먼저 등록돼 왼쪽에 온다', async () => {
  const source = await readFile('src/sites/jira/content.ts', 'utf8');
  const lock = source.indexOf('createDescriptionEditLockRuntime(),');
  const copy = source.indexOf('createDescriptionMarkdownCopyRuntime(),');
  assert.ok(lock > 0 && copy > 0, '둘 다 등록돼 있어야 한다');
  assert.ok(lock < copy, '클릭 편집 방지가 앞에 와야 줄에서 왼쪽에 붙는다');

  // 이미 Markdown 복사가 있으면 그 앞에 끼운다.
  const runtime = await readFile('src/sites/jira/features/descriptionEditLock/runtime.ts', 'utf8');
  assert.match(runtime, /anchor\.insertBefore\(element, copy\)/);
});

test('클릭 편집 방지 클릭 차단은 preventDefault 없이 capture 에서 끊는다', async () => {
  const runtime = await readFile('src/sites/jira/features/descriptionEditLock/runtime.ts', 'utf8');
  // React 루트에 닿기 전에 끊어야 편집 전환이 안 일어난다.
  assert.match(runtime, /addEventListener\('click', onClickCapture, true\)/);
  assert.match(runtime, /stopImmediatePropagation\(\)/);
  // 링크 이동·텍스트 선택까지 죽이면 안 된다.
  assert.doesNotMatch(runtime, /event\.preventDefault\(\)/);
});

test('클릭 편집 방지는 본문 이미지 클릭을 통과시켜 뷰어가 열리게 한다', async () => {
  const runtime = await readFile('src/sites/jira/features/descriptionEditLock/runtime.ts', 'utf8');
  const selectors = await readFile('src/sites/jira/selectors.ts', 'utf8');
  // 미디어 카드는 `role="none"` div 라 역할 선택자로는 안 잡힌다. 빠지면 이미지 뷰어가 다시 막힌다.
  assert.match(selectors, /RENDERER_MEDIA_CARD = '\[data-testid="media-card-view"\]'/);
  const interactive = runtime.match(/const INTERACTIVE_CONTENT = ([\s\S]*?);\n/)?.[1] ?? '';
  assert.match(interactive, /RENDERER_MEDIA_CARD/);
  // 렌더러 안으로 한정하는 판정은 그대로다.
  assert.match(runtime, /renderer\.contains\(interactive\)/);
});

test('디자인 조각은 닫히지 않은 주석 없이 이어 붙일 수 있다', async () => {
  // 조각 끝에 다음 구역의 `/* ====` 가 딸려 들어가면, 이어 붙였을 때 뒤 조각이 전부 주석으로
  // 삼켜진다. 지난 스프린트 카드·클릭 편집 방지 스위치가 그렇게 깨져 있었다.
  const parts = await readFile('src/platform/design/parts.ts', 'utf8');
  const blocks = [...parts.matchAll(/export const (\w+_CSS) = (`|')([\s\S]*?)\2;/g)];
  assert.ok(blocks.length >= 12, `조각 수 ${blocks.length}`);
  for (const [, name, , css] of blocks) {
    assert.ok(!css.includes('/*') && !css.includes('*/'), `${name} 에 주석이 남았다`);
    assert.equal((css.match(/{/g) ?? []).length, (css.match(/}/g) ?? []).length, `${name} 중괄호 짝`);
  }
});

// ------------------------------------------------------------------ GitLab 토큰 권한 프리셋

test('토큰 권한 프리셋은 fine-grained 토큰 생성 화면에서만 돈다', () => {
  const at = (path: string) => isTokenCreateRoute(new URL(`https://rnd-app.innogrid.com${path}`));
  assert.equal(at('/-/user_settings/personal_access_tokens/granular/new'), true);
  assert.equal(at('/-/user_settings/personal_access_tokens/granular/new/'), true);
  // 토큰 목록 화면 — 만들어진 토큰이 보이는 곳에서는 돌지 않는다
  assert.equal(at('/-/user_settings/personal_access_tokens'), false);
  assert.equal(at('/-/user_settings/personal_access_tokens/new'), false);
});

test('토큰 권한 프리셋은 프리셋 카테고리의 권한만 고르고 이름을 중복 없이 모은다', () => {
  const entry = (name: string, resource: string, categoryName: string) => ({ name, resource, categoryName });
  const selection = selectPresetPermissions({
    namespace: [
      entry('read_pipeline', 'pipeline', 'CI/CD'),
      entry('update_pipeline', 'pipeline', 'CI/CD'),
      entry('read_pipeline', 'pipeline', 'CI/CD'),
      entry('read_vulnerability', 'vulnerability', 'Application Security'),
      { nonsense: true },
    ],
    user: [entry('read_user', 'user', 'System Access')],
    instance: [],
  }, {
    namespace: ['CI/CD', 'Wiki'],
    user: ['System Access'],
    instance: ['Projects'],
  });

  assert.deepEqual(selection.value, {
    namespace: ['read_pipeline', 'update_pipeline'],
    user: ['read_user'],
    instance: [],
  });
  assert.deepEqual(selection.stats, [
    { boundary: 'namespace', resources: 1, permissions: 2 },
    { boundary: 'user', resources: 1, permissions: 1 },
    { boundary: 'instance', resources: 0, permissions: 0 },
  ]);
  // 프리셋에 있는데 화면에 없는 카테고리는 알린다
  assert.deepEqual(selection.missing, ['Group and project > Wiki', 'Global > Projects']);
});

test('토큰 권한 프리셋의 기본 카테고리는 실측한 묶음이다', () => {
  assert.equal(PRESET_CATEGORIES.namespace.length, 11);
  assert.equal(PRESET_CATEGORIES.user.length, 10);
  assert.equal(PRESET_CATEGORIES.instance.length, 6);
  // 넓은 권한이지만 이 카테고리들은 넣지 않았다
  for (const category of ['Duo', 'Secrets Management', 'Subscription and Licensing']) {
    assert.equal(Object.values(PRESET_CATEGORIES).some((list) => list.includes(category)), false);
  }
});

test('토큰 권한 프리셋 결과 문구는 요약과 경고를 나눈다', () => {
  const ok = describeTokenPresetResult(normalizeTokenPresetResult({
    ok: true,
    stats: [
      { boundary: 'namespace', resources: 140, permissions: 383 },
      { boundary: 'user', resources: 38, permissions: 73 },
      { boundary: 'instance', resources: 34, permissions: 87 },
    ],
    missing: [],
    scopeSelected: true,
    unsetResources: 0,
  }));
  assert.equal(ok.tone, 'ok');
  assert.deepEqual(ok.lines, ['권한 543개 선택 — Group and project 383 · User 73 · Global 87']);

  const warn = describeTokenPresetResult(normalizeTokenPresetResult({
    ok: true, stats: [], missing: ['Global > Projects'], scopeSelected: false, unsetResources: 2,
  }));
  assert.equal(warn.tone, 'warn');
  assert.equal(warn.lines.length, 4);

  // 모양이 틀린 응답은 실패로 본다
  const fail = describeTokenPresetResult(normalizeTokenPresetResult({ message: '권한 선택기를 찾지 못했습니다.' }));
  assert.equal(fail.tone, 'fail');
  assert.deepEqual(fail.lines, ['권한 선택기를 찾지 못했습니다.']);
});

test('토큰 권한 프리셋은 제출하지 않고 네트워크를 쓰지 않는다', async () => {
  const dir = 'src/sites/gitlab/features/tokenPermissionPreset/';
  for (const file of ['contracts.ts', 'mainBridge.ts', 'runtime.ts', 'client.ts']) {
    const source = (await readFile(dir + file, 'utf8')).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(source, /\.submit\(|requestSubmit|Generate token|fetch\(|XMLHttpRequest/, file);
  }
  assert.equal(findFeatureDescriptor('gitlab', 'tokenPermissionPreset').usesNetwork, undefined);
});

// ------------------------------------------------------------------ GitHub Enterprise 토큰 권한 프리셋

test('GitHub 토큰 프리셋은 fine-grained 생성 화면에서만 돈다', () => {
  assert.equal(isGithubTokenCreateRoute(new URL('https://github.nhnent.com/settings/personal-access-tokens/new')), true);
  assert.equal(isGithubTokenCreateRoute(new URL('https://github.nhnent.com/settings/personal-access-tokens/new/')), true);
  // 목록(만들어진 토큰이 보이는 곳) · 클래식 토큰 · 다른 설정
  assert.equal(isGithubTokenCreateRoute(new URL('https://github.nhnent.com/settings/personal-access-tokens')), false);
  assert.equal(isGithubTokenCreateRoute(new URL('https://github.nhnent.com/settings/tokens/new')), false);
  assert.equal(isGithubTokenCreateRoute(new URL('https://github.nhnent.com/settings/personal-access-tokens/123')), false);
});

test('GitHub 토큰 프리셋은 제외 목록은 끄고 나머지는 가장 넓은 값으로 둔다', () => {
  assert.equal(pickAccess('contents', ['none', 'read', 'write']), 'write');
  assert.equal(pickAccess('metadata', ['none', 'read']), 'read');
  assert.equal(pickAccess('workflows', ['none', 'write']), 'write');
  assert.equal(pickAccess('organization_projects', ['none', 'read', 'write', 'admin']), 'admin');
  assert.equal(pickAccess('codespaces', ['none', 'read', 'write']), 'none');
  assert.equal(pickAccess('copilot_messages', ['none', 'read']), 'none');
  // 화면에 새로 생긴 권한은 제외 목록에 없으니 켜진다 (사용자 결정 — 안 쓰는 것만 뺀다)
  assert.equal(pickAccess('brand_new_permission', ['none', 'read', 'write']), 'write');
  // 알아보는 값이 없으면 건드리지 않는다
  assert.equal(pickAccess('contents', []), null);
  assert.equal(pickAccess('contents', ['maintain']), null);
  // 개발 · 배포 · 러너 · 관리 핵심 권한은 제외 목록에 없다
  for (const key of ['administration', 'contents', 'pull_requests', 'workflows', 'actions', 'deployments',
    'environments', 'secrets', 'actions_variables', 'repository_hooks', 'members',
    'organization_administration', 'organization_self_hosted_runners', 'organization_secrets', 'keys']) {
    assert.equal(GITHUB_TOKEN_EXCLUDED.has(key), false, key);
  }
  assert.equal(GITHUB_TOKEN_EXCLUDED.size, 31);
});

test('GitHub 토큰 프리셋은 숨은 값 이름에서 키를, 메뉴 항목에서 구역을 읽는다', () => {
  assert.equal(permissionKeyFromInputName('integration[default_permissions][pull_requests]'), 'pull_requests');
  assert.equal(permissionKeyFromInputName('user_programmatic_access[name]'), null);
  assert.equal(permissionKeyFromInputName(null), null);
  assert.equal(toGithubTokenSection('organization'), 'organization');
  assert.equal(toGithubTokenSection('user'), 'user');
  assert.equal(toGithubTokenSection('enterprise'), null);
});

test('GitHub 토큰 프리셋 계획은 구역별로 센다', () => {
  const plan = planGithubTokenPreset([
    { key: 'contents', section: 'repository', available: ['none', 'read', 'write'] },
    { key: 'metadata', section: 'repository', available: ['none', 'read'] },
    { key: 'codespaces', section: 'repository', available: ['none', 'read', 'write'] },
    { key: 'organization_projects', section: 'organization', available: ['none', 'read', 'write', 'admin'] },
    { key: 'organization_models', section: 'organization', available: ['none', 'read'] },
    { key: 'weird', section: 'organization', available: ['maintain'] },
  ]);
  assert.deepEqual(Object.fromEntries(plan.targets), {
    contents: 'write', metadata: 'read', codespaces: 'none', organization_projects: 'admin', organization_models: 'none',
  });
  assert.deepEqual(plan.stats, [
    { section: 'repository', selected: 2, total: 3 },
    { section: 'organization', selected: 1, total: 2 },
  ]);
  assert.deepEqual(plan.skipped, ['weird']);
});

test('GitHub 토큰 프리셋 결과 문구', () => {
  const ok = describeGithubTokenPresetResult({
    ok: true,
    stats: [{ section: 'repository', selected: 23, total: 31 }, { section: 'organization', selected: 21, total: 33 }],
    scopeSelected: true, mismatched: [], skipped: [],
  });
  assert.equal(ok.tone, 'ok');
  assert.deepEqual(ok.lines, ['권한 44개 선택 — Repository 23/31 · Organization 21/33']);

  const warn = describeGithubTokenPresetResult({
    ok: true, stats: [{ section: 'user', selected: 9, total: 19 }], scopeSelected: false, mismatched: ['contents'], skipped: ['x'],
  });
  assert.equal(warn.tone, 'warn');
  assert.equal(warn.lines[0], '권한 9개 선택 — Account 9/19');
  assert.equal(warn.lines.length, 4);

  const fail = describeGithubTokenPresetResult({
    ok: false, message: '토큰 생성 폼을 찾지 못했습니다.', stats: [], scopeSelected: false, mismatched: [], skipped: [],
  });
  assert.deepEqual(fail, { tone: 'fail', lines: ['토큰 생성 폼을 찾지 못했습니다.'] });
});

test('GitHub 토큰 프리셋은 제출하지 않고 네트워크를 쓰지 않는다', async () => {
  const dir = 'src/sites/githubEnterprise/features/tokenPermissionPreset/';
  for (const file of ['contracts.ts', 'runtime.ts']) {
    const source = (await readFile(dir + file, 'utf8')).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(source, /\.submit\(|requestSubmit|Generate token|fetch\(|XMLHttpRequest|type="submit"/, file);
  }
  assert.equal(findFeatureDescriptor('githubEnterprise', 'githubTokenPermissionPreset').usesNetwork, undefined);
});

// ------------------------------------------------------------------ 아마란스 자동채움 양식별 문구

test('자동채움 옵션 정규화는 예전 단일 문구를 기본 문구로 그대로 쓴다', () => {
  // 양식별 기능 이전에 저장된 설정
  assert.deepEqual(normalizeTitleAutofillOptions({ titleText: '  연차 신청  ' }), {
    titleText: '연차 신청',
    titleTextsByForm: {},
  });
  // 빈 문구 · 빈 이름 · 문자열이 아닌 값은 버린다
  assert.deepEqual(normalizeTitleAutofillOptions({
    titleText: 3,
    titleTextsByForm: { ' 외근신청서 ': ' 외근 ', 출장신청서: '   ', '': 'x', 교육신청서: 7 },
  }), { titleText: '', titleTextsByForm: { 외근신청서: '외근' } });
  assert.deepEqual(normalizeTitleAutofillOptions({ titleTextsByForm: ['x'] }).titleTextsByForm, {});
});

test('자동채움 문구는 지금 양식의 문구, 없으면 기본 문구다', () => {
  const options = normalizeTitleAutofillOptions({ titleText: '기본', titleTextsByForm: { 외근신청서: '외근 신청' } });
  assert.equal(resolveTitleText(options, '외근신청서'), '외근 신청');
  assert.equal(resolveTitleText(options, '출장신청서'), '기본');
  assert.equal(resolveTitleText(options, null), '기본');
  assert.equal(resolveTitleText(normalizeTitleAutofillOptions({}), '외근신청서'), '');
});

test('자동채움 편집은 들어온 양식만 덮어쓰고 비운 칸은 지운다', () => {
  const options = normalizeTitleAutofillOptions({
    titleText: '기본',
    titleTextsByForm: { 외근신청서: '외근', 출장신청서: '출장', 교육신청서: '교육' },
  });
  const next = applyTitleTextEdits(options, ' 새 기본 ', [
    ['외근신청서', '외근 수정'],
    ['출장신청서', '  '],
    ['연차휴가신청서', '연차'],
  ]);
  assert.deepEqual(next, {
    titleText: '새 기본',
    // 교육신청서는 입력에 없었으니 그대로 남는다
    titleTextsByForm: { 외근신청서: '외근 수정', 교육신청서: '교육', 연차휴가신청서: '연차' },
  });
  assert.equal(applyTitleTextEdits(options, 'x'.repeat(300), []).titleText.length, TITLE_AUTOFILL_MAX_LENGTH);
});

test('자동채움 양식 목록은 근태일정을 빼고 Popup 에는 저장된 이름도 보인다', () => {
  assert.deepEqual(filterFormNames(['근태일정', ' 연차휴가신청서 ', '연차휴가신청서', null]), ['연차휴가신청서']);
  assert.equal(KNOWN_FORM_NAMES.includes('근태일정' as never), false);
  const names = formNamesForSettings(normalizeTitleAutofillOptions({ titleTextsByForm: { 새양식: 'x', 외근신청서: 'y' } }));
  assert.deepEqual(names, [...KNOWN_FORM_NAMES, '새양식']);
});

// ------------------------------------------------------------------ Confluence Mermaid — 서버 초안 대기

test('초안 ADF 의 코드블럭은 목록 · 접힌 영역 안까지 문서 순서대로 센다', () => {
  const code = (text: string) => ({ type: 'codeBlock', content: [{ type: 'text', text }] });
  const adf = {
    type: 'doc',
    content: [
      code('{ "id": 1 }'),
      { type: 'bulletList', content: [{ type: 'listItem', content: [code('echo hi')] }] },
      { type: 'extension', attrs: {} },
      { type: 'expand', content: [code('flowchart LR\n  A --> B')] },
      { type: 'codeBlock' },
    ],
  };
  // 실측(2026-10-01): 매크로가 센 순서와 같다 — 접힌 Mermaid 원본도 순번에 들어간다
  assert.deepEqual(collectCodeBlockTexts(adf), ['{ "id": 1 }', 'echo hi', 'flowchart LR\n  A --> B', '']);
  assert.deepEqual(collectCodeBlockTexts(null), []);
});

test('서버 초안이 따라잡았는지는 후보 순번 자리의 원문으로 판단한다', () => {
  const candidates = [{ index: 1, source: 'flowchart LR\n  A --> B\n' }];
  assert.equal(draftHasMermaidSourcesAt(['{}', 'flowchart LR\r\n  A --> B'], candidates), true);
  // 벗기기 전 초안 — 코드블럭이 하나뿐이다 (position 2 not found)
  assert.equal(draftHasMermaidSourcesAt(['# 문서 전체'], candidates), false);
  // 다른 블록이 그 자리에 있다 (No diagram type detected … for text: echo hi)
  assert.equal(draftHasMermaidSourcesAt(['{}', 'echo hi', 'flowchart LR\n  A --> B'], candidates), false);
});

test('Mermaid 는 서버 초안이 따라잡을 때까지 기다렸다 넣는다', async () => {
  const candidates = [{ index: 1, source: 'flowchart LR' }];
  let clock = 0;
  const reads: number[] = [];
  const labels: string[] = [];
  const drafts = [['# 옛 문서'], ['# 옛 문서'], ['{}', 'flowchart LR']];
  const outcome = await waitForDraftToCatchUp(candidates, {
    pageId: '2285568104',
    readDraft: async () => { reads.push(clock); return drafts[Math.min(reads.length - 1, drafts.length - 1)]; },
    sleep: async (ms) => { clock += ms; },
    now: () => clock,
    onStatus: (label) => labels.push(label),
  });
  assert.equal(outcome, 'ready');
  assert.deepEqual(reads, [0, 1000, 2000]);
  assert.equal(labels.length, 2);
  assert.match(labels[0], /서버 저장 대기/);
});

test('Mermaid 서버 초안 대기는 이미 맞으면 한 번만 읽고, 못 읽거나 시간이 지나면 그대로 진행한다', async () => {
  const candidates = [{ index: 0, source: 'flowchart LR' }];
  let reads = 0;
  assert.equal(await waitForDraftToCatchUp(candidates, {
    pageId: '1', readDraft: async () => { reads += 1; return ['flowchart LR']; }, sleep: async () => {},
  }), 'ready');
  assert.equal(reads, 1);

  assert.equal(await waitForDraftToCatchUp(candidates, { pageId: '1', readDraft: async () => null }), 'unavailable');
  assert.equal(await waitForDraftToCatchUp(candidates, { pageId: null }), 'unavailable');

  let clock = 0;
  assert.equal(await waitForDraftToCatchUp(candidates, {
    pageId: '1', readDraft: async () => ['다른 것'], sleep: async (ms) => { clock += ms; }, now: () => clock,
  }), 'timeout');
  assert.ok(clock >= DRAFT_WAIT_TIMEOUT_MS && clock < DRAFT_WAIT_TIMEOUT_MS + 2000);
});

/* ============================================================
 * 리뷰에서 나온 수정(2026-10-02). 고친 자리가 되돌아가지 않게 붙잡는다.
 * ============================================================ */

test('목록 자식 들여쓰기는 마커 폭을 따른다', () => {
  assert.equal(listContentIndent('', '-'), '  ');
  assert.equal(listContentIndent('', '1.'), '   ');
  assert.equal(listContentIndent('', '10.'), '    ');
  // 체크박스는 내용이다. 마커는 `-` 뿐이다
  assert.equal(listContentIndent('', '- [x]'), '  ');
  assert.equal(listContentIndent('   ', '2.'), '      ');
});

test('번호 목록 안의 하위 목록은 Markdown 에서도 그 항목 안에 남는다', () => {
  const item = (text: string, nested?: unknown) => ({
    type: 'listItem',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }, ...(nested ? [nested] : [])],
  });
  const bullet = { type: 'bulletList', content: [item('child')] };
  const { markdown } = adfToMarkdown({
    type: 'doc',
    version: 1,
    content: [{
      type: 'orderedList',
      // 열 번째 항목은 마커가 `10.` 이라 4칸이 필요하다
      content: [item('parent', bullet), ...Array.from({ length: 8 }, (_, i) => item(`n${i}`)), item('tenth', bullet)],
    }],
  } as never);

  const html = marked.parse(markdown) as string;
  // 하위 목록이 떨어져 나가면 `</ol>` 뒤에 `<ul>` 이 따로 생긴다
  assert.equal((html.match(/<ol/g) ?? []).length, 1, html);
  assert.match(html, /parent[\s\S]*?<ul>\s*<li>child<\/li>\s*<\/ul>\s*<\/li>/);
  assert.match(html, /tenth[\s\S]*?<ul>\s*<li>child<\/li>\s*<\/ul>\s*<\/li>\s*<\/ol>/);
});

test('렌더러 경로도 목록 들여쓰기를 공용 규칙으로 정한다', async () => {
  const source = await readFile('src/platform/editor/renderer-to-markdown.ts', 'utf8');
  assert.match(source, /listContentIndent\(indent, marker\)/);
  assert.doesNotMatch(source, /'  '\.repeat\(depth\)/);
});

test('활성 스프린트 칩은 Kanban 보드에서 자리를 만들지 않고, 답을 받기 전에도 만들지 않는다', async () => {
  const source = await readFile('src/sites/jira/features/boardSprintInfo/runtime.ts', 'utf8');
  const reconcile = source.slice(source.indexOf('reconcile(context: PageContext)'));
  // 만들었다 지우면 그 DOM 변화가 다시 reconcile 을 불러 끝없이 돈다(재현 2026-10-02)
  assert.ok(
    reconcile.indexOf('route.boardId !== boardId') < reconcile.indexOf('mount(context)'),
    '보드 전환 정리가 자리 만들기보다 앞서야 한다',
  );
  assert.ok(
    reconcile.indexOf("if (sprintSupport === false) return;") < reconcile.indexOf('mount(context)'),
    'Kanban 이면 mount 전에 돌아간다',
  );
  assert.ok(
    reconcile.indexOf('if (sprintSupport === undefined) return;') < reconcile.indexOf('mount(context)'),
    '첫 답 전에는 mount 하지 않는다',
  );
  // 늦게 온 답은 버린다
  const check = source.slice(source.indexOf('function checkSprintSupport'), source.indexOf('return {'));
  assert.match(check, /if \(mySeq !== seq \|\| id !== boardId\) return;/);
});

test('지난 스프린트 선택은 보드가 바뀌면 자리를 만들기 전에 정리하고 리스너를 쌓지 않는다', async () => {
  const source = await readFile('src/sites/jira/features/pastSprintView/runtime.ts', 'utf8');
  const reconcile = source.slice(source.indexOf('reconcile(context: PageContext)'));
  assert.ok(
    reconcile.indexOf('route.boardId !== boardId') < reconcile.indexOf('mount(context)'),
    '보드 전환 정리가 자리 만들기보다 앞서야 한다',
  );
  assert.match(source, /removeEventListener\('click', onOutsideClick\)/);
  assert.match(source.slice(source.indexOf('function unmount')), /removeOutsideClick\?\.\(\)/);
  assert.match(source.slice(source.indexOf('function dispose')), /unmount\(\);/);
});

/** 실측(2026-11-03)한 새 보드 Relay 저장소 모양을 흉내 낸다 */
function fakeRelaySource(records: Record<string, RelayRecord>) {
  return { getRecordIDs: () => Object.keys(records), get: (id: string) => records[id] };
}

function scrumBoardRecords(sprint: RelayRecord): Record<string, RelayRecord> {
  return {
    'client:view': { __typename: 'JiraBoardView', board: { __ref: 'ari:board' }, sprints: { __ref: 'client:conn' } },
    'ari:board': { __typename: 'JiraBoard', boardId: 2064, boardType: 'SCRUM' },
    'client:conn': { __typename: 'JiraSprintConnection', edges: { __refs: ['client:edge'] }, totalCount: 1 },
    'client:edge': { __typename: 'JiraSprintEdge', node: { __ref: 'ari:sprint' } },
    'ari:sprint': { __typename: 'JiraSprint', ...sprint },
  };
}

test('새 보드는 Relay 저장소에서 활성 스프린트와 스프린트 사용 여부를 읽는다', () => {
  const ari = 'ari:cloud:jira:site:sprint/activation/00000000-0000-0000-0000-000000000000/2250';
  // `스프린트 세부 정보` 를 열기 전: 이름만 있다
  const before = readRelayBoardState(fakeRelaySource(scrumBoardRecords({ id: ari, name: 'S6' })), '2064');
  assert.deepEqual(before, {
    sprintsEnabled: true,
    sprints: [{ id: 2250, name: 'S6', goal: '', isoStartDate: null, isoEndDate: null, daysRemaining: null }],
  });

  // 연 뒤: 날짜 · 목표 · 남은 작업일이 생긴다(실측 값 모양 그대로)
  const after = readRelayBoardState(fakeRelaySource(scrumBoardRecords({
    id: ari, name: 'S6', goal: '시연 준비',
    startDate: '2026-10-25T15:00:40.828Z', endDate: '2026-11-08T15:00:00Z', activeWorkingDaysRemaining: 3,
  })), '2064');
  assert.equal(after?.sprints[0]?.isoEndDate, '2026-11-08T15:00:00Z');
  assert.equal(after?.sprints[0]?.daysRemaining, 3);
  assert.equal(after?.sprints[0]?.goal, '시연 준비');

  // 다른 보드의 화면이면 모른다(null). 지금 보드를 아직 안 그렸을 수 있다
  assert.equal(readRelayBoardState(fakeRelaySource(scrumBoardRecords({ id: ari, name: 'S6' })), '2147'), null);
});

test('새 Kanban 보드는 스프린트를 쓰지 않는다고 읽는다', () => {
  // 실측(2026-11-03, 보드 106): boardType KANBAN, 보드 화면의 sprints 가 null
  const state = readRelayBoardState(fakeRelaySource({
    'client:view': { __typename: 'JiraBoardView', board: { __ref: 'ari:board' }, sprints: null },
    'ari:board': { __typename: 'JiraBoard', boardId: 106, boardType: 'KANBAN' },
  }), '106');
  assert.deepEqual(state, { sprintsEnabled: false, sprints: [] });
});

test('Relay 저장소는 fiber 를 따라 올라가 environment 를 가진 곳에서 찾는다', () => {
  const source = fakeRelaySource({});
  const environment = { getStore() { return { getSource: () => source }; } };
  const element = { ['__reactFiber$abc']: { memoizedProps: {}, return: { memoizedProps: { environment }, return: null } } };
  assert.equal(findRelaySource(element as unknown as Element), source);
  // fiber 가 없거나 끝까지 없으면 null
  assert.equal(findRelaySource({} as Element), null);
  assert.equal(findRelaySource({ ['__reactFiber$x']: { memoizedProps: {}, return: null } } as unknown as Element), null);
  assert.equal(findRelaySource(null), null);
});

test('스프린트 ARI 끝의 번호를 읽는다', () => {
  assert.equal(sprintNumberFromAri('ari:cloud:jira:site:sprint/activation/abc/2250'), 2250);
  assert.equal(sprintNumberFromAri('ari:cloud:jira:site:sprint/x'), null);
  assert.equal(sprintNumberFromAri(2250), null);
});

test('보드가 스프린트를 쓰는지는 SPA_STATE 의 기능 표시를 먼저 보고, 없으면 보드 종류로 판단한다', () => {
  // 실측(2026-10-16): Kanban 보드 66 · 스크럼 보드 2145
  assert.equal(readSprintsEnabled({ type: 'KANBAN', capabilities: { SPRINTS: { enabled: false } } }), false);
  assert.equal(readSprintsEnabled({ type: 'SCRUM', capabilities: { SPRINTS: { enabled: true } }, sprints: [] }), true);
  assert.equal(readSprintsEnabled({ type: 'KANBAN' }), false);
  assert.equal(readSprintsEnabled({ type: 'SCRUM' }), true);
  // 기능 표시가 보드 종류보다 앞선다
  assert.equal(readSprintsEnabled({ type: 'SCRUM', capabilities: { SPRINTS: { enabled: false } } }), false);
  // 모르면 모른다고 한다. 선택기를 숨길지는 호출부가 정한다
  assert.equal(readSprintsEnabled({ sprints: [] }), null);
  assert.equal(readSprintsEnabled(undefined), null);
  assert.equal(readSprintsEnabled('KANBAN'), null);
});

test('지난 스프린트 선택은 Kanban 보드에 만들지 않고, 답을 받기 전에 자리를 만들지 않는다', async () => {
  const source = await readFile('src/sites/jira/features/pastSprintView/runtime.ts', 'utf8');
  const reconcile = source.slice(source.indexOf('reconcile(context: PageContext)'));
  const kanban = reconcile.indexOf('if (sprintSupport === false) return;');
  const waiting = reconcile.indexOf('if (sprintSupport === undefined) return;');
  const mount = reconcile.indexOf('mount(context);');
  assert.ok(kanban > 0 && waiting > kanban && mount > waiting, 'Kanban·대기 판정이 자리 만들기보다 앞서야 한다');
  // 모르면(null) 예전처럼 보여 준다 — 스크럼 보드에서 선택기가 사라지는 쪽이 더 나쁘다
  assert.match(reconcile, /if \(sprintSupport !== true\) checkSprintSupport\(context\);/);
  // 페이지 상태만 읽는다. 보드를 여는 것만으로 API 요청을 보내지 않는다
  const check = source.slice(source.indexOf('function checkSprintSupport'));
  assert.match(check.slice(0, check.indexOf('\n  }\n')), /requestBoardSprintState\(/);
  assert.doesNotMatch(check.slice(0, check.indexOf('\n  }\n')), /fetchBoardSprints|fetchSprintIssues/);
});

test('편집기 되돌리기는 문서가 실제로 바뀌었을 때만 누른다', async () => {
  const source = await readFile('src/platform/editor/markdown-to-adf-runtime.ts', 'utf8');
  const fromGuard = source.slice(source.indexOf('export function hasEditorChanged'));
  const guard = fromGuard.slice(0, fromGuard.indexOf('\n}') + 2);
  // innerHTML 은 CodeMirror 클래스명 때문에 아무것도 안 바뀌어도 달라진다
  assert.doesNotMatch(guard, /innerHTML/);
  assert.match(guard, /countEditorNodes\(editor\) !== before\.nodeCount/);

  // 실행 취소를 부르는 자리는 모두 가드를 거친다(정의부 제외)
  const calls = source.split('await rollbackEditorChange(').slice(1);
  assert.equal(calls.length, 2);
  for (const line of source.split('\n').filter((l) => l.includes('await rollbackEditorChange('))) {
    assert.match(line, /hasEditorChanged\(editor, before\) && !await rollbackEditorChange/);
  }
});

test('업무 생성 템플릿 목록은 관리 화면이 생기기 전까지 관리 바닥 줄을 두지 않는다', async () => {
  const source = await readFile('src/sites/jira/features/createTemplateInsert/runtime.ts', 'utf8');
  assert.doesNotMatch(source, /inno-listbox__footer/);
  assert.doesNotMatch(source, /requestOpenSettings/);
});

test('Popup API 배지는 특정 사이트 이름을 박아 두지 않는다', async () => {
  const source = await readFile('src/popup/main.ts', 'utf8');
  const badge = source.slice(source.indexOf('class="network-badge"'), source.indexOf('>API</span>'));
  assert.doesNotMatch(badge, /Jira|Confluence|스프린트/);
});

test('자동채움 모달을 밖에서 닫아도 Escape 리스너가 남지 않는다', async () => {
  const source = await readFile('src/sites/amaranth/features/titleAutofill/modal.ts', 'utf8');
  const close = source.slice(source.indexOf('export function closeTitleAutofillModal'));
  assert.match(close.slice(0, close.indexOf('\n}')), /closeOpenModal\?\.\(\)/);
});

test('날짜 단축은 달을 옮길 때마다 직전 달과 비교해 기다린다', async () => {
  const source = await readFile('src/sites/jira/features/createQuickDates/runtime.ts', 'utf8');
  assert.doesNotMatch(source, /monthDistance\(now, target\) !== steps/);
  assert.match(source, /!isSameMonth\(now, before\)/);
});

/* ============================================================
 * Jira 댓글 Markdown 변환(2026-10-06)
 * ============================================================ */

test('Markdown 변환 공용 런타임은 편집기마다 버튼을 하나씩 맞춘다', async () => {
  const source = await readFile('src/platform/editor/markdown-to-adf-runtime.ts', 'utf8');
  // 대상이 하나라고 가정하지 않는다
  assert.match(source, /resolveTargets\(context: PageContext\): EditorTarget\[\]/);
  assert.doesNotMatch(source, /resolveTarget\(context/);
  const reconcile = source.slice(source.indexOf('reconcile(context: PageContext): void {'));
  // 이미 그 툴바에 같은 key 로 붙은 버튼은 다시 만들지 않는다 — 진행 중인 변환 라벨이 거기 있다
  assert.match(reconcile, /host\.parentElement === target\.toolbar/);
  assert.match(reconcile, /if \(!next\.includes\(host\)\) host\.remove\(\)/);
});

test('Jira 댓글 편집기는 그 편집기의 컨테이너 안에서만 툴바를 찾는다', async () => {
  const source = await readFile('src/sites/jira/features/editorMarkdownToAdf/runtime.ts', 'utf8');
  const fn = source.slice(source.indexOf('function resolveCommentTargets'), source.indexOf('export function'));
  // 새 댓글 칸과 기존 댓글 목록 안의 편집기만
  assert.match(fn, /editor\.closest\(`\$\{COMMENT_COMPOSER\}, \$\{COMMENT_LIST\}`\)/);
  // 설명은 따로 다룬다. 겹쳐 붙이지 않는다
  assert.match(fn, /if \(editor\.closest\(DESCRIPTION_EDITOR_CONTAINER\)\) continue/);
  // 편집기 하나를 담는 컨테이너 안에서 툴바를 찾는다. 짝이 불확실하면 붙이지 않는다
  assert.match(fn, /editor\.closest<HTMLElement>\(ISSUE_EDITOR\)/);
  assert.match(fn, /querySelectorAll\(EDITOR_PROSEMIRROR\)\.length !== 1/);
  assert.match(fn, /container\.querySelector<HTMLElement>\(EDITOR_PRIMARY_TOOLBAR\)/);
  assert.doesNotMatch(fn, /document\.querySelector<HTMLElement>\(EDITOR_PRIMARY_TOOLBAR\)/);
  // 저장은 누르지 않는다
  assert.doesNotMatch(source, /comment-save-button|\.click\(\)/);

  const selectors = await readFile('src/sites/jira/selectors.ts', 'utf8');
  assert.match(selectors, /ISSUE_EDITOR = '\[data-testid="issue\.component\.editor\.default-editor"\]'/);
  assert.match(selectors, /COMMENT_COMPOSER = '\[data-testid="issue\.activity\.comment"\]'/);
  assert.match(selectors, /COMMENT_LIST = '\[data-testid="issue\.activity\.comments-list"\]'/);
});

test('설명·댓글 Markdown 변환은 기능 ID 를 바꾸지 않는다', () => {
  const feature = findFeatureDescriptor('jira', 'editorMarkdownToAdf');
  assert.equal(feature.name, '설명·댓글 Markdown 변환');
  assert.match(feature.description, /댓글/);
});

test('물결표 하나는 취소선이 아니라 글자다', () => {
  const { doc } = markdownToAdf('1~3장 그리고 4~5장, ~~진짜 취소~~');
  const nodes = doc.content[0].content ?? [];
  const struck = nodes.filter((node) => node.marks?.some((mark) => mark.type === 'strike')).map((node) => node.text);
  assert.deepEqual(struck, ['진짜 취소']);
  // 범위 표기의 물결표와 그 사이 글자가 그대로 남는다
  assert.equal(nodes.map((node) => node.text ?? '').join(''), '1~3장 그리고 4~5장, 진짜 취소');
});

test('코드블럭 변환 결과는 붙여넣기용 HTML 과 트랜잭션용 ADF 를 함께 싣는다', () => {
  const payload = codeBlockMarkdownToAdfPayload('## 제목\n\n| a | b |\n| --- | --- |\n| 1 | 2 |');
  assert.match(payload.html, /<h2>제목<\/h2>/);
  assert.deepEqual(payload.adf.content.map((node) => node.type), ['heading', 'table']);
});

test('브리지는 구간을 ADF 로 트랜잭션 교체할 수 있다', async () => {
  const bridge = await readFile('src/platform/editor/main-world-bridge.ts', 'utf8');
  const block = bridge.slice(bridge.indexOf("if (action === 'replace-range')"), bridge.indexOf('const selectionClass'));
  // 붙여넣기를 거치지 않고 스키마로 노드를 만들어 바꾼다
  assert.match(block, /view\.state\.schema\.nodeFromJSON\(adf\)/);
  assert.match(block, /\.replaceWith\(from as number, \(endPos as number\) \+ \(endSize as number\), replacement\.content\)/);
  // 위치를 못 찾으면 아무것도 바꾸지 않고 실패한다
  assert.ok(block.indexOf('편집기 교체 구간 위치를 찾을 수 없습니다') < block.indexOf('view.dispatch('));
});

test('Jira 댓글은 트랜잭션으로, 설명은 붙여넣기로 넣는다', async () => {
  const jira = await readFile('src/sites/jira/features/editorMarkdownToAdf/runtime.ts', 'utf8');
  const comment = jira.slice(jira.indexOf('function resolveCommentTargets'), jira.indexOf('export function'));
  const description = jira.slice(jira.indexOf('function resolveDescriptionTarget'), jira.indexOf('function resolveCommentTargets'));
  assert.match(comment, /insertMode: 'transaction'/);
  // 설명은 실측으로 붙여넣기가 되는 편집기다. 편집기 자체 파서를 그대로 쓴다
  assert.doesNotMatch(description, /insertMode/);

  const runtime = await readFile('src/platform/editor/markdown-to-adf-runtime.ts', 'utf8');
  // 두 단계 모두 넣는 방법을 따른다
  assert.match(runtime, /if \(insertMode === 'transaction'\) \{\s*await replaceEditorRange\(editor, codeBlock, codeBlock, payload\.adf, 'codeBlock'\)/);
  assert.match(runtime, /await replaceEditorRange\(editor, first, last, convert\(run\.markdown\)\.adf\)/);
  assert.match(runtime, /\}, site\.siteName, insertMode\);/);
});

test('실행 취소는 그 편집기의 버튼을 누른다', async () => {
  const runtime = await readFile('src/platform/editor/markdown-to-adf-runtime.ts', 'utf8');
  const mermaid = await readFile('src/sites/confluence/features/editorMarkdownToAdf/mermaid-phase.ts', 'utf8');
  // 문서 전체의 첫 실행 취소를 누르면 함께 열린 다른 편집기 내용이 날아간다
  for (const source of [runtime, mermaid]) {
    assert.doesNotMatch(source, /ownerDocument\.querySelector<HTMLButtonElement>\(EDITOR_UNDO_BUTTON\)/);
  }
  assert.match(runtime, /const undoButton = findUndoButton\(editor\)/);
  assert.match(mermaid, /const undoButton = findUndoButton\(editor\)/);
  const finder = runtime.slice(runtime.indexOf('export function findUndoButton'));
  assert.match(finder.slice(0, finder.indexOf('\n}')), /for \(let node = editor\.parentElement; node; node = node\.parentElement\)/);
});

/* ============================================================
 * Jira 설명 Markdown 복사 — 이미지 포함(2026-10-12)
 * ============================================================ */

test('첨부 이미지 주소만 받는다', () => {
  assert.equal(isMediaImageUrl('https://media-cdn.atlassian.com/file/0b1c/image/cdn?token=x&width=720'), true);
  // 다른 오리진·다른 경로·잘못된 주소는 받지 않는다
  assert.equal(isMediaImageUrl('https://pms-innogrid.atlassian.net/file/0b1c/image'), false);
  assert.equal(isMediaImageUrl('https://media-cdn.atlassian.com.evil.example/file/0b1c'), false);
  assert.equal(isMediaImageUrl('https://media-cdn.atlassian.com/other/0b1c'), false);
  assert.equal(isMediaImageUrl('data:image/png;base64,AAAA'), false);
  assert.equal(isMediaImageUrl('not a url'), false);
});

test('이미지 바이트를 data URI 로 바꾼다 — 큰 배열도 조각으로', () => {
  const small = new Uint8Array([137, 80, 78, 71, 0, 255]);
  assert.equal(toDataUri('image/png', small), `data:image/png;base64,${Buffer.from(small).toString('base64')}`);
  // 0x8000 조각 경계를 넘는 크기에서도 Node 의 base64 와 같다
  const big = Uint8Array.from({ length: 0x8000 * 2 + 7 }, (_, index) => index % 256);
  assert.equal(bytesToBase64(big), Buffer.from(big).toString('base64'));
});

test('편집 중 복사는 첨부 media 를 받아 온 데이터로 넣고, 못 받은 것은 (이미지 첨부) 로 둔다', () => {
  const media = (id: string, alt: string) => ({
    type: 'mediaSingle',
    content: [{ type: 'media', attrs: { type: 'file', id, alt, collection: '' } }],
  });
  const { markdown } = adfToMarkdown({
    type: 'doc',
    version: 1,
    content: [media('a1', 'shot [1].png'), media('b2', 'missing.png')],
  } as never, { resolveMedia: (id) => (id === 'a1' ? 'data:image/png;base64,QUJD' : null) });

  // alt 의 대괄호는 이스케이프한다. 링크 텍스트가 끊기지 않게
  assert.match(markdown, /!\[shot \\\[1\\\]\.png\]\(data:image\/png;base64,QUJD\)/);
  assert.match(markdown, /\(이미지 첨부\)/);
  // 해석기가 없으면 지금처럼 (이미지 첨부)
  assert.doesNotMatch(adfToMarkdown({ type: 'doc', version: 1, content: [media('a1', 'x.png')] } as never).markdown, /data:/);
});

test('복사 라벨은 이미지가 있을 때 넣은 수를 보여준다', () => {
  assert.equal(describeCopyResult({ embedded: 0, total: 0 }), '복사됨');
  assert.equal(describeCopyResult({ embedded: 2, total: 3 }), '복사됨 · 이미지 2/3');
});

test('첨부 이미지 요청은 쿠키 없이 GET 만, 허용한 주소로만 보낸다', async () => {
  const source = await readFile('src/sites/jira/api/media.ts', 'utf8');
  assert.match(source, /method: 'GET', mode: 'cors', credentials: 'omit'/);
  assert.doesNotMatch(source, /method:\s*'(POST|PUT|PATCH|DELETE)'/);
  assert.doesNotMatch(source, /credentials: 'include'|chrome\.storage/);
  // 받기 전에 주소를 거른다
  assert.match(source, /const unique = \[\.\.\.new Set\(urls\.filter\(isMediaImageUrl\)\)\]/);
  assert.match(source, /export const MEDIA_ORIGIN = 'https:\/\/media-cdn\.atlassian\.com'/);

  // 네트워크를 쓰는 기능으로 표시돼 Popup 에 배지가 뜬다
  assert.equal(findFeatureDescriptor('jira', 'descriptionMarkdownCopy').usesNetwork, true);
  assert.equal(findFeatureDescriptor('jira', 'commentMarkdownCopy').usesNetwork, true);
  // 복사 버튼에서만 부른다. 읽기 경로는 공용 모듈 하나, 설명 편집 경로가 하나
  const runtime = await readFile('src/sites/jira/features/descriptionMarkdownCopy/runtime.ts', 'utf8');
  const shared = await readFile('src/sites/jira/rendererMarkdown.ts', 'utf8');
  assert.equal(runtime.split('await fetchMediaImagesAsDataUris(').length - 1, 1, '설명 편집 경로 한 번');
  assert.equal(shared.split('await fetchMediaImagesAsDataUris(').length - 1, 1, '읽기 경로 한 번');
  const comment = await readFile('src/sites/jira/features/commentMarkdownCopy/runtime.ts', 'utf8');
  const reconcile = comment.slice(comment.indexOf('reconcile(context: PageContext)'));
  assert.doesNotMatch(reconcile, /rendererToMarkdownWithImages|fetchMediaImagesAsDataUris/, '화면을 맞추는 것만으로는 받지 않는다');
  assert.match(comment.slice(0, comment.indexOf('reconcile(context: PageContext)')), /addEventListener\('click'[\s\S]*await rendererToMarkdownWithImages\(body\)/);
});

test('댓글 루트만 댓글 id 를 낸다 — 같은 접두사의 머리글·본문·바닥글은 아니다', () => {
  assert.equal(parseCommentId('issue-comment-base.ui.comment.ak-comment.67103'), '67103');
  assert.equal(parseCommentId('issue-comment-base.ui.comment.ak-comment.67103-body'), null);
  assert.equal(parseCommentId('issue-comment-base.ui.comment.ak-comment.67103-header'), null);
  assert.equal(parseCommentId('issue-comment-base.ui.comment.ak-comment.'), null);
  assert.equal(parseCommentId('issue.activity.comment'), null);
});

test('댓글 Markdown 복사는 읽기 상태 댓글마다 동작 줄에 하나씩 붙고, 사라진 댓글 것은 치운다', async () => {
  const source = await readFile('src/sites/jira/features/commentMarkdownCopy/runtime.ts', 'utf8');
  // 댓글 목록 안에서만 찾는다. 설명 렌더러를 댓글로 잡지 않는다
  assert.match(source, /`\$\{COMMENT_LIST\} \[data-testid\^="\$\{COMMENT_ITEM_TESTID_PREFIX\}"\]`/);
  // 본문 렌더러가 없으면(편집 중) 붙이지 않는다
  assert.match(source, /if \(!anchor \|\| !findCommentBody\(document, commentId\)\) continue;/);
  // 멱등: 제자리에 있으면 그대로 둔다
  assert.match(source, /if \(existing\?\.isConnected && existing\.parentElement === anchor\) continue;/);
  assert.match(source, /if \(seen\.has\(commentId\)\) continue;\n\s+host\.remove\(\);/);
  const content = await readFile('src/sites/jira/content.ts', 'utf8');
  assert.match(content, /createCommentMarkdownCopyRuntime\(\),/);
});

test('ERDCloud 광고 차단 경고 숨김은 기본이 켜짐이고 네트워크를 쓰지 않는다', () => {
  const descriptor = findFeatureDescriptor('erdcloud', 'adBlockWarningHide');
  assert.equal(descriptor.defaultEnabled, true);
  assert.equal(descriptor.usesNetwork, undefined);
  assert.equal(createDefaultSettings().sites.erdcloud.features.adBlockWarningHide?.enabled, true);
});

test('ERDCloud 경고 레이어는 지우지 않고 !important 로 숨긴다', async () => {
  const runtime = await readFile('src/sites/erdcloud/features/adBlockWarningHide/runtime.ts', 'utf8');
  const selectors = await readFile('src/sites/erdcloud/selectors.ts', 'utf8');
  // 사이트가 인라인 `display: flex` 를 준다. !important 시트 선언이어야 이긴다.
  assert.match(runtime, /display: none !important/);
  assert.match(selectors, /'\.ads-block-warning-overlay'/);
  // 지우면 사이트가 다음 주기에 다시 붙인다. 숨기기만 한다.
  assert.doesNotMatch(runtime, /AD_BLOCK_WARNING_OVERLAY\)[^;]*\.remove\(\)/);
  // 사이트 감지 코드·광고에는 손대지 않는다.
  assert.doesNotMatch(runtime, /adsbygoogle|<ins|innerHTML/);
});


test('업무 새로고침 — Relay refetch 를 이름이 아니라 모양으로 알아본다', () => {
  // 실측 모양: 인자 둘, 옵션 키 `UNSTABLE_renderPolicy` 를 읽는다(압축해도 속성 이름은 남는다)
  const refetch = function (variables: unknown, options: { UNSTABLE_renderPolicy?: string } | undefined) {
    return [variables, options?.UNSTABLE_renderPolicy];
  };
  assert.equal(isRelayRefetch(refetch), true);
  assert.equal(isRelayRefetch(function (a: unknown) { return (a as { UNSTABLE_renderPolicy?: string }).UNSTABLE_renderPolicy; }), false, '인자가 하나');
  assert.equal(isRelayRefetch(function (a: unknown, b: unknown) { return [a, b]; }), false, '옵션 키를 안 읽는다');
  assert.equal(isRelayRefetch('UNSTABLE_renderPolicy'), false);
});

test('업무 새로고침 — 대상 요소에서 위로 올라가 가장 가까운 refetch 를 hook 목록에서 찾는다', () => {
  const near = function (v: unknown, o: { UNSTABLE_renderPolicy?: string }) { return [v, o.UNSTABLE_renderPolicy]; };
  const far = function (v: unknown, o: { UNSTABLE_renderPolicy?: string }) { return [o.UNSTABLE_renderPolicy, v]; };
  const other = function (a: unknown, b: unknown) { return [a, b]; };
  // hook 은 연결 리스트다. useCallback 은 [함수, 의존성] 으로 남는다
  const hooks = (...states: unknown[]) => states.reduceRight<unknown>((next, memoizedState) => ({ memoizedState, next }), null);
  const workItem = { memoizedState: hooks({ current: 1 }, [other, []], [near, []]), return: { memoizedState: hooks([far, []]), return: null } };
  const element = { ['__reactFiber$abc']: { memoizedState: null, return: { memoizedState: 'div', return: workItem } } };
  assert.equal(findNearestRelayRefetch(element as unknown as Element), near);

  // 함수 그대로 남은 hook 도 받는다
  const direct = { ['__reactFiber$x']: { memoizedState: hooks(near), return: null } };
  assert.equal(findNearestRelayRefetch(direct as unknown as Element), near);

  assert.equal(findNearestRelayRefetch({ ['__reactFiber$x']: { memoizedState: hooks([other, []]), return: null } } as unknown as Element), null);
  assert.equal(findNearestRelayRefetch({} as Element), null);
  assert.equal(findNearestRelayRefetch(null), null);
});

test('업무 새로고침 — 브리지 응답을 결과로 읽고 버튼 라벨로 옮긴다', () => {
  assert.deepEqual(readIssueRefreshResponse({ requestId: 'r', ok: true }), { ok: true });
  assert.deepEqual(readIssueRefreshResponse({ ok: false, reason: 'not-found', message: '없음' }), { ok: false, reason: 'not-found', message: '없음' });
  // 모양이 깨지면 실패로 본다
  assert.deepEqual(readIssueRefreshResponse({ ok: 'yes', reason: 'weird' }), { ok: false, reason: 'failed' });

  assert.equal(describeRefreshResult({ ok: true }).label, '새로고침됨');
  assert.equal(describeRefreshResult({ ok: false, reason: 'not-found' }).label, '새로고침 불가');
  assert.equal(describeRefreshResult({ ok: false, reason: 'failed', message: '403' }).title, '403');
  assert.equal(describeRefreshResult({ ok: false, reason: 'timeout' }).label, '응답 없음');
  assert.ok(describeRefreshResult({ ok: false, reason: 'failed' }).holdMs > describeRefreshResult({ ok: true }).holdMs, '실패는 더 오래 보인다');
});

test('업무 새로고침 — 누를 때만 network-only 로 부르고, 편집 중에는 막는다', async () => {
  const runtime = await readFile('src/sites/jira/features/issueRefresh/runtime.ts', 'utf8');
  const bridge = await readFile('src/sites/jira/issueRefresh/mainBridge.ts', 'utf8');
  // 화면을 맞추는 것만으로는 부르지 않는다
  const reconcile = runtime.slice(runtime.indexOf('reconcile(context: PageContext)'));
  assert.doesNotMatch(reconcile, /requestIssueRefresh|refresh\(/);
  assert.match(runtime, /button\.addEventListener\('click'[\s\S]*void refresh\(document, anchor\)/);
  // 클릭 시점에도 편집 여부를 다시 본다
  assert.match(runtime, /if \(busy \|\| hasOpenEditor\(document\)\) return;/);
  // 설명 줄이 role=button 필드 안이다. 전파를 끊는다
  assert.match(runtime, /isolateFromDescriptionField\(next\)/);
  // 저장소 값이 아니라 서버에서 다시 받는다
  assert.match(bridge, /fetchPolicy: 'network-only'/);
  // 우리 코드는 요청을 만들지 않는다 — Jira 자기 refetch 를 부를 뿐이다
  assert.doesNotMatch(bridge + runtime, /\bfetch\s*\(/);

  assert.equal(findFeatureDescriptor('jira', 'issueRefresh').usesNetwork, true);
  assert.equal(findFeatureDescriptor('jira', 'issueRefresh').defaultEnabled, true);
  const content = await readFile('src/sites/jira/content.ts', 'utf8');
  assert.match(content, /createIssueRefreshRuntime\(\),/);
  const main = await readFile('src/sites/jira/main.ts', 'utf8');
  assert.match(main, /installIssueRefreshBridge\(\);/);
});
