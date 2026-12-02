import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, CheckCircle2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { api } from '../services/api';
import type { NotificationItem } from '../types/domain';
import { getBilingualText } from '../utils/bilingual';
import { formatTimeShort } from '../utils/date';

export function NotificationsPage() {
  const { t } = useTranslation();
  const {
    language,
    effectiveOnline,
    unreadNotificationsCount,
    unresolvedConflictsCount,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'reminders' | 'conflicts'>('reminders');
  const [ackingId, setAckingId] = useState<string | null>(null);

  const notifications =
    useLiveQuery(() => db.notifications.toArray(), [], []) ?? [];

  const syncConflicts =
    useLiveQuery(() => db.syncConflicts.toArray(), [], []) ?? [];

  useEffect(() => {
    if (!effectiveOnline) return;
    let cancelled = false;
    api
      .fetchNotifications()
      .then(async (res) => {
        if (cancelled || !Array.isArray(res.notifications)) return;
        await db.notifications.bulkPut(res.notifications);
      })
      .catch(() => {
        // Offline cache remains intact
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveOnline]);

  const sortedNotifications = useMemo(
    () =>
      [...notifications].sort((a, b) =>
        (b.sentAt || b.createdAt || '').localeCompare(a.sentAt || a.createdAt || '')
      ),
    [notifications]
  );

  const sortedConflicts = useMemo(
    () =>
      [...syncConflicts].sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    [syncConflicts]
  );

  const handleAcknowledge = async (item: NotificationItem) => {
    setAckingId(item._id);
    const nowIso = new Date().toISOString();
    try {
      if (effectiveOnline) {
        try {
          const res = await api.acknowledgeNotification(item._id);
          if (res.notification) {
            await db.notifications.put(res.notification);
            return;
          }
        } catch {
          // Fall back to optimistic local ack if request drops
        }
      }
      await db.notifications.put({
        ...item,
        status: 'acknowledged',
        acknowledgedAt: nowIso,
      });
    } finally {
      setAckingId(null);
    }
  };

  const handleResolveConflict = async (conflictId?: number) => {
    if (conflictId === undefined) return;
    await db.syncConflicts.update(conflictId, { resolved: true });
  };

  const getTypeLabel = (type: string) => {
    const key = `inbox.types.${type}`;
    return t(key, { defaultValue: type });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
          {t('inbox.title')}
        </h1>
        <p className="text-sm text-inkSecondary devanagari-safe">
          {t('inbox.subtitle')}
        </p>
      </div>

      {/* Quiet Underline Tabs */}
      <div className="border-b border-stoneRule flex items-center gap-6" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reminders'}
          onClick={() => setActiveTab('reminders')}
          className={`pb-3 text-sm border-b-2 transition-colors duration-150 inline-flex items-center gap-2 ${
            activeTab === 'reminders'
              ? 'border-blackboard text-ink font-medium'
              : 'border-transparent text-mutedStone hover:text-ink'
          }`}
        >
          <span>{t('inbox.tabReminders')}</span>
          {unreadNotificationsCount > 0 && (
            <span className="font-mono text-xs tabular-num text-marigold">
              {unreadNotificationsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'conflicts'}
          onClick={() => setActiveTab('conflicts')}
          className={`pb-3 text-sm border-b-2 transition-colors duration-150 inline-flex items-center gap-2 ${
            activeTab === 'conflicts'
              ? 'border-blackboard text-ink font-medium'
              : 'border-transparent text-mutedStone hover:text-ink'
          }`}
        >
          <span>{t('inbox.tabConflicts')}</span>
          {unresolvedConflictsCount > 0 && (
            <span className="font-mono text-xs tabular-num text-terracotta">
              {unresolvedConflictsCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'reminders' ? (
        sortedNotifications.length > 0 ? (
          <div className="register-sheet overflow-hidden">
            <div className="register-row-divider">
              {sortedNotifications.map((item) => {
                const isAcked =
                  item.status === 'acknowledged' || item.status === 'completed';
                const timestamp = item.sentAt || item.createdAt || '';
                const title = getBilingualText(item.title, language);
                const message = getBilingualText(item.message, language);

                return (
                  <article
                    key={item._id}
                    className={`p-4 sm:p-5 space-y-2.5 devanagari-safe bg-paper ${
                      isAcked ? '' : 'border-l-2 border-l-marigold'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-raised text-inkSecondary">
                          {getTypeLabel(item.type)}
                        </span>
                        <span
                          className={`font-mono text-xs px-2 py-0.5 rounded ${
                            isAcked
                              ? 'bg-riverSoft text-river'
                              : 'bg-marigoldSoft text-marigold'
                          }`}
                        >
                          {isAcked ? t('inbox.acknowledged') : t('inbox.pendingTag')}
                        </span>
                      </div>

                      {timestamp && (
                        <span className="font-mono text-xs text-mutedStone tabular-num">
                          {formatTimeShort(timestamp, language)}
                        </span>
                      )}
                    </div>

                    {title && (
                      <h2 className="font-medium text-base text-ink">{title}</h2>
                    )}
                    <p className="text-sm sm:text-base text-inkSecondary">{message}</p>

                    {!isAcked && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={ackingId === item._id}
                          onClick={() => void handleAcknowledge(item)}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blackboard text-white px-4 h-10 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-60"
                        >
                          <CheckCheck className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                          <span>{t('inbox.acknowledge')}</span>
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="register-sheet p-6 space-y-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-river" strokeWidth={1.5} aria-hidden="true" />
              <h2 className="font-medium text-base text-ink hi-leading">
                {t('inbox.emptyRemindersTitle')}
              </h2>
            </div>
            <p className="text-sm text-inkSecondary devanagari-safe">
              {t('inbox.emptyRemindersBody')}
            </p>
          </div>
        )
      ) : sortedConflicts.length > 0 ? (
        <div className="register-sheet overflow-hidden">
          <div className="register-row-divider">
            {sortedConflicts.map((conflict) => (
              <article
                key={conflict.id ?? conflict.conflictKey}
                className="p-4 sm:p-5 space-y-2.5 bg-paper devanagari-safe"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        conflict.resolved ? 'bg-river' : 'bg-terracotta'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-sm text-ink">
                      {t('inbox.conflictEntity')}: {conflict.entity}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded ${
                      conflict.resolved
                        ? 'bg-riverSoft text-river'
                        : 'bg-terracottaSoft text-terracotta'
                    }`}
                  >
                    {conflict.resolved ? t('inbox.resolvedTag') : t('inbox.pendingTag')}
                  </span>
                </div>

                <p className="text-sm text-inkSecondary">{conflict.message}</p>

                <div className="font-mono text-xs text-mutedStone tabular-num">
                  {t('inbox.conflictTime')}:{' '}
                  {formatTimeShort(conflict.detectedAt, language)}
                </div>

                {!conflict.resolved && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => void handleResolveConflict(conflict.id)}
                      className="inline-flex items-center justify-center rounded-lg border border-stoneRule bg-chalk px-4 h-10 text-sm font-medium text-ink hover:bg-raised transition-colors duration-150"
                    >
                      {t('inbox.resolveAction')}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="register-sheet p-6 space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-river" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="font-medium text-base text-ink hi-leading">
              {t('inbox.emptyConflictsTitle')}
            </h2>
          </div>
          <p className="text-sm text-inkSecondary devanagari-safe">
            {t('inbox.emptyConflictsBody')}
          </p>
        </div>
      )}
    </div>
  );
}
