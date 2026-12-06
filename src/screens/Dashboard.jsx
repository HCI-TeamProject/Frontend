// Dashboard, adapted from shadcn/ui's dashboard-01 block: a strip of headline numbers,
// a GitHub-style grid of daily contributions beside each member's share of the
// records, and tabs over a table of records.
// Moa's idea that process counts as much as results shows up as the process
// card, the process/result split in each day's tooltip, and the table tabs.
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Paperclip, MessageCircle, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TYPES, STATES, dateLabel } from '../lib/constants.js';
import { useTeamEvaluations } from '../hooks/use-team-evaluations.js';
import { computeTeamQualitativeStats, qualitativeLabel } from '../lib/mvp.js';
import { ATTENTION, needsAttention } from './Records.jsx';

const DAY = 864e5;
const isProcess = r => (TYPES[r.type]?.[2] || r.category) === 'PROCESS';
const workDay = r => new Date(`${r.workDate}T12:00:00`);

// Monday 00:00 of the current week.
function thisMonday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// The headline numbers as one flat, bordered strip (like Vercel's usage rows):
// name on the left, number on the right. Each cell opens the matching records.
function StatStrip({ items }) {
  return (
    <div className="grid divide-y overflow-hidden rounded-xl border bg-card shadow-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {items.map(({ label, value, meta, alert, onClick }) => (
        <button key={label} type="button" onClick={onClick}
          className="group flex items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{label}</span>
            <span className="block truncate text-xs text-muted-foreground">{meta}</span>
          </span>
          <span className={`text-2xl font-semibold tabular-nums ${alert ? 'text-attention' : ''}`}>{value}</span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
        </button>
      ))}
    </div>
  );
}

// GitHub-style contribution grid: one column per week (Monday first), one
// square per day, darker for more records that day. The squares appear week by
// week, oldest first.
const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];
const LEVELS = ['bg-muted', 'bg-primary/30', 'bg-primary/55', 'bg-primary/80', 'bg-primary'];
// Shades are relative to the busiest day, like GitHub's, so a team that logs
// one record a day still sees a clear pattern.
const level = (n, max) => (n ? Math.ceil((n / max) * (LEVELS.length - 1)) : 0);
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shortDate = d => d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });

// How long since the team last logged work: the grid shows when, this says
// whether the team has gone quiet lately.
function sinceLast(records) {
  if (!records.length) return '아직 기록이 없어요';
  const last = records.reduce((max, r) => (r.workDate > max ? r.workDate : max), '');
  const today = new Date();
  const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(`${last}T00:00:00`)) / DAY);
  if (days <= 0) return '오늘 기록했어요';
  return days === 1 ? '마지막 기록 어제' : `마지막 기록 ${days}일 전`;
}

// Weeks of history the grid always shows: back to the first record, at least 12.
function pastWeeks(records) {
  const monday = thisMonday();
  const oldest = records.reduce((min, r) => Math.min(min, workDay(r).getTime()), monday.getTime());
  return Math.max(12, Math.ceil((monday - oldest) / (7 * DAY)) + 1);
}

// Grid geometry in px, used to work out whether the grid and member cards fit
// side by side and how many future weeks fill a row the grid has to itself.
const CELL = 16, GAP = 3, LABEL = 20, CARD_X = 48 + 2, MEMBER_MIN = 352, ROW_GAP = 24;
const gridCardWidth = weeks => CARD_X + LABEL + weeks * (CELL + GAP);

// Three numbers under the grid that say what its pattern means. They also fill
// the card when it is stretched beside a tall member card. `weeks` is the grid's
// weeks (oldest first, each Monday to Sunday) and `past` how many of them are
// not future padding.
export function summarizeWeeks(weeks, past) {
  const shown = weeks.slice(0, past);
  const days = shown.flat().filter(d => !d.future);
  const activeDays = days.filter(d => d.total > 0).length;
  // Weeks in a row with at least one record, ending this week; a quiet week in
  // progress does not break the streak until it is over.
  const weekTotals = shown.map(w => w.reduce((n, d) => n + d.total, 0));
  let i = weekTotals.length - 1;
  if (i >= 0 && weekTotals[i] === 0) i -= 1;
  let streak = 0;
  for (; i >= 0 && weekTotals[i] > 0; i -= 1) streak += 1;
  const byWeekday = WEEKDAYS.map((_, d) => shown.reduce((n, w) => n + (w[d]?.total || 0), 0));
  const top = Math.max(...byWeekday);
  return { activeDays, totalDays: days.length, streak, busiest: top > 0 ? WEEKDAYS[byWeekday.indexOf(top)] : '' };
}

