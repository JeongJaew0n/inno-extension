// 전 기능 e2e.
//
// 빌드된 확장(dist)을 헤드리스 Chrome 에 설치하고, 사내 사이트 주소로 가는 요청을 CDP 로 가로채
// 사이트 구조를 흉내 낸 픽스처를 돌려준다. 로그인 없이 실제 content script 가 주소 매칭 → 설정
// 읽기 → 주입까지 전 과정을 탄다. 클릭은 CDP 입력이라 브라우저가 만든 진짜(isTrusted) 클릭이다.
//
//   npm run test:e2e          전체
//   node tests/e2e/run.mjs jiraIssue   스위트 하나
//
// 한계: 픽스처는 실제 사이트가 아니다. 선택자·구조는 저장소 selectors.ts 와 실측 기록을 따랐지만
// 사이트가 바뀌면 여기가 먼저 거짓말을 한다. 편집기 Markdown 변환은 진짜 ProseMirror 가 없어
// 버튼 주입과 "눌러도 예외 없음" 까지만 본다.
import { launch, reporter, sleep } from './engine.mjs';
import * as git from './fixtures-git.mjs';
import * as site from './fixtures-sites.mjs';

import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 스크린샷은 여기 남는다. .gitignore 대상이다
const SP = resolve(dirname(fileURLToPath(import.meta.url)), '.out');
mkdirSync(SP, { recursive: true });
const only = process.argv[2];
const R = reporter();
const b = await launch();
R.check('확장', '설치·service worker 기동', b.extId, b.extId ?? '확장 ID 못 찾음');

const hosts = (page, root) => page.ev(`[...document.querySelectorAll('[data-inno-extension-feature="${root}"]')].length`);
const shadowBtns = (root) => `[...document.querySelectorAll('[data-inno-extension-feature="${root}"]')].flatMap(h => [...h.shadowRoot.querySelectorAll('button')])`;

const wait = sleep;
const storage = (page) => page.ev(`chrome.storage.sync.get('extensionSettings').then(r => r.extensionSettings)`);
const sroot = (root) => `document.querySelector('[data-inno-extension-feature="${root}"]')`;

async function cssIntegrity(p, area) {
  const r = await p.ev(`(() => {
    const styles = [];
    for (const h of document.querySelectorAll('[data-inno-extension-feature]')) {
      for (const s of h.shadowRoot?.querySelectorAll('style') ?? []) styles.push([h.getAttribute('data-inno-extension-feature'), s]);
    }
    for (const s of document.querySelectorAll('style[id^="inno-"]')) styles.push([s.id, s]);
    const bad = styles.filter(([, s]) => (s.textContent.match(/\\/\\*/g) || []).length !== (s.textContent.match(/\\*\\//g) || []).length).map(([n]) => n);
    return { n: styles.length, bad };
  })()`);
  R.check(area, `주입 스타일 ${r.n}개 모두 주석 짝이 맞음`, r.bad.length === 0, r.bad.join(',') || 'OK');
}

