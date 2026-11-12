import { findFeatureDescriptor, findSiteDescriptor, SITES } from '../catalog/sites';
import {
  addCustomTag,
  normalizePrefixTagOptions,
  removeCustomTag,
  renameCustomTag,
  resolvePrefixTags,
  setBuiltInVisibility,
  setCustomVisibility,
} from '../sites/jira/features/backlogSlashTemplate/contracts';
import { normalizeEditLockOptions } from '../sites/jira/features/descriptionEditLock/contracts';
import { FEATURE_IDS, SITE_IDS, type FeatureId, type SiteId } from '../catalog/types';
import { createDefaultSettings } from '../platform/settings/defaults';
import {
  getSettings,
  resetAllSettings,
  resetFeatureSettings,
  SETTINGS_STORAGE_KEY,
  setFeatureEnabled,
  setFeatureOptions,
  setSiteEnabled,
} from '../platform/settings/repository';
import type { ExtensionSettingsV1 } from '../platform/settings/types';
import {
  applyTitleTextEdits,
  formNamesForSettings,
  normalizeTitleAutofillOptions,
  normalizeTitleAutofillText,
  TITLE_AUTOFILL_MAX_LENGTH,
} from '../sites/amaranth/features/titleAutofill/contracts';
import { featureRoute, parsePopupRoute, siteRoute, type PopupRoute } from './router';

const appElement = document.querySelector<HTMLElement>('#app');
if (!appElement) throw new Error('Popup root를 찾을 수 없습니다.');
const app: HTMLElement = appElement;

let settings: ExtensionSettingsV1 = createDefaultSettings();

type SaveFeedbackStatus = 'saving' | 'saved' | 'error';

interface SaveFeedback {
  key: string;
  status: SaveFeedbackStatus;
}

let saveFeedback: SaveFeedback | null = null;
let saveFeedbackTimer: number | null = null;

