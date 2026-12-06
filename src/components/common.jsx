// Small pieces shared across screens: brand, avatar, status, modal, confirm, record row.
// Colour follows the rule in index.css: green only for the main action, the
// current selection and what is mine; people and record types stay neutral.
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, X, Paperclip, Check, MessageCircle, Loader2, FileText, ChevronRight, ChevronDown } from 'lucide-react';
import { Avatar as UiAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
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
// Badges come in two kinds: a state (filled: amber when it waits for someone, grey
// otherwise) and a category such as a record or comment type (outlined).
const STATUS_STYLE={RECORDED:'text-muted-foreground',NEEDS_REVIEW:'bg-attention-soft text-attention',RESOLVED:''};
export function Status({status,className}){return <Badge variant="secondary" className={cn(STATUS_STYLE[status],className)}>{status==='RESOLVED'&&<Check/>}{STATES[status]}</Badge>}

export function Empty({title='아직 기록이 없어요',text='첫 기록을 남겨보세요.',action}){
  return <div className="flex flex-col items-center px-6 py-14 text-center">
    <div className="bg-muted text-muted-foreground mb-4 flex size-12 items-center justify-center rounded-xl"><BookOpen className="size-6" strokeWidth={1.75}/></div>
    <h3 className="text-base font-medium">{title}</h3>
    <p className="text-muted-foreground mt-1.5 max-w-sm text-sm leading-relaxed">{text}</p>
    {action&&<div className="mt-5">{action}</div>}
  </div>;
}

export function Loading({children}){return <div className="text-muted-foreground flex min-h-80 items-center justify-center gap-2 text-sm"><Loader2 className="size-4 animate-spin"/>{children}</div>}

// While a page loads: grey blocks in the shape of what is coming, so the layout
// does not jump when the content arrives. `label` is what a screen reader hears.
const SkeletonCard=({className,children})=><div className={cn('bg-card grid gap-3 rounded-xl border p-6 shadow-xs',className)}>{children}</div>;
const SkeletonRows=({count})=>Array.from({length:count},(_,i)=><div key={i} className="flex items-center gap-3"><Skeleton className="size-8 shrink-0 rounded-full"/><Skeleton className="h-4 flex-1"/><Skeleton className="h-4 w-12"/></div>);
export function PageSkeleton({variant='dashboard',label='기록을 불러오고 있어요…'}){
  return <div role="status" aria-label={label} className="animate-in fade-in-0 flex flex-col gap-6 duration-300">
    {variant==='record'?<>
      <div className="grid gap-3"><div className="flex gap-2"><Skeleton className="h-5 w-16 rounded-full"/><Skeleton className="h-5 w-16 rounded-full"/><Skeleton className="h-5 w-28"/></div><Skeleton className="h-8 w-2/3 max-w-md"/></div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-6"><SkeletonCard><Skeleton className="h-5 w-24"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-4/5"/></SkeletonCard><SkeletonCard><Skeleton className="h-5 w-24"/><Skeleton className="h-10 w-full"/></SkeletonCard></div>
        <SkeletonCard><Skeleton className="h-5 w-28"/><SkeletonRows count={2}/></SkeletonCard>
      </div>
    </>:<>
      <div className="bg-card grid divide-y overflow-hidden rounded-xl border shadow-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">{[0,1,2].map(i=><div key={i} className="flex items-center gap-3 px-4 py-3"><div className="grid flex-1 gap-1.5"><Skeleton className="h-4 w-20"/><Skeleton className="h-3 w-24"/></div><Skeleton className="h-7 w-8"/></div>)}</div>
      <div className="grid gap-6 lg:grid-cols-2"><SkeletonCard><Skeleton className="h-5 w-24"/><Skeleton className="h-32 w-full"/></SkeletonCard><SkeletonCard><Skeleton className="h-5 w-24"/><SkeletonRows count={4}/></SkeletonCard></div>
      <SkeletonCard className="p-4"><SkeletonRows count={5}/></SkeletonCard>
    </>}
  </div>;
}

// Something that opens in place (an inline form) grows downward instead of popping in.
// Used as {cond && <Reveal>…</Reveal>} it animates the opening only. Kept mounted
// with <Reveal open={cond}> it also folds shut, and what is inside cannot be
// reached while it is closed. Put spacing inside it (padding or margin on the
// content), not as a gap around it, so the spacing folds too.
export function Reveal({open=true,appear=true,children,className}){
  // appear={false}: if it is open when first drawn, it is simply there, without the opening motion.
  const [shown,setShown]=useState(open&&!appear),[settled,setSettled]=useState(open&&!appear);
  useEffect(()=>{
    if(!open){setShown(false);setSettled(false);return}
    const id=requestAnimationFrame(()=>setShown(true));
    return()=>cancelAnimationFrame(id);
  },[open]);
  return <div inert={!open} aria-hidden={!open||undefined} className={cn('grid transition-[grid-template-rows,opacity] duration-[320ms] ease-[cubic-bezier(0.4,0,0.2,1)]',shown?'grid-rows-[1fr] opacity-100':'grid-rows-[0fr] opacity-0',className)} onTransitionEnd={e=>{if(e.target===e.currentTarget&&open)setSettled(true)}}>
    {/* Clipped while moving or closed; not once open, so focus rings are not cut off. */}
    <div className={cn('min-h-0',!settled&&'overflow-hidden')}>{children}</div>
  </div>;
}

// A list with the rows that were just removed from it kept in place for `ms`, marked
// `leaving`, so they can fold shut (<Collapsing leaving>) instead of vanishing.
// Returns [{item, leaving}]. Nothing lingers when `scope` changes.
export function useLingering(items,idOf,scope,ms=340){
  const last=useRef(items),lastScope=useRef(scope);
  const [gone,setGone]=useState([]);
  const signature=items.map(idOf).join(',');
  // Layout effect: the removed rows are put back before the browser paints, so
  // they never blink out and in.
  useLayoutEffect(()=>{
    const before=lastScope.current===scope?last.current:[];
    last.current=items;lastScope.current=scope;
    const ids=new Set(items.map(idOf));
    const removed=before.map((item,index)=>({item,index})).filter(x=>!ids.has(idOf(x.item)));
    if(!removed.length){setGone(g=>g.length?[]:g);return}
    setGone(removed);
    const timer=setTimeout(()=>setGone([]),ms);
    return()=>clearTimeout(timer);
  },[signature,scope]);
  const rows=items.map(item=>({item,leaving:false}));
  for(const x of gone)if(!items.some(i=>idOf(i)===idOf(x.item)))rows.splice(Math.min(x.index,rows.length),0,{item:x.item,leaving:true});
  return rows;
}

// A list row that can open and fold shut. It is always a one-row grid with the row's
// own classes on the innermost element, so its padding and margin open and fold with
// it; `entering` grows the track (row-in), `leaving` shrinks it (row-out). The
// structure is the same in every state on purpose: if it changed when the entering
// animation ended, React would rebuild the row and drop focus and anything typed in it.
// An entering row is tinted for a moment unless `tint` is false; a leaving row
// cannot be clicked or focused.
// Give rows the same classes wherever they sit in the list (no first:/last:
// spacing): a row that changes size the moment it starts moving looks like a stutter.
export function Collapsing({as:Tag='div',entering=false,leaving=false,tint=true,className,style,children,...props}){
  const moving=entering||leaving;
  return <Tag {...props} style={style} inert={leaving||undefined} aria-hidden={leaving||undefined}
    className={cn('grid',leaving?'animate-row-out pointer-events-none':entering&&'animate-row-in')}>
    {/* Clipped only while moving, so focus rings and popovers are not cut off afterwards. */}
    <div className={cn('min-h-0 min-w-0',moving&&'overflow-hidden')}><div className={cn(className,entering&&tint&&'animate-tint-out')}>{children}</div></div>
  </Tag>;
}

// A question that opens its answer below it. The answer stays in the page and its
// row grows or shrinks, so opening and closing are both animated.
export function Disclosure({title,children,className}){
  const [open,setOpen]=useState(false);
  const id=React.useId();
  return <div className={className}>
    <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(o=>!o)}
      className="text-foreground focus-visible:ring-ring/50 flex w-full items-center justify-between gap-2 rounded-sm text-left text-sm outline-none focus-visible:ring-2">
      {title}<ChevronDown aria-hidden="true" className={cn('text-muted-foreground size-4 shrink-0 transition-transform duration-200',open&&'rotate-180')}/>
    </button>
    <div id={id} inert={!open} className={cn('grid transition-[grid-template-rows,opacity] duration-200 ease-out',open?'grid-rows-[1fr] opacity-100':'grid-rows-[0fr] opacity-0')}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  </div>;
}

