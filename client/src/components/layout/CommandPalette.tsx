import React, { useEffect } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  PanelLeft,
  Search,
  Settings,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleSidebar?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onOpenChange,
  onToggleSidebar,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  if (!open || !user) return null;

  const go = (path: string) => {
    navigate(path);
    onOpenChange(false);
  };

  const isAdmin = user.role === 'admin';
  const isStudent = user.role === 'student';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command palette"
      className="fixed inset-0 z-[80] flex items-start justify-center bg-ink/30 px-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-[0_24px_60px_-14px_rgba(15,23,42,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Quick navigation">
          <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
            <Search className="h-4 w-4 text-ink-muted shrink-0" />
            <Command.Input
              autoFocus
              placeholder="Jump to workspace, routine, attendance, profile..."
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted outline-none"
            />
            <kbd className="rounded border border-line bg-subtle px-1.5 py-0.5 text-[11px] text-ink-muted">
              Esc
            </kbd>
          </div>
          <Command.List className="max-h-72 overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-sm text-ink-muted">
              No matching workspace found.
            </Command.Empty>

            <Command.Group heading="Workspaces" className="px-2 py-1 text-xs font-medium text-ink-muted">
              {isAdmin ? (
                <>
                  <Command.Item
                    onSelect={() => go('/overview')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <LayoutDashboard className="h-4 w-4 text-ink-secondary" />
                    Overview & Attendance Compliance
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/schedule')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <CalendarRange className="h-4 w-4 text-cobalt" />
                    Visual Schedule Canvas
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/attendance')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <ClipboardCheck className="h-4 w-4 text-ink-secondary" />
                    Attendance Command Center
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/teachers')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <Users className="h-4 w-4 text-ink-secondary" />
                    Teachers & Access Control
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/academics')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <BookOpen className="h-4 w-4 text-ink-secondary" />
                    Classes & Subjects
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/students')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <GraduationCap className="h-4 w-4 text-ink-secondary" />
                    Students Roster
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/profile')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <UserCircle2 className="h-4 w-4 text-ink-secondary" />
                    My Profile
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/settings')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <Settings className="h-4 w-4 text-ink-secondary" />
                    School Settings
                  </Command.Item>
                </>
              ) : isStudent ? (
                <>
                  <Command.Item
                    onSelect={() => go('/student-dashboard')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <LayoutDashboard className="h-4 w-4 text-cobalt" />
                    Student Dashboard & Routine
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/student-schedule')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <CalendarRange className="h-4 w-4 text-ink-secondary" />
                    Weekly Class Grid
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/student-attendance')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <ClipboardCheck className="h-4 w-4 text-ink-secondary" />
                    Attendance History
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/profile')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <UserCircle2 className="h-4 w-4 text-ink-secondary" />
                    My Profile
                  </Command.Item>
                </>
              ) : (
                <>
                  <Command.Item
                    onSelect={() => go('/my-schedule')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <CalendarRange className="h-4 w-4 text-cobalt" />
                    My Teaching Schedule
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/attendance')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <ClipboardCheck className="h-4 w-4 text-ink-secondary" />
                    Class Attendance Register
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/profile')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                  >
                    <UserCircle2 className="h-4 w-4 text-ink-secondary" />
                    My Profile
                  </Command.Item>
                </>
              )}

              {onToggleSidebar && (
                <Command.Item
                  onSelect={() => {
                    onToggleSidebar();
                    onOpenChange(false);
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink"
                >
                  <PanelLeft className="h-4 w-4 text-ink-secondary" />
                  Toggle sidebar collapse (Ctrl+B)
                </Command.Item>
              )}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
};
