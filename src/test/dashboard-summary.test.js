import { describe, it, expect } from 'vitest';
import { summarizeWeeks } from '../screens/Dashboard.jsx';

// A week is Monday..Sunday; each number is that day's record count, null for a day still to come.
const week = (...totals) => totals.map(t => (t === null ? { total: 0, future: true } : { total: t, future: false }));

describe('날짜별 기여 요약 숫자', () => {
  it('기록한 날, 연속 기록 주, 가장 활발한 요일을 센다', () => {
    const weeks = [
      week(0, 0, 0, 0, 0, 0, 0),
      week(1, 0, 2, 0, 0, 0, 0),
      week(0, 0, 3, 0, 1, 0, 0),
      week(0, 1, null, null, null, null, null),
    ];
    expect(summarizeWeeks(weeks, 4)).toEqual({ activeDays: 5, totalDays: 23, streak: 3, busiest: '수' });
  });

  it('아직 기록이 없는 이번 주는 연속 기록을 끊지 않는다', () => {
    const weeks = [week(1, 0, 0, 0, 0, 0, 0), week(0, 1, 0, 0, 0, 0, 0), week(0, null, null, null, null, null, null)];
    expect(summarizeWeeks(weeks, 3).streak).toBe(2);
  });

  it('빈 주가 끼면 그 앞의 주는 연속 기록에 넣지 않는다', () => {
    const weeks = [week(1, 0, 0, 0, 0, 0, 0), week(0, 0, 0, 0, 0, 0, 0), week(2, 0, 0, 0, 0, 0, 0), week(0, 0, null, null, null, null, null)];
    expect(summarizeWeeks(weeks, 4).streak).toBe(1);
  });

  it('지난주에도 기록이 없으면 연속 기록은 0주다', () => {
    const weeks = [week(1, 0, 0, 0, 0, 0, 0), week(0, 0, 0, 0, 0, 0, 0), week(0, 0, null, null, null, null, null)];
    expect(summarizeWeeks(weeks, 3).streak).toBe(0);
  });

  it('뒤에 붙은 미래 주는 세지 않고, 기록이 없으면 요일은 비운다', () => {
    const weeks = [week(0, 0, 0, 0, 0, 0, 0), week(null, null, null, null, null, null, null)];
    expect(summarizeWeeks(weeks, 1)).toEqual({ activeDays: 0, totalDays: 7, streak: 0, busiest: '' });
  });
});
