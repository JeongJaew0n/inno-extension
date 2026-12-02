/**
 * Jira MAIN world 진입점.
 *
 * content script(ISOLATED)가 닿을 수 없는 페이지 내부 객체를 다루는 브리지 셋을 심는다.
 *
 * | 브리지 | 무엇을 위해 |
 * | --- | --- |
 * | ProseMirror | 편집기 상태 조작. Confluence와 같은 구현 |
 * | 스프린트 상태 | 보드의 활성 스프린트 · 스프린트 사용 여부 읽기(`SPA_STATE`, 새 보드는 Relay 저장소) |
 * | 업무 새로고침 | 업무 하나를 Jira 자기 Relay `refetch` 로 다시 불러오기 |
 *
 * **앞의 둘은 네트워크 요청을 하지 않는다.** 페이지가 이미 들고 있는 것만 읽는다. 업무 새로고침은 사용자가
 * 버튼을 누를 때만 Jira 자기 `refetch` 를 부르고, 그게 조회 1건을 보낸다 — 우리 코드가 요청을 만들지는 않는다.
 */
import { installProseMirrorBridge } from '../../platform/editor/main-world-bridge';
import { installSprintStateBridge } from './sprintState/mainBridge';
import { installIssueRefreshBridge } from './issueRefresh/mainBridge';

installProseMirrorBridge();
installSprintStateBridge();
installIssueRefreshBridge();
