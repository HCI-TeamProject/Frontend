// Create or edit a contribution record. Three short steps on one sheet: what was
// done, who did it, and (optionally) the evidence. Save stays pinned at the
// bottom with any error beside it.
import React, { useState } from 'react';
import { Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { TYPES, SIZES, today } from '../lib/constants.js';
import { Avatar, Icon, Modal, ModalFooter, Submit, useModalClose } from '../components/common.jsx';

function Section({title,hint,action,children}){
  return <section className="grid gap-3">
    <div className="flex items-end justify-between gap-3">
      <div className="grid gap-0.5"><h3 className="text-sm font-semibold">{title}</h3>{hint&&<p className="text-muted-foreground text-xs">{hint}</p>}</div>
      {action}
    </div>
    {children}
  </section>;
}
const Required=()=><span className="text-destructive" aria-hidden="true">*</span>;

export function RecordEditor(props){
  const {current,onClose}=props;
  return <Modal title={current?'기여 기록 수정':'새 기여 기록'} onClose={onClose} wide><RecordForm {...props}/></Modal>;
}

function RecordForm({team,current,user,onSave,busy}){
  const close=useModalClose();
  const initial=current?.participants||[{userId:user.id,role:'',share:''}];
  const [selected,setSelected]=useState(initial.map(p=>p.userId)),[roles,setRoles]=useState(Object.fromEntries(initial.map(p=>[p.userId,p.role||'']))),[shares,setShares]=useState(Object.fromEntries(initial.map(p=>[p.userId,p.share??'']))),[manual,setManual]=useState(!!current),[files,setFiles]=useState([]),[error,setError]=useState('');
  const [type,setType]=useState(current?.type||'RESEARCH'),[size,setSize]=useState(current?.size||'M');
  const total=selected.reduce((n,id)=>n+Number(shares[id]||0),0);
  function submit(e){e.preventDefault();setError('');const data=Object.fromEntries(new FormData(e.currentTarget));if(!selected.length){setError('참여자를 한 명 이상 선택해주세요.');return}if(manual&&(selected.some(id=>!Number(shares[id]))||total!==100)){setError('선택한 참여자의 지분을 모두 입력하고 합계를 100%로 맞춰주세요.');return}if(files.some(f=>f.size>10*1024*1024||!f.size)){setError('파일은 비어 있지 않은 10MB 이하 파일만 첨부할 수 있어요.');return}const evidences=data.link? [{type:'LINK',name:data.linkName||'참고 링크',url:data.link}]:[];Promise.resolve(onSave({title:data.title,type,description:data.description,workDate:data.workDate,size,participants:selected.map(id=>({userId:id,role:roles[id]||'',share:manual?Number(shares[id]):null})),evidences},files)).then(saved=>{if(saved)close()})}
  return <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
      <div className="grid gap-7 px-5 py-5 sm:px-6">
        <Section title="무엇을 했나요">
          <div className="grid gap-2"><Label htmlFor="record-title">기록 제목 <Required/></Label><Input id="record-title" name="title" required maxLength={100} defaultValue={current?.title} placeholder="예: 사용자 인터뷰 질문지를 함께 정리했어요"/></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="record-type">기여 유형</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="record-type" className="w-full"><SelectValue><Icon type={type} size={16}/>{TYPES[type]?.[0]}</SelectValue></SelectTrigger>
                <SelectContent>{Object.entries(TYPES).map(([k,v])=><SelectItem key={k} value={k}><Icon type={k} size={16}/>{v[0]}<span className="text-muted-foreground text-xs">{v[2]==='PROCESS'?'과정':'결과'}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label htmlFor="record-date">작업한 날짜</Label><Input id="record-date" name="workDate" type="date" required max={today()} defaultValue={current?.workDate||today()}/></div>
          </div>
          <div className="grid gap-2"><Label htmlFor="record-description">어떤 일을 했나요?</Label><Textarea id="record-description" name="description" maxLength={2000} defaultValue={current?.description} rows={4} placeholder="무엇을 했는지, 어떤 점에 기여했는지 구체적으로 적어주세요."/></div>
          <div className="grid gap-2">
            <Label id="record-size-label">작업 규모</Label>
            <ToggleGroup type="single" variant="outline" value={size} onValueChange={v=>v&&setSize(v)} aria-labelledby="record-size-label" className="w-full sm:w-fit">
              {Object.entries(SIZES).map(([k,v])=><ToggleGroupItem key={k} value={k} className="flex-1 sm:flex-none sm:px-4">{v.split(' · ')[0]}</ToggleGroupItem>)}
            </ToggleGroup>
            <p className="text-muted-foreground text-xs">팀에서 합의한 작업량을 기준으로 선택하세요.</p>
          </div>
        </Section>

        <Section title={<>함께한 사람과 역할 <Required/></>} hint="함께한 사람을 선택하세요. 지분을 입력하지 않으면 균등하게 나눠요."
          action={<label className="text-muted-foreground flex shrink-0 items-center gap-2 text-sm"><Checkbox checked={manual} onCheckedChange={v=>setManual(v===true)}/>지분 직접 입력</label>}>
          <ul className="divide-y overflow-hidden rounded-lg border">
            {team.members.map(m=>{const on=selected.includes(m.userId);return <li key={m.userId} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5',on?'bg-background':'bg-muted/40')}>
              <label className="flex min-w-28 items-center gap-2 text-sm">
                <Checkbox checked={on} onCheckedChange={v=>setSelected(s=>v===true?[...s,m.userId]:s.filter(id=>id!==m.userId))}/>
                <Avatar name={m.name} small/><span className={on?'font-medium':'text-muted-foreground'}>{m.name}</span>
              </label>
              <Input aria-label={`${m.name} 역할`} maxLength={100} placeholder="맡은 역할" className="h-8 min-w-24 flex-1" disabled={!on} value={roles[m.userId]||''} onChange={e=>setRoles({...roles,[m.userId]:e.target.value})}/>
              {manual&&<div className="text-muted-foreground flex items-center gap-1 text-sm"><Input type="number" aria-label={`${m.name} 지분`} min={1} max={100} className="h-8 w-16 text-right tabular-nums" disabled={!on} value={shares[m.userId]??''} onChange={e=>setShares({...shares,[m.userId]:e.target.value})}/>%</div>}
            </li>})}
          </ul>
          {manual&&<p className="text-muted-foreground text-right text-sm">지분 합계 <strong className={cn('font-semibold tabular-nums',total===100?'text-foreground':'text-attention')}>{total} / 100%</strong></p>}
        </Section>

        <Section title={<>근거 자료 {current&&'추가 '}<span className="text-muted-foreground font-normal">· 선택 사항</span></>} hint={current?`기존 근거 ${current.evidences.length}개는 유지돼요. 삭제는 기록 상세에서 할 수 있어요.`:'회의록, 결과물 링크나 파일을 붙이면 기록을 믿기 쉬워져요.'}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="record-link-name">링크 이름</Label><Input id="record-link-name" name="linkName" maxLength={100} placeholder="예: 회의록 문서"/></div>
            <div className="grid gap-2"><Label htmlFor="record-link">근거 링크</Label><Input id="record-link" name="link" type="url" pattern="https?://.*" placeholder="https://"/></div>
          </div>
          <label className="text-muted-foreground hover:bg-muted/50 focus-within:border-ring focus-within:ring-ring/50 relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-5 text-center text-sm transition-colors focus-within:ring-[3px]">
            <Paperclip className="size-5" aria-hidden="true"/>
            <strong className="text-foreground font-medium">{files.length?`${files.length}개 파일 선택됨`:'파일을 선택해 첨부하세요'}</strong>
            <span className="text-xs">파일당 최대 10MB · 문서, 이미지 등</span>
            <input type="file" multiple className="absolute inset-0 cursor-pointer opacity-0" onChange={e=>setFiles([...e.target.files])}/>
          </label>
          {files.length>0&&<ul className="flex flex-wrap gap-1.5">{files.map((f,i)=><li key={f.name+i} className="bg-muted flex items-center gap-1 rounded-md py-0.5 pr-0.5 pl-2 text-xs"><span className="max-w-48 truncate">{f.name}</span><button type="button" className="hover:bg-background inline-flex size-5 items-center justify-center rounded" aria-label={`${f.name} 첨부 취소`} onClick={()=>setFiles(files.filter((_,j)=>j!==i))}><X className="size-3"/></button></li>)}</ul>}
        </Section>
      </div>
      <ModalFooter>
        {error&&<p className="text-destructive mr-auto basis-full text-sm sm:basis-auto sm:max-w-[55%]" role="alert">{error}</p>}
        <Button type="button" variant="ghost" onClick={()=>close()}>취소</Button>
        <Submit busy={busy}>{current?'수정 내용 저장':'기여 기록 남기기'}</Submit>
      </ModalFooter>
    </form>;
}
