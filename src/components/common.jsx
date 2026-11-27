// Small pieces shared across screens: brand, avatar, status, modal, confirm, record row.
// Colour follows the rule in index.css: green only for the main action, the
// current selection and what is mine; people and record types stay neutral.
import React, { createContext, useCallback, useContext, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, X, Paperclip, Check, MessageCircle, Loader2, FileText, ChevronRight } from 'lucide-react';
import { Avatar as UiAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { cn } from '@/lib/utils';
import { TYPES, STATES, dateLabel } from '../lib/constants.js';

export const Icon = ({type,size=18,className}) => { const I=TYPES[type]?.[1]||FileText;return <I size={size} className={className} strokeWidth={1.75} aria-hidden="true"/>; };
// The M-shaped mark on its own, drawn in the current text color.
export function BrandMark({size=22}){return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M7 28V14l13 10 13-10v14M7 14l13-8 13 8"/></svg>}
export function Brand(){return <div className="text-primary flex items-center gap-2"><BrandMark size={32}/><strong className="text-2xl leading-none font-extrabold tracking-tight">모아<span className="ml-2 text-xs font-medium tracking-wider">moa</span></strong></div>}

// A person as their initial (or photo). `index` is accepted for older callers
// and ignored: people are not colour-coded.
export function Avatar({name,src,small=false,className}){
  return <UiAvatar className={cn(small?'size-6':'size-8',className)}>
    {src&&<AvatarImage src={src} alt="" className="object-cover"/>}
    <AvatarFallback className={small?'text-[11px]':'text-xs'}>{(name||'?').slice(0,1)}</AvatarFallback>
  </UiAvatar>;
}

// Recorded is the quiet default, so only the two states worth noticing stand out.
const STATUS_STYLE={RECORDED:'text-muted-foreground',NEEDS_REVIEW:'border-attention-border bg-attention-soft text-attention',RESOLVED:'text-foreground'};
export function Status({status,className}){return <Badge variant="outline" className={cn(STATUS_STYLE[status],className)}>{status==='RESOLVED'&&<Check/>}{STATES[status]}</Badge>}

export function Empty({title='아직 기록이 없어요',text='첫 기록을 남겨보세요.',action}){
  return <div className="flex flex-col items-center px-6 py-14 text-center">
    <div className="bg-muted text-muted-foreground mb-4 flex size-12 items-center justify-center rounded-xl"><BookOpen className="size-6" strokeWidth={1.75}/></div>
    <h3 className="text-base font-medium">{title}</h3>
    <p className="text-muted-foreground mt-1.5 max-w-sm text-sm leading-relaxed">{text}</p>
    {action&&<div className="mt-5">{action}</div>}
  </div>;
}

export function Loading({children}){return <div className="text-muted-foreground flex min-h-80 items-center justify-center gap-2 text-sm"><Loader2 className="size-4 animate-spin"/>{children}</div>}

// A dialog for a form. On phones it is a bottom sheet (Drawer: handle, drag down
// to close); on wider screens a centred Radix Dialog. Radix handles the focus
// trap, Escape, outside clicks, scroll lock and hiding the page from screen readers.
// The parent mounts it to open it; every way of closing plays the exit motion
// and then calls onClose. The header stays put while the body scrolls; a form
// inside can pin its actions with <ModalFooter>.
const PHONE='(max-width: 639px)';
const media=q=>typeof window.matchMedia==='function'&&window.matchMedia(q).matches;
const subscribePhone=cb=>{if(typeof window.matchMedia!=='function')return()=>{};const m=window.matchMedia(PHONE);m.addEventListener('change',cb);return()=>m.removeEventListener('change',cb)};
const usePhone=()=>useSyncExternalStore(subscribePhone,()=>media(PHONE),()=>false);
// No motion to wait for: reduced motion, or an environment without media queries.
const noMotion=()=>typeof window.matchMedia!=='function'||media('(prefers-reduced-motion: reduce)');
// Open on mount; close() plays the exit motion for `ms`, then reports once.
function useClosing(onClosed,ms){
  const [open,setOpen]=useState(true),done=useRef(false),latest=useRef(onClosed);
  latest.current=onClosed;
  const close=useCallback((...args)=>{
    if(done.current)return;done.current=true;setOpen(false);
    if(noMotion())latest.current(...args);else setTimeout(()=>latest.current(...args),ms);
  },[ms]);
  return [open,close];
}

const ModalClose=createContext(null);
// Inside a Modal: close it with the exit motion (use this for 취소 and after saving).
export const useModalClose=()=>useContext(ModalClose)||(()=>{});
export function Modal({title,subtitle,onClose,children,wide=false}){
  const phone=usePhone();
  const [open,close]=useClosing(onClose,phone?450:160);
  const change=o=>{if(!o)close()};
  const described=subtitle?{}:{'aria-describedby':undefined};
  const body=<ModalClose.Provider value={close}><div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">{children}</div></ModalClose.Provider>;
  if(phone)return <Drawer open={open} onOpenChange={change}>
    <DrawerContent {...described}>
      <DrawerHeader className="relative border-b px-5 pt-3 pb-4 pr-12">
        <DrawerTitle className="text-lg leading-tight tracking-tight">{title}</DrawerTitle>
        {subtitle&&<DrawerDescription>{subtitle}</DrawerDescription>}
        <DrawerClose asChild><Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground absolute top-2 right-3" aria-label="닫기"><X/></Button></DrawerClose>
      </DrawerHeader>
      {body}
    </DrawerContent>
  </Drawer>;
  return <Dialog open={open} onOpenChange={change}>
    <DialogContent {...described} className={cn('flex max-h-[calc(100dvh-3rem)] flex-col gap-0 overflow-hidden rounded-xl p-0',wide?'sm:max-w-2xl':'sm:max-w-md')}>
      <DialogHeader className="shrink-0 gap-1 border-b px-6 py-4 pr-12 text-left">
        <DialogTitle className="leading-tight tracking-tight">{title}</DialogTitle>
        {subtitle&&<DialogDescription>{subtitle}</DialogDescription>}
      </DialogHeader>
      {body}
    </DialogContent>
  </Dialog>;
}
// Actions pinned to the bottom of a Modal, so saving never needs a scroll.
export function ModalFooter({children}){return <div className="bg-background sticky bottom-0 mt-auto flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6">{children}</div>}

export function Submit({busy,children='저장하기'}){return <Button type="submit" disabled={busy}>{busy&&<Loader2 className="animate-spin"/>}{busy?'처리 중…':children}</Button>}

// "Are you sure?" as a Radix AlertDialog: focus starts on cancel, and Escape
// answers no. A destructive action names itself on the button and is drawn in
// red, so green never confirms a deletion.
export function ConfirmDialog({message,label='확인',danger=false,onAnswer}){
  const [open,answer]=useClosing(onAnswer,150);
  return <AlertDialog open={open} onOpenChange={o=>{if(!o)answer(false)}}>
    <AlertDialogContent className="sm:max-w-sm">
      <AlertDialogHeader>
        <AlertDialogTitle>한 번 더 확인해주세요</AlertDialogTitle>
        <AlertDialogDescription className="leading-relaxed">{message}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel onClick={()=>answer(false)}>취소</AlertDialogCancel>
        <AlertDialogAction className={danger?buttonVariants({variant:'destructive'}):undefined} onClick={()=>answer(true)}>{label||'확인'}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function Metric({icon:I,label,value,unit,detail,onClick}){
  const Tag=onClick?'button':'div';
  return <Tag className="bg-card rounded-xl border p-4 text-left shadow-xs" onClick={onClick}>
    <div className="text-muted-foreground flex items-center justify-between gap-2 text-sm"><span>{label}</span><I className="size-4"/></div>
    <strong className="mt-2 block text-2xl font-semibold tabular-nums">{value}<small className="text-muted-foreground ml-1 text-xs font-normal">{unit}</small></strong>
    <p className="text-muted-foreground mt-1 text-xs">{detail}</p>
  </Tag>;
}

// One record in a list: what it is, who and when, and whether it needs attention.
export function RecordRow({record:r,onClick,expanded}){
  const roles=r.participants.filter(p=>p.role);
  return <button type="button" onClick={onClick} className="group hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-ring/50 flex w-full items-start gap-3 px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset sm:px-5">
    <span className="bg-muted text-muted-foreground mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg"><Icon type={r.type}/></span>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <strong className="text-sm font-medium break-words">{r.title}</strong>
        {r.status!=='RECORDED'&&<Status status={r.status}/>}
      </div>
      <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
        <span>{TYPES[r.type]?.[0]}</span><span aria-hidden="true">·</span>
        <span>{r.participants.map(p=>p.name).join(', ')}</span><span aria-hidden="true">·</span>
        <span>{dateLabel(r.workDate)}</span>
      </div>
      {expanded&&roles.length>0&&<div className="mt-2 flex flex-wrap gap-1.5">{roles.map(p=><span key={p.userId} className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-xs">{p.name} · {p.role}</span>)}</div>}
    </div>
    <div className="text-muted-foreground flex shrink-0 items-center gap-2.5 self-center text-xs tabular-nums">
      {r.evidenceCount>0&&<span className="inline-flex items-center gap-1" title={`근거 자료 ${r.evidenceCount}개`}><Paperclip className="size-3.5"/>{r.evidenceCount}</span>}
      {r.openCommentCount>0&&<span className="text-attention inline-flex items-center gap-1" title={`남은 의견 ${r.openCommentCount}개`}><MessageCircle className="size-3.5"/>{r.openCommentCount}</span>}
      <ChevronRight aria-hidden="true" className="size-4 opacity-60 transition-transform group-hover:translate-x-0.5"/>
    </div>
  </button>;
}
