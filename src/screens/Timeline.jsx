// Activity flow: how many records per period, each member's share, and what
// kinds of work the team logs. Share bars are green for everyone; a green "나"
// marks my row and a green tint the selected member.
import React, { useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { TYPES, today } from '../lib/constants.js';
import { Icon, Avatar, Empty } from '../components/common.jsx';

const UNITS=[['DAY','일'],['WEEK','주'],['MONTH','월']];
const tick=d=>d.slice(5).replace('-','.');
// The day after a period that starts on `start` ends, as YYYY-MM-DD.
function periodEnd(start,unit){
  const d=new Date(start+'T12:00:00');
  if(unit==='MONTH')d.setMonth(d.getMonth()+1);else d.setDate(d.getDate()+(unit==='WEEK'?7:1));
  return d.toLocaleDateString('sv-SE');
}

export function Timeline({timeline,stats,unit,setUnit,exclude,setExclude,openRecord,userId}){
  const [member,setMember]=useState(null);
  const buckets=timeline?.buckets||[];
  const max=Math.max(...buckets.map(b=>b.contributionCount),1);
  // The period today falls in. There is none when the team's last record is older than that.
  const now=today();
  const current=buckets.findIndex((b,i)=>b.periodStart<=now&&now<(buckets[i+1]?.periodStart||periodEnd(b.periodStart,unit)));
  const selected=stats?.members.find(m=>m.userId===member);
  return <div className="flex flex-col gap-6">
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>팀의 활동 타임라인</CardTitle>
        <CardDescription>기록이 없던 기간도 포함해 전체 흐름을 보여드려요.</CardDescription>
        <CardAction>
          <div role="group" aria-label="기간 단위" className="bg-muted inline-flex rounded-lg p-0.5">
            {UNITS.map(([k,v])=><button type="button" key={k} aria-pressed={unit===k} onClick={()=>setUnit(k)}
              className={cn('focus-visible:ring-ring/50 h-7 min-w-9 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2',unit===k?'bg-background text-primary font-medium shadow-xs':'text-muted-foreground hover:text-foreground')}>{v}</button>)}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        {buckets.length?<>
          {/* Plain bars, like the dashboard grid: the count sits on each bar, so
              nothing depends on hovering. Only the period today falls in is green. Scrolls sideways when there are many periods. */}
          <div className="overflow-x-auto">
            <ol className="flex h-56 items-stretch gap-2 border-b" style={{minWidth:buckets.length*44}} aria-label="기간별 기여 기록 수">
              {buckets.map((b,i)=><li key={b.periodStart} className="flex min-w-9 flex-1 flex-col items-center justify-end gap-1.5" aria-current={i===current?'true':undefined} title={`${b.periodStart} 시작 · ${b.contributionCount}개 기록`}>
                <span className={cn('text-xs tabular-nums',b.contributionCount?'text-foreground':'text-muted-foreground/60')}>{b.contributionCount}</span>
                <span className={cn('w-full max-w-10 rounded-t-md',!b.contributionCount?'bg-muted':i===current?'bg-primary':'bg-foreground/25')} style={{height:`${Math.max(2,b.contributionCount/max*78)}%`}}/>
              </li>)}
            </ol>
            <ol className="text-muted-foreground mt-1.5 flex gap-2 text-xs tabular-nums" style={{minWidth:buckets.length*44}} aria-hidden="true">
              {buckets.map((b,i)=><li key={b.periodStart} className={cn('min-w-9 flex-1 text-center',i===current&&'text-primary font-medium')}>{tick(b.periodStart)}</li>)}
            </ol>
          </div>
          <p className="text-muted-foreground mt-3 text-xs">기간별 기여 기록 수 · 작업일 기준 · 검토 필요 기록 포함</p>
        </>:<Empty title="아직 기록이 없어요" text="기록을 남기면 기간별 기록 수가 여기에 표시돼요."/>}
      </CardContent>
    </Card>

    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>팀원별 기여율</CardTitle>
          <CardDescription>팀원을 누르면 참여한 기록을 볼 수 있어요.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <label className="text-muted-foreground flex w-fit items-center gap-2 text-sm">
            <Checkbox checked={exclude} onCheckedChange={v=>setExclude(v===true)}/>검토 필요 기록 제외
          </label>
          <ul className="grid gap-0.5">
            {stats?.members.map(m=>{const mine=m.userId===userId,on=member===m.userId;return <li key={m.userId}>
              <button type="button" aria-pressed={on} onClick={()=>setMember(on?null:m.userId)}
                className={cn('focus-visible:ring-ring/50 -mx-2 grid w-[calc(100%+1rem)] gap-2 rounded-md px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2',on?'bg-primary-soft':'hover:bg-muted/50')}>
                <span className="flex items-center gap-2 text-sm">
                  <Avatar name={m.name} small/>
                  <span className={cn('truncate',on&&'text-primary font-medium')}>{m.name}</span>
                  {mine&&<span className="text-primary text-xs font-medium">나</span>}
                  {!m.currentMember&&<span className="text-muted-foreground text-xs">이전 팀원</span>}
                  <span className="text-muted-foreground ml-auto text-xs tabular-nums">{m.contributionCount}개 기록</span>
                  <b className="w-14 text-right font-semibold tabular-nums">{m.percent.toFixed(1)}%</b>
                </span>
                <span className="bg-muted ml-8 block h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                  <span className="bg-primary block h-full rounded-full" style={{width:`${m.percent}%`}}/>
                </span>
              </button>
            </li>})}
          </ul>
          <details className="bg-muted/60 text-muted-foreground rounded-lg px-3 py-2 text-xs leading-relaxed">
            <summary className="text-foreground text-sm">기여율은 어떻게 계산하나요?</summary>
            <p className="mt-2">{stats?.formula}</p>
            <p className="mt-1">기록이 없으면 모두 0%예요. 점수는 기록을 이해하는 보조 지표이며, 기여의 가치를 전부 설명하지는 않아요.</p>
          </details>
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
