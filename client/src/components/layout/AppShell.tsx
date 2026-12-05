import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/Tooltip';
import { CommandPalette } from './CommandPalette';

interface NavEntry {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavEntry[] = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/schedule', label: 'Schedule Canvas', icon: CalendarRange },
  { to: '/attendance', label: 'Attendance', icon: ClipboardCheck },
  { to: '/teachers', label: 'Teachers', icon: Users },
  { to: '/academics', label: 'Classes & Subjects', icon: BookOpen },
  { to: '/students', label: 'Students', icon: GraduationCap },
  { to: '/profile', label: 'My Profile', icon: UserCircle2 },
  { to: '/settings', label: 'School Settings', icon: Settings },
];

const TEACHER_NAV: NavEntry[] = [
  { to: '/my-schedule', label: 'My Schedule', icon: CalendarRange },
  { to: '/attendance', label: 'Class Attendance', icon: ClipboardCheck },
  { to: '/profile', label: 'My Profile', icon: UserCircle2 },
];

const STUDENT_NAV: NavEntry[] = [
  { to: '/student-dashboard', label: 'Dashboard & Routine', icon: LayoutDashboard },
  { to: '/student-schedule', label: 'Weekly Grid', icon: CalendarRange },
  { to: '/student-attendance', label: 'Attendance History', icon: ClipboardCheck },
  { to: '/profile', label: 'My Profile', icon: UserCircle2 },
];

const SIDEBAR_COLLAPSED_KEY = 'school_studio_sidebar_collapsed';
const SIDEBAR_WIDTH_KEY = 'school_studio_sidebar_width';
const DEFAULT_SIDEBAR_WIDTH = 236;
const MIN_SIDEBAR_WIDTH = 188;
const MAX_SIDEBAR_WIDTH = 340;

