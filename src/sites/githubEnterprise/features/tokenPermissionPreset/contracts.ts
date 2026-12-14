/**
 * GitHub Enterprise 토큰 권한 프리셋의 순수 로직.
 *
 * 화면과 무관한 판정만 모아 테스트한다. 메뉴 항목을 누르는 일은 `runtime.ts` 가 한다.
 *
 * docs/plans/github-token-permission-preset/spec.md
 */

/** fine-grained 토큰 생성 화면. 목록 · 클래식 토큰 화면에서는 돌지 않는다 */
const TOKEN_CREATE_PATH = /^\/settings\/personal-access-tokens\/new\/?$/;

export function isTokenCreateRoute(url: URL): boolean {
  return TOKEN_CREATE_PATH.test(url.pathname);
}

/**
 * 권한 구역. 메뉴 항목의 `data-resource-parent` 값이다.
 * 소유자가 나면 repository · user, 조직이면 repository · organization 이 보인다(2026-12-14 실측).
 */
export const SECTIONS = ['repository', 'user', 'organization'] as const;
export type Section = (typeof SECTIONS)[number];

export const SECTION_LABELS: Record<Section, string> = {
  repository: 'Repository',
  user: 'Account',
  organization: 'Organization',
};

export function toSection(value: string | null | undefined): Section | null {
  return (SECTIONS as readonly string[]).includes(value ?? '') ? (value as Section) : null;
}

/**
 * 고르지 않는 권한. 나머지는 고를 수 있는 가장 높은 값으로 켠다.
 *
 * "개발 전 과정 + GitHub 관리 전부, 안 쓰는 것만 뺀다" (사용자 결정 2026-12-14).
 * 화면에 새 권한이 생기면 여기 없으니 최대값으로 켜진다 — 그 결정을 따른 것이다.
 * 이유는 docs/plans/github-token-permission-preset/spec.md '제외 목록'.
 */
export const EXCLUDED_PERMISSIONS: ReadonlySet<string> = new Set([
  // Repository — Codespaces
  'codespaces', 'codespaces_lifecycle_admin', 'codespaces_metadata', 'codespaces_secrets',
  // Repository — 보안 알림 예외 승인 절차
  'repo_secret_scanning_dismissal_requests', 'secret_scanning_bypass_requests',
  // Repository — 공급망 증명
  'artifact_metadata', 'attestations',
  // Account — Copilot · AI
  'copilot_messages', 'copilot_editor_context', 'user_models', 'knowledge_bases',
  // Account — Codespaces
  'codespaces_user_secrets',
  // Account — 사람 사이 기능
  'blocking', 'followers', 'starring', 'watching', 'interaction_limits', 'profile',
  // Organization — Copilot · AI
  'organization_copilot_seat_management', 'organization_knowledge_bases', 'organization_models',
  // Organization — Codespaces
  'organization_codespaces', 'organization_codespaces_secrets', 'organization_codespaces_settings',
  // Organization — 보안 예외 승인 절차
  'organization_secret_scanning_bypass_requests', 'organization_code_scanning_dismissal_requests',
  'secret_scanning_dismissal_requests',
  // Organization — 보안 캠페인 · 마이그레이션
  'organization_campaigns', 'organization_elm_exporter_secrets',
  // Organization — GitHub 호스팅 러너 사설망
  'organization_network_configurations',
]);

/** 낮은 것부터. 뒤에 있을수록 넓다 */
export const ACCESS_RANK = ['none', 'read', 'write', 'admin'] as const;
export type AccessValue = (typeof ACCESS_RANK)[number];

/** 저장소 접근 범위 라디오 중 프리셋이 고르는 값 */
export const REPOSITORY_ACCESS_VALUE = 'all';

const INPUT_NAME = /^integration\[default_permissions\]\[([^\]]+)\]$/;

