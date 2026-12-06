// Activity flow: how many records per period, each member's share, and what
// kinds of work the team logs. Share bars are green for everyone; a green "나"
// marks my row and a green tint the selected member.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TYPES, today, dateLabel } from '../lib/constants.js';
import { Icon, Avatar, Empty, Disclosure } from '../components/common.jsx';
import { useTeamEvaluations } from '../hooks/use-team-evaluations.js';
import { computeTeamQualitativeStats, qualitativeLabel } from '../lib/mvp.js';

// What a bar covers, in words: one day, a week's first to last day, or a month.
function periodLabel(start,unit){
  if(unit==='DAY')return dateLabel(start);
  if(unit==='MONTH')return new Date(start+'T12:00:00').toLocaleDateString('ko-KR',{year:'numeric',month:'long'});
  const last=new Date(periodEnd(start,unit)+'T12:00:00');last.setDate(last.getDate()-1);
  return `${dateLabel(start)} ~ ${dateLabel(last.toLocaleDateString('sv-SE'))}`;
}
// Only the bar changes on hover, focus or when picked; the column behind it stays plain.
function barColor(count,current,on){
  if(!count)return on?'bg-foreground/30':'bg-muted group-hover:bg-foreground/15 group-focus-visible:bg-foreground/15';
  if(current)return on?'bg-primary brightness-85':'bg-primary group-hover:brightness-85 group-focus-visible:brightness-85';
  return on?'bg-foreground/60':'bg-foreground/25 group-hover:bg-foreground/45 group-focus-visible:bg-foreground/45';
}
const kindsOf=b=>b.byType.filter(t=>t.count>0).map(t=>`${TYPES[t.type]?.[0]||t.type} ${t.count}`).join(' · ');
// Tallest bar in px, inside the 224px chart. Bars are sized in px so each button is
// only as tall as its bar and count, and the tooltip sits right above it.
const BAR_MAX=176;
// Bars rise one after another, left to right, within about a quarter of a second in all.
const stagger=(i,n)=>Math.round(i*Math.min(40,240/Math.max(1,n)));
// The most periods shown at once; narrow cards show fewer.
const WINDOW={DAY:14,WEEK:12,MONTH:12};
// The stretch of time a run of periods covers, first day to last.
function rangeLabel(list,unit){
  if(!list.length)return '';
  const first=list[0].periodStart,last=list.at(-1).periodStart;
  if(unit==='MONTH'){const month=d=>new Date(d+'T12:00:00').toLocaleDateString('ko-KR',{year:'numeric',month:'long'});return first===last?month(first):`${month(first)} ~ ${month(last)}`}
  const end=new Date(periodEnd(last,unit)+'T12:00:00');end.setDate(end.getDate()-1);
  const lastDay=end.toLocaleDateString('sv-SE');
  return first===lastDay?dateLabel(first):`${dateLabel(first)} ~ ${dateLabel(lastDay)}`;
}
const UNITS=[['DAY','일'],['WEEK','주'],['MONTH','월']];
const tick=d=>d.slice(5).replace('-','.');
// The day after a period that starts on `start` ends, as YYYY-MM-DD.
function periodEnd(start,unit){
  const d=new Date(start+'T12:00:00');
  if(unit==='MONTH')d.setMonth(d.getMonth()+1);else d.setDate(d.getDate()+(unit==='WEEK'?7:1));
  return d.toLocaleDateString('sv-SE');
}

