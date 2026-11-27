// Create, join or edit a team.
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Modal, ModalFooter, Submit, useModalClose } from '../components/common.jsx';

export function TeamModal(props){
  return <Modal title={props.existing?'팀 정보 수정':'팀 만들기 · 참여하기'} onClose={props.onClose}><TeamForm {...props}/></Modal>;
}

function TeamForm({onSubmit,busy,existing}){
  const [join,setJoin]=useState(false);
  const close=useModalClose();
  return <form key={String(join)} className="flex min-h-0 flex-1 flex-col" onSubmit={e=>{e.preventDefault();Promise.resolve(onSubmit(Object.fromEntries(new FormData(e.currentTarget)),join)).then(saved=>{if(saved)close()})}}>
      <div className="grid gap-4 px-5 py-5 sm:px-6">
        {!existing&&<Tabs value={join?'join':'new'} onValueChange={v=>setJoin(v==='join')}>
          <TabsList className="w-full"><TabsTrigger value="new">새 팀 만들기</TabsTrigger><TabsTrigger value="join">초대 코드로 참여</TabsTrigger></TabsList>
        </Tabs>}
        {join
          ?<div className="grid gap-2"><Label htmlFor="team-code">초대 코드</Label><Input id="team-code" name="inviteCode" required maxLength={8} minLength={8} placeholder="8자리 초대 코드" autoComplete="off" autoCapitalize="characters" className="h-11 font-mono text-lg tracking-[0.25em] uppercase placeholder:text-sm placeholder:tracking-normal placeholder:normal-case md:text-lg"/><p className="text-muted-foreground text-xs">팀장에게 받은 코드를 그대로 입력하세요.</p></div>
          :<>
            <div className="grid gap-2"><Label htmlFor="team-name">팀 이름</Label><Input id="team-name" name="name" required maxLength={50} defaultValue={existing?.name} placeholder="예: HCI 프로젝트팀"/></div>
            <div className="grid gap-2"><Label htmlFor="team-description">팀 소개</Label><Textarea id="team-description" name="description" maxLength={500} defaultValue={existing?.description} placeholder="어떤 프로젝트인지 적어주세요" rows={3}/></div>
          </>}
      </div>
      <ModalFooter>
        <Button type="button" variant="ghost" onClick={()=>close()}>취소</Button>
        <Submit busy={busy}>{existing?'저장하기':join?'팀 참여하기':'팀 만들기'}</Submit>
      </ModalFooter>
    </form>;
}