const suites = {
  // Popup 은 확장 페이지라 실제 chrome.storage 를 쓴다. 여기서 켠 설정이 뒤 스위트의 사이트 탭까지 전파된다
  async popup() {
    const p = await b.newPage('popup', () => null);
    await p.goto(`chrome-extension://${b.extId}/src/popup/index.html`, 1500);
    const sites = await p.ev(`document.querySelectorAll('.site-card').length`);
    R.check('Popup', '사이트 목록 6개', sites === 6, `${sites}개`);
    const header = await p.ev(`getComputedStyle(document.querySelector('.brand-header, .page-header')).backgroundImage`);
    R.check('Popup', '머리말이 요트 클럽 청록 그라데이션', /36, 95, 115|rgb\(36, 95, 115\)/.test(header) || header.includes('36, 95, 115'), header.slice(0, 90));

    // 모든 사이트·기능 상세를 한 번씩 연다. 렌더 오류가 있으면 오류 수집기에 잡힌다
    const siteIds = ['amaranth', 'jira', 'confluence', 'githubEnterprise', 'gitlab', 'erdcloud'];
    let opened = 0;
    for (const id of siteIds) {
      await p.ev(`location.hash = '#/sites/${id}'`); await wait(250);
      const feats = await p.ev(`[...document.querySelectorAll('[data-feature-toggle]')].map(e => e.dataset.featureId)`);
      for (const f of feats) {
        await p.ev(`location.hash = '#/sites/${id}/features/${f}'`); await wait(200);
        const ok = await p.ev(`!!document.querySelector('.feature-detail')`);
        if (ok) opened++; else R.check('Popup', `상세 화면 ${id}.${f}`, false, '렌더 안 됨');
      }
    }
    R.check('Popup', '모든 기능 상세 화면이 열린다', opened >= 20, `${opened}개 열림`);

    // 기본이 꺼진 두 기능을 Popup 스위치로 켠다
    for (const [id, f] of [['jira', 'issueModalWidth'], ['confluence', 'pageMarkdownAppend']]) {
      await p.ev(`location.hash = '#/sites/${id}/features/${f}'`); await wait(300);
      await p.clickEl(`document.querySelector('[data-feature-toggle][data-feature-id="${f}"]').closest('label')`);
      await wait(400);
      const st = await storage(p);
      R.check('Popup', `스위치로 ${f} 켜기 → 저장소 반영`, st?.sites?.[id]?.features?.[f]?.enabled === true, JSON.stringify(st?.sites?.[id]?.features?.[f]));
    }

    // 아마란스 제목 자동채움 문구 저장
    await p.ev(`location.hash = '#/sites/amaranth/features/titleAutofill'`); await wait(300);
    await p.clickEl(`document.querySelector('[data-option="titleText"]')`);
    await p.type('연차휴가 신청');
    await p.clickEl(`document.querySelector('[data-save-feature-options]')`);
    await wait(500);
    const st = await storage(p);
    R.check('Popup', '제목 자동채움 문구 저장', st?.sites?.amaranth?.features?.titleAutofill?.options?.titleText === '연차휴가 신청', st?.sites?.amaranth?.features?.titleAutofill?.options?.titleText);
    const formInputs = await p.ev(`document.querySelectorAll('[data-title-form]').length`);
    R.check('Popup', '자동채움 양식별 입력칸 (알려진 양식 9개)', formInputs === 9, `${formInputs}개`);

    // prefix 태그 추가
    await p.ev(`location.hash = '#/sites/jira/features/backlogSlashTemplate'`); await wait(300);
    const before = await p.ev(`document.querySelectorAll('.prefix-tag-table tbody tr').length`);
    await p.clickEl(`document.querySelector('[data-prefix-tag-new]')`);
    await p.type('[E2E]');
    await p.clickEl(`document.querySelector('[data-prefix-tag-add]')`);
    await wait(400);
    const after = await p.ev(`document.querySelectorAll('.prefix-tag-table tbody tr').length`);
    R.check('Popup', 'prefix 태그 추가', after === before + 1, `${before} → ${after}`);
    await wait(600);
    R.check('Popup', '추가 뒤 입력칸이 비워짐', (await p.ev(`document.querySelector('[data-prefix-tag-new]').value`)) === '', '');
    // 입력하는 중에 저장소가 바뀌어도(다른 탭의 변경) 치던 글자가 남아야 한다
    await p.clickEl(`document.querySelector('[data-prefix-tag-new]')`);
    await p.type('[초안]');
    await p.ev(`chrome.storage.sync.get('extensionSettings').then(r => { const s = r.extensionSettings; s.sites.gitlab.features.commitShaCopy.enabled = true; s.__touch = Date.now(); return chrome.storage.sync.set({ extensionSettings: s }); })`);
    await wait(800);
    const draft = await p.ev(`document.querySelector('[data-prefix-tag-new]').value`);
    R.check('Popup', '입력 중 다른 탭에서 설정이 바뀌어도 입력값 유지', draft === '[초안]', JSON.stringify(draft));
    await p.ev(`document.querySelector('[data-prefix-tag-new]').value = ''`);
    await p.shot(`${SP}/popup-prefix.png`);

    // 클릭 편집 방지 Popup 스위치
    await p.ev(`location.hash = '#/sites/jira/features/descriptionEditLock'`); await wait(300);
    const lockSwitch = await p.ev(`!!document.querySelector('[data-edit-lock-toggle]')`);
    R.check('Popup', '클릭 편집 방지 상세에 스위치', lockSwitch, '');
    await p.ev(`location.hash = '#/'`); await wait(300);
    await p.shot(`${SP}/popup-home.png`);
    b.popup = p;
  },

  async jiraIssue() {
    const issueMap = (url) => {
      const path = new URL(url).pathname;
      if (path === '/browse/NPT-170') return site.jiraIssueEmpty;
      return path.startsWith('/browse/') ? site.jiraIssue : null;
    };
    // 첨부 이미지(다른 오리진 미디어 서버)는 작은 PNG 로 답한다
    issueMap.binary = site.mediaBinary;
    const p = await b.newPage('jira-issue', issueMap);
    await p.goto('https://pms-innogrid.atlassian.net/browse/NPT-143', 3000);
    for (const [root, n] of [['jira-issue-link-copy', 1], ['jira-description-markdown-copy', 1], ['jira-description-edit-lock', 1]]) {
      const c = await hosts(p, root);
      R.check('Jira 업무', `${root} 주입`, c === n, `${c}개`);
    }
    const row = await p.ev(`(() => { const h = ${sroot('jira-description-markdown-copy')}; return { row: h.parentElement.getAttribute('data-testid'), inHeading: !!h.parentElement.closest('h2') }; })()`);
    R.check('Jira 업무', '설명 버튼이 제목(h2) 밖, 제목 줄(heading-with-draft)에', row.row === 'issue-view-base.common.description.heading-with-draft' && !row.inHeading, JSON.stringify(row));
    const order = await p.ev(`[...${sroot('jira-description-edit-lock')}.parentElement.children].map(c => c.getAttribute('data-inno-extension-feature') || c.tagName).join(' > ')`);
    R.check('Jira 업무', '클릭 편집 방지가 Markdown 복사 왼쪽', /edit-lock > jira-description-markdown-copy/.test(order), order);
    const gapPx = await p.ev(`(() => { const a = ${sroot('jira-description-edit-lock')}.getBoundingClientRect(); const b = ${sroot('jira-description-markdown-copy')}.getBoundingClientRect(); return Math.round(b.left - a.right); })()`);
    R.check('Jira 업무', '클릭 편집 방지가 Markdown 복사에 붙어 있음(줄 가운데로 뜨지 않음)', gapPx >= 0 && gapPx <= 16, `${gapPx}px`);

    await p.clickEl(`${sroot('jira-description-markdown-copy')}.shadowRoot.querySelector('button')`);
    // 첨부 이미지를 받은 뒤에 복사한다. 클립보드를 너무 일찍 읽지 않게 기다린다
    await wait(800);
    const copyLabel = await p.ev(`${sroot('jira-description-markdown-copy')}.shadowRoot.querySelector('[data-copy-label]').textContent`);
    R.check('Jira 업무', '설명 Markdown 복사 — 라벨에 넣은 이미지 수', copyLabel === '복사됨 · 이미지 1/1', copyLabel);
    const md = await p.clipboard();
    R.check('Jira 업무', '설명 Markdown 복사 — 제목·표·링크', md.includes('## 목표') && md.includes('| 이름 | 값 |') && md.includes('[설계 문서](https://example.com/doc)'), md.replace(/\n/g, '⏎').slice(0, 120));
    R.check('Jira 업무', '설명 Markdown 복사 — 댓글 제외', !md.includes('댓글 본문'), '');
    R.check('Jira 업무', '설명 Markdown 복사 — 멘션은 @이름 으로 남는다', md.includes('담당 @홍길동 확인 요청'), md.match(/담당[^\n]*/)?.[0] ?? '없음');
    R.check('Jira 업무', '설명 Markdown 복사 — 스마트 링크에 아이콘이 섞이지 않는다', md.includes('참고 [설계 위키](https://example.com/wiki)') && !md.includes('favicon'), md.match(/참고[^\n]*/)?.[0] ?? '없음');
    R.check('Jira 업무', '설명 Markdown 복사 — 스마트 링크 옆 숨은 `미리 보기` 는 빠진다', !md.includes('미리 보기'), md.match(/참고[^\n]*/)?.[0] ?? '없음');
    R.check('Jira 업무', '설명 Markdown 복사 — 첨부 이미지가 data URI 로', md.includes(`![shot.png](data:image/png;base64,${site.MEDIA_IMAGE_PNG})`), md.match(/!\[[^\]]*\]\([^)]{0,60}/)?.[0] ?? '이미지 없음');
    R.check('Jira 업무', '설명 Markdown 복사 — 토큰 붙은 주소는 남지 않는다', !md.includes('media-cdn.atlassian.com'), '');

    // 댓글 Markdown 복사 — 댓글마다 동작 줄 끝에 하나
    const commentCopy = (id) => `document.querySelector('[data-testid="issue-comment-base.ui.comment.custom-comment.${id}.comment-actions"] [data-inno-extension-feature="jira-comment-markdown-copy"]')`;
    R.check('Jira 업무', '댓글 Markdown 복사 — 댓글마다 하나', await hosts(p, 'jira-comment-markdown-copy') === 2 && await p.ev(`!!${commentCopy('10001')} && !!${commentCopy('10002')}`), `${await hosts(p, 'jira-comment-markdown-copy')}개`);
    R.check('Jira 업무', '댓글 Markdown 복사 — 동작 줄 끝', await p.ev(`${commentCopy('10002')}.parentElement.lastElementChild === ${commentCopy('10002')}`), '');
    await p.clickEl(`${commentCopy('10002')}.shadowRoot.querySelector('button')`);
    await wait(800);
    const commentCopyLabel = await p.ev(`${commentCopy('10002')}.shadowRoot.querySelector('[data-copy-label]').textContent`);
    R.check('Jira 업무', '댓글 Markdown 복사 — 라벨에 넣은 이미지 수', commentCopyLabel === '복사됨 · 이미지 1/1', commentCopyLabel);
    const cmd = await p.clipboard();
    R.check('Jira 업무', '댓글 Markdown 복사 — 그 댓글 본문과 이미지만', cmd.includes('스크린샷 첨부') && cmd.includes(`![comment.png](data:image/png;base64,${site.MEDIA_IMAGE_PNG})`) && !cmd.includes('목표') && !cmd.includes('작성자') && !cmd.includes('댓글 목록'), cmd.replace(/\n/g, '⏎').slice(0, 120));
    await p.clickEl(`${commentCopy('10001')}.shadowRoot.querySelector('button')`);
    await wait(500);
    const cmd2 = await p.clipboard();
    R.check('Jira 업무', '댓글 Markdown 복사 — 목록', cmd2.includes('- 댓글 목록') && !cmd2.includes('스크린샷'), cmd2.replace(/\n/g, '⏎'));

    await p.clickEl(`${sroot('jira-issue-link-copy')}.shadowRoot.querySelectorAll('button')[1]`);
    const link = await p.clipboard();
    R.check('Jira 업무', '업무 링크 복사(제목포함)', link.includes('NPT-143') && link.includes('사내 Gitlab CI 연계 분석'), link);

    // 클릭 편집 방지 꺼짐(기본): 본문 클릭 → 편집
    const look = await p.ev(`(() => { const r = ${sroot('jira-description-edit-lock')}.shadowRoot; return [getComputedStyle(r.querySelector('[data-lock]')).opacity, getComputedStyle(r.querySelector('.inno-switch__track')).width, getComputedStyle(r.querySelector('[data-edit]')).display]; })()`);
    R.check('Jira 업무', '클릭 편집 방지가 스위치로 그려짐(체크박스 숨김)', look[0] === '0' && look[1] === '36px', look.slice(0, 2).join(' / '));
    R.check('Jira 업무', '숨긴 편집 버튼이 실제로 안 보임', look[2] === 'none', `display=${look[2]}`);
    await cssIntegrity(p, 'Jira 업무');
    const editHidden = await p.ev(`${sroot('jira-description-edit-lock')}.shadowRoot.querySelector('[data-edit]').hidden`);
    R.check('Jira 업무', '방지 꺼짐 — 편집 버튼 숨김', editHidden === true, `hidden=${editHidden}`);
    await p.clickEl(`document.querySelector('[data-testid="issue.views.field.rich-text.description"] p')`);
    R.check('Jira 업무', '방지 꺼짐 — 본문 클릭 → 편집 진입', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    await wait(600);
    const actions = await p.ev(`${sroot('jira-description-edit-actions')}?.shadowRoot.querySelectorAll('button').length ?? 0`);
    R.check('Jira 업무', '편집 중 — 저장·취소 버튼 주입', actions === 2, `${actions}개`);
    const conv = await hosts(p, 'jira-editor-markdown-to-adf');
    R.check('Jira 업무', '편집 중 — Markdown 변환 버튼 주입', conv === 1, `${conv}개`);
    const convInToolbar = await p.ev(`!!document.querySelector('[data-testid="editor-primary-toolbar"] [data-inno-extension-feature="jira-editor-markdown-to-adf"]')`);
    R.check('Jira 업무', 'Markdown 변환 버튼이 편집기 툴바 안', convInToolbar, '');
    R.check('Jira 업무', '편집 중 — 편집 버튼 숨김', (await p.ev(`getComputedStyle(${sroot('jira-description-edit-lock')}.shadowRoot.querySelector('[data-edit]')).display`)) === 'none', '');
    const rowGap = await p.ev(`getComputedStyle(${sroot('jira-description-edit-actions')}.shadowRoot.querySelector('.row')).display`);
    // 부모 호스트가 flex 라 inline-flex 가 flex 로 블록화된다. 둘 다 규칙이 먹은 것이다
    R.check('Jira 업무', '저장·취소 줄 배치 규칙이 먹음', rowGap === 'inline-flex' || rowGap === 'flex', rowGap);

    // 댓글 편집기 — 설명을 편집하는 중에 새 댓글 칸과 기존 댓글 편집을 함께 연다. 편집기마다 버튼이 하나씩 붙는다
    const convIn = (sel) => p.ev(`[...document.querySelectorAll('${sel} [data-testid="editor-primary-toolbar"]')].map(t => t.querySelectorAll(':scope > [data-inno-extension-feature="jira-editor-markdown-to-adf"]').length)`);
    await p.clickEl(`document.getElementById('comment-open')`);
    await wait(600);
    R.check('Jira 업무', '댓글 칸 열림 — 설명·댓글 편집기에 Markdown 변환 버튼 하나씩', await hosts(p, 'jira-editor-markdown-to-adf') === 2, `${await hosts(p, 'jira-editor-markdown-to-adf')}개`);
    R.check('Jira 업무', '댓글 칸 버튼은 댓글 툴바 안', (await convIn('[data-comment-editor="composer"]')).join() === '1', '');
    R.check('Jira 업무', '설명 버튼은 설명 툴바에 그대로 하나', (await convIn('[data-testid="issue.views.field.rich-text.editor-container"]')).join() === '1', '');
    await p.clickEl(`document.getElementById('comment-edit')`);
    await wait(600);
    R.check('Jira 업무', '기존 댓글 편집까지 열림 — 버튼 3개', await hosts(p, 'jira-editor-markdown-to-adf') === 3, `${await hosts(p, 'jira-editor-markdown-to-adf')}개`);
    R.check('Jira 업무', '기존 댓글 버튼은 그 댓글 툴바 안', (await convIn('[data-comment-editor="existing"]')).join() === '1', '');
    R.check('Jira 업무', '편집 중인 댓글엔 Markdown 복사가 없다', await hosts(p, 'jira-comment-markdown-copy') === 1, `${await hosts(p, 'jira-comment-markdown-copy')}개`);
    const composerConv = `document.querySelector('[data-comment-editor="composer"] [data-inno-extension-feature="jira-editor-markdown-to-adf"]').shadowRoot.querySelector('button')`;
    await p.clickEl(composerConv);
    await wait(400);
    const commentLabel = await p.ev(`${composerConv}.textContent.trim().replace(/\\s+/g, ' ')`);
    R.check('Jira 업무', '댓글 Markdown 변환 — 그 댓글 본문만 보고 끝남', commentLabel === '변환할 내용이 없습니다', commentLabel);
    R.check('Jira 업무', '댓글 Markdown 변환 — 댓글을 저장하지 않는다', await p.ev('__commentSaved') === 0, `saved=${await p.ev('__commentSaved')}`);
    await p.shot(`${SP}/jira-edit-comments.png`);
    for (const who of ['composer', 'existing']) await p.clickEl(`document.querySelector('[data-comment-cancel="${who}"]')`);
    await wait(600);
    R.check('Jira 업무', '댓글 편집기를 닫으면 그 버튼만 사라진다', await hosts(p, 'jira-editor-markdown-to-adf') === 1, `${await hosts(p, 'jira-editor-markdown-to-adf')}개`);
    R.check('Jira 업무', '댓글 편집을 닫으면 Markdown 복사가 돌아온다', await hosts(p, 'jira-comment-markdown-copy') === 2, `${await hosts(p, 'jira-comment-markdown-copy')}개`);
    R.check('Jira 업무', '댓글 취소 중 설명 편집은 그대로', await p.ev(`!!document.querySelector('[data-testid="issue.views.field.rich-text.editor-container"]')`), '');
    await p.shot(`${SP}/jira-edit.png`);
    await p.clickEl(`${sroot('jira-description-edit-actions')}.shadowRoot.querySelector('[data-action="cancel"]')`);
    await wait(600);
    R.check('Jira 업무', '우리 취소 → Jira 취소 버튼을 대신 누름', await p.ev(`!!document.querySelector('[data-testid="issue.views.field.rich-text.description"]')`), '읽기 상태로 복귀');

    // 클릭 편집 방지 켜기 (페이지 스위치 → 실제 chrome.storage → 다시 그려짐)
    await p.clickEl(`${sroot('jira-description-edit-lock')}.shadowRoot.querySelector('.inno-switch')`);
    await wait(900);
    const shown = await p.ev(`${sroot('jira-description-edit-lock')}.shadowRoot.querySelector('[data-edit]').hidden === false`);
    R.check('Jira 업무', '방지 켜짐 — 편집 버튼 나타남', shown, '');
    await p.clickEl(`document.querySelector('[data-testid="issue.views.field.rich-text.description"] p')`);
    R.check('Jira 업무', '방지 켜짐 — 본문 클릭해도 편집 안 됨', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    await p.clickEl(`document.querySelector('[data-testid="issue.views.field.rich-text.description"] [data-testid="media-card-view"] img')`);
    R.check('Jira 업무', '방지 켜짐 — 이미지 클릭은 뷰어를 연다', await p.ev('__viewerCount') === 1, `viewerCount=${await p.ev('__viewerCount')}`);
    R.check('Jira 업무', '방지 켜짐 — 이미지 클릭으로 편집 안 됨', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    await p.clickEl(`${sroot('jira-description-edit-lock')}.shadowRoot.querySelector('[data-edit]')`);
    R.check('Jira 업무', '방지 켜짐 — 편집 버튼으로 진입', await p.ev('__editCount') === 2, `editCount=${await p.ev('__editCount')}`);
    await wait(500);
    if (b.popup) {
      await b.popup.ev(`location.hash = '#/sites/jira/features/descriptionEditLock'`); await wait(500);
      const popupSees = await b.popup.ev(`document.querySelector('[data-edit-lock-toggle]').checked`);
      R.check('Jira 업무', '화면 스위치 → Popup 스위치도 켜짐(전역 공유)', popupSees === true, `popup checked=${popupSees}`);
    }
    await p.shot(`${SP}/jira-issue.png`);

    // 설명이 빈 업무 — 첫 블록이 없다. 편집 버튼은 Jira 자체 편집 버튼을 눌러야 한다(사용자 보고 2026-10-01)
    await p.goto('https://pms-innogrid.atlassian.net/browse/NPT-170', 3000);
    const emptyShown = await p.ev(`${sroot('jira-description-edit-lock')}?.shadowRoot.querySelector('[data-edit]').hidden === false`);
    R.check('Jira 업무(빈 설명)', '방지 켜짐 — 편집 버튼 나타남', emptyShown, '');
    await p.clickEl(`[...document.querySelectorAll('[data-testid="issue.views.field.rich-text.description"] div')].find((d) => d.textContent.trim() === '설명 편집')`);
    R.check('Jira 업무(빈 설명)', '방지 켜짐 — 자리표시 클릭해도 편집 안 됨', await p.ev('__editCount') === 0, `editCount=${await p.ev('__editCount')}`);
    await p.clickEl(`${sroot('jira-description-edit-lock')}.shadowRoot.querySelector('[data-edit]')`);
    R.check('Jira 업무(빈 설명)', '방지 켜짐 — 편집 버튼으로 진입', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
  },

  // 2026-12 업무 화면: 주소가 `/jira/browse/…`, 설명 필드 전체(라벨 포함)가 `role="button"` 클릭 영역이다
  async jiraWorkItem() {
    const map = (url) => (new URL(url).pathname === '/jira/browse/NPT-180' ? site.jiraWorkItem : null);
    map.binary = site.mediaBinary;
    const p = await b.newPage('jira-work-item', map);
    await p.goto('https://pms-innogrid.atlassian.net/jira/browse/NPT-180', 3000);
    const A = 'Jira 업무(2026-12)';
    for (const [root, n] of [['jira-issue-link-copy', 1], ['jira-description-markdown-copy', 1], ['jira-description-edit-lock', 1], ['jira-issue-refresh', 1]]) {
      const c = await hosts(p, root);
      R.check(A, `${root} 주입`, c === n, `${c}개`);
    }
    const LABEL = `document.querySelector('[data-testid="work-item-field.rich-text.description.label"]')`;
    const place = await p.ev(`(() => {
      const label = ${LABEL}, text = label.firstElementChild;
      const lock = ${sroot('jira-description-edit-lock')}, copy = ${sroot('jira-description-markdown-copy')};
      const t = document.createRange(); t.selectNodeContents(text.firstChild); const tr = t.getBoundingClientRect();
      const lr = lock.getBoundingClientRect(), cr = copy.getBoundingClientRect();
      return { inText: lock.parentElement === text && copy.parentElement === text, order: lock.nextElementSibling === copy,
        sameLine: Math.abs((lr.top + lr.bottom) / 2 - (tr.top + tr.bottom) / 2) < 6 && Math.abs((cr.top + cr.bottom) / 2 - (tr.top + tr.bottom) / 2) < 6,
        gap: Math.round(lr.left - tr.right) };
    })()`);
    R.check(A, '설명 버튼이 라벨 글자 줄에 inline 으로 — 클릭 편집 방지 → Markdown 복사', place.inText && place.order && place.sameLine, JSON.stringify(place));
    R.check(A, '라벨 글자와 버튼 사이 간격 8px', place.gap >= 6 && place.gap <= 10, `${place.gap}px`);
    // breadcrumb 줄이 좁으면 버튼이 nav 밖, 다음 줄로 내려가 다 보인다(nav 는 overflow: hidden)
    const crumb = await p.ev(`(() => {
      const h = ${sroot('jira-issue-link-copy')}, nav = document.querySelector('[data-e2e-breadcrumb-row] nav'), n = nav.getBoundingClientRect(), r = h.getBoundingClientRect();
      const seen = [...h.shadowRoot.querySelectorAll('button')].every((b) => { const q = b.getBoundingClientRect(); return [q.left + 2, q.right - 2].every((x) => document.elementFromPoint(x, (q.top + q.bottom) / 2) === h); });
      return { inRow: h.parentElement.hasAttribute('data-e2e-breadcrumb-row'), inNav: nav.contains(h), below: r.top >= n.bottom, seen };
    })()`);
    R.check(A, '좁은 breadcrumb 줄 — 링크 복사가 nav 밖 다음 줄에, 잘리지 않음', crumb.inRow && !crumb.inNav && crumb.below && crumb.seen, JSON.stringify(crumb));
    await cssIntegrity(p, A);

    // 앞 스위트가 남긴 막힘 상태를 끈 상태로 맞춘다
    const LOCK = `${sroot('jira-description-edit-lock')}.shadowRoot`;
    const setLock = async (on) => {
      if ((await p.ev(`${LOCK}.querySelector('[data-lock]').checked`)) !== on) await p.clickEl(`${LOCK}.querySelector('.inno-switch')`);
      await wait(700);
      return p.ev(`${LOCK}.querySelector('[data-lock]').checked`);
    };
    R.check(A, '방지 꺼짐으로 시작', (await setLock(false)) === false, '');
    R.check(A, '스위치를 눌러도 필드 편집이 열리지 않는다', await p.ev('__editCount') === 0, `editCount=${await p.ev('__editCount')}`);
    await p.clickEl(`${sroot('jira-description-markdown-copy')}.shadowRoot.querySelector('button')`);
    await wait(1200);
    const copyLabel = await p.ev(`${sroot('jira-description-markdown-copy')}.shadowRoot.querySelector('[data-copy-label]').textContent`);
    R.check(A, 'Markdown 복사 — 동작한다', copyLabel.startsWith('복사됨'), copyLabel);
    R.check(A, 'Markdown 복사를 눌러도 필드 편집이 열리지 않는다(전파 차단)', await p.ev('__editCount') === 0, `editCount=${await p.ev('__editCount')}`);
    const md = await p.clipboard();
    R.check(A, 'Markdown 복사 — 접힌 본문도 전부', md.includes('## 목표') && md.includes('| 이름 | 값 |'), md.replace(/\n/g, '⏎').slice(0, 80));
    const link = await (async () => { await p.clickEl(`${sroot('jira-issue-link-copy')}.shadowRoot.querySelectorAll('button')[1]`); await wait(400); return p.clipboard(); })();
    R.check(A, '`/jira/browse/…` 주소에서 업무 링크 복사(제목포함)', link.includes('NPT-180') && link.includes('새 업무 화면 확인'), link);

    // 업무 새로고침: 라벨 줄 끝, 누르면 Jira 자기 refetch 를 network-only 로 부른다. 필드 편집은 안 열린다
    const REFRESH = `${sroot('jira-issue-refresh')}.shadowRoot`;
    const refreshPlace = await p.ev(`(() => {
      const h = ${sroot('jira-issue-refresh')}, text = ${LABEL}.firstElementChild, copy = ${sroot('jira-description-markdown-copy')};
      const r = h.getBoundingClientRect(), c = copy.getBoundingClientRect();
      return { inText: h.parentElement === text, last: text.lastElementChild === h, afterCopy: r.left >= c.right, sameLine: Math.abs((r.top + r.bottom) / 2 - (c.top + c.bottom) / 2) < 6 };
    })()`);
    R.check(A, '새로고침 — 라벨 줄 끝(Markdown 복사 뒤) 같은 줄', refreshPlace.inText && refreshPlace.last && refreshPlace.afterCopy && refreshPlace.sameLine, JSON.stringify(refreshPlace));
    await p.clickEl(`${REFRESH}.querySelector('button')`);
    await wait(600);
    const refreshed = await p.ev(`({ n: __refetchCount, policy: __refetchPolicy, label: ${REFRESH}.querySelector('[data-refresh-label]').textContent, title: document.querySelector('[data-testid="work.item.summary.heading"]').textContent, target: document.querySelectorAll('[data-inno-issue-refresh-target]').length })`);
    R.check(A, '새로고침 — refetch 1회 · network-only · 새로고침됨', refreshed.n === 1 && refreshed.policy === 'network-only' && refreshed.label === '새로고침됨', JSON.stringify(refreshed));
    R.check(A, '새로고침 — 화면이 갱신되고 임시 표식이 남지 않는다', refreshed.title.includes('갱신 1') && refreshed.target === 0, JSON.stringify(refreshed));
    R.check(A, '새로고침을 눌러도 필드 편집이 열리지 않는다(전파 차단)', await p.ev('__editCount') === 0, `editCount=${await p.ev('__editCount')}`);

    // 방지 꺼짐: 라벨 글자만 눌러도 Jira 가 편집을 연다. 줄 가운데에는 우리 버튼이 있을 수 있어 `설명` 글자 위를 누른다
    {
      const [lx, ly] = await p.ev(`(() => { const r = document.createRange(); r.selectNodeContents(${LABEL}.firstElementChild.firstChild); const b = r.getBoundingClientRect(); return [b.left + 4, (b.top + b.bottom) / 2]; })()`);
      await p.click(lx, ly);
    }
    R.check(A, '방지 꺼짐 — 라벨 클릭 → 편집 진입(Jira 기본)', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    await wait(2000); // 새로고침 결과 표시(1.5초)가 끝나야 편집 상태를 따른다
    const editingRefresh = await p.ev(`(() => { const b = ${sroot('jira-issue-refresh')}.shadowRoot.querySelector('button'); return { disabled: b.disabled, title: b.title }; })()`);
    R.check(A, '새로고침 — 설명 편집 중에는 누를 수 없다', editingRefresh.disabled && editingRefresh.title.includes('편집 중'), JSON.stringify(editingRefresh));
    await p.clickEl(`${sroot('jira-issue-refresh')}.shadowRoot.querySelector('button')`);
    R.check(A, '새로고침 — 편집 중 클릭은 refetch 를 부르지 않는다', await p.ev('__refetchCount') === 1, `refetch=${await p.ev('__refetchCount')}`);
    await p.clickEl(`${sroot('jira-description-edit-actions')}.shadowRoot.querySelector('[data-action="cancel"]')`);
    await wait(400);
    R.check(A, '우리 취소 → 읽기 상태 · 편집이 다시 열리지 않음', await p.ev(`!!document.querySelector('[data-testid="issue.views.field.rich-text.description"]')`) && await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);

    // 방지 켜짐: 필드 어디를 눌러도 편집이 안 열린다. 토글 · 이미지는 그대로
    R.check(A, '방지 켜짐', (await setLock(true)) === true, '');
    const textRect = (expr) => `(() => { const el = ${expr}; const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return [b.left + 4, (b.top + b.bottom) / 2]; })()`;
    let [x, y] = await p.ev(textRect(`${LABEL}.firstElementChild.firstChild`));
    await p.click(x, y);
    R.check(A, '방지 켜짐 — 라벨 글자 클릭해도 편집 안 됨', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    [x, y] = await p.ev(`(() => { const r = ${LABEL}.getBoundingClientRect(); return [r.right - 20, (r.top + r.bottom) / 2]; })()`);
    await p.click(x, y);
    R.check(A, '방지 켜짐 — 라벨 줄 빈 곳 클릭해도 편집 안 됨', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    await p.clickEl(`document.querySelector('#wi-slot .ak-renderer-document p')`);
    R.check(A, '방지 켜짐 — 본문 클릭해도 편집 안 됨', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);
    await p.clickEl(`document.getElementById('wi-toggle')`);
    R.check(A, '방지 켜짐 — `전체 설명 표시` 는 펼친다', await p.ev('__expandCount') === 1, `expandCount=${await p.ev('__expandCount')}`);
    await p.clickEl(`document.querySelector('#wi-slot [data-testid="media-card-view"]')`);
    R.check(A, '방지 켜짐 — 이미지 클릭은 뷰어를 연다', await p.ev('__viewerCount') === 1, `viewerCount=${await p.ev('__viewerCount')}`);
    R.check(A, '방지 켜짐 — 토글 · 이미지로 편집 안 됨', await p.ev('__editCount') === 1, `editCount=${await p.ev('__editCount')}`);

    // 편집은 우리 `편집` 으로. 편집 중에는 필드 안 클릭(툴바)을 막지 않는다
    await p.clickEl(`${LOCK}.querySelector('[data-edit]')`);
    await wait(400);
    R.check(A, '방지 켜짐 — 편집 버튼으로 진입', await p.ev(`!!document.querySelector('[data-testid="issue.views.field.rich-text.editor-container"]')`), '');
    await p.clickEl(`document.querySelector('#wi-slot [data-testid="editor-primary-toolbar"] button')`);
    R.check(A, '방지 켜짐 · 편집 중 — 툴바 클릭은 막지 않는다', await p.ev('__toolbarClicks') === 1, `toolbarClicks=${await p.ev('__toolbarClicks')}`);
    const actionsInText = await p.ev(`${sroot('jira-description-edit-actions')}?.parentElement === ${LABEL}.firstElementChild`);
    R.check(A, '편집 중 — 저장·취소가 라벨 글자 줄에', actionsInText, '');
    await p.shot(`${SP}/jira-work-item-edit.png`);
    await p.clickEl(`${sroot('jira-description-edit-actions')}.shadowRoot.querySelector('[data-action="cancel"]')`);
    await wait(400);
    R.check(A, '우리 취소 → 읽기 상태', await p.ev(`!!document.querySelector('[data-testid="issue.views.field.rich-text.description"]')`), '');
    await p.shot(`${SP}/jira-work-item.png`);
  },

  // 2026-12 업무 모달: `work-item-modal.*`. 전체 폭 토글 자리 · CSS · 제목 읽기
  async jiraWorkItemBoard() {
    const map = (url) => (/\/boards\/2150/.test(new URL(url).pathname) ? site.jiraWorkItemBoard : null);
    map.api = site.jiraApi;
    const p = await b.newPage('jira-work-item-board', map);
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2150?selectedIssue=NPT-150', 3000);
    const A = 'Jira 업무 모달(2026-12)';
    const lc = await hosts(p, 'jira-issue-link-copy');
    R.check(A, '모달 속 업무 링크 복사', lc === 1, `${lc}개`);
    const crumb = await p.ev(`(() => { const h = ${sroot('jira-issue-link-copy')}, n = document.querySelector('[data-e2e-breadcrumb-row] nav').getBoundingClientRect(), r = h.getBoundingClientRect(); return { inRow: h.parentElement.hasAttribute('data-e2e-breadcrumb-row'), sameLine: Math.abs((r.top + r.bottom) / 2 - (n.top + n.bottom) / 2) < 4, gap: Math.round(r.left - n.right) }; })()`);
    R.check(A, '넓은 breadcrumb 줄 — 링크 복사가 breadcrumb 바로 옆(줄 gap 12px)', crumb.inRow && crumb.sameLine && crumb.gap === 12, JSON.stringify(crumb));
    await p.clickEl(`${sroot('jira-issue-link-copy')}.shadowRoot.querySelectorAll('button')[1]`);
    await wait(400);
    const link = await p.clipboard();
    R.check(A, '업무 링크 복사(제목포함) — 새 제목(work.item.summary.heading)을 읽는다', link.includes('NPT-150') && link.includes('새 모달 속 업무'), link);
    const wide = await hosts(p, 'jira-issue-modal-width');
    R.check(A, '전체 폭 토글 주입 (Popup 에서 켠 설정 반영)', wide === 1, `${wide}개`);
    R.check(A, '전체 폭 토글이 새 최소화 버튼 바로 왼쪽', await p.ev(`${sroot('jira-issue-modal-width')}?.nextElementSibling?.getAttribute('data-testid') === 'work-item-layout.layout-sidebar.minimise-button'`), '');
    const dialogWidth = () => p.ev(`Math.round(document.querySelector('[data-testid="work-item-modal.modal-dialog"]').getBoundingClientRect().width)`);
    const before = await dialogWidth();
    await p.clickEl(`${sroot('jira-issue-modal-width')}.shadowRoot.querySelector('button')`);
    await wait(300);
    const after = await dialogWidth();
    const vw = await p.ev('innerWidth');
    R.check(A, '전체 폭 켜기 → 모달이 뷰포트 폭', before === 900 && after === vw, `${before} → ${after} (뷰포트 ${vw})`);
    await p.clickEl(`${sroot('jira-issue-modal-width')}.shadowRoot.querySelector('button')`);
    await wait(300);
    R.check(A, '전체 폭 끄기 → 원래 폭', await dialogWidth() === 900, `${await dialogWidth()}`);
  },

  async jiraBoard() {
    const map = (url) => (/\/boards\/2146/.test(new URL(url).pathname) ? site.jiraBoard(new URL(url).searchParams.has('selectedIssue')) : null);
    map.api = site.jiraApi;
    const p = await b.newPage('jira-board', map);
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2146', 3500);
    const row = await p.ev(`!!document.querySelector('[data-inno-extension-feature="jira-board-tool-row"]')`);
    R.check('Jira 보드', '우리 도구 줄이 컨트롤 바 아래', row && await p.ev(`document.querySelector('[data-testid="software-board.header.controls-bar"]').nextElementSibling?.getAttribute('data-inno-extension-feature') === 'jira-board-tool-row'`), '');
    const chip = await p.ev(`${sroot('jira-board-sprint-info')}?.shadowRoot.querySelector('[data-sprint-text]')?.textContent ?? null`);
    R.check('Jira 보드', '활성 스프린트 칩 (SPA_STATE → MAIN 브리지)', chip && /Jazz-v1\\.0-Sprint2|~/.test(chip), chip);
    const trig = await hosts(p, 'jira-past-sprint-view');
    R.check('Jira 보드', '지난 스프린트 선택 주입', trig === 1, `${trig}개`);
    await p.clickEl(`${sroot('jira-past-sprint-view')}.shadowRoot.querySelector('[data-trigger]')`);
    await wait(900);
    const rows = await p.ev(`[...${sroot('jira-past-sprint-view')}.shadowRoot.querySelectorAll('[data-sprint-id]')].map(r => r.textContent.trim().replace(/\\s+/g,' '))`);
    R.check('Jira 보드', '스프린트 목록 (GET /rest/agile/1.0/board/2146/sprint)', rows.length === 2, rows.join(' | '));
    await p.clickEl(`${sroot('jira-past-sprint-view')}.shadowRoot.querySelector('[data-sprint-id="290"]')`);
    await wait(1200);
    const cards = await p.ev(`${sroot('jira-past-sprint-panel')}?.shadowRoot.querySelectorAll('[data-issue-key]').length ?? 0`);
    R.check('Jira 보드', '지난 스프린트 패널 — 카드 3장', cards === 3, `${cards}장`);
    const card = await p.ev(`(() => { const c = ${sroot('jira-past-sprint-panel')}.shadowRoot.querySelector('.inno-card'); const s = getComputedStyle(c); return [s.borderTopStyle, s.borderTopLeftRadius, s.backgroundColor]; })()`);
    R.check('Jira 보드', '카드가 디자인 시스템 모양(기본 버튼 아님)', card[0] === 'none' && card[1] !== '0px', card.join(' / '));
    await cssIntegrity(p, 'Jira 보드');
    await p.shot(`${SP}/jira-past-sprint.png`);
    await p.ev(`(() => { const s = ${sroot('jira-past-sprint-panel')}.shadowRoot.querySelector('[data-panel-group]'); s.value = 'assignee'; s.dispatchEvent(new Event('change', {bubbles:true})); })()`);
    await wait(500);
    const groups = await p.ev(`${sroot('jira-past-sprint-panel')}.shadowRoot.querySelectorAll('.inno-group').length`);
    R.check('Jira 보드', '담당자별 보기 — 묶음 3개', groups === 3, `${groups}개`);
    await p.clickEl(`${sroot('jira-past-sprint-panel')}.shadowRoot.querySelector('[data-panel-close]')`);
    await wait(400);
    R.check('Jira 보드', '패널 닫기', !(await p.ev(`!!${sroot('jira-past-sprint-panel')}`)), '');

    // 업무 모달 (Popup 에서 켠 issueModalWidth)
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2146?selectedIssue=NPT-150', 3000);
    const wide = await hosts(p, 'jira-issue-modal-width');
    R.check('Jira 보드', '업무 모달 전체 폭 토글 주입 (Popup 에서 켠 설정 반영)', wide === 1, `${wide}개`);
    await p.clickEl(`${sroot('jira-issue-modal-width')}.shadowRoot.querySelector('button')`);
    await wait(300);
    R.check('Jira 보드', '전체 폭 토글 → html 속성', await p.ev(`document.documentElement.hasAttribute('data-inno-jira-wide')`), '');
    const lc = await hosts(p, 'jira-issue-link-copy');
    R.check('Jira 보드', '모달 속 업무 링크 복사', lc === 1, `${lc}개`);
  },

  async jiraKanbanBoard() {
    const p = await b.newPage('jira-kanban', (url) => (/\/boards\/2147$/.test(new URL(url).pathname) ? site.jiraKanbanBoard : null));
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/c/projects/OPS/boards/2147', 3000);
    const picker = await hosts(p, 'jira-past-sprint-view');
    R.check('Jira Kanban 보드', '지난 스프린트 선택을 만들지 않는다', picker === 0, `${picker}개`);
    R.check('Jira Kanban 보드', '빈 도구 줄을 남기지 않는다', !(await p.ev(`!!document.querySelector('[data-inno-extension-feature="jira-board-tool-row"]')`)), '');
    // 만들었다 지우기를 반복하면 그 DOM 변화가 다시 reconcile 을 불러 끝없이 돈다(재현 2026-10-02)
    const mutations = await p.ev(`new Promise((resolve) => { let n = 0; const o = new MutationObserver((list) => { n += list.length; }); o.observe(document.body, { childList: true, subtree: true, attributes: true }); setTimeout(() => { o.disconnect(); resolve(n); }, 2000); })`);
    R.check('Jira Kanban 보드', '2초 동안 DOM 이 조용하다(reconcile 반복 없음)', mutations === 0, `변화 ${mutations}건`);
  },

  // 새 보드(2026-11): 주소에 `c/` 가 없고 컨트롤 바 · board-area 가 없다
  async jiraNewBoard() {
    const map = (url) => (/\/boards\/2148/.test(new URL(url).pathname) ? site.jiraNewBoard(new URL(url).searchParams.has('selectedIssue')) : null);
    const calls = [];
    // 브라우저가 스스로 여는 /favicon.ico 는 빼고 API 만 센다
    map.api = (url) => { const u = new URL(url); if (u.pathname.startsWith('/rest/')) calls.push(u.pathname + u.search); return site.jiraApi(url); };
    const p = await b.newPage('jira-new-board', map);
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2148', 3500);
    // 새 보드는 페이지에 날짜가 없다. 칩으로 시작하고, 보드를 연 것만으로는 요청하지 않는다(2026-11-03 사용자 결정)
    const idle = await p.ev(`${sroot('jira-board-sprint-info')}?.shadowRoot.querySelector('[data-sprint-text]')?.textContent ?? null`);
    R.check('Jira 새 보드', '활성 스프린트 칩이 `스프린트 정보` 로 시작', idle === '스프린트 정보', idle);
    R.check('Jira 새 보드', '보드를 연 것만으로는 API 요청 없음', calls.length === 0, calls.join(' | ') || '0건');
    // header 칸의 ::before 가 덮지 않아야 누를 수 있다
    const onTop = await p.ev(`(() => { const out = {}; for (const f of ['jira-board-sprint-info', 'jira-past-sprint-view']) { const h = document.querySelector('[data-inno-extension-feature="' + f + '"]'); const b = h.getBoundingClientRect(); out[f] = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === h; } return out; })()`);
    R.check('Jira 새 보드', '칩·선택기가 header 칸의 ::before 위에 있어 누를 수 있다', onTop['jira-board-sprint-info'] && onTop['jira-past-sprint-view'], JSON.stringify(onTop));
    await p.clickEl(`${sroot('jira-board-sprint-info')}.shadowRoot.querySelector('[data-sprint-chip]')`);
    await wait(1200);
    const shown = await p.ev(`${sroot('jira-board-sprint-info')}?.shadowRoot.querySelector('[data-sprint-text]')?.textContent ?? null`);
    R.check('Jira 새 보드', '칩을 누르면 기간 · 남은 일수를 채운다', /~/.test(shown ?? '') && /9일 남음/.test(shown ?? ''), shown);
    R.check('Jira 새 보드', '누를 때 요청 — 활성 스프린트 + 남은 작업일, GET 2번',
      calls.length === 2 && /\/board\/2148\/sprint\?state=active&/.test(calls[0]) && /remainingdays\?rapidViewId=2148&sprintId=301$/.test(calls[1]), calls.join(' | '));
    calls.length = 0;
    const place = await p.ev(`(() => {
      const row = document.querySelector('[data-inno-extension-feature="jira-board-tool-row"]');
      const search = document.querySelector('[data-testid="filter-refinement.ui.search-field-container"]');
      if (!row || !search) return null;
      const header = search.parentElement.parentElement;
      const r = row.getBoundingClientRect(), s = search.getBoundingClientRect(), h = header.getBoundingClientRect();
      return { inHeader: row.parentElement === header, last: row === header.lastElementChild, below: r.top >= s.bottom, full: Math.round(r.width) === Math.round(h.width) };
    })()`);
    R.check('Jira 새 보드', '우리 도구 줄이 머리 영역 맨 끝, 필터 아래 새 줄', place && place.inHeader && place.last && place.below && place.full, JSON.stringify(place));
    const trig = await hosts(p, 'jira-past-sprint-view');
    R.check('Jira 새 보드', '지난 스프린트 선택 주입', trig === 1, `${trig}개`);
    const label = await p.ev(`${sroot('jira-past-sprint-view')}?.shadowRoot.querySelector('[data-trigger-label]')?.textContent ?? null`);
    R.check('Jira 새 보드', '선택기에 활성 스프린트 이름 (Relay 저장소 → MAIN 브리지)', label === 'Jazz-v1.0-Sprint2', label);
    await p.clickEl(`${sroot('jira-past-sprint-view')}.shadowRoot.querySelector('[data-trigger]')`);
    await wait(900);
    const rows = await p.ev(`[...${sroot('jira-past-sprint-view')}.shadowRoot.querySelectorAll('[data-sprint-id]')].length`);
    R.check('Jira 새 보드', '스프린트 목록 (GET /rest/agile/1.0/board/2148/sprint)', rows === 2, `${rows}개`);
    await p.clickEl(`${sroot('jira-past-sprint-view')}.shadowRoot.querySelector('[data-sprint-id="290"]')`);
    await wait(1200);
    const panel = await p.ev(`(() => { const h = ${sroot('jira-past-sprint-panel')}; return h ? { inWrapper: document.querySelector('[data-testid="board.content.board-wrapper"]').contains(h), cards: h.shadowRoot.querySelectorAll('[data-issue-key]').length } : null; })()`);
    R.check('Jira 새 보드', '지난 스프린트 패널이 board-wrapper 위에 — 카드 3장', panel?.inWrapper && panel.cards === 3, JSON.stringify(panel));
    await cssIntegrity(p, 'Jira 새 보드');
    await p.shot(`${SP}/jira-new-board.png`);
    await p.clickEl(`${sroot('jira-past-sprint-panel')}.shadowRoot.querySelector('[data-panel-close]')`);
    await wait(400);

    // 보드에서 업무를 열면 제목·링크 복사가 붙는다 — 사용자가 처음 알린 증상
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/projects/NPT/boards/2148?selectedIssue=NPT-150', 3000);
    const lc = await hosts(p, 'jira-issue-link-copy');
    R.check('Jira 새 보드', '모달 속 업무 링크 복사', lc === 1, `${lc}개`);
  },

  async jiraNewKanbanBoard() {
    const p = await b.newPage('jira-new-kanban', (url) => (/\/boards\/2149$/.test(new URL(url).pathname) ? site.jiraNewKanbanBoard : null));
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/projects/OPS/boards/2149', 3000);
    const picker = await hosts(p, 'jira-past-sprint-view');
    R.check('Jira 새 Kanban 보드', '지난 스프린트 선택을 만들지 않는다 (Relay boardType KANBAN)', picker === 0, `${picker}개`);
    R.check('Jira 새 Kanban 보드', '빈 도구 줄을 남기지 않는다', !(await p.ev(`!!document.querySelector('[data-inno-extension-feature="jira-board-tool-row"]')`)), '');
    const mutations = await p.ev(`new Promise((resolve) => { let n = 0; const o = new MutationObserver((list) => { n += list.length; }); o.observe(document.body, { childList: true, subtree: true, attributes: true }); setTimeout(() => { o.disconnect(); resolve(n); }, 2000); })`);
    R.check('Jira 새 Kanban 보드', '2초 동안 DOM 이 조용하다(reconcile 반복 없음)', mutations === 0, `변화 ${mutations}건`);
  },

  async jiraBacklog() {
    const p = await b.newPage('jira-backlog', (url) => (/\/backlog$/.test(new URL(url).pathname) ? site.jiraBacklog : null));
    await p.goto('https://pms-innogrid.atlassian.net/jira/software/c/projects/NPT/boards/2146/backlog', 2500);
    await p.clickEl(`document.querySelector('input[aria-label="Work item summary"]')`);
    await p.type('/');
    await wait(500);
    const items = await p.ev(`[...(${sroot('jira-backlog-slash-template')}?.shadowRoot.querySelectorAll('li') ?? [])].map(l => l.textContent)`);
    R.check('Jira 백로그', '/ → prefix 태그 목록 (Popup 에서 추가한 [E2E] 포함)', items.length >= 10 && items.includes('[E2E]'), `${items.length}개: ${items.slice(0, 4).join(' ')} … ${items.slice(-1)}`);
    await cssIntegrity(p, 'Jira 백로그');
    const bfoot = await p.ev(`getComputedStyle(${sroot('jira-backlog-slash-template')}.shadowRoot.querySelector('.inno-listbox__footer')).backgroundColor`);
    R.check('Jira 백로그', '목록 바닥 줄 배경이 불투명', bfoot !== 'rgba(0, 0, 0, 0)', bfoot);
    await p.shot(`${SP}/jira-backlog-list.png`);
    await p.type('git');
    await wait(300);
    const filtered = await p.ev(`[...${sroot('jira-backlog-slash-template')}.shadowRoot.querySelectorAll('li')].map(l => l.textContent)`);
    R.check('Jira 백로그', '/git → [GitOps] 로 걸러짐', filtered.join(',') === '[GitOps]', filtered.join(','));
    await p.key('Enter', 'Enter', 13);
    const val = await p.ev(`document.querySelector('input[aria-label="Work item summary"]').value`);
    R.check('Jira 백로그', 'Enter → 입력값이 태그로 치환', val === '[GitOps] ', JSON.stringify(val));
    await p.shot(`${SP}/jira-backlog.png`);
  },

  async jiraCreate() {
    const p = await b.newPage('jira-create', (url) => (/\/jira\/create/.test(new URL(url).pathname) ? site.jiraCreate : null));
    await p.goto('https://pms-innogrid.atlassian.net/jira/create', 2000);
    await p.clickEl(`document.getElementById('open-create')`);
    await wait(900);
    const btn = await hosts(p, 'jira-create-quick-dates');
    R.check('Jira 업무 생성', '오늘부터 시작 버튼 주입', btn === 1, `${btn}개`);
    const placed = await p.ev(`${sroot('jira-create-quick-dates')}.nextElementSibling?.getAttribute('data-testid')`);
    R.check('Jira 업무 생성', '버튼이 요약 필드 바로 위', placed === 'issue-create-modernised.field-renderer.field.summary', placed);
    await p.clickEl(`${sroot('jira-create-quick-dates')}.shadowRoot.querySelector('button')`);
    await wait(4500);
    const expect = await p.ev(`(() => { const t = new Date(); const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 3);
      const f = (x) => x.getFullYear() + '년 ' + (x.getMonth()+1) + '월 ' + x.getDate() + '일'; return [f(t), f(d)]; })()`);
    const got = await p.ev(`['customfield_10015','duedate'].map(id => document.querySelector('[data-testid="issue-create-modernised.field-renderer.field.' + id + '"] [data-trigger]')?.textContent)`);
    R.check('Jira 업무 생성', '접힌 모달에서 두 단계 펼친 뒤 시작=오늘', got[0] === expect[0], `${got[0]} (기대 ${expect[0]})`);
    R.check('Jira 업무 생성', '기한=오늘+3일 (달 넘김 포함)', got[1] === expect[1], `${got[1]} (기대 ${expect[1]})`);
    // 멱등: 펼쳐진 상태에서 다시 눌러도 같은 결과
    await wait(1800);
    await p.clickEl(`${sroot('jira-create-quick-dates')}.shadowRoot.querySelector('button')`);
    await wait(4000);
    const got2 = await p.ev(`['customfield_10015','duedate'].map(id => document.querySelector('[data-testid="issue-create-modernised.field-renderer.field.' + id + '"] [data-trigger]')?.textContent)`);
    R.check('Jira 업무 생성', '펼쳐진 상태에서 다시 눌러도 같은 결과(멱등)', got2.join() === expect.join(), got2.join(' / '));

    // $ 템플릿
    await p.clickEl(`document.querySelector('[data-testid$="field.description"] .ProseMirror')`);
    await p.type('$');
    await wait(700);
    const list = await p.ev(`[...(${sroot('jira-create-template-insert')}?.shadowRoot.querySelectorAll('li') ?? [])].map(l => l.textContent)`);
    R.check('Jira 업무 생성', '$ → 템플릿 목록 5종', list.join(',') === '작업,버그,에픽,하위 작업,문서', list.join(','));
    const dollar = await p.ev(`document.querySelector('[data-testid$="field.description"] .ProseMirror').textContent`);
    R.check('Jira 업무 생성', '$ 는 문서에 남지 않는다', !dollar.includes('$'), JSON.stringify(dollar));
    const gap = await p.ev(`(() => { const l = ${sroot('jira-create-template-insert')}.getBoundingClientRect(); const e = document.querySelector('[data-testid$="field.description"] .ProseMirror').getBoundingClientRect(); return Math.round(l.top - e.top); })()`);
    R.check('Jira 업무 생성', '목록이 편집기 첫 줄 가까이(한참 밑 아님)', gap < 60, `편집기 위에서 ${gap}px`);
    // 템플릿 관리 화면이 아직 없어 `추가·관리` 바닥 줄을 두지 않는다. 있으면 막다른 길로 보낸다
    const footer = await p.ev(`!!${sroot('jira-create-template-insert')}.shadowRoot.querySelector('.inno-listbox__footer')`);
    R.check('Jira 업무 생성', '목록에 관리 바닥 줄이 없다(관리 화면 없음)', footer === false, String(footer));
    await cssIntegrity(p, 'Jira 업무 생성');
    await p.shot(`${SP}/jira-create-list.png`);
    await p.clickEl(`[...${sroot('jira-create-template-insert')}.shadowRoot.querySelectorAll('li')].find(l => l.textContent === '버그')`);
    await wait(1200);
    const heads = await p.ev(`[...document.querySelectorAll('[data-testid$="field.description"] .ProseMirror h2')].map(h => h.textContent)`);
    R.check('Jira 업무 생성', '버그 템플릿이 서식(H2)으로 삽입', heads.join(',') === 'Goal,Output,현상,조치', heads.join(','));
    await p.shot(`${SP}/jira-create.png`);
  },

  // 2026-11 생성 모달: 날짜 필드가 처음부터 pill 버튼이고, 값을 넣으면 라벨 자리가 날짜로 바뀐다
  async jiraCreatePill() {
    const p = await b.newPage('jira-create-pill', (url) => (/\/jira\/create/.test(new URL(url).pathname) ? site.jiraCreatePill : null));
    await p.goto('https://pms-innogrid.atlassian.net/jira/create', 2000);
    await p.clickEl(`document.getElementById('open-create')`);
    await wait(900);
    const btn = await hosts(p, 'jira-create-quick-dates');
    R.check('Jira 업무 생성(pill)', '오늘부터 시작 버튼 주입', btn === 1, `${btn}개`);
    const expect = await p.ev(`(() => { const t = new Date(); const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 3);
      const pad = (n) => String(n).padStart(2, '0');
      const f = (x) => x.getFullYear() + '년 ' + pad(x.getMonth()+1) + '월 ' + pad(x.getDate()) + '일'; return [f(t), f(d)]; })()`);
    const read = `['customfield_10015','duedate'].map(id => document.querySelector('[data-testid="issue-create-modernised.field-renderer.field.' + id + '"] [data-pill-text]')?.textContent)`;
    await p.clickEl(`${sroot('jira-create-quick-dates')}.shadowRoot.querySelector('button')`);
    await wait(3000);
    const got = await p.ev(read);
    R.check('Jira 업무 생성(pill)', 'pill 에서 시작=오늘', got[0] === expect[0], `${got[0]} (기대 ${expect[0]})`);
    R.check('Jira 업무 생성(pill)', '기한=오늘+3일 (달 넘김 포함)', got[1] === expect[1], `${got[1]} (기대 ${expect[1]})`);
    R.check('Jira 업무 생성(pill)', '펼칠 것이 없으니 더 보기를 누르지 않는다', await p.ev('window.__expandClicks') === 0, `${await p.ev('window.__expandClicks')}번`);
    // 라벨이 날짜로 바뀐 뒤에도 다시 누르면 같은 결과 — 필드 ID 로 찾는다
    // 사용자가 두 달 전 날짜로 바꿔 둔 상태를 만든다. 달력은 그 달에서 열린다
    await p.ev(`(() => { const t = new Date(); const d = new Date(t.getFullYear(), t.getMonth() - 2, 15);
      for (const id of ['customfield_10015','duedate']) { const f = document.querySelector('[data-testid="issue-create-modernised.field-renderer.field.' + id + '"]');
        f.querySelector('[data-pill-text]').textContent = d.getFullYear() + '년 ' + String(d.getMonth()+1).padStart(2,'0') + '월 15일'; f.dataset.value = d.getFullYear() + '-' + (d.getMonth()+1) + '-15'; } })()`);
    await wait(1800);
    await p.clickEl(`${sroot('jira-create-quick-dates')}.shadowRoot.querySelector('button')`);
    await wait(4500);
    const got2 = await p.ev(read);
    R.check('Jira 업무 생성(pill)', '라벨이 날짜로 바뀐 뒤에도 다시 넣는다(ID 로 찾기, 달 이동)', got2.join() === expect.join(), got2.join(' / '));
    await p.shot(`${SP}/jira-create-pill.png`);
  },

  async confluence() {
    const map = (url) => {
      const u = new URL(url);
      if (/\/pages\/edit-v2\//.test(u.pathname)) return site.confluenceEdit;
      if (/\/wiki\/spaces\/[^/]+\/pages\/\d+/.test(u.pathname)) return site.confluencePage;
      return null;
    };
    // 본문 대역이 Jira 와 같은 렌더러라 첨부 이미지가 들어 있다
    map.binary = site.mediaBinary;
    const p = await b.newPage('confluence', map);
    await p.goto('https://pms-innogrid.atlassian.net/wiki/spaces/PAAS/pages/2177630217/DevOpsit+CCP', 3000);
    const c = await hosts(p, 'confluence-page-markdown-copy');
    R.check('Confluence', '본문 Markdown 복사 주입', c === 1, `${c}개`);
    const where = await p.ev(`${sroot('confluence-page-markdown-copy')}.dataset.placement`);
    R.check('Confluence', '링크 복사 옆 툴바에 배치', where === 'toolbar', where);
    await p.clickEl(`${sroot('confluence-page-markdown-copy')}.shadowRoot.querySelector('button')`);
    const md = await p.clipboard();
    R.check('Confluence', '본문 Markdown — 제목·목록·표', md.includes('## 목표') && md.includes('- 파이프라인 수정') && md.includes('| STREAM | dev-001 |'), md.replace(/\n/g, '⏎').slice(0, 120));
    R.check('Confluence', '본문 Markdown — 멘션·스마트 링크', md.includes('담당 @홍길동 확인 요청') && md.includes('[설계 위키](https://example.com/wiki)') && !md.includes('favicon') && !md.includes('미리 보기'), md.match(/담당[^\n]*/)?.[0] ?? '없음');
    await p.shot(`${SP}/confluence-page.png`);
    await p.goto('https://pms-innogrid.atlassian.net/wiki/spaces/PAAS/pages/edit-v2/2177630217', 3000);
    const e = await hosts(p, 'confluence-editor-markdown-to-adf');
    R.check('Confluence', '편집기 Markdown 변환 버튼 (Popup 에서 켠 설정 반영)', e === 1, `${e}개`);
    const inBar = await p.ev(`!!document.querySelector('[data-testid="editor-primary-toolbar"] [data-inno-extension-feature="confluence-editor-markdown-to-adf"]')`);
    R.check('Confluence', '변환 버튼이 툴바 안', inBar, '');
    await cssIntegrity(p, 'Confluence');
    // 진짜 ProseMirror 가 없어 변환 자체는 못 한다. 눌렀을 때 예외 없이 안전하게 끝나는지만 본다
    const before = b.errors.length;
    await p.clickEl(`${sroot('confluence-editor-markdown-to-adf')}.shadowRoot.querySelector('button')`);
    await wait(2500);
    const label = await p.ev(`${sroot('confluence-editor-markdown-to-adf')}.shadowRoot.querySelector('button').textContent.trim().replace(/\s+/g,' ')`);
    const newErrs = b.errors.slice(before);
    const uncaught = newErrs.filter((e) => e.includes('예외:'));
    R.check('Confluence', 'Markdown 변환 클릭 — 잡히지 않은 예외 없음', uncaught.length === 0, uncaught.join(' | ') || `버튼: ${label}`);
    // 처리된 실패 로그(console.error)는 대역 한계로 기대되는 것이라 전체 오류 집계에서 뺀다
    b.errors.splice(before, newErrs.length, ...uncaught);
    R.check('Confluence', 'Markdown 변환 클릭 — 결과를 버튼에 표시', label.length > 0, label);
    await p.shot(`${SP}/confluence-edit.png`);
  },

  async amaranth() {
    const map = (url) => { const u = new URL(url); return u.hash ? site.amaranthForm : (u.pathname === '/form' ? site.amaranthForm : site.amaranthMain); };
    const p = await b.newPage('amaranth', map);
    await p.goto('https://gw.innogrid.com/', 3000);
    const att = await p.ev(`document.getElementById('inno-amaranth-attendance-header')?.querySelectorAll('button').length ?? 0`);
    R.check('아마란스', '출퇴근 헤더 버튼 주입 (누르지 않음)', att >= 2, `${att}개`);
    const active = await p.ev(`[...document.querySelectorAll('#inno-amaranth-attendance-header .is-active')].map(b => b.textContent.trim())`);
    R.check('아마란스', '출근 상태가 활성으로 표시', active.some(t => t.includes('출근')), active.join(','));
    // 출근을 누르면 원본 출근을 누르면서 인사말을 복사한다. 픽스처 위젯엔 기록이 없어 누른 시각을 쓴다
    await p.ev(`(() => { window.__checkinClicks = 0; document.querySelector('.worktime .btns li').addEventListener('click', () => window.__checkinClicks++); })()`);
    const minuteOf = () => { const d = new Date(); return `${d.getHours()}시 ${d.getMinutes()}분 출근입니다.`; };
    const before = minuteOf();
    await p.clickEl(`document.querySelector('#inno-amaranth-attendance-header [data-inno-attendance-kind="checkin"]')`);
    const after = minuteOf();
    const greet = await p.clipboard();
    const clicks = await p.ev(`window.__checkinClicks`);
    R.check('아마란스', '출근 누르면 인사말 복사', greet === before || greet === after, `${greet} (기대 ${before})`);
    R.check('아마란스', '출근 누르면 원본 출근도 한 번 누름', clicks === 1, `${clicks}회`);
    const feedback = await p.ev(`document.querySelector('.inno-amaranth-attendance-greeting-copy').textContent`);
    R.check('아마란스', '출근 복사 결과를 인사말 버튼에 표시', feedback === '복사됨', feedback);
    const refresh = await p.ev(`!!document.getElementById('inno-amaranth-notification-refresh')`);
    R.check('아마란스', '알림 새로고침 버튼', refresh, '');
    const copies = await p.ev(`document.querySelectorAll('.inno-amaranth-verification-copy').length`);
    R.check('아마란스', '인증코드 알림에만 복사 버튼', copies === 1, `${copies}개`);
    await p.clickEl(`document.querySelector('.inno-amaranth-verification-copy')`);
    const code = await p.clipboard();
    R.check('아마란스', '인증코드 복사', code === '039911', code);
    const tokenScope = await p.ev(`getComputedStyle(document.querySelector('.inno-amaranth-verification-copy')).getPropertyValue('--inno-primary').trim()`);
    R.check('아마란스', '페이지 주입 스타일에도 요트 클럽 토큰', tokenScope === '#245f73', tokenScope);
    await cssIntegrity(p, '아마란스');
    await p.shot(`${SP}/amaranth-main.png`);
    await p.goto('https://gw.innogrid.com/form#/HP/HPD0110/HPD0110', 2500);
    const t = await p.ev(`!!document.getElementById('inno-amaranth-title-autofill')`);
    R.check('아마란스', '근태신청 제목 자동채움 버튼', t, '');
    await p.clickEl(`document.getElementById('inno-amaranth-title-autofill')`);
    const v = await p.ev(`document.querySelector('#text4 input').value`);
    R.check('아마란스', '누르면 Popup 에서 저장한 문구로 채움', v === '연차휴가 신청', JSON.stringify(v));

    // 양식별 문구 — ⚙ 버튼 → 모달 → 저장 → 그 양식에서만 쓰인다
    const order = await p.ev(`document.getElementById('inno-amaranth-title-autofill-settings')?.nextElementSibling?.id ?? null`);
    R.check('아마란스', '자동채움 왼쪽에 설정 버튼', order === 'inno-amaranth-title-autofill', String(order));
    const modal = `document.querySelector('[data-inno-extension-feature="amaranth-title-autofill-modal"]')`;
    await p.clickEl(`document.getElementById('inno-amaranth-title-autofill-settings')`);
    await wait(300);
    const opened = await p.ev(`(() => { const m = ${modal}; if (!m) return null; const s = m.shadowRoot; return { current: s.querySelector('.current')?.textContent, focused: s.activeElement?.dataset.form ?? null, others: s.querySelectorAll('details [data-form]').length, def: s.querySelector('[data-default]').value }; })()`);
    R.check('아마란스', '설정 모달 — 현재 양식 칸에 커서, 기본 문구 표시', opened?.current === '연차휴가신청서' && opened.focused === '연차휴가신청서' && opened.def === '연차휴가 신청' && opened.others === 2, JSON.stringify(opened));
    await p.type('연차 4일 신청');
    await p.clickEl(`${modal}.shadowRoot.querySelector('[data-save]')`);
    await wait(700);
    const saved = b.popup ? (await storage(b.popup))?.sites?.amaranth?.features?.titleAutofill?.options : null;
    const closed = await p.ev(`!${modal}`);
    R.check('아마란스', '설정 모달 — 저장하면 양식별로 남고 닫힌다', saved?.titleTextsByForm?.['연차휴가신청서'] === '연차 4일 신청' && saved?.titleText === '연차휴가 신청' && closed, JSON.stringify(saved));
    await p.clickEl(`document.getElementById('inno-amaranth-title-autofill')`);
    const v2 = await p.ev(`document.querySelector('#text4 input').value`);
    R.check('아마란스', '자동채움 — 지금 양식의 문구로 채움', v2 === '연차 4일 신청', JSON.stringify(v2));
    // 양식을 외근신청서로 바꾼다 — 그 양식 문구가 없으니 기본 문구
    await p.ev(`(() => { document.querySelector('.selectedList').className = ''; const cards = [...document.querySelectorAll('[data-orbit-component="OBTCardList"] li > div')]; cards.find((d) => d.textContent.trim() === '외근신청서').className = 'selectedList'; })()`);
    await wait(600);
    await p.clickEl(`document.getElementById('inno-amaranth-title-autofill')`);
    const v3 = await p.ev(`document.querySelector('#text4 input').value`);
    R.check('아마란스', '자동채움 — 양식 문구가 없으면 기본 문구', v3 === '연차휴가 신청', JSON.stringify(v3));
    await p.clickEl(`document.getElementById('inno-amaranth-title-autofill-settings')`);
    await wait(200);
    await p.shot(`${SP}/amaranth-title-modal.png`);
    await p.key('Escape', 'Escape', 27);
    R.check('아마란스', '설정 모달 — Esc 로 저장 없이 닫힌다', await p.ev(`!${modal}`));
    await p.shot(`${SP}/amaranth-form.png`);
  },

  async gitlab() {
    const map = (url) => {
      const u = new URL(url);
      if (/\/-\/merge_requests\/\d+\/?$/.test(u.pathname)) return git.gitlabMrDetail;
      if (/\/-\/merge_requests\/?$/.test(u.pathname)) return git.gitlabMrList;
      if (/personal_access_tokens\/granular\/new\/?$/.test(u.pathname)) return git.gitlabTokenNew;
      if (/personal_access_tokens\/?$/.test(u.pathname)) return git.gitlabTokenList;
      return null;
    };
    const p = await b.newPage('gitlab', map);
    await p.goto('https://rnd-app.innogrid.com/g/p/-/merge_requests/15', 2500);
    const commit = await hosts(p, 'gitlab-commit-sha-copy');
    R.check('GitLab', '커밋 번호 복사 — 시스템 노트의 커밋에만 주입', commit === 2, `호스트 ${commit}개 (시스템 노트 2, 댓글 1 은 제외돼야 함)`);
    const title = await hosts(p, 'gitlab-merge-request-title-copy');
    R.check('GitLab', 'MR 제목 복사 — 상세', title === 1, `호스트 ${title}개`);
    await p.clickEl(`${shadowBtns('gitlab-commit-sha-copy')}[0]`);
    const clip = await p.clipboard();
    R.check('GitLab', '커밋 번호 복사 — 전체 SHA 가 클립보드에', clip === git.SHAS.SHA1, clip);
    await p.clickEl(`${shadowBtns('gitlab-merge-request-title-copy')}[0]`);
    const clip2 = await p.clipboard();
    R.check('GitLab', 'MR 제목 복사 — Markdown 링크', /^\[\\\[NPT-253\\\].*\]\(https:\/\/rnd-app\.innogrid\.com\/g\/p\/-\/merge_requests\/15\)$/.test(clip2), clip2);
    const size = await p.ev(`(() => { const b = ${shadowBtns('gitlab-commit-sha-copy')}[0].getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; })()`);
    R.check('GitLab', '아이콘 버튼 24×24', size[0] === 24 && size[1] === 24, size.join('×'));
    const color = await p.ev(`getComputedStyle(${shadowBtns('gitlab-merge-request-title-copy')}[0]).getPropertyValue('--inno-primary').trim()`);
    R.check('GitLab', '요트 클럽 토큰 적용', color === '#245f73', color);
    await cssIntegrity(p, 'GitLab');
    await p.shot(`${SP}/gitlab-detail.png`);
    await p.goto('https://rnd-app.innogrid.com/g/p/-/merge_requests', 2500);
    const list = await hosts(p, 'gitlab-merge-request-title-copy');
    R.check('GitLab', 'MR 제목 복사 — 목록 행마다', list === 2, `호스트 ${list}개`);

    // 토큰 권한 프리셋 — 선택만 하고 제출하지 않는다
    await p.goto('https://rnd-app.innogrid.com/-/user_settings/personal_access_tokens', 2500);
    R.check('GitLab', '토큰 프리셋 — 토큰 목록 화면에는 없다', await hosts(p, 'gitlab-token-permission-preset') === 0);
    await p.goto('https://rnd-app.innogrid.com/-/user_settings/personal_access_tokens/granular/new', 2500);
    const presetHosts = await hosts(p, 'gitlab-token-permission-preset');
    R.check('GitLab', '토큰 프리셋 — 생성 화면 제목 아래에 버튼 하나', presetHosts === 1
      && await p.ev(`document.querySelector('[data-testid="page-heading"]').nextElementSibling?.getAttribute('data-inno-extension-feature')`) === 'gitlab-token-permission-preset', `호스트 ${presetHosts}개`);
    const untouched = await p.ev(`({ emitted: window.__emitted ?? null, scope: document.querySelector('input[value="all"]').checked })`);
    R.check('GitLab', '토큰 프리셋 — 누르기 전에는 아무것도 바꾸지 않는다', untouched.emitted === null && untouched.scope === false, JSON.stringify(untouched));
    await p.clickEl(`${shadowBtns('gitlab-token-permission-preset')}[0]`);
    await wait(2500);
    const after = await p.ev(`({ emitted: window.__emitted ?? null, synced: !!window.__synced, submitted: window.__submitted ?? 0,
      scope: document.querySelector('input[value="all"]').checked,
      result: ${sroot('gitlab-token-permission-preset')}.shadowRoot.querySelector('.result').innerText,
      tone: ${sroot('gitlab-token-permission-preset')}.shadowRoot.querySelector('.result').dataset.tone })`);
    R.check('GitLab', '토큰 프리셋 — 프리셋 카테고리 권한만 선택기에 넘긴다', JSON.stringify(after.emitted) === JSON.stringify({
      namespace: ['read_pipeline', 'update_pipeline', 'read_wiki'], user: ['read_user'], instance: ['read_project'] }) && after.synced, JSON.stringify(after.emitted));
    R.check('GitLab', '토큰 프리셋 — 접근 범위를 All groups and projects 로 고른다', after.scope === true);
    R.check('GitLab', '토큰 프리셋 — 폼을 제출하지 않는다', after.submitted === 0, `submit ${after.submitted}회`);
    R.check('GitLab', '토큰 프리셋 — 결과 문구 (없는 카테고리 경고 포함)', /권한 5개 선택/.test(after.result) && /화면에 없는 카테고리/.test(after.result) && after.tone === 'warn', after.result.replace(/\n/g, ' / '));
    await p.shot(`${SP}/gitlab-token-preset.png`);
  },

  async github() {
    const map = (url) => {
      const u = new URL(url);
      if (/\/pull\/\d+\/?$/.test(u.pathname)) return git.githubPrDetail;
      if (/\/pulls\/?$/.test(u.pathname)) return git.githubPrList;
      if (/^\/settings\/personal-access-tokens\/new\/?$/.test(u.pathname)) return git.githubTokenNew;
      if (/^\/settings\/personal-access-tokens\/?$/.test(u.pathname)) return git.githubTokenList;
      return null;
    };
    const p = await b.newPage('github', map);
    await p.goto('https://github.nhnent.com/o/r/pull/7', 2500);
    const commit = await hosts(p, 'github-commit-sha-copy');
    R.check('GitHub', '커밋 번호 복사 — 타임라인 커밋마다', commit === 2, `호스트 ${commit}개`);
    const title = await hosts(p, 'github-pull-request-title-copy');
    R.check('GitHub', 'PR 제목 복사 — 상세', title === 1, `호스트 ${title}개`);
    await p.clickEl(`${shadowBtns('github-commit-sha-copy')}[1]`);
    const clip = await p.clipboard();
    R.check('GitHub', '커밋 번호 복사 — 전체 SHA', clip === git.SHAS.SHA2, clip);
    await p.clickEl(`${shadowBtns('github-pull-request-title-copy')}[1]`);
    const clip2 = await p.clipboard();
    R.check('GitHub', 'PR 제목만 복사 — 평문', clip2 === 'Jazz 통합 포털 SSO 연동', clip2);
    await cssIntegrity(p, 'GitHub');
    await p.shot(`${SP}/github-detail.png`);
    await p.goto('https://github.nhnent.com/o/r/pulls', 2500);
    const list = await hosts(p, 'github-pull-request-title-copy');
    R.check('GitHub', 'PR 제목 복사 — 목록 행마다', list === 2, `호스트 ${list}개`);

    // 토큰 권한 프리셋 — 선택만 하고 제출하지 않는다
    const tokenValues = `Object.fromEntries([...document.querySelectorAll('input[name^="integration[default_permissions]["]')].map((i) => [i.name.slice(33, -1), i.value]))`;
    await p.goto('https://github.nhnent.com/settings/personal-access-tokens', 2500);
    R.check('GitHub', '토큰 프리셋 — 토큰 목록 화면에는 없다', await hosts(p, 'github-token-permission-preset') === 0);
    await p.goto('https://github.nhnent.com/settings/personal-access-tokens/new', 2500);
    const presetHosts = await hosts(p, 'github-token-permission-preset');
    R.check('GitHub', '토큰 프리셋 — 생성 화면 제목 블록 아래에 버튼 하나', presetHosts === 1
      && await p.ev(`document.querySelector('.Subhead').nextElementSibling?.getAttribute('data-inno-extension-feature')`) === 'github-token-permission-preset', `호스트 ${presetHosts}개`);
    const before = await p.ev(`({ values: ${tokenValues}, scope: document.querySelector('input[name="install_target"]:checked').value })`);
    R.check('GitHub', '토큰 프리셋 — 누르기 전에는 아무것도 바꾸지 않는다', JSON.stringify(before) === JSON.stringify({
      values: { contents: 'none', metadata: 'none', codespaces: 'write', workflows: 'none', keys: 'none', starring: 'read' }, scope: 'none' }), JSON.stringify(before));
    await p.clickEl(`${shadowBtns('github-token-permission-preset')}[0]`);
    await wait(800);
    const after = await p.ev(`({ values: ${tokenValues}, submitted: window.__submitted ?? 0,
      scope: document.querySelector('input[name="install_target"]:checked').value,
      trigger: document.querySelector('input[name="integration[default_permissions][contents]"]').closest('action-menu').querySelector('.trigger').textContent,
      result: ${sroot('github-token-permission-preset')}.shadowRoot.querySelector('.result').innerText,
      tone: ${sroot('github-token-permission-preset')}.shadowRoot.querySelector('.result').dataset.tone })`);
    R.check('GitHub', '토큰 프리셋 — 제외 목록은 끄고 나머지는 가장 넓은 값', JSON.stringify(after.values) === JSON.stringify({
      contents: 'write', metadata: 'read', codespaces: 'none', workflows: 'write', keys: 'write', starring: 'none' }), JSON.stringify(after.values));
    R.check('GitHub', '토큰 프리셋 — 메뉴 항목을 눌러 고른다 (버튼 글자도 바뀜)', after.trigger === 'Access: write', after.trigger);
    R.check('GitHub', '토큰 프리셋 — 저장소 접근 범위를 All repositories 로', after.scope === 'all', after.scope);
    R.check('GitHub', '토큰 프리셋 — 폼을 제출하지 않는다', after.submitted === 0, `submit ${after.submitted}회`);
    R.check('GitHub', '토큰 프리셋 — 결과 문구', after.result === '권한 4개 선택 — Repository 3/4 · Account 1/2' && after.tone === 'ok', after.result.replace(/\n/g, ' / '));
    await p.shot(`${SP}/github-token-preset.png`);
  },

  async erdcloud() {
    const map = (url) => (/^\/d\//.test(new URL(url).pathname) ? site.erdcloudErd : null);
    const p = await b.newPage('erdcloud', map);
    await p.goto('https://www.erdcloud.com/d/e2eDiagram', 2500);
    const state = () => p.ev(`(() => {
      const o = document.querySelector('.ads-block-warning-overlay');
      return { created: window.__overlayCreated, exists: !!o, display: o ? getComputedStyle(o).display : null,
        style: !!document.getElementById('inno-erdcloud-ad-block-warning-hide-style') };
    })()`);
    const s1 = await state();
    R.check('ERDCloud', '경고 숨김 스타일 주입', s1.style, JSON.stringify(s1));
    R.check('ERDCloud', '사이트가 붙인 경고 레이어가 보이지 않음', s1.exists && s1.display === 'none', JSON.stringify(s1));
    // 사이트는 안 보이는 레이어를 지우고 다시 붙인다. 다시 붙은 것도 숨겨져야 한다
    await wait(1000);
    const s2 = await state();
    R.check('ERDCloud', '다시 붙은 경고 레이어도 숨김', s2.created > s1.created && s2.display === 'none', JSON.stringify(s2));
    // 화면 가운데를 실제로 누를 수 있는지 — 레이어가 클릭을 가로채지 않는다
    const hit = await p.ev(`document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.ads-block-warning-overlay') ? 'overlay' : 'page'`);
    R.check('ERDCloud', '레이어가 클릭을 가로채지 않음', hit === 'page', hit);
    await p.shot(`${SP}/erdcloud-erd.png`);

    // 기능을 끄면 스타일을 걷고 사이트 경고가 그대로 보인다. 설정은 확장 페이지에서만 바꿀 수 있다
    const pop = await b.newPage('erdcloud-popup', () => null);
    await pop.goto(`chrome-extension://${b.extId}/src/popup/index.html`, 1000);
    await pop.ev(`chrome.storage.sync.get('extensionSettings').then(r => { const s = r.extensionSettings; s.sites.erdcloud.features.adBlockWarningHide.enabled = false; return chrome.storage.sync.set({ extensionSettings: s }); })`);
    await wait(1200);
    const s3 = await state();
    R.check('ERDCloud', '기능을 끄면 스타일을 걷고 경고가 보임', !s3.style && s3.display === 'flex', JSON.stringify(s3));
    await pop.ev(`chrome.storage.sync.get('extensionSettings').then(r => { const s = r.extensionSettings; s.sites.erdcloud.features.adBlockWarningHide.enabled = true; return chrome.storage.sync.set({ extensionSettings: s }); })`);
  },
};

for (const [name, fn] of Object.entries(suites)) {
  if (only && only !== name) continue;
  try { await fn(); } catch (e) { R.check(name, '스위트 실행', false, e.message); }
}
await sleep(500);
R.check('전체', '페이지·content script·service worker 오류 없음', b.errors.length === 0, b.errors.join(' || ') || '0건');
const fail = R.print();
b.close();
process.exit(fail ? 1 : 0);