export function Timeline({teamId,records=[],evalVersion=0,timeline,stats,unit,setUnit,exclude,setExclude,openRecord,userId,member:memberProp,setMember:setMemberProp}){
  // The picked member comes from App when it is given, so it survives a trip to a record page.
  const [ownMember,setOwnMember]=useState(null);
  const member=setMemberProp?memberProp:ownMember,setMember=setMemberProp||setOwnMember;
  // The bar a person tapped: phones have no hover, so its details show under the chart.
  const [picked,setPicked]=useState(null);
  const evaluations = useTeamEvaluations(teamId, evalVersion);
  const qualStats=useMemo(()=>computeTeamQualitativeStats(exclude ? records.filter(r=>r.status!=='NEEDS_REVIEW') : records,stats?.members||[],evaluations),[records,stats?.members,evaluations,exclude]);
  const buckets=timeline?.buckets||[];
  const max=Math.max(...buckets.map(b=>b.contributionCount),1);
  // The period today falls in. There is none when the team's last record is older than that.
  const now=today();
  const current=buckets.findIndex((b,i)=>b.periodStart<=now&&now<(buckets[i+1]?.periodStart||periodEnd(b.periodStart,unit)));
  const selected=stats?.members.find(m=>m.userId===member);
  const pickedBucket=buckets.find(b=>b.periodStart===picked);
  // A new key whenever the server sends a new timeline (day/week/month switch), so the
  // bars mount afresh and rise into place instead of snapping to the new layout.
  // The two lists that use it are siblings, so each adds its own prefix: sharing one
  // key made React keep the old list and add the new one under it.
  const dataKey=useMemo(()=>Math.random(),[timeline]);
  // The chart always fits its card. When there are more periods than fit (about 40px a
  // bar, at most WINDOW[unit]), it shows one window of them, newest first, and the
  // arrows page to older ones: the same grammar as a calendar or Screen Time.
  const chart=useRef(null);
  const [fit,setFit]=useState(Infinity);
  const hasData=buckets.length>0;
  useEffect(()=>{const el=chart.current;if(!el||typeof ResizeObserver==='undefined')return;const read=()=>{if(el.clientWidth)setFit(Math.max(5,Math.floor(el.clientWidth/40)))};read();const ro=new ResizeObserver(read);ro.observe(el);return()=>ro.disconnect()},[hasData]);
  const size=Math.min(WINDOW[unit]||12,fit);
  // How many periods the window has moved back from the newest.
  const [back,setBack]=useState(0);
  useEffect(()=>{setBack(0);setPicked(null)},[timeline]);
  const maxBack=Math.max(0,buckets.length-size);
  const start=Math.max(0,buckets.length-size-Math.min(back,maxBack));
  const shown=buckets.slice(start,start+size);
  const move=dir=>{setBack(n=>Math.min(maxBack,Math.max(0,Math.min(n,maxBack)+dir*size)));setPicked(null)};
  return <div className="flex flex-col gap-6">
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>팀의 활동 타임라인</CardTitle>
        <CardDescription>기록이 없던 기간도 포함해 전체 흐름을 보여드려요.</CardDescription>
        <CardAction>
          {/* Three equal cells; the white pill slides to the selected one. */}
          <div role="group" aria-label="기간 단위" className="bg-muted relative grid grid-cols-3 rounded-lg p-0.5">
            <span aria-hidden="true" className="bg-background pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-md shadow-xs transition-transform duration-200 ease-out" style={{transform:`translateX(${Math.max(0,UNITS.findIndex(([k])=>k===unit))*100}%)`}}/>
            {UNITS.map(([k,v])=><button type="button" key={k} aria-pressed={unit===k} onClick={()=>setUnit(k)}
              className={cn('focus-visible:ring-ring/50 relative h-7 min-w-9 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2',unit===k?'text-primary font-medium':'text-muted-foreground hover:text-foreground')}>{v}</button>)}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        {buckets.length?<>
          {/* Which stretch of time is on screen, and arrows to page through it when
              there is more than fits. */}
          <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
            <p className="text-sm font-medium tabular-nums" aria-live="polite">{rangeLabel(shown,unit)}</p>
            {maxBack>0&&<div className="flex gap-1">
              <Button variant="outline" size="icon-sm" aria-label="이전 기간" disabled={start===0} onClick={()=>move(1)}><ChevronLeft/></Button>
              <Button variant="outline" size="icon-sm" aria-label="다음 기간" disabled={start+size>=buckets.length} onClick={()=>move(-1)}><ChevronRight/></Button>
            </div>}
          </div>
          {/* Plain bars, like the dashboard grid: the count sits on each bar, so
              the essentials never depend on hovering. Hovering or focusing a bar shows the
              period's dates and its records by type in a tooltip; tapping one (phones have
              no hover) shows the same under the chart. Only the period today falls in is green. */}
          <TooltipProvider delayDuration={0}><div ref={chart}>
            <ol key={`bars-${dataKey}-${start}`} className="flex h-56 items-stretch gap-1.5 border-b sm:gap-2" aria-label="기간별 기여 기록 수">
              {shown.map((b,j)=>{const i=start+j,on=picked===b.periodStart;return <li key={b.periodStart} className="flex min-w-0 flex-1 items-end justify-center">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" data-period={b.periodStart} aria-current={i===current?'true':undefined} aria-pressed={on}
                      aria-label={`${periodLabel(b.periodStart,unit)}, ${b.contributionCount}개 기록`} onClick={()=>setPicked(on?null:b.periodStart)}
                      className="group focus-visible:ring-ring/50 flex w-full max-w-10 flex-col items-center gap-1.5 rounded-t-md outline-none focus-visible:ring-2">
                      <span style={{animationDelay:`${stagger(j,shown.length)+150}ms`}} className={cn('animate-in fade-in-0 fill-mode-both text-xs tabular-nums duration-300',b.contributionCount?'text-foreground':'text-muted-foreground/60',on&&'font-semibold')}>{b.contributionCount}</span>
                      <span className={cn('animate-bar-grow w-full origin-bottom rounded-t-md transition-[background-color,filter]',barColor(b.contributionCount,i===current,on))} style={{height:Math.max(4,Math.round(b.contributionCount/max*BAR_MAX)),animationDelay:`${stagger(j,shown.length)}ms`}}/>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="grid gap-0.5 text-center">
                    <span className="font-medium">{periodLabel(b.periodStart,unit)}{i===current&&' · 현재'}</span>
                    <span>{b.contributionCount?`기록 ${b.contributionCount}개`:'기록 없음'}</span>
                    {kindsOf(b)&&<span className="opacity-80">{kindsOf(b)}</span>}
                  </TooltipContent>
                </Tooltip>
              </li>})}
            </ol>
            <ol key={`ticks-${dataKey}-${start}`} className="text-muted-foreground animate-in fade-in-0 mt-1.5 flex gap-1.5 text-xs tabular-nums duration-300 sm:gap-2" aria-hidden="true">
              {shown.map((b,j)=><li key={b.periodStart} className={cn('min-w-0 flex-1 text-center',start+j===current&&'text-primary font-medium')}>{tick(b.periodStart)}</li>)}
            </ol>
          </div></TooltipProvider>
          {pickedBucket
            ?<p className="mt-3 text-xs leading-relaxed" aria-live="polite">
              <strong className="font-medium">{periodLabel(pickedBucket.periodStart,unit)}</strong>
              <span className="text-muted-foreground"> · {pickedBucket.contributionCount?`기록 ${pickedBucket.contributionCount}개`:'기록 없음'}{kindsOf(pickedBucket)&&` · ${kindsOf(pickedBucket)}`}</span>
            </p>
            :<p className="text-muted-foreground mt-3 text-xs leading-relaxed">기간별 기여 기록 수 · 작업일 기준 · 검토 필요 기록 포함<span className="sm:hidden"> · 막대를 누르면 자세히 보여요</span></p>}
        </>:<Empty title="아직 기록이 없어요" text="기록을 남기면 기간별 기록 수가 여기에 표시돼요."/>}
      </CardContent>
    </Card>

    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>팀원별 기여율</CardTitle>
          <CardDescription>정량 기여율과 익명 별점 평균을 나란히 확인하세요.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <label className="text-muted-foreground flex w-fit items-center gap-2 text-sm">
            <Checkbox checked={exclude} onCheckedChange={v=>setExclude(v===true)}/>검토 필요 기록 제외
          </label>
          <ul className="grid gap-0.5">
            {stats?.members.map(m=>{const mine=m.userId===userId,on=member===m.userId,qual=qualitativeLabel(qualStats[String(m.userId)]);return <li key={m.userId}>
              {/* Name with the supporting numbers under it, the share on the right and the
                  bar below: every bar starts and ends at the same place. */}
              <button type="button" aria-pressed={on} onClick={()=>setMember(on?null:m.userId)}
                className={cn('focus-visible:ring-ring/50 -mx-2 grid w-[calc(100%+1rem)] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md px-2 py-2.5 text-left outline-none transition-colors focus-visible:ring-2',on?'bg-primary-soft':'hover:bg-muted/50')}>
                <Avatar name={m.name} small/>
                <span className="grid min-w-0 gap-0.5 leading-tight">
                  <span className="flex min-w-0 items-center gap-1.5 text-sm">
                    <span className={cn('truncate',on&&'text-primary font-medium')}>{m.name}</span>
                    {mine&&<span className="text-primary text-xs font-medium">나</span>}
                    {!m.currentMember&&<span className="text-muted-foreground text-xs">이전 팀원</span>}
                  </span>
                  <span className="text-muted-foreground truncate text-xs tabular-nums">{m.contributionCount}개 기록{qual&&` · ${qual}`}</span>
                </span>
                <b className="text-base font-semibold tabular-nums">{m.percent.toFixed(1)}%</b>
                <span className="bg-muted col-span-2 col-start-2 block h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                  <span className="bg-primary animate-bar-fill block h-full origin-left rounded-full transition-[width] duration-500" style={{width:`${m.percent}%`}}/>
                </span>
              </button>
            </li>})}
          </ul>
          <Disclosure title="기여율은 어떻게 계산하나요?" className="bg-muted/60 text-muted-foreground rounded-lg px-3 py-2 text-xs leading-relaxed">
            <p className="pt-2">{stats?.formula}</p>
            <p className="mt-1">이름 아래 '정성'은 참여한 기록들이 받은 익명 별점의 평균이에요. 0.5 단위로 보여주고, 옆의 건수는 별점을 받은 기록 수예요. 별점을 받은 기록이 없으면 표시하지 않아요.</p>
            <p className="mt-1">기록이 없으면 모두 0%예요. 점수는 기록을 이해하는 보조 지표이며, 기여의 가치를 전부 설명하지는 않아요.</p>
          </Disclosure>
        </CardContent>
      </Card>

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>{selected?`${selected.name} 님의 기여`:'유형별 기록'}</CardTitle>
          <CardDescription>{selected?'각 기록과 맡은 역할을 확인해보세요.':'유형마다 남긴 기록 수예요.'}</CardDescription>
          {selected&&<CardAction><Button variant="ghost" size="icon-sm" onClick={()=>setMember(null)} aria-label="선택 해제"><X/></Button></CardAction>}
        </CardHeader>
        <CardContent>
          {selected?selected.items.length
            ?<ul className="-mx-2 grid gap-0.5">{selected.items.map(item=><li key={item.contributionId}>
              <button type="button" onClick={()=>openRecord(item.contributionId)} className="group hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-md px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2">
                <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg"><Icon type={item.type} size={16}/></span>
                <span className="grid min-w-0 flex-1 leading-tight"><strong className="truncate text-sm font-medium">{item.title}</strong><span className="text-muted-foreground truncate text-xs">{item.role||TYPES[item.type]?.[0]} · 지분 {item.share}%</span></span>
                <ChevronRight aria-hidden="true" className="text-muted-foreground/60 size-4 shrink-0 transition-transform group-hover:translate-x-0.5"/>
              </button></li>)}</ul>
            :<Empty title="아직 참여 기록이 없어요" text="이 팀원이 참여한 기록이 생기면 여기에 표시돼요."/>
          :<dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{Object.entries(TYPES).map(([type,[label]])=>{const count=buckets.reduce((s,b)=>s+(b.byType.find(t=>t.type===type)?.count||0),0);return <div key={type} className="flex items-center gap-2.5 text-sm">
              <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg"><Icon type={type} size={16}/></span>
              <dt>{label}</dt>
              <dd className="ml-auto font-semibold tabular-nums">{count}<span className="text-muted-foreground ml-0.5 text-xs font-normal">개</span></dd>
            </div>})}</dl>}
        </CardContent>
      </Card>
    </div>
  </div>;
}
