const SHA1 = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const SHA2 = 'ffeeddccbbaa99887766554433221100aabbccdd';
const page = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:-apple-system,sans-serif;margin:24px;color:#1f2328}h1{display:flex;align-items:center;gap:8px}</style></head><body>${body}</body></html>`;

export const gitlabMrDetail = page('MR !15', `
<div class="merge-request"><div style="display:flex;align-items:center;gap:12px">
<h1 class="title gl-heading-1" data-testid="title-content">[NPT-253] dev/001 이미지 CD 를 오버레이로 전환</h1></div>
<ul class="notes">
 <li class="note system-note"><div class="note-text">added 2 commits
  <ul><li><a class="gfm gfm-commit" data-commit="${SHA1}" href="/g/p/-/commit/${SHA1}">a1b2c3d4</a> - CD 트리거 추가</li>
  <li><a class="gfm gfm-commit" data-commit="${SHA2}" href="/g/p/-/commit/${SHA2}">ffeeddcc</a> - 레지스트리 프로필</li></ul></div></li>
 <li class="note"><div class="note-text">사용자 댓글 <a class="gfm gfm-commit" data-commit="${SHA1}" href="#">a1b2c3d4</a></div></li>
</ul></div>`);

export const gitlabMrList = page('MR 목록', `
<ul class="issuable-list">
 <li><a data-testid="issuable-title-link" href="/g/p/-/merge_requests/15">[NPT-253] dev/001 이미지 CD</a></li>
 <li><a data-testid="issuable-title-link" href="/g/p/-/merge_requests/14">[NPT-246] 알람 규칙 조회</a></li>
</ul>`);

export const githubPrDetail = page('PR #7', `
<h1 class="gh-header-title"><bdi class="js-issue-title markdown-title">Jazz 통합 포털 SSO 연동</bdi> <span>#7</span></h1>
<div class="TimelineItem"><div class="TimelineItem-body">커밋
  <div class="text-right"><code><a href="/o/r/pull/7/commits/${SHA1}">a1b2c3d</a></code></div></div></div>
<div class="TimelineItem"><div class="TimelineItem-body">커밋
  <div class="text-right"><code><a href="/o/r/pull/7/commits/${SHA2}">ffeeddc</a></code></div></div></div>`);

export const githubPrList = page('PR 목록', `
<div class="js-issue-row"><a data-hovercard-type="pull_request" href="/o/r/pull/7">Jazz 통합 포털 SSO 연동</a></div>
<div class="js-issue-row"><a data-hovercard-type="pull_request" href="/o/r/pull/6">[BE] 토큰 갱신 수정</a></div>`);

export const SHAS = { SHA1, SHA2 };

// GitLab fine-grained 토큰 생성 화면 대역.
// 실측(2026-09-30)한 모양을 흉내 낸다 — Vue 2 인스턴스가 `__vue__` 로 붙어 있고, 선택기는
// 체크박스의 조상이다. 권한 목록은 조금 늦게 채워진다(화면이 불러오는 동안).
// 폼 제출은 기록만 한다. 확장이 제출하면 e2e 가 잡는다.
export const gitlabTokenNew = page('Generate fine-grained token', `
<main id="content-body">
  <div data-testid="page-heading"><h1>Generate fine-grained token</h1><p>Fine-grained personal access tokens</p></div>
  <form id="token-form" onsubmit="window.__submitted = (window.__submitted || 0) + 1; return false;">
    <h2>Group and project access</h2>
    <label><input type="radio" name="scope" value="personal"> Only my personal projects</label>
    <label><input type="radio" name="scope" value="all"> All groups and projects that I'm a member of</label>
    <label><input type="radio" name="scope" value="specific"> Only specific groups or projects that I'm a member of</label>
    <h2>Add resource permissions</h2>
    <section id="selector"><label><input type="checkbox"> CI/CD</label>
      <button type="button" aria-haspopup="true">Select permissions</button>
      <button type="button" aria-haspopup="true">Select permissions</button>
    </section>
    <button type="submit">Generate token</button>
  </form>
</main>
<script>
  const e = (name, resource, categoryName) => ({ name, resource, categoryName });
  const selector = {
    $options: { name: 'PersonalAccessTokenPermissionsSelector' }, $parent: null, $children: [],
    permissionsByBoundary: { namespace: [], user: [], instance: [] },
    emitInput(value) { window.__emitted = value; },
    syncSelectedResources() {
      window.__synced = true;
      document.querySelectorAll('#selector button[aria-haspopup]').forEach((b) => { b.textContent = '2 permissions'; });
    },
  };
  document.getElementById('selector').__vue__ = selector;
  setTimeout(() => {
    selector.permissionsByBoundary = {
      namespace: [e('read_pipeline', 'pipeline', 'CI/CD'), e('update_pipeline', 'pipeline', 'CI/CD'),
        e('read_wiki', 'wiki', 'Wiki'), e('use_duo', 'duo', 'Duo')],
      user: [e('read_user', 'user', 'System Access'), e('read_notification', 'notification', 'Notifications')],
      instance: [e('read_project', 'project', 'Projects')],
    };
  }, 400);
</script>`);

