import type { CheckinTime } from './checkinTime';

export function formatCheckinGreeting(time: CheckinTime): string {
  return `${time.hours}시 ${time.minutes}분 출근입니다.`;
}

export type CheckinGreetingSource = 'recorded' | 'clock';

/**
 * `출근` 버튼을 누를 때 인사말에 쓸 시각.
 *
 * 오늘 출근 기록이 위젯에 이미 있으면 그 시각을 쓴다. 다시 누른 경우라 그 기록이 권위 있는 값이다.
 *
 * 없으면 **누른 순간의 브라우저 시계**를 쓴다. 이 시점에는 아직 기록이 없고(확인 창 → 기록 순서),
 * 기록돼도 위젯은 새로고침 전까지 갱신되지 않는다. 누르는 순간과 기록 순간은 확인 창을 누르는
 * 몇 초 차이라 분이 어긋나는 것은 분 경계에 걸릴 때뿐이다. 따로 있는 `인사말 복사` 버튼은 이
 * 대체를 하지 않는다 — 그쪽은 출근하고 한참 뒤에 누를 수 있어 시계를 쓰면 크게 어긋난다.
 *
 * spec/features/amaranth-attendance-header.md
 */
export function resolveCheckinClickTime(
  recorded: CheckinTime | null,
  now: Date,
): { time: CheckinTime; source: CheckinGreetingSource } {
  if (recorded) return { time: recorded, source: 'recorded' };
  return { time: { hours: now.getHours(), minutes: now.getMinutes() }, source: 'clock' };
}