const SITE_ICON_URLS: Record<SiteId, string> = {
  amaranth: new URL('./assets/amaranth-favicon.png', import.meta.url).href,
  jira: new URL('./assets/jira-favicon.png', import.meta.url).href,
  confluence: new URL('./assets/confluence-favicon.png', import.meta.url).href,
  githubEnterprise: new URL('./assets/github-enterprise-favicon.png', import.meta.url).href,
  gitlab: new URL('./assets/gitlab-favicon.png', import.meta.url).href,
  erdcloud: new URL('./assets/erdcloud-favicon.png', import.meta.url).href,
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function isSiteId(value: string | undefined): value is SiteId {
  return value !== undefined && SITE_IDS.some((siteId) => siteId === value);
}

function isFeatureId(value: string | undefined): value is FeatureId {
  return value !== undefined && FEATURE_IDS.some((featureId) => featureId === value);
}

function renderToggle(
  checked: boolean,
  label: string,
  attributes: string,
  disabled = false,
): string {
  return `
    <label class="switch" title="${escapeHtml(label)}">
      <input type="checkbox" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} ${attributes} aria-label="${escapeHtml(label)}" />
      <span class="switch-track" aria-hidden="true"></span>
    </label>
  `;
}

function renderTabs(active: 'features' | 'settings'): string {
  return `
    <nav class="tabs" aria-label="Popup 메뉴">
      <button type="button" class="tab ${active === 'features' ? 'is-active' : ''}" data-route="#/">편의기능</button>
      <button type="button" class="tab ${active === 'settings' ? 'is-active' : ''}" data-route="#/settings">설정</button>
    </nav>
  `;
}

function renderSiteList(): string {
  const cards = SITES.map((site) => {
    const siteSettings = settings.sites[site.id];
    const enabledCount = site.features.filter(
      (feature) => siteSettings.features[feature.id]?.enabled === true,
    ).length;

    return `
      <article class="site-card ${siteSettings.enabled ? '' : 'is-disabled'}" style="--site-color:${site.color}">
        <button type="button" class="card-body" data-route="${siteRoute(site.id)}">
          <span class="site-icon" aria-hidden="true">
            <img class="site-icon-image" src="${SITE_ICON_URLS[site.id]}" alt="" width="32" height="32" />
          </span>
          <span class="card-copy">
            <strong>${escapeHtml(site.name)}</strong>
            <span class="host-row">
              ${escapeHtml(site.hostLabel)}
              <span class="external-symbol" aria-hidden="true">↗</span>
            </span>
          </span>
        </button>
        <button type="button" class="site-open-button" data-open-origin="${site.origin}" aria-label="${escapeHtml(site.name)} 열기">↗</button>
        <span class="feature-count">${enabledCount}/${site.features.length}</span>
        ${renderToggle(
          siteSettings.enabled,
          `${site.name} 전체 기능`,
          `data-site-toggle data-site-id="${site.id}"`,
        )}
        <button type="button" class="icon-button" data-route="${siteRoute(site.id)}" aria-label="${escapeHtml(site.name)} 상세">›</button>
      </article>
    `;
  }).join('');

  return `
    <header class="brand-header"><h1>Inno Extension</h1></header>
    ${renderTabs('features')}
    <section class="page-content site-list" aria-label="사이트별 편의기능">${cards}</section>
  `;
}

function renderPageHeader(title: string, backRoute: string): string {
  return `
    <header class="page-header">
      <button type="button" class="back-button" data-route="${backRoute}" aria-label="뒤로">‹</button>
      <h1>${escapeHtml(title)}</h1>
    </header>
  `;
}

function renderSiteDetail(siteId: SiteId): string {
  const site = findSiteDescriptor(siteId);
  const siteSettings = settings.sites[siteId];
  const featureCards = site.features.map((feature) => {
    const featureSettings = siteSettings.features[feature.id];
    const route = featureRoute(siteId, feature.id);
    return `
      <article class="feature-card ${siteSettings.enabled ? '' : 'is-site-disabled'}">
        <button type="button" class="feature-body" data-route="${route}">
          <strong>${escapeHtml(feature.name)}${feature.usesNetwork ? '<span class="network-badge" title="이 기능은 사이트 API 를 읽기만 합니다. 기능을 실제로 쓸 때만 요청합니다.">API</span>' : ''}</strong>
          <span>${escapeHtml(feature.description)}</span>
          <small>적용 범위: <code>${escapeHtml(feature.routeSummary)}</code></small>
        </button>
        ${renderToggle(
          featureSettings?.enabled === true,
          feature.name,
          `data-feature-toggle data-site-id="${siteId}" data-feature-id="${feature.id}"`,
        )}
        <button type="button" class="icon-button" data-route="${route}" aria-label="${escapeHtml(feature.name)} 상세">›</button>
      </article>
    `;
  }).join('');

  return `
    ${renderPageHeader(site.name, '#/')}
    <section class="page-content">
      <div class="section-heading">
        <span>기능 목록</span>
        ${renderToggle(
          siteSettings.enabled,
          `${site.name} 전체 기능`,
          `data-site-toggle data-site-id="${siteId}"`,
        )}
      </div>
      ${siteSettings.enabled ? '' : '<p class="notice">사이트 전체 기능이 꺼져 있습니다. 하위 설정은 그대로 보존됩니다.</p>'}
      <div class="feature-list">${featureCards}</div>
    </section>
  `;
}

function renderFeatureOptions(siteId: SiteId, featureId: FeatureId): string {
  if (siteId === 'confluence' && featureId === 'pageMarkdownAppend') {
    const siteSettings = settings.sites.confluence;
    const enabled = siteSettings.enabled && siteSettings.features[featureId]?.enabled === true;
    // Popup에서 ADF JSON을 미리 보던 변환기는 제거했다. 결과를 문서에 넣을 방법이 없어
    // 편집기 버튼과 역할이 겹쳤고, 두 경로의 Markdown 해석 규칙이 달라 오해를 만들었다.
    return `
      <div class="option-fields">
        ${enabled ? '' : '<p class="notice">서비스와 이 기능을 켜야 변환 버튼이 나타납니다.</p>'}
        <div class="editor-converter-guide">
          <strong>Confluence 편집 화면</strong>
          <p><code>edit-v2</code> 편집기 toolbar의 <code>Markdown 변환</code> 버튼으로 본문의 Markdown 원문을 편집 콘텐츠로 바꿀 수 있습니다. 이미 서식화된 본문은 변환하지 않습니다.</p>
        </div>
      </div>
    `;
  }

  if (siteId === 'amaranth' && featureId === 'titleAutofill') {
    const titleOptions = normalizeTitleAutofillOptions(settings.sites.amaranth.features.titleAutofill?.options);
    const titleText = titleOptions.titleText;
    const formRows = formNamesForSettings(titleOptions).map((name) => `
          <label>
            <span>${escapeHtml(name)}</span>
            <input
              type="text"
              data-title-form="${escapeHtml(name)}"
              value="${escapeHtml(titleOptions.titleTextsByForm[name] ?? '')}"
              maxlength="${TITLE_AUTOFILL_MAX_LENGTH}"
              placeholder="비우면 기본 문구"
            />
          </label>`).join('');
    const filledForms = Object.keys(titleOptions.titleTextsByForm).length;
    const feedback = saveFeedback?.key === `${siteId}.${featureId}`
      ? saveFeedback.status
      : null;
    const saveLabel = feedback === 'saving'
      ? '저장 중…'
      : feedback === 'saved'
        ? '✓ 저장됨'
        : feedback === 'error'
          ? '저장 실패 · 다시 시도'
          : '저장';
    return `
      <div class="option-fields" data-options-form data-site-id="amaranth" data-feature-id="titleAutofill">
        <label>
          <span>기본 문구</span>
          <input
            type="text"
            data-option="titleText"
            data-option-kind="string"
            value="${escapeHtml(titleText)}"
            maxlength="${TITLE_AUTOFILL_MAX_LENGTH}"
            placeholder="예: 연차휴가 신청"
          />
          <small>양식별 문구가 없을 때 씁니다. 근태신청서 제목 옆 ⚙ 버튼에서도 고칠 수 있습니다.</small>
        </label>
        <details class="title-forms" ${filledForms ? 'open' : ''}>
          <summary>양식별 문구 (${filledForms}/${formNamesForSettings(titleOptions).length})</summary>
          <div class="option-fields">${formRows}</div>
        </details>
        <button
          type="button"
          class="secondary-button option-save-button ${feedback ? `is-${feedback}` : ''}"
          data-save-feature-options
          aria-live="polite"
          ${feedback === 'saving' || feedback === 'saved' ? 'disabled' : ''}
        >${saveLabel}</button>
      </div>
    `;
  }

  if (siteId === 'jira' && featureId === 'descriptionEditLock') {
    // Jira 화면의 스위치와 **같은 값**이다. 어느 쪽에서 바꿔도 다른 쪽이 따라온다.
    const { locked } = normalizeEditLockOptions(settings.sites.jira.features.descriptionEditLock?.options);
    const enabled = settings.sites.jira.enabled
      && settings.sites.jira.features.descriptionEditLock?.enabled === true;
    return `
      <div class="option-fields">
        ${enabled ? '' : '<p class="notice">서비스와 이 기능을 켜야 Jira 화면에 스위치가 나타나고 막기가 적용됩니다.</p>'}
        <div class="detail-summary">
          <div>
            <strong>클릭 편집 방지</strong>
            <p>켜면 설명 본문을 클릭해도 편집으로 들어가지 않습니다. 설명 옆 <code>편집</code> 버튼으로 들어갑니다. 링크와 펼치기는 그대로 동작합니다.</p>
          </div>
          ${renderToggle(locked, '클릭 편집 방지', 'data-edit-lock-toggle')}
        </div>
      </div>
    `;
  }

  if (siteId === 'jira' && featureId === 'backlogSlashTemplate') {
    const options = normalizePrefixTagOptions(
      settings.sites.jira.features.backlogSlashTemplate?.options,
    );
    const tags = resolvePrefixTags(options);
    const visibleCount = tags.filter((tag) => tag.visible).length;

    const rows = tags.map((tag) => `
      <tr${tag.visible ? '' : ' class="is-hidden"'}>
        <td class="prefix-tag-name"><code>${escapeHtml(tag.label)}</code></td>
        <td class="prefix-tag-visible">
          <label class="switch">
            <input
              type="checkbox"
              data-prefix-tag-visible="${escapeHtml(tag.label)}"
              data-built-in="${tag.builtIn}"
              aria-label="${escapeHtml(tag.label)} 표시"
              ${tag.visible ? 'checked' : ''}
            />
            <span class="switch-track" aria-hidden="true"></span>
          </label>
        </td>
        <td class="prefix-tag-manage">
          ${tag.builtIn
            ? '<span class="prefix-tag-badge" title="확장이 기본 제공합니다. 숨길 수는 있지만 삭제할 수 없습니다.">기본</span>'
            : `<button type="button" class="link-button" data-prefix-tag-rename="${escapeHtml(tag.label)}">수정</button>
               <button type="button" class="link-button is-danger" data-prefix-tag-remove="${escapeHtml(tag.label)}">삭제</button>`}
        </td>
      </tr>
    `).join('');

    return `
      <div class="option-fields">
        <div class="prefix-tag-panel">
          <div class="prefix-tag-head">
            <strong>prefix 태그</strong>
            <span>${visibleCount} / ${tags.length} 표시</span>
          </div>
          <p>백로그에서 업무를 추가할 때 <code>/</code>를 입력하면 켜둔 태그가 나타납니다.</p>
          <table class="prefix-tag-table">
            <thead>
              <tr><th scope="col">이름</th><th scope="col">표시</th><th scope="col">관리</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="prefix-tag-add">
            <input
              type="text"
              data-prefix-tag-new
              placeholder="예: [Database]"
              maxlength="60"
              aria-label="추가할 prefix 태그"
            />
            <button type="button" class="secondary-button" data-prefix-tag-add>추가</button>
          </div>
          <small><strong>기본</strong> 태그는 숨길 수만 있고 삭제할 수 없습니다. 직접 추가한 태그는 수정·삭제할 수 있습니다.</small>
        </div>
      </div>
    `;
  }

  return '<p class="empty-options">이 기능에는 별도의 추가 옵션이 없습니다.</p>';
}

function renderFeatureDetail(siteId: SiteId, featureId: FeatureId): string {
  const site = findSiteDescriptor(siteId);
  const feature = findFeatureDescriptor(siteId, featureId);
  const featureSettings = settings.sites[siteId].features[featureId];

  return `
    ${renderPageHeader(feature.name, siteRoute(siteId))}
    <section class="page-content feature-detail">
      <div class="detail-summary">
        <div>
          <span class="eyebrow">${escapeHtml(site.name)}</span>
          <p>${escapeHtml(feature.description)}</p>
        </div>
        ${renderToggle(
          featureSettings?.enabled === true,
          feature.name,
          `data-feature-toggle data-site-id="${siteId}" data-feature-id="${featureId}"`,
        )}
      </div>
      <div class="route-box">
        <span>적용 범위</span>
        <code>${escapeHtml(feature.routeSummary)}</code>
      </div>
      <section class="settings-card">
        <h2>상세 설정</h2>
        ${renderFeatureOptions(siteId, featureId)}
      </section>
      <button type="button" class="secondary-button" data-reset-feature data-site-id="${siteId}" data-feature-id="${featureId}">이 기능을 기본값으로 초기화</button>
    </section>
  `;
}

function renderGeneralSettings(): string {
  const manifest = chrome.runtime.getManifest();
  return `
    <header class="brand-header"><h1>Inno Extension</h1></header>
    ${renderTabs('settings')}
    <section class="page-content settings-page">
      <div class="settings-card">
        <h2>확장 프로그램 정보</h2>
        <dl>
          <div><dt>버전</dt><dd>${escapeHtml(manifest.version)}</dd></div>
          <div><dt>지원 사이트</dt><dd>${SITES.length}개</dd></div>
          <div><dt>등록 기능</dt><dd>${SITES.reduce((count, site) => count + site.features.length, 0)}개</dd></div>
        </dl>
      </div>
      <div class="settings-card danger-zone">
        <h2>설정 초기화</h2>
        <p>사이트와 기능 설정을 설치 기본값으로 되돌립니다.</p>
        <button type="button" class="secondary-button" data-reset-all>전체 설정 초기화</button>
      </div>
    </section>
  `;
}

function renderRoute(route: PopupRoute): string {
  if (route.page === 'settings') return renderGeneralSettings();
  if (route.page === 'site') return renderSiteDetail(route.siteId);
  if (route.page === 'feature') return renderFeatureDetail(route.siteId, route.featureId);
  return renderSiteList();
}

/** 다시 그려도 값을 이어받을 입력칸의 이름. 이름이 없는 칸은 보존하지 않는다 */
function draftKey(element: Element): string | null {
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) return null;
  if (element.type === 'checkbox') return null;
  if (element.dataset.option) return `option:${element.dataset.option}`;
  if (element.dataset.titleForm) return `title-form:${element.dataset.titleForm}`;
  if (element.hasAttribute('data-prefix-tag-new')) return 'prefix-tag-new';
  return null;
}

