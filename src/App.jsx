// App shell: data loading, sidebar, top bar, and which screen or modal is open.
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Plus, NotebookPen, LayoutDashboard, BookOpen, ChartNoAxesCombined, Users } from 'lucide-react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { TeamSwitcher } from './components/TeamSwitcher.jsx';
import { AppSidebar } from './components/AppSidebar.jsx';
import { MobileMenu, ScreenSwitcher } from './components/MobileNav.jsx';
import { today } from './lib/constants.js';
import { confirmAction, api, getToken, setToken } from './lib/api.js';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { Empty, PageSkeleton, ConfirmDialog } from './components/common.jsx';
import { Auth } from './screens/Auth.jsx';
import { Dashboard } from './screens/Dashboard.jsx';
import { Records } from './screens/Records.jsx';
import { Timeline } from './screens/Timeline.jsx';
import { Members } from './screens/Members.jsx';
import { AccountSettings } from './screens/AccountSettings.jsx';
import { TeamModal } from './modals/TeamModal.jsx';
import { RecordEditor } from './modals/RecordEditor.jsx';
import { RecordDetail } from './screens/RecordDetail.jsx';

// A record opens as its own page at #/records/:id, so the browser's back button
// and shared links work without a router.
const RECORD_HASH=/^#\/records\/(\d+)$/;
const recordIdFromHash=()=>window.location.hash.match(RECORD_HASH)?.[1]||'';
function clearRecordHash(){if(RECORD_HASH.test(window.location.hash))window.history.pushState(null,'',window.location.pathname+window.location.search)}

// One toast region for the whole app, above the phone's floating menu button.
const toaster=<Toaster position="bottom-center" closeButton mobileOffset={{bottom:'5.5rem'}} containerAriaLabel="알림" toastOptions={{duration:6000,closeButtonAriaLabel:'알림 닫기'}}/>;

