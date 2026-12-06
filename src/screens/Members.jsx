// Team management: invite code, members, settings.
import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Crown, Ellipsis, Pencil, UserMinus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { confirmAction, api } from '../lib/api.js';
import { Avatar, Collapsing, useLingering } from '../components/common.jsx';

function Setting({title,text,children}){
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="grid gap-0.5"><strong className="text-sm font-medium">{title}</strong><p className="text-muted-foreground text-sm">{text}</p></div>
    {children}
  </div>;
}

export function Members({team,user,leader,busy,run,notify,refresh,loadTeams,openTeamEdit}){
  // After a copy the button itself says so for a moment, so the feedback is where the eyes are.
  const [copied,setCopied]=useState(false),copiedTimer=useRef(null);
  useEffect(()=>()=>clearTimeout(copiedTimer.current),[]);
  async function copy(){try{await navigator.clipboard.writeText(team.inviteCode);notify('초대 코드를 복사했어요.');setCopied(true);clearTimeout(copiedTimer.current);copiedTimer.current=setTimeout(()=>setCopied(false),2000)}catch{notify(`초대 코드: ${team.inviteCode}`)}}
  const members=useLingering(team.members,m=>m.userId,team.teamId);
  async function remove(id,self){if(!await confirmAction(self?'팀에서 나갈까요? 기존 기여 기록은 보존됩니다.':'이 팀원을 내보낼까요? 기존 기여 기록은 보존됩니다.',{label:self?'팀 나가기':'내보내기',danger:true}))return;await run(async()=>{await api(`/teams/${team.teamId}/members/${self?'me':id}`,{method:'DELETE'});if(self)await loadTeams();else await refresh()},self?'팀에서 나왔어요.':'팀원 목록을 변경했어요.')}
  return <div className="flex flex-col gap-6">
    {/* The sidebar's add button is the green action on every screen, so copying stays outlined. */}
    <Card className="shadow-xs">
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div className="grid gap-1"><h2 className="font-semibold">새로운 팀원을 초대하세요</h2><p className="text-muted-foreground text-sm">초대 코드를 공유하면 같은 팀에서 기록을 모을 수 있어요.</p></div>
        <div className="bg-muted/60 flex w-full items-center justify-between gap-4 rounded-lg border py-1.5 pr-1.5 pl-4 sm:w-auto">
          <span className="font-mono text-lg font-semibold tracking-[0.2em]">{team.inviteCode}</span>
          <Button variant="outline" onClick={copy} className="bg-background min-w-[5.5rem]">{copied?<><Check className="animate-in zoom-in-50 duration-200"/>복사됨</>:<><Copy/>복사</>}</Button>
        </div>
      </CardContent>
    </Card>

    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>{team.name} <span className="text-muted-foreground font-normal">{team.members.length}명</span></CardTitle>
        {team.description&&<CardDescription>{team.description}</CardDescription>}
        {leader&&<CardAction><Button variant="outline" size="sm" onClick={openTeamEdit}><Pencil/>팀 정보 수정</Button></CardAction>}
      </CardHeader>
      <CardContent>
        <ul className="-my-3 divide-y">
          {members.map(({item:m,leaving})=>{const me=m.userId===user.id;return <Collapsing as="li" key={m.userId} leaving={leaving} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
            <Avatar name={m.name} src={m.avatarUrl}/>
            <div className="grid min-w-0 flex-1 leading-tight">
              <strong className="flex items-center gap-1.5 text-sm font-medium"><span className="truncate">{m.name}</span>{me&&<small className="bg-primary-soft text-primary rounded px-1 py-0.5 text-[11px] leading-none font-medium">나</small>}</strong>
              <span className="text-muted-foreground truncate text-xs">{m.email}</span>
            </div>
            {/* Only the leader is marked; everyone else is a member, so a badge there says nothing. */}
            {m.role==='LEADER'&&<Badge variant="secondary">팀장</Badge>}
            {/* The leader's actions on a member sit in one quiet menu per row, so the names stay the loudest thing in the list. */}
            {leader&&!me&&<DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="text-muted-foreground" disabled={busy} aria-label={`${m.name} 관리`}><Ellipsis/></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-36">
                <DropdownMenuItem onSelect={async()=>{if(await confirmAction(`${m.name} 님에게 팀장을 위임할까요? 내 역할은 일반 팀원으로 바뀝니다.`,{label:'위임하기'}))run(async()=>{await api(`/teams/${team.teamId}/leader`,{method:'PATCH',body:{userId:m.userId}});await refresh();await loadTeams()},'팀장을 위임했어요.')}}><Crown/>팀장 위임</DropdownMenuItem>
                <DropdownMenuSeparator/>
                <DropdownMenuItem variant="destructive" onSelect={()=>remove(m.userId,false)}><UserMinus/>내보내기</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>}
          </Collapsing>})}
        </ul>
      </CardContent>
    </Card>

    <Card className="shadow-xs">
      <CardHeader><CardTitle>팀 설정</CardTitle></CardHeader>
      <CardContent className="grid gap-3">
        {leader?<>
          <Setting title="초대 코드 재발급" text="새 코드를 발급하면 기존 코드로는 참여할 수 없어요.">
            <Button variant="outline" disabled={busy} onClick={async()=>{if(await confirmAction('새 초대 코드를 발급할까요? 기존 코드는 사용할 수 없게 됩니다.',{label:'재발급'}))run(async()=>{await api(`/teams/${team.teamId}/invite-code`,{method:'POST'});await refresh()},'새 초대 코드를 발급했어요.')}}>재발급</Button>
          </Setting>
          <p className="text-muted-foreground text-xs">팀장은 다른 팀원에게 팀장을 위임한 후 나갈 수 있어요.</p>
        </>:<Setting title="팀 나가기" text="참여했던 기록과 근거는 팀에 남아 있어요.">
          <Button variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={busy} onClick={()=>remove(user.id,true)}>팀 나가기</Button>
        </Setting>}
      </CardContent>
    </Card>
  </div>;
}
