import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        neutral: 'border-line bg-subtle text-ink-secondary',
        cobalt: 'border-cobalt-border bg-cobalt-soft text-[#1E3A8A]',
        ok: 'border-ok-border bg-ok-soft text-[#065F46]',
        err: 'border-err-border bg-err-soft text-[#9F1239]',
        warn: 'border-warn-border bg-warn-soft text-[#92400E]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge: React.FC<BadgeProps> = ({ className, variant, ...props }) => (
  <span className={cn(badgeVariants({ variant }), className)} {...props} />
);