/** 숨은 값의 `name` 에서 권한 키를 뽑는다 */
export function permissionKeyFromInputName(name: string | null | undefined): string | null {
  return INPUT_NAME.exec(name ?? '')?.[1] ?? null;
}

/**
 * 이 권한을 무엇으로 둘지.
 *
 * 제외 목록이면 `none`, 아니면 고를 수 있는 값 중 가장 높은 것.
 * 알아보는 값이 하나도 없으면 null — 건드리지 않는다.
 */
export function pickAccess(key: string, available: readonly string[]): AccessValue | null {
  const known = ACCESS_RANK.filter((value) => available.includes(value));
  if (known.length === 0) return null;
  if (EXCLUDED_PERMISSIONS.has(key)) return known.includes('none') ? 'none' : null;
  return known[known.length - 1];
}

export interface SectionStat {
  section: Section;
  /** `none` 이 아닌 값으로 둔 권한 수 */
  selected: number;
  /** 화면에 있던 권한 수 */
  total: number;
}

export interface TokenPresetResult {
  ok: boolean;
  /** 실패 이유. `ok` 면 없다 */
  message?: string;
  stats: SectionStat[];
  /** 접근 범위를 All repositories 로 골랐는지 */
  scopeSelected: boolean;
  /** 누른 뒤에도 기대한 값이 아닌 권한 키 */
  mismatched: string[];
  /** 값을 알아보지 못해 건드리지 않은 권한 키 */
  skipped: string[];
}

export function failedResult(message: string): TokenPresetResult {
  return { ok: false, message, stats: [], scopeSelected: false, mismatched: [], skipped: [] };
}

/** 화면에서 읽은 권한 하나 */
export interface PermissionRow {
  key: string;
  section: Section | null;
  available: string[];
}

export interface PresetPlan {
  /** 권한 키 → 둘 값. 건드리지 않는 것은 없다 */
  targets: Map<string, AccessValue>;
  stats: SectionStat[];
  skipped: string[];
}

/** 화면의 권한 목록으로 무엇을 누를지 정한다 */
export function planPreset(rows: readonly PermissionRow[]): PresetPlan {
  const targets = new Map<string, AccessValue>();
  const skipped: string[] = [];
  const counts = new Map<Section, SectionStat>();

  for (const row of rows) {
    const target = pickAccess(row.key, row.available);
    if (!target) {
      skipped.push(row.key);
      continue;
    }
    targets.set(row.key, target);
    if (!row.section) continue;
    const stat = counts.get(row.section) ?? { section: row.section, selected: 0, total: 0 };
    stat.total += 1;
    if (target !== 'none') stat.selected += 1;
    counts.set(row.section, stat);
  }

  const stats = SECTIONS.map((section) => counts.get(section)).filter((stat): stat is SectionStat => !!stat);
  return { targets, stats, skipped };
}

/** 버튼 옆에 적을 결과. 첫 줄이 요약, 나머지가 경고다 */
export function describeResult(result: TokenPresetResult): { tone: 'ok' | 'warn' | 'fail'; lines: string[] } {
  if (!result.ok) return { tone: 'fail', lines: [result.message ?? '권한을 선택하지 못했습니다.'] };

  const total = result.stats.reduce((sum, stat) => sum + stat.selected, 0);
  const lines = [
    `권한 ${total}개 선택 — `
      + result.stats.map((stat) => `${SECTION_LABELS[stat.section]} ${stat.selected}/${stat.total}`).join(' · '),
  ];
  if (!result.scopeSelected) lines.push('저장소 접근 범위(All repositories)를 직접 고르세요.');
  if (result.mismatched.length > 0) lines.push(`값이 바뀌지 않은 권한: ${result.mismatched.join(', ')}`);
  if (result.skipped.length > 0) lines.push(`알 수 없는 값이라 건드리지 않은 권한: ${result.skipped.join(', ')}`);

  return { tone: lines.length > 1 ? 'warn' : 'ok', lines };
}
