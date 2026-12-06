// App sidebar. Each part has one job, the way Vercel splits it:
// - top: who I am (Moa + my name), opening account settings and logout,
// - the screen's one main action, "기여 기록 남기기" (filled green),
// - menu: which screen I'm on.
// Which team I'm looking at lives in the breadcrumb above the title (TeamSwitcher), not here.
// - bottom: the button that folds it to an icon rail and back.
// On phones the bottom "메뉴" sheet stands in for it.
import React from 'react';
import { ChevronsUpDown, LogOut, NotebookPen, PanelLeftClose, PanelLeftOpen, UserRoundCog } from 'lucide-react';
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, SidebarSeparator, useSidebar,
} from '@/components/ui/sidebar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { BrandMark } from './common.jsx';

function AccountMenu({ user, onOpenSettings, onLogout }) {
  const { isMobile, state } = useSidebar();
  // Opens downward from the expanded sidebar; to the side only on the icon rail.
  const rail = !isMobile && state === 'collapsed';
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent" aria-label={`계정 메뉴, ${user?.name || ''}`}>
              {/* Outlined, so the one filled green in the sidebar is "기여 기록 남기기". */}
              <div className="border bg-background text-primary flex aspect-square size-8 items-center justify-center rounded-lg">
                <BrandMark size={18} />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">모아</span>
                <span className="text-muted-foreground truncate text-xs">{user?.name || '불러오는 중'}</span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg" align="start"
            side={rail ? 'right' : 'bottom'} sideOffset={4}>
            <DropdownMenuLabel className="font-normal">
              <div className="flex items-center gap-2">
                <Avatar className="size-8">
                  {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" className="object-cover" />}
                  <AvatarFallback>{(user?.name || '?').slice(0, 1)}</AvatarFallback>
                </Avatar>
                <div className="grid text-sm leading-tight">
                  <span className="truncate font-medium">{user?.name}</span>
                  <span className="text-muted-foreground truncate text-xs">{user?.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer" onClick={onOpenSettings}><UserRoundCog /> 계정 설정</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer" variant="destructive" onClick={onLogout}><LogOut /> 로그아웃</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Folds the sidebar to its icon rail and back; on the rail only the icon shows. */
function SidebarToggle() {
  const { state, toggleSidebar } = useSidebar();
  const open = state === 'expanded';
  const label = open ? '사이드바 접기' : '사이드바 펼치기';
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton tooltip={label} aria-label={label} aria-expanded={open} onClick={toggleSidebar} className="text-muted-foreground">
          {open ? <PanelLeftClose /> : <PanelLeftOpen />} <span>{label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({ menu, view, onNavigate, reviewCount, user, onLogout, onNewRecord }) {
  const { isMobile, setOpenMobile, setOpen } = useSidebar();
  // Below lg the opened sidebar floats over the page, so picking a screen closes it.
  const close = () => { if (isMobile) setOpenMobile(false); else if (window.innerWidth < 1024) setOpen(false); };
  const go = v => { onNavigate(v); close(); };
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <AccountMenu user={user} onOpenSettings={() => go('account')} onLogout={onLogout} />
      </SidebarHeader>
      {/* Sets who I am apart from what I do: the add button and the menu. */}
      <SidebarSeparator />
      <SidebarContent>
        {/* Round on the icon rail, like the add button on phones, so it doesn't read
            as a second Moa mark right under the square logo. */}
        {onNewRecord && (
          <SidebarGroup className="pb-0">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="기여 기록 남기기" onClick={() => { close(); onNewRecord(); }}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground justify-center font-medium shadow-xs group-data-[collapsible=icon]:justify-start group-data-[collapsible=icon]:rounded-full">
                  <NotebookPen strokeWidth={1.75} /> <span>기여 기록 남기기</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
        <SidebarGroup>
          <SidebarGroupLabel>메뉴</SidebarGroupLabel>
          <SidebarMenu>
            {menu.map(([v, Icon, label]) => (
              <SidebarMenuItem key={v}>
                <SidebarMenuButton isActive={view === v} tooltip={label} onClick={() => go(v)}>
                  <Icon /> <span>{label}</span>
                </SidebarMenuButton>
                {/* Like an unread count: only what still needs someone's attention. */}
                {v === 'records' && reviewCount > 0 && (
                  <SidebarMenuBadge aria-label={`확인 필요 ${reviewCount}개`} title={`확인 필요 ${reviewCount}개`}>{reviewCount}</SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarToggle />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
