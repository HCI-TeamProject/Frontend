import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RecordDetail } from '../screens/RecordDetail.jsx';
import { Timeline } from '../screens/Timeline.jsx';
import {
  canEvaluateRecord,
  computeTeamQualitativeStats,
  formatAverage,
  qualitativeLabel,
} from '../lib/mvp.js';

import { fullDateLabel } from '../lib/constants.js';
import { api } from '../lib/api.js';
vi.mock('../lib/api.js', () => ({ api: vi.fn() }));

describe('MVP 기능 테스트 (정성평가 5단계, 팀플 합산 기여도, 기록 수정 내역)', () => {
  beforeEach(() => {
    localStorage.clear();
    api.mockReset();
    api.mockImplementation(async (path, options) => {
      if (options?.method === 'PUT') return [{ evalId: 1, ...options.body, isMine: true }];
      return path.includes('/contributions/') ? [] : {};
    });
  });

  const multiParticipantDetail = {
    contributionId: 'rec-multi',
    title: '공동 API 설계',
    type: 'DEVELOPMENT',
    status: 'RECORDED',
    workDate: '2026-11-10',
    size: 'M',
    description: '초기 스펙 정리',
    createdBy: { userId: 1, name: '희준' },
    participants: [
      { userId: 1, name: '희준', role: '설계', share: 50 },
      { userId: 2, name: '민지', role: '문서화', share: 50 },
    ],
    evidences: [],
    comments: [],
  };

  const soloParticipantDetail = {
    ...multiParticipantDetail,
    contributionId: 'rec-solo',
    title: '단독 디자인 시안',
    participants: [{ userId: 1, name: '희준', role: '디자인', share: 100 }],
  };

  it('2명 이상 참여 기록에서는 참여자만 익명으로 5단계 정성평가를 등록할 수 있다', async () => {
    const onSaved = vi.fn();
    const { rerender } = render(
      <RecordDetail
        detail={multiParticipantDetail}
        teamId="team-1"
        userId={2}
        isTeamMember={true}
        editable={true}
        removable={false}
        onEvaluationSaved={onSaved}
      />
    );

    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
    const level4 = screen.getByRole('radio', { name: '별 4개 · 우수' });
    fireEvent.click(level4);
    fireEvent.change(screen.getByRole('textbox', { name: '한 줄 의견' }), {
      target: { value: '협업이 매우 원활했어요.' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '별점 남기기' }));
    });

    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('평균 4.0점, 1명')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '별 4개 · 우수' })).toBeInTheDocument();
    expect(screen.getAllByText('협업이 매우 원활했어요.').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('내 별점')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '별점 수정' })).toBeInTheDocument();

    // Non-participant (userId: 3) cannot submit an evaluation
    rerender(
      <RecordDetail
        detail={multiParticipantDetail}
        teamId="team-1"
        userId={3}
        isTeamMember={true}
        editable={false}
        removable={false}
      />
    );
    expect(screen.queryByRole('button', { name: '별점 남기기' })).not.toBeInTheDocument();
    expect(screen.getAllByText(/해당 기록의 참여자끼리만 익명으로 평가할 수 있어요/).length).toBeGreaterThan(0);
  });

  it('1명 참여 기록에서는 본인이 평가할 수 없고, 결과물을 사용한 다른 팀원만 평가할 수 있다', async () => {
    expect(canEvaluateRecord(soloParticipantDetail, 1, true).allowed).toBe(false);
    expect(canEvaluateRecord(soloParticipantDetail, 2, true).allowed).toBe(true);

    render(
      <RecordDetail
        detail={soloParticipantDetail}
        teamId="team-1"
        userId={2}
        isTeamMember={true}
        editable={false}
        removable={false}
      />
    );

    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
    fireEvent.click(screen.getByRole('radio', { name: '별 5개 · 매우 우수' }));
    // Without checking "결과물을 실제로 사용했어요", submission is blocked
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '별점 남기기' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('결과물을 사용한 팀원만 평가할 수 있어요');

    fireEvent.click(screen.getByRole('checkbox', { name: '이 작업의 결과물을 실제로 사용했어요' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '별점 남기기' }));
    });
    expect(screen.getByLabelText('평균 5.0점, 1명')).toBeInTheDocument();
    expect(screen.getByText('결과물 사용')).toBeInTheDocument();
  });

  it('Timeline에서 정량 기여율 옆에 정성평가 평균과 평가받은 기록 수를 표시한다', async () => {
    api.mockResolvedValue({ 'rec-multi': [{ score: 4 }, { score: 5 }] });

    const records = [multiParticipantDetail];
    const stats = {
      formula: '규모 × 지분',
      members: [
        { userId: 1, name: '희준', currentMember: true, contributionCount: 1, percent: 50, items: [] },
        { userId: 2, name: '민지', currentMember: true, contributionCount: 1, percent: 50, items: [] },
      ],
    };

    const qual = computeTeamQualitativeStats(records, stats.members, {
      'rec-multi': [{ score: 4 }, { score: 5 }],
    });
    expect(qual['1'].qualitativeTotalScore).toBe(4.5);
    expect(qual['1'].qualitativeAverage).toBe(4.5);

    render(
      <Timeline
        teamId="team-1"
        userId={1}
        records={records}
        timeline={{ buckets: [] }}
        stats={stats}
        unit="WEEK"
        setUnit={vi.fn()}
        exclude={false}
        setExclude={vi.fn()}
        openRecord={vi.fn()}
      />
    );

    expect(screen.getAllByText('50.0%')).toHaveLength(2);
    // The rating sits on the line under the name, after the record count.
    expect(await screen.findAllByText('1개 기록 · 정성 4.5 · 1건')).toHaveLength(2);
  });

  it('Timeline에서 고른 팀원은 기록 화면에 다녀와도 그대로 선택돼 있다', async () => {
    const stats = {
      formula: '규모 × 지분',
      members: [
        { userId: 1, name: '희준', currentMember: true, contributionCount: 1, percent: 50, items: [{ contributionId: 'rec-multi', title: '공동 API 설계', type: 'DEVELOPMENT', share: 50 }] },
        { userId: 2, name: '민지', currentMember: true, contributionCount: 1, percent: 50, items: [] },
      ],
    };
    // Holds the pick the way App does; opening a record unmounts Timeline.
    function Host() {
      const [member, setMember] = React.useState(null);
      const [onRecord, setOnRecord] = React.useState(false);
      return onRecord
        ? <button type="button" onClick={() => setOnRecord(false)}>활동 흐름으로</button>
        : <Timeline teamId="team-1" userId={1} records={[]} timeline={{ buckets: [] }} stats={stats} unit="WEEK" setUnit={vi.fn()}
            exclude={false} setExclude={vi.fn()} member={member} setMember={setMember} openRecord={() => setOnRecord(true)} />;
    }
    render(<Host />);

    fireEvent.click(screen.getByRole('button', { name: /희준/ }));
    fireEvent.click(screen.getByRole('button', { name: /공동 API 설계/ }));
    fireEvent.click(await screen.findByRole('button', { name: '활동 흐름으로' }));

    expect(screen.getByRole('button', { name: /희준/, pressed: true })).toBeInTheDocument();
    expect(screen.getByText('희준 님의 기여')).toBeInTheDocument();
  });

  it('서버 수정 내역에서 작성자와 변경 전후 내용을 표시한다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 1, editor: {name: '희준'}, changedAt: '2026-12-04T10:00:00', field: '제목', before: '공동 API 설계', after: '공동 API 설계 v2'},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    expect(screen.getByText('기록 수정 내역')).toBeInTheDocument();
    expect(screen.getByText('공동 API 설계 v2')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
  });

  it('비어 있던 항목이나 지운 항목은 수정 내역에 (없음)으로 표시한다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 1, editor: {name: '희준'}, changedAt: '2026-12-04T10:00:00', field: '설명', before: '', after: '새 설명'},
      {historyId: 2, editor: {name: '희준'}, changedAt: '2026-12-04T11:00:00', field: '역할', before: '발표', after: null},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    const card = screen.getByText('기록 수정 내역').closest('[data-slot="record-history"]');
    expect(within(card).getAllByText('(없음)')).toHaveLength(2);
    expect(within(card).getByText('새 설명')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
  });

  it('기록 정보에 마지막으로 기록을 고친 날을 보여주고 평가 시각은 쓰지 않는다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 3, action: 'RATING_CREATED', changedAt: '2026-12-09T09:00:00'},
      {historyId: 2, action: 'EVIDENCE_ADDED', editor: {name: '희준'}, changedAt: '2026-12-05T15:30:00', field: '근거', before: null, after: '회의록'},
      {historyId: 1, action: 'UPDATED', editor: {name: '희준'}, changedAt: '2026-12-04T10:00:00', field: '제목', before: 'a', after: 'b'},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    const label = screen.getByText('수정한 날');
    expect(label.nextElementSibling).toHaveTextContent(fullDateLabel('2026-12-05'));
    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
  });

  it('한 번도 고치지 않은 기록에는 수정한 날을 보여주지 않는다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 1, action: 'CREATED', changedAt: '2026-12-04T10:00:00'},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    expect(screen.getByText('작업한 날')).toBeInTheDocument();
    expect(screen.queryByText('수정한 날')).not.toBeInTheDocument();
    // Creation is its own line, not a counted edit.
    const card = screen.getByText('기록 수정 내역').closest('[data-slot="record-history"]');
    expect(within(card).getByText('0')).toBeInTheDocument();
    expect(within(card).getByText('아직 수정된 내역이 없어요.')).toBeInTheDocument();
    expect(within(card).getByText(/에 기록을 만들었어요\./)).toBeInTheDocument();
    expect(within(card).queryByText('(없음)')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
  });

  it('정성 결과는 기록 수가 아니라 평균으로 비교된다', () => {
    const members = [{ userId: 1 }, { userId: 2 }];
    const many = Array.from({ length: 10 }, (_, i) => ({ contributionId: `m${i}`, participants: [{ userId: 1 }] }));
    const few = [0, 1].map(i => ({ contributionId: `f${i}`, participants: [{ userId: 2 }] }));
    const evals = Object.fromEntries([
      ...many.map(r => [r.contributionId, [{ score: 3 }]]),
      ...few.map(r => [r.contributionId, [{ score: 5 }]]),
    ]);
    const qual = computeTeamQualitativeStats([...many, ...few], members, evals);
    expect(qualitativeLabel(qual['1'])).toBe('정성 3.0 · 10건');
    expect(qualitativeLabel(qual['2'])).toBe('정성 5.0 · 2건');
    expect(qualitativeLabel({ evaluatedRecordCount: 0 })).toBeNull();
  });

  it('평균은 0.5 단위로 반올림해 한 명이 늘어도 점수가 계산되지 않게 한다', () => {
    expect(formatAverage(3.6)).toBe('3.5');
    expect(formatAverage(3.74)).toBe('3.5');
    expect(formatAverage(3.75)).toBe('4.0');
    expect(formatAverage(4.2)).toBe('4.0');
    expect(formatAverage(5)).toBe('5.0');
    // 3 ratings averaging 4.0, then a 4th of 3: the shown average stays 4.0.
    expect(formatAverage((4 * 3 + 3) / 4)).toBe(formatAverage(4));
    expect(qualitativeLabel({ evaluatedRecordCount: 3, qualitativeAverage: 3.6 })).toBe('정성 3.5 · 3건');
  });

  it('평가가 3개 미만이면 다른 팀원의 평가와 의견은 숨기고 내 평가만 보여준다', async () => {
    api.mockImplementation(async () => [
      { evalId: 1, score: 4, comment: '내 의견', isMine: true, updatedAt: '2026-12-04T15:11:00' },
      { evalId: 2, score: 2, comment: '상대 의견', isMine: false, updatedAt: '2026-12-04T15:20:00' },
    ]);
    render(<RecordDetail detail={multiParticipantDetail} teamId="team-1" userId={1} isTeamMember={true} />);
    const card = (await screen.findByText('내 의견', { selector: 'p' })).closest('[data-slot="qualitative-evaluation"]');
    expect(within(card).queryByText('상대 의견')).not.toBeInTheDocument();
    expect(within(card).getAllByRole('listitem')).toHaveLength(1);
    expect(within(card).getByText(/3개부터 보여요/)).toBeInTheDocument();
    expect(within(card).queryByText(/오후|오전/)).not.toBeInTheDocument();
  });

  it('평가가 3개 이상이면 모든 익명 평가를 시각 없이 보여준다', async () => {
    api.mockImplementation(async () => [
      { evalId: 1, score: 4, comment: '내 의견', isMine: true, updatedAt: '2026-12-04T15:11:00' },
      { evalId: 2, score: 2, comment: '의견 둘', isMine: false, updatedAt: '2026-12-04T15:20:00' },
      { evalId: 3, score: 5, comment: '의견 셋', isMine: false, updatedAt: '2026-12-04T15:30:00' },
    ]);
    render(<RecordDetail detail={multiParticipantDetail} teamId="team-1" userId={1} isTeamMember={true} />);
    const card = (await screen.findByText('의견 셋')).closest('[data-slot="qualitative-evaluation"]');
    expect(within(card).getByText('의견 둘')).toBeInTheDocument();
    expect(within(card).getAllByRole('listitem')).toHaveLength(3);
    expect(within(card).getByLabelText('평균 3.5점, 3명')).toBeInTheDocument();
    expect(within(card).queryByText(/3개부터 보여요/)).not.toBeInTheDocument();
    expect(within(card).queryByText(/오후|오전/)).not.toBeInTheDocument();
  });

  it('별점은 화살표 키로도 고를 수 있다', async () => {
    render(<RecordDetail detail={multiParticipantDetail} teamId="team-1" userId={1} isTeamMember={true} />);
    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
    const first = screen.getByRole('radio', { name: '별 1개 · 미흡' });
    expect(first).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('radio', { name: '별 1개 · 미흡' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: '별 2개 · 부족' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '별 2개 · 부족' })).toHaveAttribute('tabindex', '0');
  });

  it('서버 저장 실패를 알리고 성공으로 표시하지 않는다', async () => {
    const onSaved = vi.fn();
    render(<RecordDetail detail={multiParticipantDetail} teamId="team-1" userId={1} isTeamMember={true} onEvaluationSaved={onSaved} />);
    await waitFor(() => expect(screen.getByRole('button', { name: '별점 남기기' })).toBeEnabled());
    api.mockRejectedValueOnce(new Error('저장 실패'));
    fireEvent.click(screen.getByRole('radio', { name: '별 4개 · 우수' }));
    fireEvent.click(screen.getByRole('button', { name: '별점 남기기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('저장 실패');
    expect(onSaved).not.toHaveBeenCalled();
  });
});
