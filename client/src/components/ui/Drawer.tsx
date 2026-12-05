import * as React from 'react';
import { Drawer as VaulDrawer } from 'vaul';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Drawer = VaulDrawer.Root;
export const DrawerTrigger = VaulDrawer.Trigger;
export const DrawerClose = VaulDrawer.Close;

export const DrawerContent: React.FC<{
  className?: string;
  title?: string;
  description?: string;
  children: React.ReactNode;
}> = ({ className, title, description, children }) => (
  <VaulDrawer.Portal>
    <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]" />
    <VaulDrawer.Content
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 mt-24 flex max-h-[88vh] flex-col rounded-t-2xl border-t border-line bg-surface shadow-[0_-16px_40px_-10px_rgba(15,23,42,0.16)] focus:outline-none',
        className
      )}
    >
      <div className="mx-auto mt-3 h-1.5 w-11 rounded-full bg-line" />
      <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-line">
        <div>
          {title && (
            <VaulDrawer.Title className="font-display text-base font-semibold text-ink">
              {title}
            </VaulDrawer.Title>
          )}
          {description && (
            <VaulDrawer.Description className="mt-0.5 text-xs text-ink-secondary">
              {description}
            </VaulDrawer.Description>
          )}
        </div>
        <VaulDrawer.Close
          aria-label="Close drawer"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
        >
          <X className="h-4 w-4" />
        </VaulDrawer.Close>
      </div>
      <div className="overflow-y-auto px-5 py-4">{children}</div>
    </VaulDrawer.Content>
  </VaulDrawer.Portal>
);
