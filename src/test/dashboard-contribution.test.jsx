import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ContributionGrid, MemberContributions } from '../screens/Dashboard.jsx';
vi.mock('../hooks/use-team-evaluations.js', () => ({useTeamEvaluations: () => ({})}));
afterEach(() => vi.useRealTimers());
it('shows December in the week starting November 30', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-06T12:00:00'));
  render(<ContributionGrid records={[{workDate:'2026-12-01',type:'DESIGN'}]} />);
  expect(screen.getByText('12월')).toBeInTheDocument();
});
it('compares full scores equally for output-heavy and process-heavy members', () => {
  const members=[{userId:1,name:'디자인 담당'},{userId:2,name:'피드백 담당'}];
  const records=[{size:'M',type:'DESIGN',participants:[{userId:1,points:3}]},{size:'S',type:'FEEDBACK',participants:[{userId:2,points:1}]}];
  render(<MemberContributions members={members} records={records} onOpen={()=>{}} onInvite={()=>{}} />);
  const designer=screen.getByRole('button',{name:/디자인 담당: 기여율 75.0%/});
  const reviewer=screen.getByRole('button',{name:/피드백 담당: 기여율 25.0%/});
  expect(designer.querySelector('.bg-primary')).toHaveStyle({width:'100%'});
  expect(parseFloat(reviewer.querySelector('.bg-primary').style.width)).toBeCloseTo(33.333);
  expect(screen.getByText('과정 0 · 결과 1')).toBeInTheDocument();
});