// Which ids were added to a list since the last render, kept for the length of the
// row-in and tint-out animations (<Collapsing entering>). Nothing is "new" on the first render or when `scope` (which
// record, which team) changes.
export function useFresh(ids,scope){
  const known=useRef(null),lastScope=useRef(scope);
  const [fresh,setFresh]=useState(()=>new Set());
  const signature=ids.join(',');
  // Layout effect, like useLingering: the row must be "entering" on its very first
  // paint. Marked a frame later, it shows at full size, snaps shut and opens again.
  useLayoutEffect(()=>{
    const before=lastScope.current===scope?known.current:null;
    known.current=new Set(ids);lastScope.current=scope;
    if(!before)return;
    const added=ids.filter(id=>!before.has(id));
    if(!added.length)return;
    setFresh(new Set(added));
    const timer=setTimeout(()=>setFresh(new Set()),1700);
    return()=>clearTimeout(timer);
  },[signature,scope]);
  return fresh;
}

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
      {/* Role chips wrap one per line on phones and make each row very tall; there
          the names in the line above are enough, and roles show on the record page. */}
      {expanded&&roles.length>0&&<div className="mt-2 hidden flex-wrap gap-1.5 sm:flex">{roles.map(p=><span key={p.userId} className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-xs">{p.name} · {p.role}</span>)}</div>}
    </div>
    <div className="text-muted-foreground flex shrink-0 items-center gap-2.5 self-center text-xs tabular-nums">
      {r.evidenceCount>0&&<span className="inline-flex items-center gap-1" title={`근거 자료 ${r.evidenceCount}개`}><Paperclip className="size-3.5"/>{r.evidenceCount}</span>}
      {r.openCommentCount>0&&<span className="text-attention inline-flex items-center gap-1" title={`남은 의견 ${r.openCommentCount}개`}><MessageCircle className="size-3.5"/>{r.openCommentCount}</span>}
      <ChevronRight aria-hidden="true" className="size-4 opacity-60 transition-transform group-hover:translate-x-0.5"/>
    </div>
  </button>;
}
