import React from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  Home,
  LogOut,
  MessageSquarePlus,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { getBilingualText } from '../utils/bilingual';
import { ConnectivityStrip } from './ConnectivityStrip';
import { LanguageToggle } from './LanguageToggle';

interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  badgeCount?: number;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const {
    user,
    school,
    language,
    unreadNotificationsCount,
    unresolvedConflictsCount,
    logout,
  } = useApp();

  const totalInboxBadge = unreadNotificationsCount + unresolvedConflictsCount;

  const mobileNavItems: NavItem[] = [
    { to: '/', labelKey: 'nav.dashboard', icon: Home },
    { to: '/attendance', labelKey: 'nav.attendance', icon: ClipboardCheck },
    { to: '/lessons', labelKey: 'nav.lessons', icon: BookOpen },
    { to: '/feedback', labelKey: 'nav.feedback', icon: MessageSquarePlus },
    { to: '/analytics', labelKey: 'nav.analytics', icon: BarChart3 },
  ];

  const canAccessAdmin = user?.role === 'admin' || user?.role === 'headmaster';

  const desktopNavItems: NavItem[] = [
    ...mobileNavItems,
    {
      to: '/notifications',
      labelKey: 'nav.inbox',
      icon: Bell,
      badgeCount: totalInboxBadge,
    },
    ...(canAccessAdmin
      ? [{ to: '/admin', labelKey: 'nav.admin', icon: Shield }]
      : []),
  ];

  const schoolDisplayName =
    getBilingualText(school?.name, language) || t('app.schoolFallback');

  return (
    <div className="min-h-dvh flex bg-chalk text-ink">
      {/* Desktop Left Navigation Rail */}
      <aside className="no-print hidden md:flex md:flex-col md:w-64 shrink-0 border-r border-stoneRule bg-paper">
        <div className="h-14 px-4 border-b border-stoneRule flex items-center gap-2.5">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-md bg-blackboard text-paper font-mono text-xs font-medium flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              GS
            </span>
            <span className="font-semibold text-base tracking-tight text-ink truncate">
              {t('app.name')}
            </span>
          </Link>
        </div>

        <div className="flex-1 px-3 py-4 flex flex-col justify-between">
          <div>
            <div className="px-2.5 pb-2 text-xs text-mutedStone font-medium">
              {language === 'hi' ? 'कक्षा कार्य' : 'Workspace'}
            </div>
            <nav aria-label="Primary Navigation" className="space-y-1">
              {desktopNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 px-3 h-10 rounded-lg text-sm transition-colors duration-150 ${
                        isActive
                          ? 'bg-raised text-ink font-medium border border-stoneRule ledger-accent'
                          : 'text-inkSecondary hover:text-ink hover:bg-raised/60 border border-transparent'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <span className="truncate hi-leading">{t(item.labelKey)}</span>
                    </span>
                    {item.badgeCount !== undefined && item.badgeCount > 0 && (
                      <span className="font-mono text-xs tabular-num text-marigold font-medium">
                        {item.badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {user && (
            <div className="pt-4 border-t border-stoneRule space-y-3 px-2">
              <div className="min-w-0">
                <div className="text-sm font-medium text-ink truncate">{user.name}</div>
                <div className="text-xs text-mutedStone">
                  {user.role === 'headmaster'
                    ? t('dashboard.roleHeadmaster')
                    : user.role === 'admin'
                    ? t('dashboard.roleAdmin')
                    : t('dashboard.roleTeacher')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-stoneRule bg-chalk px-3 h-9 text-xs font-medium text-inkSecondary hover:text-terracotta hover:bg-raised transition-colors duration-150"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{t('auth.signOut')}</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Quiet Paper Top Header */}
        <header className="no-print sticky top-0 z-30 bg-paper border-b border-stoneRule">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link to="/" className="md:hidden flex items-center gap-2 min-w-0">
                <span
                  className="w-7 h-7 rounded-md bg-blackboard text-paper font-mono text-xs font-medium flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  GS
                </span>
                <span className="font-semibold text-sm text-ink truncate">
                  {t('app.name')}
                </span>
              </Link>

              <span className="hidden md:inline-block text-sm text-inkSecondary truncate hi-leading">
                {schoolDisplayName}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canAccessAdmin && (
                <Link
                  to="/admin"
                  aria-label={t('nav.admin')}
                  className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-stoneRule bg-chalk text-inkSecondary hover:text-ink transition-colors duration-150"
                >
                  <Shield className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              )}

              <Link
                to="/notifications"
                aria-label={t('nav.inbox')}
                className="md:hidden relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-stoneRule bg-chalk text-inkSecondary hover:text-ink transition-colors duration-150"
              >
                <Bell className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                {totalInboxBadge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-marigold text-white font-mono text-[11px] font-medium flex items-center justify-center tabular-num">
                    {totalInboxBadge > 99 ? '99+' : totalInboxBadge}
                  </span>
                )}
              </Link>

              <LanguageToggle variant="header" />
            </div>
          </div>
        </header>

        <ConnectivityStrip />

        <main className="flex-1 min-w-0 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-12 page-enter">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-paper border-t border-stoneRule pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 h-14 px-1 text-xs font-medium transition-colors duration-150 ${
                    isActive
                      ? 'text-ink bg-raised/60 border-t-2 border-blackboard'
                      : 'text-mutedStone hover:text-ink'
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span className="truncate max-w-full hi-leading">{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