export function App(){
  const [signed,setSigned]=useState(()=>!!getToken()),[user,setUser]=useState(null),[teams,setTeams]=useState([]),[teamId,setTeamId]=useState(localStorage.getItem('moa.team')||''),[team,setTeam]=useState(null),[records,setRecords]=useState([]),[stats,setStats]=useState(null),[timeline,setTimeline]=useState(null);
  const [view,setView]=useState('overview'),[modal,setModal]=useState(null),[detail,setDetail]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[loadError,setLoadError]=useState(''),[unit,setUnit]=useState('WEEK'),[exclude,setExclude]=useState(false),[timelineMember,setTimelineMember]=useState(null),[evalVersion,setEvalVersion]=useState(0);
  const [filters,setFilters]=useState({q:'',type:'',status:'',person:'',period:'',sort:'DESC'});
  const requestId=useRef(0),lastView=useRef('records'),openedFromLink=useRef(false),timelineScroll=useRef(0),prevView=useRef(view);
  const [confirmation,setConfirmation]=useState(null);
  useEffect(()=>{const handler=e=>setConfirmation(e.detail);window.addEventListener('moa-confirm',handler);return()=>window.removeEventListener('moa-confirm',handler)},[]);
  // The message is the toast's id, so the same notice arriving several times (every
  // request failing at once, say) shows as one toast rather than a stack.
  const notify=(message,error=false)=>{toast[error?'error':'success'](message,{id:message})};
  function logout(){setToken('');localStorage.removeItem('moa.team');setSigned(false);setUser(null);setTeams([]);setTeam(null);setTeamId('');setModal(null);setDetail(null)}
  useEffect(()=>{const expired=()=>{logout();notify('로그인이 만료됐어요. 다시 로그인해주세요.',true)};window.addEventListener('moa-expired',expired);return()=>window.removeEventListener('moa-expired',expired)},[]);
  async function loadTeams(preferred){const [u,ts]=await Promise.all([api('/users/me'),api('/teams')]);setUser(u);setTeams(ts);setTeamId(current=>{const wanted=preferred||current;return String(ts.find(t=>String(t.teamId)===String(wanted))?.teamId||ts[0]?.teamId||'')});return ts}
  useEffect(()=>{if(signed){setLoading(true);loadTeams().catch(e=>{setLoadError(e.message);notify(e.message,true)}).finally(()=>setLoading(false))}},[signed]);
  // The member picked on 활동 흐름 stays picked while you open their records and come back; another team starts fresh.
  useEffect(()=>setTimelineMember(null),[teamId]);
  async function refresh(){if(!teamId)return;const id=++requestId.current;const [t,r,s,tl]=await Promise.all([api(`/teams/${teamId}`),api(`/teams/${teamId}/contributions`),api(`/teams/${teamId}/stats/shares?excludeNeedsReview=${exclude}`),api(`/teams/${teamId}/stats/timeline?unit=${unit}`)]);if(id===requestId.current){setTeam(t);setRecords(r);setStats(s);setTimeline(tl);setLoadError('')}}
  useEffect(()=>{if(signed&&teamId){setLoading(true);setTeam(null);localStorage.setItem('moa.team',teamId);refresh().catch(e=>{setLoadError(e.message);notify(e.message,true)}).finally(()=>setLoading(false))}else {setTeam(null);setRecords([]);setStats(null)}},[teamId,signed]);
  useEffect(()=>{if(teamId&&signed)api(`/teams/${teamId}/stats/timeline?unit=${unit}`).then(setTimeline).catch(e=>notify(e.message,true))},[unit]);
  useEffect(()=>{if(teamId&&signed)api(`/teams/${teamId}/stats/shares?excludeNeedsReview=${exclude}`).then(setStats).catch(e=>notify(e.message,true))},[exclude]);
  async function run(task,message){if(busy)return false;setBusy(true);try{await task();if(message)notify(message);return true}catch(e){notify(e.message||'처리하지 못했어요. 다시 시도해주세요.',true);return false}finally{setBusy(false)}}
  async function loadRecord(id){setDetail(null);setView('record');try{setDetail(await api(`/teams/${teamId}/contributions/${id}`))}catch(e){notify(e.message||'기록을 불러오지 못했어요.',true);clearRecordHash();setView(lastView.current)}}
  async function openRecord(id){if(view!=='record'){lastView.current=view;timelineScroll.current=view==='timeline'?window.scrollY:0}if(window.location.hash!==`#/records/${id}`)window.history.pushState(null,'',`#/records/${id}`);window.scrollTo(0,0);await loadRecord(id)}
  // Coming back to 활동 흐름 from a record (Back or the breadcrumb) returns to where you
  // were, so the picked member's list of records is still in view.
  useEffect(()=>{if(prevView.current==='record'&&view==='timeline'&&timelineScroll.current){const y=timelineScroll.current;timelineScroll.current=0;window.scrollTo(0,y)}prevView.current=view},[view]);
  // Back/forward between a record and the screen it was opened from.
  useEffect(()=>{const onPop=()=>{const id=recordIdFromHash();if(id){if(teamId)loadRecord(id)}else setView(v=>v==='record'?lastView.current:v)};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[teamId]);
  // A shared #/records/:id link opens once the team has loaded.
  // Only on the first load: before, the first save on a record page opened by a click
  // counted as "not opened yet" and reloaded the whole page with a flash.
  useEffect(()=>{if(!team||openedFromLink.current)return;openedFromLink.current=true;const id=recordIdFromHash();if(id)loadRecord(id)},[team]);
  const myMember=team?.members.find(m=>m.userId===user?.id),leader=myMember?.role==='LEADER';
  const editable=detail&&(leader||detail.createdBy?.userId===user?.id||detail.participants.some(p=>p.userId===user?.id));
  const removable=detail&&(leader||detail.createdBy?.userId===user?.id);
  const prefix=`/teams/${teamId}/contributions`;
  async function changeDetail(path,method,body,message){return await run(async()=>{setDetail(await api(prefix+`/${detail.contributionId}`+path,{method,body}));await refresh()},message)}
  // A new screen opens at its top; coming back to 활동 흐름 from a record then
  // restores its old position (the effect above runs after this).
  function navigate(v){clearRecordHash();window.scrollTo(0,0);setView(v);setFilters({q:'',type:'',status:'',person:'',period:'',sort:'DESC'})}
  // Records waiting for review or with open comments: the only count the sidebar shows.
  const reviewCount=records.filter(r=>r.status==='NEEDS_REVIEW'||r.openCommentCount>0).length;
  const headings={overview:['대시보드',''],records:['기여 기록',''],timeline:['활동 흐름',''],members:['팀 관리',''],account:['계정 설정','']};
  const menu=[['overview',LayoutDashboard,'대시보드'],['records',BookOpen,'기여 기록'],['timeline',ChartNoAxesCombined,'활동 흐름'],['members',Users,'팀 관리']];
  const backTo=menu.find(m=>m[0]===lastView.current)||menu[1];
  function selectTeam(v){clearRecordHash();setTeamId(v);setView('overview');setDetail(null);setModal(null)}
  if(!signed)return <><Auth onLogin={()=>{setSigned(true);setLoadError('')}} notify={notify}/>{toaster}</>;
  // Below lg the sidebar starts as icons so the page keeps its width; it opens on request.
  return <SidebarProvider defaultOpen={typeof window==='undefined'||window.innerWidth>=1024}>
    <AppSidebar menu={menu} view={view==='record'?lastView.current:view} onNavigate={navigate} reviewCount={reviewCount} user={user} onLogout={logout} onNewRecord={team?()=>setModal('new'):null}/>
    {/* min-w-0: wide content (the day-by-day timeline) scrolls inside its card instead of widening the page. */}
    <SidebarInset className="min-w-0">
      {/* Phones only: the header says which screen I'm on and switches screens; account
          and team live in the bottom "메뉴" sheet. A record shows "‹" back and its title.
          From sm up there is no header: the sidebar holds the screens and "기여 기록 남기기",
          and the breadcrumb sits above the page title. */}
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4 sm:hidden">
        <div className="flex size-8 shrink-0 items-center">
          {view==='record'&&<Button variant="ghost" size="icon" className="-ml-1 size-7" aria-label={`${backTo[2]}(으)로 돌아가기`} onClick={()=>navigate(backTo[0])}><ChevronLeft/></Button>}
        </div>
        <div className="flex min-w-0 flex-1 justify-center">
          {view==='record'
            ?<span className="truncate text-sm font-medium">{detail?.title||'기록'}</span>
            :<ScreenSwitcher menu={menu} active={view} label={headings[view][0]} onNavigate={navigate}/>}
        </div>
        <div className="flex size-8 shrink-0 items-center justify-end">
          {team&&view!=='account'&&<Button size="icon" className="size-8 rounded-full" aria-label="기여 기록 남기기" onClick={()=>setModal('new')}><NotebookPen strokeWidth={1.75}/></Button>}
        </div>
      </header>
      <div className="flex flex-1 flex-col p-4 pb-24 sm:p-6 lg:p-8">
        {/* Above the title (sm up): the team, and on a record page the screen it was
            opened from. The page's own name is the title right below, so it is not repeated.
            Account settings belongs to the person, not a team, so it shows a plain
            "내 계정" instead; the line is kept so every title sits at the same height. */}
        {/* Quieter than the title: small, muted, no weight; it only darkens on hover. */}
        <Breadcrumb className="-ml-1.5 mb-4 hidden min-w-0 sm:block"><BreadcrumbList className="flex-nowrap gap-1 text-[13px] sm:gap-1.5">
          {view==='account'
            ?<BreadcrumbItem className="px-1.5 py-0.5">내 계정</BreadcrumbItem>
            :<BreadcrumbItem className="min-w-0"><TeamSwitcher teams={teams} teamId={teamId} team={team}
              onSelectTeam={selectTeam} onNewTeam={()=>setModal('team')}/></BreadcrumbItem>}
          {view==='record'&&<>
            <BreadcrumbSeparator className="opacity-60 [&>svg]:size-3"/>
            <BreadcrumbItem><BreadcrumbLink asChild><button type="button" className="rounded-md px-1.5 py-0.5 hover:bg-accent" onClick={()=>navigate(backTo[0])}>{backTo[2]}</button></BreadcrumbLink></BreadcrumbItem>
          </>}
        </BreadcrumbList></Breadcrumb>
      {/* Keyed by screen, so moving between screens fades the new one in. */}
      <div key={view==='record'?`record-${detail?.contributionId||'loading'}`:view} className="animate-in fade-in-0 slide-in-from-bottom-1 flex flex-1 flex-col gap-6 duration-200">
        {/* Record and account pages draw their own title. */}
        {view!=='record'&&view!=='account'&&<div className="flex flex-col gap-1">
          <h1 className="hidden text-2xl font-semibold tracking-tight sm:block">{headings[view][0]}</h1>
          {headings[view][1]&&<p className="text-muted-foreground text-sm">{headings[view][1]}</p>}
        </div>}
      {view==='account'?<AccountSettings user={user} teams={teams} notify={notify}
        onUserChange={u=>{setUser(u);if(teamId)refresh().catch(()=>{})}}
        onWithdrawn={()=>{logout();notify('탈퇴했어요.')}}
        onOpenTeam={id=>{setTeamId(id);setView('members')}}/>:
      loading&&!team?<PageSkeleton/>:loadError&&!team?<Empty title="기록을 불러오지 못했어요" text={loadError} action={<Button onClick={()=>run(async()=>{await loadTeams();await refresh()})}>다시 불러오기</Button>}/>:!team?<Empty title="아직 팀이 없어요" text="팀을 만들거나, 팀원이 보내준 초대 코드로 참여하세요." action={<Button onClick={()=>setModal('team')}><Plus/>첫 팀 시작하기</Button>}/>:<>
      {view==='record'&&(detail?<RecordDetail detail={detail} teamId={teamId} userId={user?.id} isTeamMember={Boolean(myMember)} busy={busy} editable={editable} removable={removable} onEdit={()=>setModal('record')} onDelete={async()=>{if(await confirmAction('이 기여 기록과 연결된 의견을 삭제할까요? 이 작업은 되돌릴 수 없어요.',{label:'삭제',danger:true}))run(async()=>{await api(prefix+`/${detail.contributionId}`,{method:'DELETE'});await refresh();navigate(lastView.current)},'기록을 삭제했어요.')}} onComment={(body)=>changeDetail('/comments','POST',body,'보완 의견을 남겼어요.')} onResolve={(id,note)=>changeDetail(`/comments/${id}/resolve`,'PATCH',{resolutionNote:note},'보완 의견을 해결했어요.')} onRemoveEvidence={async id=>{if(await confirmAction('이 기록에서 근거 자료 연결을 삭제할까요?',{label:'삭제',danger:true}))changeDetail(`/evidences/${id}`,'DELETE',null,'근거 연결을 삭제했어요.')}} onAddEvidence={async(body,file)=>run(async()=>{let evidence=body;if(file){const form=new FormData();form.append('file',file);evidence=await api(`/teams/${teamId}/files`,{method:'POST',body:form})}setDetail(await api(prefix+`/${detail.contributionId}/evidences`,{method:'POST',body:evidence}));await refresh()},'근거 자료를 추가했어요.')} onDownload={e=>run(async()=>{const blob=await api(e.url.replace(/^\/api/,''),{binary:true});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=e.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})} onEvaluationSaved={()=>setEvalVersion(v=>v+1)}/>:<PageSkeleton variant="record"/>)}
      {view==='overview'&&<Dashboard team={team} teamId={teamId} user={user} records={records} evalVersion={evalVersion} navigate={navigate} setFilters={setFilters} openRecord={openRecord}/>}
      {view==='records'&&<Records team={team} stats={stats} records={records} filters={filters} setFilters={setFilters} openRecord={openRecord}/>}
      {view==='timeline'&&<Timeline teamId={teamId} userId={user?.id} records={records} evalVersion={evalVersion} timeline={timeline} stats={stats} unit={unit} setUnit={setUnit} exclude={exclude} setExclude={setExclude} member={timelineMember} setMember={setTimelineMember} openRecord={openRecord}/>}
      {view==='members'&&<Members team={team} user={user} leader={leader} busy={busy} run={run} notify={notify} refresh={refresh} loadTeams={loadTeams} openTeamEdit={()=>setModal('editTeam')}/>}
      </>}
      </div>
      </div>
    </SidebarInset>
    {!modal&&<MobileMenu user={user} onOpenSettings={()=>navigate('account')} onLogout={logout}
      teams={teams} teamId={teamId} onSelectTeam={selectTeam} onNewTeam={()=>setModal('team')}/>}
    {modal==='team'&&<TeamModal busy={busy} onClose={()=>setModal(null)} onSubmit={(body,join)=>run(async()=>{const t=await api(join?'/teams/join':'/teams',{method:'POST',body});await loadTeams(t.teamId);setView('overview')},join?'팀에 참여했어요.':'새 팀을 만들었어요.')}/>}
    {modal==='editTeam'&&<TeamModal existing={team} busy={busy} onClose={()=>setModal(null)} onSubmit={body=>run(async()=>{await api(`/teams/${teamId}`,{method:'PUT',body});await refresh();await loadTeams()},'팀 정보를 저장했어요.')}/>}
    {(modal==='record'||modal==='new')&&<RecordEditor team={team} current={modal==='record'?detail:null} user={user} busy={busy} onClose={()=>setModal(null)} onSave={(values,files)=>run(async()=>{const evidences=[...(values.evidences||[])];for(const file of files){const form=new FormData();form.append('file',file);evidences.push(await api(`/teams/${teamId}/files`,{method:'POST',body:form}))}if(modal==='record'){setDetail(await api(prefix+`/${detail.contributionId}`,{method:'PUT',body:{...values,evidences}}))}else await api(prefix,{method:'POST',body:{...values,evidences}});await refresh()},modal==='record'?'기록을 수정했어요.':'새로운 기여를 기록했어요.')}/>}
    {confirmation&&<ConfirmDialog message={confirmation.message} label={confirmation.label} danger={confirmation.danger} onAnswer={answer=>{confirmation.resolve(answer);setConfirmation(null)}}/>}{toaster} {busy&&<div className="bg-primary fixed inset-x-0 top-0 z-[200] h-0.5 animate-pulse" role="progressbar" aria-label="처리 중"/>}
  </SidebarProvider>
}