interface RenderOptions {
  /**
   * 입력 중이던 값과 커서를 보존한다.
   *
   * **사용자가 한 동작이 아닌 이유로 다시 그릴 때만** 켠다 — 다른 탭에서 설정이 바뀌었거나
   * 저장 피드백 타이머가 끝났을 때다. 그때 통째로 다시 그리면 치던 글자가 사라진다. e2e 에서
   * 저장 피드백 타이머가 새 prefix 태그 입력칸을 지우는 것으로 잡았다.
   *
   * 사용자 동작(추가 버튼 등)이 부른 렌더에서는 끈다. 추가한 뒤 입력칸이 비어야 한다.
   */
  preserveDrafts?: boolean;
}

async function render(options: RenderOptions = {}): Promise<void> {
  settings = await getSettings();
  const route = parsePopupRoute(window.location.hash);

  const drafts = new Map<string, string>();
  let focused: { key: string; start: number | null; end: number | null } | null = null;
  if (options.preserveDrafts) {
    for (const element of app.querySelectorAll('input, textarea')) {
      const key = draftKey(element);
      if (key) drafts.set(key, (element as HTMLInputElement).value);
    }
    const active = document.activeElement;
    const activeKey = active ? draftKey(active) : null;
    if (activeKey) {
      const field = active as HTMLInputElement;
      focused = { key: activeKey, start: field.selectionStart, end: field.selectionEnd };
    }
  }

  app.innerHTML = renderRoute(route);

  if (!options.preserveDrafts) return;
  for (const element of app.querySelectorAll('input, textarea')) {
    const key = draftKey(element);
    if (!key || !drafts.has(key)) continue;
    const field = element as HTMLInputElement;
    field.value = drafts.get(key) ?? field.value;
    if (focused?.key === key) {
      field.focus();
      if (focused.start !== null && focused.end !== null) field.setSelectionRange(focused.start, focused.end);
    }
  }
}

