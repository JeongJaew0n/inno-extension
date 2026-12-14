import type { FeatureRuntime, PageContext } from '../../../../platform/runtime/types';
import { FEATURE_ROOT_ATTRIBUTE } from '../../../../platform/runtime/featureRoot';
import { DESIGN_TOKENS } from '../../../../platform/design/tokens';
import { BUTTON_CSS } from '../../../../platform/design/parts';
import {
  TOKEN_FORM,
  TOKEN_PAGE_SUBHEAD,
  TOKEN_PERMISSION_INPUT,
  TOKEN_PERMISSION_ITEM,
  TOKEN_PERMISSION_MENU,
  TOKEN_PERMISSION_PRESET_ROOT,
  TOKEN_REPOSITORY_ACCESS_RADIO,
} from '../../selectors';
import {
  REPOSITORY_ACCESS_VALUE,
  describeResult,
  failedResult,
  isTokenCreateRoute,
  permissionKeyFromInputName,
  planPreset,
  toSection,
  type PermissionRow,
  type TokenPresetResult,
} from './contracts';

/**
 * 토큰 생성 화면의 **권한 프리셋 적용** 버튼.
 *
 * 권한 행마다 있는 메뉴의 항목을 눌러 값을 고른다. 숨은 값을 직접 쓰지 않는다 —
 * 그러면 버튼 글자 · 선택 수 요약 · 필수 표시가 화면과 어긋난다. 클릭은 GitHub 자기 처리기를 탄다.
 * `Generate token` 은 누르지 않는다.
 *
 * docs/plans/github-token-permission-preset/spec.md
 */

const HOST_SELECTOR = `[${FEATURE_ROOT_ATTRIBUTE}="${TOKEN_PERMISSION_PRESET_ROOT}"]`;
const BUTTON_LABEL = '권한 프리셋 적용';

/** 이 런타임이 만들어 리스너가 살아 있는 host. 다시 그려진 복제본과 구분한다 */
const liveHosts = new WeakSet<Element>();

const STYLE = `
:host{display:block;margin:var(--inno-space-3) 0}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--inno-space-2);font-family:var(--inno-font)}
.hint{color:var(--inno-on-surface-variant);font-size:var(--inno-label-md)}
.result{margin:var(--inno-space-1) 0 0;padding:0;list-style:none;font-family:var(--inno-font);font-size:var(--inno-label-md);line-height:1.5}
.result[hidden]{display:none}
.result[data-tone="ok"]{color:var(--inno-primary)}
.result[data-tone="warn"]{color:var(--inno-tertiary)}
.result[data-tone="fail"]{color:var(--inno-error)}
`;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface MenuEntry {
  row: PermissionRow;
  input: HTMLInputElement;
  items: HTMLElement[];
}

/** 폼 안의 권한 메뉴를 읽는다. 숨은 값이 없는 메뉴(소유자 · 만료일 등)는 건너뛴다 */
function readMenus(form: Element): MenuEntry[] {
  const entries: MenuEntry[] = [];
  for (const menu of form.querySelectorAll(TOKEN_PERMISSION_MENU)) {
    const input = menu.querySelector<HTMLInputElement>(TOKEN_PERMISSION_INPUT);
    const key = permissionKeyFromInputName(input?.name);
    if (!input || !key) continue;
    const items = [...menu.querySelectorAll<HTMLElement>(TOKEN_PERMISSION_ITEM)];
    entries.push({
      input,
      items,
      row: {
        key,
        section: toSection(items[0]?.getAttribute('data-resource-parent')),
        available: items.map((item) => item.getAttribute('data-value') ?? ''),
      },
    });
  }
  return entries;
}

/** 저장소 접근 범위를 All repositories 로. 라디오가 없으면 false */
function selectRepositoryAccess(form: Element): boolean {
  const radio = [...form.querySelectorAll<HTMLInputElement>(TOKEN_REPOSITORY_ACCESS_RADIO)]
    .find((input) => input.value === REPOSITORY_ACCESS_VALUE);
  if (!radio) return false;
  if (!radio.checked) radio.click();
  return radio.checked;
}

