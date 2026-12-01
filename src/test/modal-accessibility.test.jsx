import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { Modal, ConfirmDialog, Toaster } from '../main.jsx';
import { PageSkeleton } from '../components/common.jsx';

// Modal and ConfirmDialog are Radix Dialog / AlertDialog. jsdom has no media
// queries, so they skip the exit motion and report closing straight away.
describe('HCI 및 접근성 - 모달 & 대화상자 인터랙션 테스트', () => {
  it('Modal은 제목으로 이름 붙은 dialog이며, 열려 있는 동안 뒤 화면을 가리고 스크롤을 잠근다', () => {
    const { unmount } = render(
      <>
        <main data-testid="page">뒤 화면</main>
        <Modal title="테스트 모달" subtitle="모달 부제목" onClose={vi.fn()}>
          <button>내부 버튼 1</button>
        </Modal>
      </>
    );

    const dialog = screen.getByRole('dialog', { name: '테스트 모달' });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription('모달 부제목');
    // 뒤 화면은 보조기기에서 숨겨지고, 스크롤은 잠긴다.
    expect(screen.getByTestId('page').closest('[aria-hidden="true"]')).not.toBeNull();
    expect(document.body).toHaveAttribute('data-scroll-locked');

    unmount();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
  });

  it('Modal은 닫기 버튼을 누르면 onClose를 호출한다', () => {
    const handleClose = vi.fn();
    render(<Modal title="테스트 모달" onClose={handleClose}><p>내용</p></Modal>);

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('Modal은 Escape 키를 누르면 onClose를 호출한다', () => {
    const handleClose = vi.fn();
    render(<Modal title="테스트 모달" onClose={handleClose}><p>내용</p></Modal>);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('Modal 바깥(배경)을 누르면 닫히되, 모달 내부를 누르면 닫히지 않는다', async () => {
    const user = userEvent.setup();
    const handleClose = vi.fn();
    render(<Modal title="테스트 모달" onClose={handleClose}><p data-testid="modal-content">모달 본문</p></Modal>);

    await user.click(screen.getByTestId('modal-content'));
    expect(handleClose).not.toHaveBeenCalled();

    await user.click(document.querySelector('[data-slot="dialog-overlay"]'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('Modal 내부에서 Tab 및 Shift+Tab 키 입력 시 포커스가 모달 내부에서만 순환해야 한다', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button>바깥 버튼</button>
        <Modal title="포커스 트랩 테스트" onClose={vi.fn()}>
          <button data-testid="btn-first">첫번째 버튼</button>
          <button data-testid="btn-second">두번째 버튼</button>
        </Modal>
      </>
    );

    const dialog = screen.getByRole('dialog');
    const firstBtn = screen.getByTestId('btn-first');
    const closeBtn = screen.getByRole('button', { name: '닫기' });

    // 마지막 요소(닫기)에서 Tab을 누르면 첫번째 요소로, 거기서 Shift+Tab을 누르면 다시 마지막으로.
    closeBtn.focus();
    await user.tab();
    expect(document.activeElement).toBe(firstBtn);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(closeBtn);
    expect(dialog).toContainElement(document.activeElement);
  });

  it('ConfirmDialog는 alertdialog 역할을 가지며 기본 포커스가 취소 버튼에 가야 한다', async () => {
    const handleAnswer = vi.fn();
    render(<ConfirmDialog message="정말 삭제하시겠습니까?" onAnswer={handleAnswer} />);

    const dialog = screen.getByRole('alertdialog', { name: '한 번 더 확인해주세요' });
    expect(dialog).toHaveAccessibleDescription('정말 삭제하시겠습니까?');
    // 초기 포커스는 안전을 위해 취소 버튼
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: '취소' })));
  });

  it('ConfirmDialog는 확인이면 true, 취소나 Escape면 false로 한 번만 답한다', () => {
    const answerOf = act_ => {
      const handleAnswer = vi.fn();
      const { unmount } = render(<ConfirmDialog message="확인 질문" onAnswer={handleAnswer} />);
      act_();
      unmount();
      return handleAnswer;
    };

    const yes = answerOf(() => fireEvent.click(screen.getByRole('button', { name: '확인' })));
    expect(yes).toHaveBeenCalledTimes(1);
    expect(yes).toHaveBeenCalledWith(true);

    const no = answerOf(() => fireEvent.click(screen.getByRole('button', { name: '취소' })));
    expect(no).toHaveBeenCalledTimes(1);
    expect(no).toHaveBeenCalledWith(false);

    const escaped = answerOf(() => fireEvent.keyDown(document, { key: 'Escape' }));
    expect(escaped).toHaveBeenCalledTimes(1);
    expect(escaped).toHaveBeenCalledWith(false);
  });

  it('ConfirmDialog는 위험한 작업이면 버튼에 그 이름을 쓴다', () => {
    render(<ConfirmDialog message="삭제할까요?" label="삭제" danger onAnswer={vi.fn()} />);
    expect(screen.getByRole('button', { name: '삭제' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '확인' })).not.toBeInTheDocument();
  });

  it('ConfirmDialog 내부에서 Tab 키 입력 시 취소와 확인 버튼 사이에서 포커스가 순환해야 한다', async () => {
    const user = userEvent.setup();
    render(<ConfirmDialog message="확인 질문" onAnswer={vi.fn()} />);

    const cancelBtn = screen.getByRole('button', { name: '취소' });
    const confirmBtn = screen.getByRole('button', { name: '확인' });

    cancelBtn.focus();
    await user.tab();
    expect(document.activeElement).toBe(confirmBtn);
    await user.tab();
    expect(document.activeElement).toBe(cancelBtn);
  });

  it('로딩 뼈대 화면은 대시보드와 기록 상세 두 모양 모두 그려지고 상태를 알린다', () => {
    const { rerender } = render(<PageSkeleton />);
    expect(screen.getByRole('status', { name: '기록을 불러오고 있어요…' })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(5);

    rerender(<PageSkeleton variant="record" />);
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(5);
  });

  it('토스트는 알림 영역에 메시지를 보여주고 닫기 버튼으로 닫을 수 있다', async () => {
    render(<Toaster closeButton containerAriaLabel="알림" toastOptions={{ closeButtonAriaLabel: '알림 닫기' }} />);

    act(() => { toast.success('성공 알림'); });
    expect(await screen.findByText('성공 알림')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /알림/ })).toBeInTheDocument();

    act(() => { toast.error('에러 발생'); });
    expect(await screen.findByText('에러 발생')).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: '알림 닫기' }).length).toBeGreaterThan(0);
  });
});
