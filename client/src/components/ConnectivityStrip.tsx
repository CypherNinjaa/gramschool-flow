import { CloudOff, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { formatTimeShort } from '../utils/date';

export function ConnectivityStrip() {
  const { t } = useTranslation();
  const {
    effectiveOnline,
    simulatedOffline,
    toggleSimulatedOffline,
    isSyncing,
    pendingOutboxCount,
    lastSyncedAt,
    syncFeedback,
    clearSyncFeedback,
    triggerSync,
    language,
  } = useApp();

  const dotColor = isSyncing
    ? 'bg-river'
    : !effectiveOnline || pendingOutboxCount > 0
    ? 'bg-marigold'
    : 'bg-river';

  const statusLabel = isSyncing
    ? t('connectivity.syncing')
    : simulatedOffline
    ? t('connectivity.simulatedOffline')
    : !effectiveOnline
    ? t('connectivity.offlineSaved')
    : t('connectivity.online');

  return (
    <div className="no-print border-b border-stoneRule bg-paper">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 min-h-[44px] py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-sm min-w-0">
          <span className="inline-flex items-center gap-2 font-medium text-ink">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
            <span className="hi-leading">{statusLabel}</span>
          </span>

          <span
            className={`font-mono text-xs tabular-num ${
              pendingOutboxCount > 0 ? 'text-marigold font-medium' : 'text-mutedStone'
            }`}
          >
            {pendingOutboxCount > 0
              ? t('connectivity.pendingCount', { count: pendingOutboxCount })
              : t('connectivity.allSynced')}
          </span>

          {lastSyncedAt && (
            <span className="hidden lg:inline font-mono text-xs tabular-num text-mutedStone">
              {t('connectivity.lastSynced', {
                time: formatTimeShort(lastSyncedAt, language),
              })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {effectiveOnline && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void triggerSync()}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 h-8 sm:h-9 text-xs font-medium transition-colors duration-150 disabled:opacity-60 ${
                pendingOutboxCount > 0
                  ? 'bg-blackboard text-white hover:bg-blackboardSoft'
                  : 'bg-chalk text-ink border border-stoneRule hover:bg-raised'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>
                {pendingOutboxCount > 0
                  ? t('connectivity.syncAction', { count: pendingOutboxCount })
                  : t('connectivity.syncNow')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleSimulatedOffline}
            aria-pressed={simulatedOffline}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 h-8 sm:h-9 text-xs font-medium border transition-colors duration-150 ${
              simulatedOffline
                ? 'bg-blackboard text-white border-blackboard'
                : 'bg-chalk text-inkSecondary border-stoneRule hover:text-ink hover:bg-raised'
            }`}
          >
            <CloudOff className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>
              {simulatedOffline
                ? t('connectivity.simulateOff')
                : t('connectivity.simulateOn')}
            </span>
          </button>
        </div>
      </div>

      {syncFeedback && (
        <div
          role="status"
          className={`border-t border-stoneRule px-4 sm:px-6 py-2 flex items-center justify-between gap-2 text-xs sm:text-sm ${
            syncFeedback.type === 'error'
              ? 'bg-terracottaSoft text-terracotta'
              : syncFeedback.type === 'warning'
              ? 'bg-marigoldSoft text-ink'
              : 'bg-riverSoft text-blackboard'
          }`}
        >
          <span className="mx-auto w-full max-w-[1440px] flex items-center justify-between gap-2">
            <span className="hi-leading font-medium">{syncFeedback.message}</span>
            <button
              type="button"
              onClick={clearSyncFeedback}
              aria-label={t('common.close')}
              className="p-1.5 rounded-md hover:bg-black/5 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
