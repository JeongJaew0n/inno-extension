import type { FeatureRuntime, PageContext } from '../../../../platform/runtime/types';
import { FEATURE_ROOT_ATTRIBUTE } from '../../../../platform/runtime/featureRoot';
import { writePlainText } from '../../../../platform/clipboard/writePlainText';
import {
  ACTIVE_CLASS,
  ATTENDANCE_KIND,
  CHECKIN_LI,
  CHECKOUT_LI,
  INJECTED_ID,
  NOTI_DETAILS,
  type AttendanceKind,
} from '../../selectors';
import { readTodayCheckinTime } from './checkinTime';
import { formatCheckinGreeting, resolveCheckinClickTime } from './greeting';
import { ensureAttendanceStyles, removeAttendanceStyles } from './styles';

const GREETING_COPY_LABEL = '인사말 복사';
const GREETING_FEEDBACK_DURATION_MS = 1400;

interface InjectedButton {
  element: HTMLButtonElement;
  kind: AttendanceKind;
}

function originalSelector(kind: AttendanceKind): string {
  return kind === ATTENDANCE_KIND.checkin ? CHECKIN_LI : CHECKOUT_LI;
}

/**
 * `인사말 복사` 버튼에 결과를 잠시 보여주고 원래 문구로 되돌린다.
 *
 * `출근` 버튼을 눌러 복사했을 때도 이 버튼에 보여준다. 바로 아래에 있어 눈에 들어오고, `출근`
 * 버튼의 활성 표시(`is-active`)와 섞이지 않는다.
 */
function showGreetingFeedback(
  document: Document,
  button: HTMLButtonElement,
  text: string,
  state: 'success' | 'error',
): void {
  button.disabled = true;
  button.textContent = text;
  button.dataset.state = state;
  document.defaultView?.setTimeout(() => {
    if (!button.isConnected) return;
    button.textContent = GREETING_COPY_LABEL;
    delete button.dataset.state;
    button.disabled = false;
  }, GREETING_FEEDBACK_DURATION_MS);
}

export function createAttendanceHeaderRuntime(): FeatureRuntime {
  let activeDocument: Document | null = null;
  let injectedButtons: InjectedButton[] = [];
  let greetingButton: HTMLButtonElement | null = null;

  function findOriginal(kind: AttendanceKind): HTMLElement | null {
    return activeDocument?.querySelector<HTMLElement>(originalSelector(kind)) ?? null;
  }

  /**
   * `출근` 을 누른 순간 인사말을 복사한다.
   *
   * 원본 클릭보다 **먼저** 복사를 시작한다. 클립보드 쓰기는 사용자 클릭 안에서 시작해야 하고,
   * 원본 클릭이 띄우는 확인 창이 그 뒤에 온다. 복사 결과를 기다리지 않고 원본을 누른다.
   */
  function copyGreetingOnCheckin(document: Document): void {
    const { time } = resolveCheckinClickTime(readTodayCheckinTime(document), new Date());
    const feedbackButton = greetingButton;
    void writePlainText(formatCheckinGreeting(time)).then(
      () => {
        if (feedbackButton?.isConnected) showGreetingFeedback(document, feedbackButton, '복사됨', 'success');
      },
      (error: unknown) => {
        console.error('[Inno Extension] 아마란스 출근 인사말 복사 실패', error);
        if (feedbackButton?.isConnected) showGreetingFeedback(document, feedbackButton, '실패', 'error');
      },
    );
  }

  function createButton(document: Document, label: string, kind: AttendanceKind): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inno-amaranth-attendance-button';
    button.textContent = label;
    button.dataset.innoAttendanceKind = kind;
    if (kind === ATTENDANCE_KIND.checkin) {
      button.title = "출근을 누르면서 'n시 n분 출근입니다.'를 함께 복사합니다.";
    }
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const original = findOriginal(kind);
      // 원본이 없으면 출근이 일어나지 않는다. 그때는 복사도 하지 않는다.
      if (original && kind === ATTENDANCE_KIND.checkin) copyGreetingOnCheckin(document);
      original?.click();
      if (!original) {
        button.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-3px)' },
            { transform: 'translateX(3px)' },
            { transform: 'translateX(0)' },
          ],
          { duration: 200 },
        );
      }
    });
    return button;
  }

  function createGreetingCopyButton(document: Document): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inno-amaranth-attendance-greeting-copy';
    button.textContent = GREETING_COPY_LABEL;
    button.setAttribute('aria-label', '기록된 출근 시각으로 인사말 복사');
    button.title = "근무시간 위젯의 오늘 출근 시각으로 'n시 n분 출근입니다.'를 복사합니다.";
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      button.disabled = true;

      // 기록된 출근 시각이 없으면 현재 시각으로 대체하지 않는다.
      // 대체하면 실제 근태와 다른 문구를 사용자가 눈치채지 못한 채 공유하게 된다.
      // (`출근` 버튼을 누른 순간의 복사는 예외다. resolveCheckinClickTime 참고.)
      const checkinTime = readTodayCheckinTime(document);
      if (!checkinTime) {
        showGreetingFeedback(document, button, '출근 기록 없음', 'error');
        return;
      }

      try {
        await writePlainText(formatCheckinGreeting(checkinTime));
        showGreetingFeedback(document, button, '복사됨', 'success');
      } catch (error) {
        console.error('[Inno Extension] 아마란스 출근 인사말 복사 실패', error);
        showGreetingFeedback(document, button, '실패', 'error');
      }
    });
    return button;
  }

  function buildContainer(document: Document): HTMLDivElement {
    const container = document.createElement('div');
    container.id = INJECTED_ID;
    container.setAttribute(FEATURE_ROOT_ATTRIBUTE, 'amaranth-attendance-header');

    const checkin = createButton(document, '출근', ATTENDANCE_KIND.checkin);
    const checkout = createButton(document, '퇴근', ATTENDANCE_KIND.checkout);
    const checkinGroup = document.createElement('div');
    checkinGroup.className = 'inno-amaranth-attendance-checkin-group';
    greetingButton = createGreetingCopyButton(document);
    checkinGroup.append(checkin, greetingButton);
    container.append(checkinGroup, checkout);
    injectedButtons = [
      { element: checkin, kind: ATTENDANCE_KIND.checkin },
      { element: checkout, kind: ATTENDANCE_KIND.checkout },
    ];
    return container;
  }

  function syncActiveState(document: Document): void {
    for (const { element, kind } of injectedButtons) {
      if (!element.isConnected) continue;
      const original = document.querySelector<HTMLElement>(originalSelector(kind));
      if (!original) continue;
      element.classList.toggle('is-active', original.classList.contains(ACTIVE_CLASS));
    }
  }

  return {
    id: 'attendanceHeader',

    reconcile(context: PageContext): void {
      activeDocument = context.document;
      const anchor = context.document.querySelector<HTMLElement>(NOTI_DETAILS);
      if (!anchor) return;

      let container = context.document.getElementById(INJECTED_ID);
      if (!container?.isConnected) {
        ensureAttendanceStyles(context.document);
        container = buildContainer(context.document);
        anchor.appendChild(container);
      }
      syncActiveState(context.document);
    },

    dispose(): void {
      if (activeDocument) {
        activeDocument.getElementById(INJECTED_ID)?.remove();
        removeAttendanceStyles(activeDocument);
      }
      injectedButtons = [];
      greetingButton = null;
      activeDocument = null;
    },
  };
}
