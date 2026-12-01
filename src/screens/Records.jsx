// Contribution archive: search, filters and the full record list.
import React from 'react';
import { Search, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { TYPES, STATES } from '../lib/constants.js';
import { Collapsing, Empty, RecordRow, useFresh } from '../components/common.jsx';

// Besides single types, the type filter takes a whole category ('@PROCESS',
// '@OUTPUT'), and the status filter takes 'ATTENTION': records waiting for
// review or with open comments. The dashboard cards link to these.
export const CATEGORY_FILTERS = {'@PROCESS':'과정 전체','@OUTPUT':'결과 전체'};
export const ATTENTION = 'ATTENTION';
const categoryOf = r => TYPES[r.type]?.[2] || r.category;
export const needsAttention = r => r.status==='NEEDS_REVIEW' || r.openCommentCount>0;

const ALL='__all';
const PERIODS=[['7D','최근 7일'],['30D','최근 30일'],['MONTH','이번 달']];
const SORTS={DESC:'작업일 최신순',ASC:'작업일 과거순'};

// One filter menu. While it narrows the list it turns green, so the applied
// filters can be read at a glance without opening anything.
function Filter({label,all,value,options,onChange}){
  const current=options.find(([k])=>k===value)?.[1];
  return <Select value={value||ALL} onValueChange={onChange}>
    <SelectTrigger size="sm" aria-label={label} className={cn('bg-card shrink-0',value&&'border-primary/40 bg-primary-soft text-primary [&_svg]:text-primary! font-medium')}>
      <SelectValue>{current||all}</SelectValue>
    </SelectTrigger>
    <SelectContent>
      <SelectItem value={ALL}>{all}</SelectItem>
      <SelectSeparator/>
      {options.map(([k,v])=><SelectItem key={k} value={k}>{v}</SelectItem>)}
    </SelectContent>
  </Select>;
}

export function Records({team,stats,records,filters,setFilters,openRecord}){
  function withinPeriod(workDate, period) {
    if (!period || !workDate) return true;
    const target = new Date(workDate + 'T00:00:00').getTime();
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    if (period === '7D') return target >= todayStart - 7 * dayMs;
    if (period === '30D') return target >= todayStart - 30 * dayMs;
    if (period === 'MONTH') {
      const d = new Date(workDate + 'T00:00:00');
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    return true;
  }
  const filtered=records.filter(r=>{
    const searchTargets=[r.title,r.description,...r.participants.map(p=>p.name),...r.participants.map(p=>p.role||'')].filter(Boolean).join(' ').toLowerCase();
    const matchesQuery=!filters.q||searchTargets.includes(filters.q.toLowerCase());
    const matchesType=!filters.type||(filters.type.startsWith('@')?categoryOf(r)===filters.type.slice(1):r.type===filters.type);
    const matchesStatus=!filters.status||(filters.status===ATTENTION?needsAttention(r):r.status===filters.status);
    const matchesPerson=!filters.person||r.participants.some(p=>String(p.userId)===filters.person);
    const matchesPeriod=withinPeriod(r.workDate,filters.period);
    return matchesQuery&&matchesType&&matchesStatus&&matchesPerson&&matchesPeriod;
  }).sort((a,b)=>{
    const dateA=a.workDate||'';
    const dateB=b.workDate||'';
    return filters.sort==='ASC'?dateA.localeCompare(dateB):dateB.localeCompare(dateA);
  });
  // A record added while this list is open opens up in its place, tinted for a moment
  // (starting just as the editor's dialog has gone). Typing in the search box
  // does not replay the list's fade; choosing a filter or a sort order does.
  const fresh=useFresh(records.map(r=>r.contributionId),team?.teamId);
  const reset=()=>setFilters({q:'',type:'',status:'',person:'',period:'',sort:'DESC'});
  const set=(key,value)=>setFilters({...filters,[key]:value===ALL?'':value});
  const people=stats?.members||team.members;
  const typeOptions=[...Object.entries(CATEGORY_FILTERS),...Object.entries(TYPES).map(([k,v])=>[k,v[0]])];
  const statusOptions=[[ATTENTION,'확인 필요 (검토·의견)'],...Object.entries(STATES)];
  const personOptions=people.map(m=>[String(m.userId),m.name]);
  const applied=['q','type','status','person','period'].filter(k=>filters[k]).length;
  return <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden="true"/>
        <Input aria-label="기록 검색" placeholder="제목, 내용, 참여자, 역할로 검색" className="bg-card h-10 px-9" value={filters.q} onChange={e=>setFilters({...filters,q:e.target.value})}/>
        {filters.q&&<Button variant="ghost" size="icon-sm" className="text-muted-foreground absolute top-1/2 right-1 -translate-y-1/2" onClick={()=>setFilters({...filters,q:''})} aria-label="검색어 지우기"><X/></Button>}
      </div>
      {/* One row that scrolls sideways on phones instead of stacking five menus. */}
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        <Filter label="유형 필터" all="모든 유형" value={filters.type} options={typeOptions} onChange={v=>set('type',v)}/>
        <Filter label="상태 필터" all="모든 상태" value={filters.status} options={statusOptions} onChange={v=>set('status',v)}/>
        <Filter label="참여자 필터" all="모든 참여자" value={filters.person} options={personOptions} onChange={v=>set('person',v)}/>
        <Filter label="기간 필터" all="모든 기간" value={filters.period} options={PERIODS} onChange={v=>set('period',v)}/>
        {applied>0&&<Button variant="ghost" size="sm" className="text-muted-foreground shrink-0" onClick={reset}><RotateCcw/>초기화</Button>}
      </div>
    </div>
    <section className="bg-card overflow-hidden rounded-xl border shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b py-2 pr-2 pl-4 sm:pl-5">
        <h2 className="text-sm font-medium">기록 <span className="tabular-nums">{filtered.length}</span>개{filtered.length!==records.length&&<span className="text-muted-foreground font-normal"> / 전체 {records.length}</span>}</h2>
        <Select value={filters.sort} onValueChange={v=>setFilters({...filters,sort:v})}>
          <SelectTrigger size="sm" aria-label="정렬 필터" className="text-muted-foreground border-0 shadow-none"><SelectValue>{SORTS[filters.sort]}</SelectValue></SelectTrigger>
          <SelectContent align="end">{Object.entries(SORTS).map(([k,v])=><SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {filtered.length
        ?<ul key={[filters.type,filters.status,filters.person,filters.period,filters.sort].join('|')} className="animate-in fade-in-0 divide-y duration-200">{filtered.map(r=><Collapsing as="li" key={r.contributionId} entering={fresh.has(r.contributionId)} style={fresh.has(r.contributionId)?{animationDelay:'120ms'}:undefined}><RecordRow record={r} onClick={()=>openRecord(r.contributionId)} expanded/></Collapsing>)}</ul>
        :<Empty title={records.length?'조건에 맞는 기록이 없어요':'아직 기록이 없어요'} text={records.length?'검색어나 필터를 바꿔보세요.':'자료 조사나 회의처럼 과정에서 한 일도 기록할 수 있어요.'} action={records.length>0&&applied>0?<Button variant="outline" onClick={reset}>필터 초기화</Button>:undefined}/>}
    </section>
  </div>
}