export function ContributionGrid({ records, extraWeeks = 0 }) {
  const { weeks, max, activeDays, past, summary } = useMemo(() => {
    const byDay = {};
    for (const r of records) {
      const day = (byDay[r.workDate] ||= { process: 0, result: 0 });
      day[isProcess(r) ? 'process' : 'result'] += 1;
    }
    const monday = thisMonday();
    const past = pastWeeks(records);
    const today = new Date();
    // Past weeks up to this one, then empty future weeks that only fill space.
    const weeks = Array.from({ length: past + extraWeeks }, (_, w) => {
      const start = new Date(monday.getTime() - (past - 1 - w) * 7 * DAY);
      return Array.from({ length: 7 }, (_, i) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const c = byDay[dayKey(date)] || { process: 0, result: 0 };
        return { date, future: date > today, ...c, total: c.process + c.result };
      });
    });
    const max = Math.max(1, ...weeks.flat().map(d => d.total));
    return { weeks, max, activeDays: Object.keys(byDay).length, past, summary: summarizeWeeks(weeks, past) };
  }, [records, extraWeeks]);

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>날짜별 기여</CardTitle>
        <CardDescription>{sinceLast(records)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col overflow-x-auto">
        <TooltipProvider delayDuration={0}>
          <div role="img" aria-label={`최근 ${past}주 동안 ${activeDays}일 기록했어요`}
            className="inline-grid text-[11px] leading-none text-muted-foreground"
            style={{ gridTemplateColumns: `${LABEL}px repeat(${weeks.length}, ${CELL}px)`, gridAutoRows: `${CELL}px`, gap: GAP }}>
            {/* Month labels over the first week of each month, skipping one
                that would crowd the next (as GitHub does at the left edge). */}
            <span />
            {weeks.map((days, w) => {
              // A month starts in the column containing its first day, even when
              // that week's Monday is in the previous month (e.g. Nov 30 / Dec 1).
              const first = days.find(day => day.date.getDate() === 1);
              const month = first ? first.date.getMonth() : w === 0 ? days[0].date.getMonth() : null;
              return <span key={w} className="self-end whitespace-nowrap">{month !== null ? `${month + 1}월` : ''}</span>;
            })}
            {WEEKDAYS.map((name, d) => (
              <React.Fragment key={name}>
                <span className="self-center">{d % 2 === 0 ? name : ''}</span>
                {weeks.map((days, w) => {
                  const day = days[d];
                  // Days still to come: a dashed outline, no tooltip.
                  if (day.future) return <span key={w} className="rounded-[3px] border border-dashed border-muted-foreground/15" />;
                  return (
                    <Tooltip key={w}>
                      <TooltipTrigger asChild>
                        <span className={`animate-in fade-in-0 zoom-in-50 fill-mode-both rounded-[3px] duration-300 ${LEVELS[level(day.total, max)]}`} style={{ animationDelay: `${Math.min(w, 40) * 14}ms` }} />
                      </TooltipTrigger>
                      <TooltipContent>
                        {shortDate(day.date)} · {day.total ? `과정 ${day.process} · 결과 ${day.result}` : '기록 없음'}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </TooltipProvider>
        <div className="flex items-center gap-1 pt-3 text-[11px] text-muted-foreground" aria-hidden="true">
          적음{LEVELS.map(c => <span key={c} className={`size-3.5 rounded-[3px] ${c}`} />)}많음
        </div>
        {/* Pinned to the bottom, so a card stretched to the member card's height
            ends in numbers rather than in empty space; the spacer keeps a gap when it is not. */}
        <div className="min-h-5 flex-1" />
        <dl className="grid grid-cols-3 gap-3 border-t pt-4 [&_dd]:mt-1 [&_dd]:text-base [&_dd]:font-semibold [&_dd]:tabular-nums [&_dt]:text-xs [&_dt]:text-muted-foreground">
          <div><dt>기록한 날</dt><dd>{summary.activeDays}<span className="ml-0.5 text-xs font-normal text-muted-foreground">/ {summary.totalDays}일</span></dd></div>
          <div><dt>연속 기록</dt><dd>{summary.streak}주</dd></div>
          <div><dt>활발한 요일</dt><dd>{summary.busiest ? `${summary.busiest}요일` : '—'}</dd></div>
        </dl>
      </CardContent>
    </Card>
  );
}

// Use one colour for the full contribution share. Process/output counts are
// separate text, so output-heavy design work never looks less important.
// `fit`: beside the date card, the date card sets the row's height and this card
// fills it, its list scrolling inside instead of stretching the row (and leaving
// the date card half empty). Edges fade where there is more to scroll, and a
// "팀원 N명 더" pill at the bottom counts who is out of view and scrolls to them.
export function MemberContributions({ members, records, teamId, evalVersion = 0, userId, onOpen, onInvite, fit = false }) {
  const listRef = useRef(null);
  const [scroll, setScroll] = useState({ above: false, below: 0 });
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!fit || !el) { setScroll({ above: false, below: 0 }); return; }
    const check = () => {
      const bottom = el.getBoundingClientRect().bottom;
      // A row counts as hidden once less than half of it shows.
      const below = [...el.querySelectorAll('li')].filter(li => {
        const r = li.getBoundingClientRect();
        return r.top + r.height / 2 > bottom;
      }).length;
      const above = el.scrollTop > 1;
      setScroll(s => (s.above === above && s.below === below ? s : { above, below }));
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    ro?.observe(el);
    if (el.firstElementChild) ro?.observe(el.firstElementChild);
    return () => { el.removeEventListener('scroll', check); ro?.disconnect(); };
  }, [fit, members.length]);
  const more = scroll.below > 0;
  const evaluations = useTeamEvaluations(teamId, evalVersion);
  const qualStats = useMemo(
    () => computeTeamQualitativeStats(records, members, evaluations),
    [records, members, evaluations]
  );
  const rows = members.map(m => {
    const theirs = records.filter(r => r.participants.some(p => p.userId === m.userId));
    const process = theirs.filter(isProcess).length;
    const qual = qualitativeLabel(qualStats[String(m.userId)]);
    const score = theirs.reduce((sum, r) => sum + r.participants.filter(p => p.userId === m.userId).reduce((n, p) => n + Number(p.points ?? (({S: 1, M: 3, L: 5}[r.size] || 0) * (p.share || 0) / 100)), 0), 0);
    return { ...m, process, result: theirs.length - process, total: theirs.length, qual, score };
  }).sort((a, b) => b.score - a.score);
  const totalScore = records.reduce((sum, r) => sum + r.participants.reduce((n, p) => n + Number(p.points ?? (({S: 1, M: 3, L: 5}[r.size] || 0) * (p.share || 0) / 100)), 0), 0);
  const maxScore = Math.max(1, ...rows.map(r => r.score));
  rows.forEach(m => { m.percent = totalScore ? m.score / totalScore * 100 : 0; });
  const card = (
    <Card className={cn('shadow-xs', fit && 'absolute inset-0 min-h-0')}>
      <CardHeader>
        <CardTitle>팀원별 기여율</CardTitle>
        <CardDescription>기록 점수 기준 · 가장 높은 팀원에 맞춰 막대 길이를 비교해요.</CardDescription>
        {/* The colour key sits apart from the caption, top right like a chart legend. */}
        <CardAction className="flex items-center gap-3 text-xs text-muted-foreground">
          {/* Invite as a quiet icon in the corner, so the card stays as short as its list. */}
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="-my-1 size-8" aria-label="팀원 초대하기" onClick={onInvite}><UserPlus /></Button>
              </TooltipTrigger>
              <TooltipContent>팀원 초대하기</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardAction>
      </CardHeader>
      <CardContent ref={listRef} tabIndex={fit && more ? 0 : undefined} aria-label={fit ? '팀원별 기여율 목록' : undefined}
        className={cn(fit && 'min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none', more && 'mask-b-from-[calc(100%-3rem)]', scroll.above && 'mask-t-from-[calc(100%-2rem)]')}>
        <ul className="grid gap-1">
          {rows.map(m => (
            <li key={m.userId}>
              <button type="button" onClick={() => onOpen(m.userId)}
                aria-label={`${m.name}${m.role === 'LEADER' ? '(팀장)' : ''}${m.userId === userId ? '(나)' : ''}: 기여율 ${m.percent.toFixed(1)}%, 과정 ${m.process}건, 결과 ${m.result}건${m.qual ? `, ${m.qual}` : ''}. 참여한 기록 보기`}
                className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[auto_7rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50">
              <Avatar className="size-7"><AvatarFallback className="text-xs">{m.name.slice(0, 1)}</AvatarFallback></Avatar>
              {/* The rating sits under the name, not beside the bar, so every bar keeps the full width. */}
              <span className="grid min-w-0">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{m.name}</span>
                  {(m.role === 'LEADER' || m.userId === userId) && (
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {m.role === 'LEADER' && '팀장'}{m.role === 'LEADER' && m.userId === userId && ' · '}
                      {m.userId === userId && <span className="text-primary font-medium">나</span>}
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground text-xs">과정 {m.process} · 결과 {m.result}</span>
                {m.qual && <span className="text-muted-foreground truncate text-xs tabular-nums">{m.qual}</span>}
              </span>
              <span className="bg-muted flex h-2 overflow-hidden rounded-full" aria-hidden="true">
                <span className="bg-primary animate-bar-fill h-full origin-left transition-[width] duration-500" style={{ width: `${m.score / maxScore * 100}%` }} />
              </span>
              <span className="grid w-14 text-right tabular-nums"><b className="font-semibold">{m.percent.toFixed(1)}%</b><span className="text-xs text-muted-foreground">{m.total}건</span></span>
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
      {more && (
        <button type="button" onClick={() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })}
          className="animate-in fade-in-0 absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
          팀원 {scroll.below}명 더<ChevronDown className="size-3.5" />
        </button>
      )}
    </Card>
  );
  return fit ? <div className="relative min-h-60">{card}</div> : card;
}

// Participants as overlapping initials (people are circles), at most three,
// then "+N". The full list is in the accessible name and the hover title.
function People({ list }) {
  const names = list.map(p => p.name).join(', ');
  const shown = list.slice(0, 3);
  return (
    <span className="flex items-center" title={names}>
      <span className="sr-only">{names}</span>
      <span className="flex -space-x-1.5" aria-hidden="true">
        {shown.map(p => (
          <Avatar key={p.userId} className="size-6 ring-2 ring-card">
            <AvatarFallback className="text-[11px]">{p.name.slice(0, 1)}</AvatarFallback>
          </Avatar>
        ))}
        {list.length > shown.length && (
          <span className="bg-muted text-muted-foreground relative inline-flex size-6 items-center justify-center rounded-full text-[11px] ring-2 ring-card">
            +{list.length - shown.length}
          </span>
        )}
      </span>
    </span>
  );
}

// The type's icon and name, in grey: a list of records is not a place for accents.
function TypeLabel({ record: r }) {
  const [name, Icon] = TYPES[r.type] || ['기타', null];
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
      {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />}
      {name}
    </span>
  );
}

// Same frame as the cards above (rounded-xl, border, light shadow); the header
// is small grey text with no band. The title column takes all spare width, so
// the other columns sit at their content width with equal gaps between them.
// On phones each row is two lines: the title, then type · date · evidence under
// it, with who took part on the right. Very narrow screens drop the people
// (under 360px) and then the evidence count (under 340px).
// Who took part: shown on phones from 360px, hidden on small tablets where the
// type, evidence and date columns appear, and back from md.
const PEOPLE_COL = 'hidden min-[360px]:table-cell sm:hidden md:table-cell';
function TypeIcon({ type }) {
  const Icon = TYPES[type]?.[1];
  return Icon ? <Icon aria-hidden="true" className="size-3 shrink-0" strokeWidth={1.75} /> : null;
}
function RecordsTable({ rows, onOpen }) {
  if (!rows.length) return <p className="text-muted-foreground rounded-xl border bg-card p-8 text-center text-sm shadow-xs">아직 기록이 없어요.</p>;
  const head = 'h-9 text-xs font-normal text-muted-foreground';
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <Table className="[&_td]:px-3 [&_th]:px-3 [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={`${head} w-full`}>기록</TableHead>
            <TableHead className={`${head} hidden sm:table-cell`}>종류</TableHead>
            <TableHead className={`${head} ${PEOPLE_COL}`}>참여</TableHead>
            <TableHead className={`${head} hidden sm:table-cell`}>근거</TableHead>
            <TableHead className={`${head} hidden text-right sm:table-cell`}>날짜</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.contributionId} className="cursor-pointer" onClick={() => onOpen(r.contributionId)}>
              <TableCell className="w-full max-w-0 py-2.5">
                <button type="button" className="block w-full truncate text-left font-medium hover:underline" onClick={e => { e.stopPropagation(); onOpen(r.contributionId); }}>
                  {r.title}
                </button>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                  {/* Phones: the type (with its icon), date and evidence count move under the title. */}
                  <span className="text-muted-foreground inline-flex items-center gap-1 sm:hidden">
                    <TypeIcon type={r.type} />{TYPES[r.type]?.[0] || '기타'} · {dateLabel(r.workDate)}
                  </span>
                  {r.evidenceCount > 0 && (
                    <span className="text-muted-foreground hidden items-center gap-0.5 min-[340px]:inline-flex sm:hidden" title={`근거 자료 ${r.evidenceCount}개`}>
                      <Paperclip className="size-3" />{r.evidenceCount}
                    </span>
                  )}
                  {(r.status === 'NEEDS_REVIEW' || r.openCommentCount > 0) && (
                    <span className="inline-flex items-center gap-1 text-attention">
                      <MessageCircle className="size-3" />{r.openCommentCount > 0 ? `의견 ${r.openCommentCount}개` : STATES[r.status]}
                    </span>
                  )}
                </span>
              </TableCell>
              <TableCell className="hidden sm:table-cell"><TypeLabel record={r} /></TableCell>
              <TableCell className={PEOPLE_COL}><People list={r.participants} /></TableCell>
              <TableCell className="text-muted-foreground hidden sm:table-cell">
                {r.evidenceCount > 0 && <span className="inline-flex items-center gap-1"><Paperclip className="size-3.5" />{r.evidenceCount}</span>}
              </TableCell>
              <TableCell className="text-muted-foreground hidden text-right tabular-nums sm:table-cell">{dateLabel(r.workDate)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function Dashboard({ team, teamId, evalVersion = 0, user, records, navigate, setFilters, openRecord }) {
  const showRecords = filter => { navigate('records'); if (filter) setFilters(f => ({ ...f, ...filter })); };
  const attention = records.filter(needsAttention);
  const process = records.filter(isProcess);
  const result = records.filter(r => !isProcess(r));
  const mine = records.filter(r => r.participants.some(p => p.userId === user?.id));
  const fourWeeksAgo = new Date(thisMonday().getTime() - 3 * 7 * DAY);
  const recent = records.filter(r => workDay(r) >= fourWeeksAgo).length;
  const rowRef = useRef(null);
  const [rowWidth, setRowWidth] = useState(0);
  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    // Measure before the first paint so the layout never flashes stacked.
    setRowWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setRowWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const baseWidth = gridCardWidth(pastWeeks(records));
  const sideBySide = Boolean(team) && rowWidth >= baseWidth + ROW_GAP + MEMBER_MIN;
  const extraWeeks = sideBySide ? 0 : Math.max(0, Math.floor((rowWidth - baseWidth) / (CELL + GAP)));
  const tabs = [['recent', '최근 기록', records], ['process', '과정', process], ['result', '결과', result], ['mine', '나의 기록', mine]];

  return (
    <div className="flex flex-col gap-6">
      <StatStrip items={[
        { label: '전체 기록', value: records.length, meta: `최근 4주 동안 ${recent}개`, onClick: () => showRecords() },
        { label: '과정 기록', value: process.length, meta: `결과 기록 ${result.length}개`, onClick: () => showRecords({ type: '@PROCESS' }) },
        { label: '확인 필요', value: attention.length, alert: attention.length > 0,
          meta: '검토 필요 · 남은 의견', onClick: () => showRecords({ status: ATTENTION }) },
      ]} />

      {/* Side by side while both fit; otherwise two rows, and the grid fills
          its own row with dashed future weeks instead of leaving it empty. */}
      <div ref={rowRef} className="grid gap-6" style={{ gridTemplateColumns: sideBySide ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
        <ContributionGrid records={records} extraWeeks={extraWeeks} />
        {team && <MemberContributions members={team.members} records={records} teamId={teamId} evalVersion={evalVersion} userId={user?.id}
          fit={sideBySide} onOpen={id => showRecords({ person: String(id) })} onInvite={() => navigate('members')} />}
      </div>

      <Tabs defaultValue="recent" className="gap-4">
        <div className="flex items-center justify-between gap-2">
          <TabsList>
            {tabs.map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <button type="button" className="text-muted-foreground hidden text-sm hover:text-foreground sm:block" onClick={() => showRecords()}>
            전체 기록 보기
          </button>
        </div>
        {tabs.map(([key, , rows]) => (
          <TabsContent key={key} value={key}>
            <RecordsTable rows={rows.slice(0, 8)} onOpen={openRecord} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