function parseList(value: string): string[] {
  return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];
}

function collectFeatureOptions(form: HTMLElement): Record<string, unknown> {
  const optionInputs = form.querySelectorAll<HTMLInputElement>('[data-option]');
  const options: Record<string, unknown> = {};
  for (const optionInput of optionInputs) {
    if (!optionInput.dataset.option) continue;
    options[optionInput.dataset.option] = optionInput.dataset.optionKind === 'string'
      ? normalizeTitleAutofillText(optionInput.value)
      : parseList(optionInput.value);
  }

  // 자동채움 양식별 문구. 비운 칸은 지운다 — 그 양식은 기본 문구를 쓴다
  const formInputs = [...form.querySelectorAll<HTMLInputElement>('[data-title-form]')];
  if (formInputs.length) {
    const current = normalizeTitleAutofillOptions(settings.sites.amaranth.features.titleAutofill?.options);
    Object.assign(options, applyTitleTextEdits(
      current,
      typeof options.titleText === 'string' ? options.titleText : current.titleText,
      formInputs.map((input) => [input.dataset.titleForm ?? '', input.value] as [string, string]),
    ));
  }
  return options;
}

/**
 * prefix 태그 설정을 바꿔 저장한다.
 *
 * 저장할 때마다 `normalizePrefixTagOptions`를 거치므로 형식이 깨진 값이 들어가지 않는다.
 */