export const AppShell: React.FC = () => {
  const { user, schools, activeSchool, setActiveSchoolId, logout } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
      return saved;
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });
  const [resizing, setResizing] = useState(false);
  const draggingRef = useRef(false);

  const navigate = useNavigate();
  const location = useLocation();

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  }, []);

  // Keyboard shortcut: Ctrl+B / Cmd+B toggles sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleCollapsed]);

  // Smooth horizontal drag-resize handler
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    setResizing(true);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const onMouseMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      if (ev.clientX < 120) {
        setCollapsed(true);
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'true');
        return;
      }
      setCollapsed(false);
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'false');
      const clamped = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, Math.round(ev.clientX)));
      setSidebarWidth(clamped);
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
    };

    const onMouseUp = () => {
      draggingRef.current = false;
      setResizing(false);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const isStudent = user.role === 'student';
  const navItems = isAdmin ? ADMIN_NAV : isStudent ? STUDENT_NAV : TEACHER_NAV;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (isCollapsedRail: boolean, onNavigate?: () => void) => (
    <nav
      className={cn('flex flex-col gap-0.5 py-3', isCollapsedRail ? 'px-2 items-center' : 'px-3')}
      aria-label="Primary navigation"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const link = (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center rounded-lg text-sm font-medium transition-colors duration-150',
                isCollapsedRail ? 'h-9 w-9 justify-center' : 'gap-2.5 px-3 py-2 w-full',
                isActive
                  ? 'bg-cobalt-soft text-cobalt'
                  : 'text-ink-secondary hover:bg-subtle hover:text-ink'
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
            {!isCollapsedRail && <span className="truncate">{item.label}</span>}
          </NavLink>
        );

        if (!isCollapsedRail) return link;

        return (
          <Tooltip key={item.to} delayDuration={150}>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const subtitleLabel = isStudent
    ? user.assignedClass
      ? `${user.assignedClass.name}-${user.assignedClass.section} · Roll #${user.rollNumber}`
      : user.employeeCode
    : user.assignedClass
    ? `Class Teacher: ${user.assignedClass.name}-${user.assignedClass.section}`
    : user.employeeCode;

  return (
    <TooltipProvider>
      <div className="flex min-h-screen bg-ground text-ink">
        {/* Collapsible & Resizable Desktop Left Rail */}
        <aside
          style={{ width: collapsed ? 64 : sidebarWidth }}
          className={cn(
            'no-print relative hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:flex-col border-r border-line bg-surface',
            !resizing && 'transition-[width] duration-200 ease-out'
          )}
        >
          {/* Sidebar Brand & Collapse Button */}
          <div
            className={cn(
              'flex h-14 shrink-0 items-center border-b border-line',
              collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3.5'
            )}
          >
            <div className={cn('flex items-center gap-2.5 min-w-0', collapsed && 'justify-center')}>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cobalt text-white font-display text-sm font-bold">
                S
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-ink truncate leading-tight">
                    School Studio
                  </p>
                  <p className="text-[11px] text-ink-muted truncate">
                    {activeSchool?.academicSession || user.school?.academicSession || 'Academic OS'}
                  </p>
                </div>
              )}
            </div>

            {!collapsed && (
              <Tooltip delayDuration={200}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Collapse sidebar"
                    className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Collapse sidebar (Ctrl+B)</TooltipContent>
              </Tooltip>
            )}
          </div>

          {collapsed && (
            <div className="flex justify-center border-b border-line py-2">
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Expand sidebar"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink transition-colors"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Expand sidebar (Ctrl+B)</TooltipContent>
              </Tooltip>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">{renderNavLinks(collapsed)}</div>

          {/* User Footer Card */}
          <div className={cn('shrink-0 border-t border-line', collapsed ? 'p-2' : 'p-3')}>
            {collapsed ? (
              <div className="flex flex-col items-center gap-2">
                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <Link
                      to="/profile"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-ground text-xs font-semibold text-ink hover:border-cobalt hover:text-cobalt"
                    >
                      {initials}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    {user.fullName} · My Profile
                  </TooltipContent>
                </Tooltip>
                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleLogout}
                      aria-label="Sign out"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-err-soft hover:text-err"
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Sign out</TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <div className="rounded-lg bg-ground px-3 py-2.5 border border-line">
                <Link to="/profile" className="block group">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink truncate group-hover:text-cobalt transition-colors">
                      {user.fullName}
                    </p>
                    <Badge
                      variant={isAdmin ? 'cobalt' : isStudent ? 'ok' : 'neutral'}
                      className="text-[11px] px-2 py-0 capitalize"
                    >
                      {user.role}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted truncate">{subtitleLabel}</p>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="mt-2 w-full justify-start px-2 text-ink-secondary hover:text-err"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </Button>
              </div>
            )}
          </div>

          {/* Drag-Resize Border Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            title="Drag to resize sidebar (double-click to reset)"
            onMouseDown={startResize}
            onDoubleClick={() => {
              setCollapsed(false);
              setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
              localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'false');
              localStorage.setItem(SIDEBAR_WIDTH_KEY, String(DEFAULT_SIDEBAR_WIDTH));
            }}
            className={cn(
              'absolute top-0 right-0 h-full w-1.5 cursor-col-resize transition-colors hover:bg-cobalt/40',
              resizing && 'bg-cobalt'
            )}
          />
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Operational Command Bar */}
          <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 lg:px-6 backdrop-blur-sm">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile Vaul Drawer Menu */}
              <div className="lg:hidden">
                <Drawer open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                  <DrawerTrigger asChild>
                    <Button variant="secondary" size="iconSm" aria-label="Open menu">
                      <Menu className="h-4 w-4" />
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent
                    title="School Studio"
                    description={activeSchool?.name || user.school?.name || 'Academic Operations'}
                  >
                    <div className="-mx-2">{renderNavLinks(false, () => setMobileNavOpen(false))}</div>
                    <div className="mt-2 border-t border-line pt-3">
                      <div className="flex items-center justify-between mb-2.5">
                        <div>
                          <p className="text-sm font-medium text-ink">{user.fullName}</p>
                          <p className="text-xs text-ink-muted">{user.email || user.employeeCode}</p>
                        </div>
                        <Badge
                          variant={isAdmin ? 'cobalt' : isStudent ? 'ok' : 'neutral'}
                          className="capitalize"
                        >
                          {user.role}
                        </Badge>
                      </div>
                      <Button variant="dangerOutline" size="sm" onClick={handleLogout} className="w-full">
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </Button>
                    </div>
                  </DrawerContent>
                </Drawer>
              </div>

              {/* Desktop Quick Collapse/Expand Trigger in Header */}
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-ground text-ink-secondary hover:border-[#CBD5E1] hover:text-ink transition-colors"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              {/* School Selector (Multi-School Switcher for Admin, Static Name for Teacher/Student) */}
              {isAdmin && schools.length > 0 ? (
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="h-4 w-4 text-ink-muted shrink-0 hidden sm:block" />
                  <Select value={activeSchool?._id || ''} onValueChange={setActiveSchoolId}>
                    <SelectTrigger
                      aria-label="Active school"
                      className="h-8 w-[180px] sm:w-[225px] border-line bg-ground text-xs font-medium"
                    >
                      <SelectValue placeholder="Select school" />
                    </SelectTrigger>
                    <SelectContent>
                      {schools.map((sch) => (
                        <SelectItem key={sch._id} value={sch._id}>
                          {sch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="h-4 w-4 text-ink-muted shrink-0" />
                  <span className="text-sm font-medium text-ink truncate">
                    {activeSchool?.name || user.school?.name || 'School Studio'}
                    {isStudent && user.assignedClass
                      ? ` · ${user.assignedClass.name}-${user.assignedClass.section}`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="flex h-8 items-center gap-2 rounded-lg border border-line bg-ground px-2.5 text-xs text-ink-muted transition-colors hover:border-[#CBD5E1] hover:text-ink"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quick jump</span>
                <kbd className="hidden md:inline rounded border border-line bg-surface px-1 py-0.5 text-[10px] font-medium text-ink-muted">
                  Ctrl K
                </kbd>
              </button>

              <Link
                to="/profile"
                className="hidden sm:flex items-center gap-2 pl-2 border-l border-line text-xs font-medium text-ink-secondary hover:text-cobalt transition-colors"
              >
                <span className="truncate max-w-[140px]">{user.fullName}</span>
              </Link>
            </div>
          </header>

          {/* Active Route Surface */}
          <main key={location.pathname} className="flex-1 px-4 py-5 lg:px-7 lg:py-6 min-w-0">
            <Outlet />
          </main>
        </div>

        <CommandPalette
          open={cmdOpen}
          onOpenChange={setCmdOpen}
          onToggleSidebar={toggleCollapsed}
        />
      </div>
    </TooltipProvider>
  );
};