export const gitlabTokenList = page('Personal access tokens', `
<main id="content-body"><div data-testid="page-heading"><h1>Personal access tokens</h1></div></main>`);

// 실측(2026-12-14, GHES 3.20.10)한 모양을 흉내 낸다. 권한 행마다 Primer `action-menu` 가 있고,
// 메뉴 항목을 누르면 GitHub 처리기가 숨은 값을 바꾼다 — 여기서는 그 처리기를 짧게 흉내 낸다.
// 숨은 값이 없는 메뉴(리소스 소유자)도 하나 둔다. 폼 제출은 기록만 한다.
const ghMenu = (key, parent, values, current = 'none') => `
  <li class="Box-row"><strong>${key}</strong>
    <action-menu data-select-variant="single">
      <button type="button" class="trigger">Access: ${current}</button>
      <ul role="menu">${values.map((v) => `<li><button type="button" role="menuitemradio" data-value="${v}" data-resource="${key}" data-resource-parent="${parent}" aria-checked="${v === current}">${v}</button></li>`).join('')}</ul>
      <span data-list-inputs="true"><input type="hidden" name="integration[default_permissions][${key}]" value="${current}"></span>
    </action-menu>
  </li>`;
export const githubTokenNew = page('New Fine-grained Personal Access Token', `
<div class="container-md">
  <div class="Subhead"><h2 class="Subhead-heading">New fine-grained personal access token</h2></div>
  <p>Create a fine-grained, repository-scoped token.</p>
  <form action="/settings/personal-access-tokens" onsubmit="window.__submitted = (window.__submitted || 0) + 1; return false;">
    <action-menu id="owner"><button type="button">owner</button>
      <ul role="menu"><li><button type="button" role="menuitemradio" data-value="me">me</button></li></ul></action-menu>
    <input type="radio" name="install_target" value="none" checked> Public repositories
    <input type="radio" name="install_target" value="all"> All repositories
    <h3>Repository permissions</h3>
    <ul>${ghMenu('contents', 'repository', ['none', 'read', 'write'])}${ghMenu('metadata', 'repository', ['none', 'read'])}${ghMenu('codespaces', 'repository', ['none', 'read', 'write'], 'write')}${ghMenu('workflows', 'repository', ['none', 'write'])}</ul>
    <h3>Account permissions</h3>
    <ul>${ghMenu('keys', 'user', ['none', 'read', 'write'])}${ghMenu('starring', 'user', ['none', 'read', 'write'], 'read')}</ul>
    <button type="submit">Generate token</button>
  </form>
</div>
<script>
  document.addEventListener('click', (event) => {
    const item = event.target.closest('[role="menuitemradio"][data-resource]');
    if (!item) return;
    const menu = item.closest('action-menu');
    menu.querySelectorAll('[role="menuitemradio"]').forEach((b) => b.setAttribute('aria-checked', String(b === item)));
    menu.querySelector('[data-list-inputs] input').value = item.dataset.value;
    menu.querySelector('.trigger').textContent = 'Access: ' + item.dataset.value;
  });
</script>`);

export const githubTokenList = page('Fine-grained Personal Access Tokens', `
<div class="container-md"><div class="Subhead"><h2 class="Subhead-heading">Fine-grained personal access tokens</h2></div></div>`);