async function updatePrefixTagOptions(
  change: (options: ReturnType<typeof normalizePrefixTagOptions>) =>
    ReturnType<typeof normalizePrefixTagOptions>,
): Promise<void> {
  const current = normalizePrefixTagOptions(
    settings.sites.jira.features.backlogSlashTemplate?.options,
  );
  const next = normalizePrefixTagOptions(change(current));
  await setFeatureOptions('jira', 'backlogSlashTemplate', { ...next });
  await render();
}

async function saveFeatureOptions(form: HTMLElement): Promise<void> {
  if (!isSiteId(form.dataset.siteId) || !isFeatureId(form.dataset.featureId)) return;
  await setFeatureOptions(
    form.dataset.siteId,
    form.dataset.featureId,
    collectFeatureOptions(form),
  );
}

async function saveFeatureOptionsWithFeedback(form: HTMLElement): Promise<void> {
  if (!isSiteId(form.dataset.siteId) || !isFeatureId(form.dataset.featureId)) return;

  const siteId = form.dataset.siteId;
  const featureId = form.dataset.featureId;
  const key = `${siteId}.${featureId}`;
  const options = collectFeatureOptions(form);

  if (saveFeedbackTimer !== null) window.clearTimeout(saveFeedbackTimer);
  saveFeedback = { key, status: 'saving' };
  await render();

  try {
    await setFeatureOptions(siteId, featureId, options);
    saveFeedback = { key, status: 'saved' };
  } catch (error) {
    console.error(`[Inno Extension] ${key} 설정 저장 실패`, error);
    saveFeedback = { key, status: 'error' };
  }
  await render();

  if (saveFeedback.status === 'saved') {
    saveFeedbackTimer = window.setTimeout(() => {
      if (saveFeedback?.key === key) {
        saveFeedback = null;
        void render({ preserveDrafts: true });
      }
      saveFeedbackTimer = null;
    }, 1600);
  }
}

