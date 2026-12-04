import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RecordDetail } from '../screens/RecordDetail.jsx';
import { Timeline } from '../screens/Timeline.jsx';
import {
  canEvaluateRecord,
  computeTeamQualitativeStats,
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

    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
    const level4 = screen.getByRole('radio', { name: '4 · 우수' });
    fireEvent.click(level4);
    fireEvent.change(screen.getByPlaceholderText(/기여의 완성도나 협업/), {
      target: { value: '협업이 매우 원활했어요.' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '익명 평가 등록' }));
    });

    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(screen.getByText('평균 4.0 / 5.0')).toBeInTheDocument();
    expect(screen.getByText('4단계 · 우수')).toBeInTheDocument();
    expect(screen.getAllByText('협업이 매우 원활했어요.').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('익명 평가')).toBeInTheDocument();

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
    expect(screen.queryByRole('button', { name: '익명 평가 등록' })).not.toBeInTheDocument();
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

    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
    fireEvent.click(screen.getByRole('radio', { name: '5 · 매우 우수' }));
    // Without checking "결과물을 실제로 사용했어요", submission is blocked
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '익명 평가 등록' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('결과물을 사용한 팀원만 평가할 수 있어요');

    fireEvent.click(screen.getByRole('checkbox', { name: '이 작업의 결과물을 실제로 사용했어요' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '익명 평가 등록' }));
    });
    expect(screen.getByText('평균 5.0 / 5.0')).toBeInTheDocument();
    expect(screen.getByText('결과물 사용')).toBeInTheDocument();
  });

  it('Timeline에서 정량 기여율과 기록별 정성평가 합산 점수를 나란히 표시한다', async () => {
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
    expect(await screen.findAllByText('정성 4.5점 (평균 4.5/5)')).toHaveLength(2);
  });

  it('서버 수정 내역에서 작성자와 변경 전후 내용을 표시한다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 1, editor: {name: '희준'}, changedAt: '2026-12-04T10:00:00', field: '제목', before: '공동 API 설계', after: '공동 API 설계 v2'},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    expect(screen.getByText('기록 수정 내역')).toBeInTheDocument();
    expect(screen.getByText('공동 API 설계 v2')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
  });

  it('비어 있던 항목이나 지운 항목은 수정 내역에 (없음)으로 표시한다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 1, editor: {name: '희준'}, changedAt: '2026-12-04T10:00:00', field: '설명', before: '', after: '새 설명'},
      {historyId: 2, editor: {name: '희준'}, changedAt: '2026-12-04T11:00:00', field: '역할', before: '발표', after: null},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    const card = screen.getByText('기록 수정 내역').closest('[data-slot="record-history"]');
    expect(within(card).getAllByText('(없음)')).toHaveLength(2);
    expect(within(card).getByText('새 설명')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
  });

  it('기록 정보에 마지막으로 기록을 고친 날을 보여주고 평가 시각은 쓰지 않는다', async () => {
    render(<RecordDetail detail={{...multiParticipantDetail, histories: [
      {historyId: 3, action: 'RATING_CREATED', changedAt: '2026-12-09T09:00:00'},
      {historyId: 2, action: 'EVIDENCE_ADDED', editor: {name: '희준'}, changedAt: '2026-12-05T15:30:00', field: '근거', before: null, after: '회의록'},
      {historyId: 1, action: 'UPDATED', editor: {name: '희준'}, changedAt: '2026-12-04T10:00:00', field: '제목', before: 'a', after: 'b'},
    ]}} teamId="team-1" userId={1} isTeamMember={true} />);
    const label = screen.getByText('수정한 날');
    expect(label.nextElementSibling).toHaveTextContent(fullDateLabel('2026-12-05'));
    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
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
    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
  });

  it('서버 저장 실패를 알리고 성공으로 표시하지 않는다', async () => {
    const onSaved = vi.fn();
    render(<RecordDetail detail={multiParticipantDetail} teamId="team-1" userId={1} isTeamMember={true} onEvaluationSaved={onSaved} />);
    await waitFor(() => expect(screen.getByRole('button', { name: '익명 평가 등록' })).toBeEnabled());
    api.mockRejectedValueOnce(new Error('저장 실패'));
    fireEvent.click(screen.getByRole('radio', { name: '4 · 우수' }));
    fireEvent.click(screen.getByRole('button', { name: '익명 평가 등록' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('저장 실패');
    expect(onSaved).not.toHaveBeenCalled();
  });
});
