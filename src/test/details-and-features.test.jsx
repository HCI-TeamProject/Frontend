import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { RecordDetail, Timeline, Members, RecordRow } from '../main.jsx';

describe('기록 상세(RecordDetail) 및 활동 흐름(Timeline), 팀 관리(Members) 테스트', () => {
  const mockDetail = {
    contributionId: 'rec-1',
    title: 'HCI 사용자 조사 분석',
    type: 'RESEARCH',
    status: 'NEEDS_REVIEW',
    workDate: '2026-11-01',
    size: 'M',
    description: '심층 인터뷰 결과를 분류하고 어피니티 다이어그램 작성',
    createdBy: { userId: 1, name: '희준' },
    participants: [
      { userId: 1, name: '희준', role: '인터뷰 진행', share: 60 },
      { userId: 2, name: '민지', role: '녹취록 정리', share: 40 }
    ],
    evidences: [
      { evidenceId: 101, type: 'LINK', name: '피그마 다이어그램', url: 'https://figma.com/file/123' },
      { evidenceId: 102, type: 'FILE', name: '인터뷰_결과.pdf', url: '/api/teams/t1/files/f1' }
    ],
    comments: [
      {
        commentId: 201,
        author: { name: '성우' },
        commentType: 'MISSING',
        content: '인터뷰 대상자 선정 작업도 포함되어야 할 것 같아요.',
        createdAt: '2026-11-01T14:00:00',
        resolved: false
      },
      {
        commentId: 202,
        author: { name: '민지' },
        commentType: 'CORRECTION',
        content: '진행 시간 오타 수정 필요',
        createdAt: '2026-11-01T15:00:00',
        resolved: true,
        resolvedBy: { name: '희준' },
        resolutionNote: '문서 내용 수정 완료',
        resolvedAt: '2026-11-01T16:00:00'
      }
    ]
  };

  it('RecordDetail은 기록 기본 정보, 참여자, 근거자료 및 보완의견을 렌더링해야 한다', () => {
    render(
      <RecordDetail
        detail={mockDetail}
        editable={true}
        removable={true}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('HCI 사용자 조사 분석')).toBeInTheDocument();
    expect(screen.getByText('검토 필요')).toBeInTheDocument();
    expect(screen.getByText(/피그마 다이어그램/)).toBeInTheDocument();
    expect(screen.getByText(/인터뷰_결과.pdf/)).toBeInTheDocument();
    expect(screen.getByText('인터뷰 대상자 선정 작업도 포함되어야 할 것 같아요.')).toBeInTheDocument();
    expect(screen.getByText('해결됨')).toBeInTheDocument();
    expect(screen.getByText(/희준 · 문서 내용 수정 완료/)).toBeInTheDocument();
  });

  it('RecordDetail에서 새 보완 의견 작성 시 onComment를 올바른 인수와 함께 호출해야 한다', async () => {
    const handleComment = vi.fn().mockResolvedValue(true);
    render(
      <RecordDetail
        detail={mockDetail}
        editable={true}
        removable={true}
        onClose={vi.fn()}
        onComment={handleComment}
      />
    );

    const textarea = screen.getByPlaceholderText('예: 인터뷰 질문 정리에 저도 함께 참여했어요.');
    fireEvent.change(textarea, { target: { value: '설문지 문항도 검토 부탁드립니다.' } });

    const submitBtn = screen.getByRole('button', { name: '의견 남기기' });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(handleComment).toHaveBeenCalledWith({
      commentType: 'MISSING',
      content: '설문지 문항도 검토 부탁드립니다.'
    });
  });

  it('RecordDetail에서 미해결 보완의견 해결 처리 시 onResolve를 호출해야 한다', async () => {
    const handleResolve = vi.fn().mockResolvedValue(true);
    render(
      <RecordDetail
        detail={mockDetail}
        editable={true}
        removable={true}
        onClose={vi.fn()}
        onResolve={handleResolve}
      />
    );

    // 미해결 의견 아래에 해결 내용 입력칸과 버튼 하나가 바로 보인다.
    const noteInput = screen.getByRole('textbox', { name: '해결 내용' });
    fireEvent.change(noteInput, { target: { value: '인터뷰 대상자 선정 과정 본문에 추가함' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '해결 처리' }));
    });

    expect(handleResolve).toHaveBeenCalledTimes(1);
    expect(handleResolve).toHaveBeenCalledWith(201, '인터뷰 대상자 선정 과정 본문에 추가함');
  });

  it('Timeline 컴포넌트는 단위(일/주/월) 변경 및 기여율 토글을 처리해야 한다', () => {
    const handleSetUnit = vi.fn();
    const handleSetExclude = vi.fn();

    const mockTimeline = {
      buckets: [
        { periodStart: '2026-10-25', contributionCount: 3, byType: [{ type: 'RESEARCH', count: 3 }] },
        { periodStart: '2026-11-01', contributionCount: 5, byType: [{ type: 'DEVELOPMENT', count: 5 }] }
      ]
    };

    const mockStats = {
      formula: '기여율 = 개인 가중치 합 / 팀 전체 가중치 합 * 100',
      members: [
        { userId: 1, name: '희준', contributionCount: 4, percent: 55.0, currentMember: true, items: [] },
        { userId: 2, name: '민지', contributionCount: 3, percent: 45.0, currentMember: true, items: [] }
      ]
    };

    render(
      <Timeline
        timeline={mockTimeline}
        stats={mockStats}
        unit="WEEK"
        setUnit={handleSetUnit}
        exclude={false}
        setExclude={handleSetExclude}
        openRecord={vi.fn()}
      />
    );

    expect(screen.getByText('팀의 활동 타임라인')).toBeInTheDocument();
    expect(screen.getByText('55.0%')).toBeInTheDocument();
    expect(screen.getByText('45.0%')).toBeInTheDocument();

    // '월' 단위 클릭
    const monthBtn = screen.getByRole('button', { name: '월' });
    fireEvent.click(monthBtn);
    expect(handleSetUnit).toHaveBeenCalledWith('MONTH');

    // '검토 필요 기록 제외' 체크
    const excludeCheck = screen.getByRole('checkbox', { name: /검토 필요 기록 제외/i });
    fireEvent.click(excludeCheck);
    expect(handleSetExclude).toHaveBeenCalledWith(true);
  });

  it('Timeline은 오늘이 속한 기간의 막대만 현재 기간으로 표시한다', () => {
    const day = n => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');
    const bucket = (start, count) => ({ periodStart: start, contributionCount: count, byType: [] });
    const stats = { formula: '', members: [] };
    const show = buckets => render(<Timeline timeline={{ buckets }} stats={stats} unit="WEEK" setUnit={vi.fn()} exclude={false} setExclude={vi.fn()} openRecord={vi.fn()} />);
    const currentBars = () => screen.getByRole('list', { name: '기간별 기여 기록 수' }).querySelectorAll('[aria-current="true"]');

    // 마지막 기간이 이번 주(3일 전 시작)이면 그 막대 하나만 현재 기간이다.
    const { unmount } = show([bucket(day(10), 2), bucket(day(3), 1)]);
    expect(currentBars()).toHaveLength(1);
    expect(currentBars()[0]).toHaveAttribute('data-period', day(3));
    unmount();

    // 마지막 기록이 몇 주 전에 끝났으면 현재 기간 막대는 없다.
    show([bucket(day(40), 2), bucket(day(33), 4)]);
    expect(currentBars()).toHaveLength(0);
  });

  it('Timeline은 기간 단위를 바꿔 새 데이터가 와도 막대 목록을 하나만 그린다', () => {
    const bucket = (start, count) => ({ periodStart: start, contributionCount: count, byType: [] });
    const props = { stats: { formula: '', members: [] }, setUnit: vi.fn(), exclude: false, setExclude: vi.fn(), openRecord: vi.fn() };
    const { rerender, container } = render(<Timeline {...props} unit="WEEK" timeline={{ buckets: [bucket('2026-10-05', 2), bucket('2026-10-12', 3)] }} />);

    // 주 → 월 → 일: 매번 새 timeline 객체가 내려온다.
    rerender(<Timeline {...props} unit="MONTH" timeline={{ buckets: [bucket('2026-10-01', 5)] }} />);
    rerender(<Timeline {...props} unit="DAY" timeline={{ buckets: [bucket('2026-10-05', 1), bucket('2026-10-06', 0), bucket('2026-10-07', 1)] }} />);

    expect(screen.getAllByRole('list', { name: '기간별 기여 기록 수' })).toHaveLength(1);
    expect(container.querySelectorAll('button[data-period]')).toHaveLength(3);
  });

  it('Timeline은 기간이 많으면 최신 구간만 보여주고 화살표로 이전 구간을 넘긴다', () => {
    // 10월 1일부터 20일치. 테스트 환경에는 화면 폭이 없어 일 단위는 한 번에 14개를 보여준다.
    const date = n => `2026-10-${String(n).padStart(2, '0')}`;
    const buckets = Array.from({ length: 20 }, (_, i) => ({ periodStart: date(i + 1), contributionCount: i % 3, byType: [] }));
    const { container } = render(<Timeline timeline={{ buckets }} stats={{ formula: '', members: [] }} unit="DAY" setUnit={vi.fn()} exclude={false} setExclude={vi.fn()} openRecord={vi.fn()} />);
    const periods = () => [...container.querySelectorAll('button[data-period]')].map(b => b.dataset.period);
    const prev = screen.getByRole('button', { name: '이전 기간' });
    const next = screen.getByRole('button', { name: '다음 기간' });

    // 처음에는 가장 최근 14일(10월 7일~20일)이고, 더 최근은 없다.
    expect(periods()).toHaveLength(14);
    expect(periods()[0]).toBe(date(7));
    expect(periods().at(-1)).toBe(date(20));
    expect(screen.getByText('10월 7일 ~ 10월 20일')).toBeInTheDocument();
    expect(next).toBeDisabled();

    // 이전으로 넘기면 가장 오래된 날부터 14일이 보이고, 더 이전은 없다.
    fireEvent.click(prev);
    expect(periods()[0]).toBe(date(1));
    expect(periods()).toHaveLength(14);
    expect(prev).toBeDisabled();

    fireEvent.click(next);
    expect(periods().at(-1)).toBe(date(20));
  });

  it('Timeline의 기여율 계산 설명은 누르면 열리고 다시 누르면 닫힌다', () => {
    render(<Timeline timeline={{ buckets: [] }} stats={{ formula: '기여율 계산식', members: [] }} unit="WEEK" setUnit={vi.fn()} exclude={false} setExclude={vi.fn()} openRecord={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: '기여율은 어떻게 계산하나요?' });
    const answer = screen.getByText('기여율 계산식').closest('[inert], [id]');

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(toggle.getAttribute('aria-controls'))).toContainElement(answer);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('Members에서 팀원이 빠지면 그 줄은 접히는 동안 잠깐 남았다가 사라진다', async () => {
    const member = (id, name) => ({ userId: id, name, email: `${name}@moa.local`, role: id === 1 ? 'LEADER' : 'MEMBER' });
    const team = { teamId: 't1', name: '팀', inviteCode: 'ABCD1234', members: [member(1, '희준'), member(2, '민지'), member(3, '성우')] };
    const props = { user: { id: 1 }, leader: true, busy: false, run: vi.fn(), notify: vi.fn(), refresh: vi.fn(), loadTeams: vi.fn(), openTeamEdit: vi.fn() };
    const { rerender } = render(<Members {...props} team={team} />);

    rerender(<Members {...props} team={{ ...team, members: [member(1, '희준'), member(3, '성우')] }} />);
    // 방금 빠진 줄은 누를 수 없는 상태로 남아 접힌다.
    const leaving = screen.getByText('민지@moa.local').closest('li');
    expect(leaving).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    await waitFor(() => expect(screen.queryByText('민지@moa.local')).not.toBeInTheDocument(), { timeout: 1000 });
  });

  it('Members 컴포넌트는 초대 코드 복사 및 팀원 목록을 렌더링해야 한다', async () => {
    const mockTeam = {
      teamId: 't1',
      name: 'HCI 연구팀',
      description: '인간과 상호작용하는 UI 연구',
      inviteCode: 'HCI2026X',
      members: [
        { userId: 1, name: '희준', email: 'heejun@moa.local', role: 'LEADER' },
        { userId: 2, name: '민지', email: 'minji@moa.local', role: 'MEMBER' }
      ]
    };

    const notifyMock = vi.fn();
    const clipboardMock = vi.fn().mockResolvedValue();
    Object.assign(navigator, {
      clipboard: { writeText: clipboardMock }
    });

    render(
      <Members
        team={mockTeam}
        user={{ id: 1, name: '희준' }}
        leader={true}
        busy={false}
        run={vi.fn()}
        notify={notifyMock}
        refresh={vi.fn()}
        loadTeams={vi.fn()}
        openTeamEdit={vi.fn()}
      />
    );

    expect(screen.getByText('HCI2026X')).toBeInTheDocument();
    // '희준 나' 노드 확인
    const memberName = screen.getByText((content, element) => {
      return element?.tagName === 'STRONG' && element.textContent?.includes('희준') && element.textContent?.includes('나');
    });
    expect(memberName).toBeInTheDocument();
    expect(screen.getByText('minji@moa.local')).toBeInTheDocument();

    // 초대 코드 복사 버튼 클릭
    const copyBtn = screen.getByRole('button', { name: /복사/i });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(clipboardMock).toHaveBeenCalledWith('HCI2026X');
      expect(notifyMock).toHaveBeenCalledWith('초대 코드를 복사했어요.');
    });
  });

  it('RecordRow 컴포넌트는 카드 형태로 제목, 참여자, 날짜, 근거/의견 수를 정확히 표시해야 한다', () => {
    const handleClick = vi.fn();
    const mockRow = {
      contributionId: 'rec-99',
      title: 'UI 레이아웃 그리드 테스트',
      type: 'DESIGN',
      status: 'RECORDED',
      workDate: '2026-11-02',
      evidenceCount: 2,
      openCommentCount: 1,
      participants: [{ userId: 1, name: '희준', role: '디자이너' }]
    };

    render(<RecordRow record={mockRow} onClick={handleClick} expanded />);

    expect(screen.getByText('UI 레이아웃 그리드 테스트')).toBeInTheDocument();
    expect(screen.getByText('디자인')).toBeInTheDocument();
    expect(screen.getByText('희준 · 디자이너')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument(); // evidenceCount
    expect(screen.getByText('1')).toBeInTheDocument(); // openCommentCount

    const rowButton = screen.getByRole('button');
    fireEvent.click(rowButton);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