app.addEventListener('click', async (event) => {
  const target = event.target instanceof Element
    ? event.target.closest<HTMLElement>('[data-route], [data-open-origin], [data-save-feature-options], [data-reset-feature], [data-reset-all], [data-prefix-tag-add], [data-prefix-tag-rename], [data-prefix-tag-remove]')
    : null;
  if (!target) return;

  if (target.hasAttribute('data-prefix-tag-add')) {
    const field = app.querySelector<HTMLInputElement>('[data-prefix-tag-new]');
    const label = field?.value ?? '';
    // 저장 전에 비운다. 저장이 부르는 두 렌더(이 동작의 렌더, 저장소 변경 렌더)가 경합해서
    // 값 보존 쪽이 늦게 끝나면 방금 추가한 글자가 입력칸에 되살아난다.
    if (field) field.value = '';
    if (label.trim()) await updatePrefixTagOptions((options) => addCustomTag(options, label));
    return;
  }

  if (target.dataset.prefixTagRename) {
    const from = target.dataset.prefixTagRename;
    const to = window.prompt('prefix 태그 수정', from);
    // 취소하면 null 이다. 빈 문자열로 지워지지 않게 구분한다.
    if (to !== null && to.trim()) {
      await updatePrefixTagOptions((options) => renameCustomTag(options, from, to));
    }
    return;
  }

  if (target.dataset.prefixTagRemove) {
    const label = target.dataset.prefixTagRemove;
    if (window.confirm(`prefix 태그 ${label} 을(를) 삭제할까요?`)) {
      await updatePrefixTagOptions((options) => removeCustomTag(options, label));
    }
    return;
  }

  if (target.dataset.openOrigin) {
    await chrome.tabs.create({ url: target.dataset.openOrigin });
    return;
  }

  if (target.dataset.route) {
    window.location.hash = target.dataset.route.replace(/^#/, '');
    return;
  }

  if (target.hasAttribute('data-reset-all')) {
    await resetAllSettings();
    await render();
    return;
  }

  if (target.hasAttribute('data-save-feature-options')) {
    const form = target.closest<HTMLElement>('[data-options-form]');
    if (form) await saveFeatureOptionsWithFeedback(form);
    return;
  }

  const { siteId, featureId } = target.dataset;
  if (target.hasAttribute('data-reset-feature') && isSiteId(siteId) && isFeatureId(featureId)) {
    await resetFeatureSettings(siteId, featureId);
    await render();
  }
});

app.addEventListener('change', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;

  if (target.dataset.prefixTagVisible) {
    const label = target.dataset.prefixTagVisible;
    const visible = target.checked;
    const builtIn = target.dataset.builtIn === 'true';
    await updatePrefixTagOptions((options) => (builtIn
      ? setBuiltInVisibility(options, label, visible)
      : setCustomVisibility(options, label, visible)));
    return;
  }

  if (target.hasAttribute('data-edit-lock-toggle')) {
    await setFeatureOptions('jira', 'descriptionEditLock', { locked: target.checked });
    await render();
    return;
  }

  if (target.hasAttribute('data-site-toggle') && isSiteId(target.dataset.siteId)) {
    await setSiteEnabled(target.dataset.siteId, target.checked);
    await render();
    return;
  }

  if (target.hasAttribute('data-feature-toggle')
    && isSiteId(target.dataset.siteId)
    && isFeatureId(target.dataset.featureId)) {
    await setFeatureEnabled(target.dataset.siteId, target.dataset.featureId, target.checked);
    await render();
    return;
  }

  // 글 입력칸은 저장 버튼으로만 저장한다
  if (target.dataset.optionKind === 'string' || target.dataset.titleForm !== undefined) return;
  const form = target.closest<HTMLElement>('[data-options-form]');
  if (form) await saveFeatureOptions(form);
});

window.addEventListener('hashchange', () => void render());
chrome.storage.onChanged.addListener((changes, areaName) => {
  // 다른 탭(예: Jira 화면의 스위치)에서 바뀐 것이다. 입력 중이던 값은 지키면서 다시 그린다
  if (areaName === 'sync' && changes[SETTINGS_STORAGE_KEY]) void render({ preserveDrafts: true });
});

void render();
