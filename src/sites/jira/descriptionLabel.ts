/**
 * 업무 **설명** 라벨 줄. 설명 관련 버튼을 여기에 모은다.
 *
 * 라벨은 읽기 중에도 편집 중에도 그대로 있다. 실측으로 확인했다.
 *
 * docs/plans/jira-description-edit-actions/context.md
 */

import { DESCRIPTION_LABEL, WORK_ITEM_DESCRIPTION_LABEL } from './selectors';

/**
 * 버튼을 붙일 줄을 찾는다. `설명` 오른쪽에 나란히 놓이는 줄이다.
 *
 * | 구조 | 줄 |
 * | --- | --- |
 * | 예전 | 라벨(`display: block`)의 첫 자식 flex 줄 |
 * | 2026-11 | 라벨이 글자뿐인 `h2` 다. 그 부모 `issue-view-base.common.description.heading-with-draft` 가 flex 줄이다(gap 8px, align center — 실측 2026-11-03) |
 * | 2026-12 | `label[work-item-field.rich-text.description.label] > div "설명"`. 둘 다 block 이다. **글자 div** 를 줄로 쓴다 — 버튼이 글자 뒤에 inline 으로 흐른다(실측 2026-12-01) |
 *
 * 2026-11 구조에서 라벨에 붙이면 버튼이 **제목(`h2`) 안**으로 들어간다. 그러면 화면 낭독기가 버튼을
 * 제목의 일부로 읽는다. 2026-12 구조에서 `<label>` 자체에 붙이면 글자 div 가 block 이라 버튼이 다음 줄로
 * 떨어진다. 둘 다 아니면 라벨 자체에 붙인다 — 줄이 하나 늘 뿐 동작은 한다.
 */
export function findDescriptionLabelRow(document: Document): HTMLElement | null {
  const label = document.querySelector<HTMLElement>(DESCRIPTION_LABEL);
  if (!label) return null;

  const first = label.firstElementChild as HTMLElement | null;
  if (label.matches(WORK_ITEM_DESCRIPTION_LABEL)) return first ?? label;

  if (first) return isFlex(document, first) ? first : label;
  return isFlex(document, label.parentElement) ? label.parentElement : label;
}

function isFlex(document: Document, element: Element | null): element is HTMLElement {
  return element !== null && (document.defaultView?.getComputedStyle(element).display ?? '').includes('flex');
}

/**
 * 줄에 붙인 host 의 간격을 맞춘다. **붙인 뒤에** 부른다.
 *
 * flex 줄이면 줄의 gap 이 간격을 만든다. 2026-12 구조는 글자 뒤에 inline 으로 흐르므로 gap 이 없다 —
 * 왼쪽 여백 8px 를 준다(예전 flex 줄 gap 과 같은 값). `margin-left: auto` 같은 기존 값은 inline 에서
 * 뜻이 없으므로 덮어쓴다.
 */
export function fitHostToLabelRow(row: HTMLElement, host: HTMLElement): void {
  if (isFlex(row.ownerDocument, row)) return;
  host.style.marginLeft = '8px';
}

/**
 * 우리 버튼 조작이 Jira 의 설명 필드로 올라가지 않게 막는다. host 를 만들 때 한 번 부른다.
 *
 * 2026-12 구조에서는 라벨까지 `role="button"` 필드(`DESCRIPTION_CLICK_AREA`) 안에 있다. 이 필드는
 * `onClick` 으로 편집을 열고, `onKeyDown` 도 받는다. React 는 루트에서 이벤트를 받으므로 host 에서
 * 전파를 끊으면 필드 처리기가 돌지 않는다. 우리 처리기는 shadow 안에 있어 먼저 돈다.
 * `preventDefault` 는 하지 않는다 — 버튼 누르기 · 스위치 토글 같은 기본 동작은 그대로다.
 *
 * `mousedown` 은 끊지 않는다. 열린 Jira 팝업이 바깥 클릭을 `mousedown` 으로 알아채는데, 끊으면 우리
 * 버튼을 눌러도 팝업이 안 닫힌다. 편집 전환은 `click` 이다(실측 2026-12-01 — `click` 만 끊어도 편집이
 * 안 열렸다).
 */
export function isolateFromDescriptionField(host: HTMLElement): void {
  for (const type of ['click', 'keydown'] as const) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }
}
