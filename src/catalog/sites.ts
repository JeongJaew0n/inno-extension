import type { FeatureDescriptor, FeatureId, SiteDescriptor, SiteId } from './types';

export const SITES = [
  {
    id: 'amaranth',
    name: '아마란스',
    hostLabel: 'gw.innogrid.com',
    origin: 'https://gw.innogrid.com',
    contentMatches: ['https://gw.innogrid.com/*'],
    color: '#00b978',
    features: [
      {
        id: 'attendanceHeader',
        name: '헤더 출퇴근 버튼',
        description: '출퇴근 버튼을 헤더에서 사용하고 현재 시각의 출근 인사말을 복사합니다.',
        routeSummary: 'gw.innogrid.com 전체 화면',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'titleAutofill',
        name: '신청서 제목 자동채움',
        description: '근태신청서의 제목을 미리 저장한 문구로 한 번에 입력합니다.',
        routeSummary: '아마란스 근태신청서 작성 화면',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'notificationTools',
        name: '통합알림 새로고침·인증번호 복사',
        description: '통합알림을 바로 갱신하고 메일의 인증번호를 한 번에 복사합니다.',
        routeSummary: '아마란스 통합알림 전체 탭',
        defaultEnabled: true,
        hasDetails: true,
      },
    ],
  },
  {
    id: 'jira',
    name: 'Jira',
    hostLabel: 'pms-innogrid.atlassian.net',
    origin: 'https://pms-innogrid.atlassian.net',
    contentMatches: [
      'https://pms-innogrid.atlassian.net/jira/*',
      'https://pms-innogrid.atlassian.net/browse/*',
      'https://pms-innogrid.atlassian.net/issues/*',
    ],
    color: '#6554c0',
    features: [
      {
        id: 'issueLinkCopy',
        name: '업무 링크 복사',
        description: '선택한 Jira 업무 링크를 제목 포함 여부에 따라 복사합니다.',
        routeSummary: '모든 Jira 보드의 선택 이슈',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'descriptionEditLock',
        name: '클릭 편집 방지',
        description: '켜두면 업무 설명을 클릭해도 편집으로 들어가지 않고, 편집 버튼으로만 들어갑니다.',
        routeSummary: '업무 상세의 설명',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'createQuickDates',
        name: '업무 생성 날짜 단축',
        description: '업무 생성 모달에서 시작 날짜를 오늘로, 기한을 오늘+3일로 한 번에 넣습니다.',
        routeSummary: '업무 생성 모달',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'createTemplateInsert',
        name: '업무 생성 템플릿 삽입',
        description: '설명이 비어 있을 때 $ 를 입력하면 템플릿 목록에서 골라 넣습니다.',
        routeSummary: '업무 생성 모달의 설명',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'issueModalWidth',
        name: '업무 모달 전체 폭',
        description: '보드에서 업무 상세 모달을 브라우저 화면 전체 폭으로 넓힙니다.',
        routeSummary: 'Jira 보드의 업무 상세 모달',
        defaultEnabled: false,
        hasDetails: false,
      },
      {
        id: 'backlogSlashTemplate',
        name: '백로그 prefix 태그',
        description: '백로그에서 업무를 추가할 때 `/`를 입력하면 등록된 prefix 태그 목록을 보여줍니다.',
        routeSummary: 'Jira 백로그의 업무 추가 입력창',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'editorMarkdownToAdf',
        // 댓글까지 넓혔다(2026-10-06). ID 는 저장 키라 그대로 둔다.
        name: '설명·댓글 Markdown 변환',
        description: '업무 설명과 댓글 편집기에서 코드블럭이나 문단으로 남은 Markdown을 제목·표·목록으로 변환합니다. Jira에는 Mermaid 앱이 없어 다이어그램은 만들지 않습니다.',
        routeSummary: 'Jira 업무 설명·댓글 편집기',
        defaultEnabled: true,
        hasDetails: false,
      },
      {
        id: 'pastSprintView',
        name: '지난 스프린트 보기',
        description: '활성 스프린트 보드에서 종료된 스프린트의 업무를 읽기 전용 패널로 봅니다. 이 기능은 Jira API를 사용하며, 스프린트를 고를 때만 요청합니다.',
        routeSummary: 'Jira 활성 스프린트 보드',
        defaultEnabled: true,
        hasDetails: false,
        usesNetwork: true,
      },
      {
        id: 'boardSprintInfo',
        name: '활성 스프린트 정보',
        description: '보드 상단에 활성 스프린트의 기간·남은 일수·목표를 보여줍니다. 페이지에 값이 없으면 칩을 누를 때 Jira API로 읽습니다.',
        routeSummary: 'Jira 활성 스프린트 보드',
        defaultEnabled: true,
        hasDetails: false,
        // 새 보드(2026-11)는 페이지에 날짜가 없다. 칩을 누를 때만, GET 만(2026-11-03 사용자 결정).
        usesNetwork: true,
      },
      {
        id: 'descriptionEditActions',
        name: '설명 편집 버튼',
        description: '설명을 편집 중일 때 `설명` 제목 옆에 취소·저장 버튼을 추가합니다. 문서 끝까지 내려가지 않아도 됩니다.',
        routeSummary: 'Jira 업무 설명 편집 상태',
        defaultEnabled: true,
        hasDetails: false,
      },
      {
        id: 'descriptionMarkdownCopy',
        name: '설명 Markdown 복사',
        description: '업무 설명 본문을 제목·표·목록·링크까지 Markdown으로 바꿔 복사합니다. 첨부 이미지는 복사할 때 받아 Markdown 안에 함께 넣습니다.',
        routeSummary: 'Jira 업무 설명 읽기 화면',
        defaultEnabled: true,
        hasDetails: false,
        // 첨부 이미지를 받는다. 누를 때만, GET 만, 쿠키 없이 media-cdn.atlassian.com 에서(2026-10-12 허용).
        usesNetwork: true,
      },
      {
        id: 'commentMarkdownCopy',
        name: '댓글 Markdown 복사',
        description: '이미 달린 댓글마다 아래 동작 줄에 버튼을 붙여 그 댓글 본문을 Markdown으로 복사합니다. 첨부 이미지는 설명 복사처럼 Markdown 안에 함께 넣습니다.',
        routeSummary: 'Jira 업무 댓글 읽기 화면',
        defaultEnabled: true,
        hasDetails: false,
        // 설명 복사와 같은 첨부 이미지 요청이다(2026-10-16 범위 확장).
        usesNetwork: true,
      },
      {
        id: 'issueRefresh',
        name: '업무 새로고침',
        description: '`설명` 줄의 새로고침 버튼으로 페이지 전체가 아니라 열린 업무 하나(보드 모달 · 업무 화면)만 Jira에서 다시 불러옵니다. 누를 때만 Jira가 그 업무를 조회 1건으로 다시 읽습니다. 편집 중에는 누를 수 없습니다.',
        routeSummary: '업무 상세의 설명',
        defaultEnabled: true,
        hasDetails: false,
        // 우리 코드가 요청을 만들지는 않는다. Jira 자기 refetch 가 조회 1건(WorkItemRefetchQuery)을 보낸다.
        // 누를 때만 나가므로 배지로 알린다(2026-12-02).
        usesNetwork: true,
      },
    ],
  },
  {
    id: 'confluence',
    name: 'Confluence',
    hostLabel: 'pms-innogrid.atlassian.net/wiki',
    origin: 'https://pms-innogrid.atlassian.net/wiki',
    contentMatches: ['https://pms-innogrid.atlassian.net/wiki/*'],
    color: '#1868db',
    features: [
      {
        id: 'pageMarkdownCopy',
        name: '본문 Markdown 복사',
        description: '현재 Confluence 문서의 본문을 Markdown 형식으로 복사합니다.',
        routeSummary: 'Confluence 문서 조회 화면',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'pageMarkdownAppend',
        name: 'Markdown -> ADF 변환',
        description: 'Markdown과 Mermaid 코드블럭을 ADF로 변환하고 코드블럭 서식을 벗깁니다. Mermaid 를 넣기 전 서버 초안이 저장됐는지 읽어서 확인합니다(변환을 누를 때만).',
        routeSummary: 'Extension Popup 및 Confluence 문서 편집 화면',
        defaultEnabled: false,
        hasDetails: true,
        usesNetwork: true,
      },
    ],
  },
  {
    id: 'githubEnterprise',
    name: 'GitHub Enterprise',
    hostLabel: 'github.nhnent.com',
    origin: 'https://github.nhnent.com',
    contentMatches: ['https://github.nhnent.com/*'],
    color: '#1f2328',
    features: [
      {
        id: 'pullRequestTitleCopy',
        name: 'PR 제목 링크 복사',
        description: 'PR 제목을 Markdown 링크 형식으로 복사합니다.',
        routeSummary: '저장소 PR 목록과 PR 상세 화면',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'githubCommitShaCopy',
        name: '커밋 번호 복사',
        description: 'PR Conversation 탭의 커밋 번호를 전체 SHA로 복사합니다.',
        routeSummary: 'PR Conversation 탭의 타임라인 커밋 행',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'githubTokenPermissionPreset',
        name: '토큰 권한 프리셋',
        description: 'fine-grained 토큰 생성 화면에서 개발·배포·관리 권한을 한 번에 선택합니다. 토큰 생성은 직접 누릅니다.',
        routeSummary: 'Settings > Developer settings > Fine-grained tokens > Generate new token',
        defaultEnabled: true,
        hasDetails: true,
      },
    ],
  },
  {
    id: 'gitlab',
    name: 'GitLab',
    hostLabel: 'rnd-app.innogrid.com',
    origin: 'https://rnd-app.innogrid.com',
    contentMatches: ['https://rnd-app.innogrid.com/*'],
    color: '#fc6d26',
    features: [
      {
        id: 'mergeRequestTitleCopy',
        name: 'MR 제목 복사',
        description: 'Merge Request 제목을 Markdown 링크 또는 평문으로 복사합니다.',
        routeSummary: 'Merge Request 목록과 상세 화면',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'commitShaCopy',
        name: '커밋 번호 복사',
        description: 'Merge Request 개요 화면의 커밋 번호를 전체 SHA로 복사합니다.',
        routeSummary: 'Merge Request 개요 탭의 커밋 목록',
        defaultEnabled: true,
        hasDetails: true,
      },
      {
        id: 'tokenPermissionPreset',
        name: '토큰 권한 프리셋',
        description: 'fine-grained 토큰 생성 화면에서 개발·배포 권한을 한 번에 선택합니다. 토큰 생성은 직접 누릅니다.',
        routeSummary: 'User Settings > Personal access tokens > Generate fine-grained token',
        defaultEnabled: true,
        hasDetails: true,
      },
    ],
  },
  {
    // 사내 사이트가 아니다. ERD 를 그릴 때 쓰는 외부 서비스라 같은 확장에 묶었다(2026-11-12 사용자 결정).
    id: 'erdcloud',
    name: 'ERDCloud',
    hostLabel: 'www.erdcloud.com',
    origin: 'https://www.erdcloud.com',
    contentMatches: ['https://www.erdcloud.com/*'],
    color: '#2c3e50',
    features: [
      {
        id: 'adBlockWarningHide',
        name: '광고 차단 경고 숨김',
        description: 'ERD 편집 화면을 덮는 `Ad Blocker Detected` 경고 레이어를 숨깁니다. 광고 영역과 감지 코드는 건드리지 않습니다.',
        routeSummary: 'ERD 편집 화면',
        defaultEnabled: true,
        hasDetails: false,
      },
    ],
  },
] as const satisfies readonly SiteDescriptor[];

export function findSiteDescriptor(siteId: SiteId): SiteDescriptor {
  const site = SITES.find((candidate) => candidate.id === siteId);
  if (!site) throw new Error(`등록되지 않은 사이트입니다: ${siteId}`);
  return site;
}

export function findFeatureDescriptor(siteId: SiteId, featureId: FeatureId): FeatureDescriptor {
  const feature = findSiteDescriptor(siteId).features.find((candidate) => candidate.id === featureId);
  if (!feature) throw new Error(`등록되지 않은 기능입니다: ${siteId}.${featureId}`);
  return feature;
}