export async function applyTokenPreset(document: Document): Promise<TokenPresetResult> {
  const form = document.querySelector(TOKEN_FORM);
  if (!form) return failedResult('토큰 생성 폼을 찾지 못했습니다. 바뀐 것은 없습니다.');

  const entries = readMenus(form);
  if (entries.length === 0) {
    return failedResult('권한 목록을 찾지 못했습니다. 화면이 다 그려진 뒤 다시 누르세요. 바뀐 것은 없습니다.');
  }

  const plan = planPreset(entries.map((entry) => entry.row));
  const scopeSelected = selectRepositoryAccess(form);

  for (const entry of entries) {
    const target = plan.targets.get(entry.row.key);
    if (!target || entry.input.value === target) continue;
    entry.items.find((item) => item.getAttribute('data-value') === target)?.click();
  }

  // 메뉴 처리기가 숨은 값을 고친 뒤에 확인한다
  await wait(50);
  const mismatched = entries
    .filter((entry) => {
      const target = plan.targets.get(entry.row.key);
      return !!target && entry.input.value !== target;
    })
    .map((entry) => entry.row.key);

  return { ok: true, stats: plan.stats, scopeSelected, mismatched, skipped: plan.skipped };
}

function createHost(document: Document): HTMLDivElement {
  const host = document.createElement('div');
  host.setAttribute(FEATURE_ROOT_ATTRIBUTE, TOKEN_PERMISSION_PRESET_ROOT);

  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>${DESIGN_TOKENS}${BUTTON_CSS}${STYLE}</style>
    <div class="row">
      <button type="button" class="inno-btn inno-btn--outlined inno-btn--md" data-action="apply">${BUTTON_LABEL}</button>
      <span class="hint">개발·배포·관리 권한을 한 번에 선택합니다. 리소스 소유자를 먼저 고르세요. 생성은 직접 누르세요.</span>
    </div>
    <ul class="result" hidden></ul>
  `;

  const button = shadow.querySelector<HTMLButtonElement>('[data-action="apply"]');
  const result = shadow.querySelector<HTMLUListElement>('.result');
  if (button && result) {
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (button.disabled) return;

      button.disabled = true;
      button.textContent = '적용 중…';
      result.hidden = true;

      let outcome: ReturnType<typeof describeResult>;
      try {
        outcome = describeResult(await applyTokenPreset(document));
      } catch (error) {
        outcome = describeResult(failedResult(`권한을 선택하지 못했습니다: ${String((error as Error)?.message ?? error)}`));
      }

      result.replaceChildren(...outcome.lines.map((line) => {
        const item = document.createElement('li');
        item.textContent = line;
        return item;
      }));
      result.dataset.tone = outcome.tone;
      result.hidden = false;
      button.textContent = BUTTON_LABEL;
      button.disabled = false;
    });
  }

  liveHosts.add(host);
  return host;
}

export function createTokenPermissionPresetRuntime(): FeatureRuntime {
  return {
    id: 'githubTokenPermissionPreset',

    reconcile(context: PageContext) {
      const existing = [...context.document.querySelectorAll(HOST_SELECTOR)];

      const subhead = isTokenCreateRoute(context.url)
        ? context.document.querySelector(TOKEN_PAGE_SUBHEAD)
        : null;
      if (!subhead) {
        existing.forEach((host) => host.remove());
        return;
      }

      const current = subhead.nextElementSibling;
      const keep = current && current.matches(HOST_SELECTOR) && liveHosts.has(current) ? current : null;
      existing.filter((host) => host !== keep).forEach((host) => host.remove());
      if (!keep) subhead.insertAdjacentElement('afterend', createHost(context.document));
    },

    dispose() {
      document.querySelectorAll(HOST_SELECTOR).forEach((host) => host.remove());
    },
  };
}
