import { classNames } from './class-names.ts';

export type PresenceStatus = 'available' | 'busy' | 'focus' | 'away' | 'offline';

/**
 * Status is always shown by colour AND shape, so it stays readable for colour-blind people
 * (docs/design/brand-guide.md §4).
 */
const SHAPES: Readonly<Record<PresenceStatus, string>> = {
  available: 'bg-status-available',
  busy: 'bg-status-busy after:absolute after:inset-x-0.5 after:top-1/2 after:h-0.5 after:-translate-y-1/2 after:rounded-full after:bg-white',
  focus: 'bg-status-focus shadow-[inset_-3px_-2px_0_0_var(--color-ocean-100)]',
  // A clock face: two dark hands, and a darker edge, since the light ochre alone is under 3:1 on white.
  away: 'bg-status-away ring-1 ring-ochre-700 before:absolute before:top-0.5 before:left-1/2 before:h-1 before:w-0.5 before:-translate-x-1/2 before:bg-espresso after:absolute after:top-1/2 after:left-1/2 after:h-0.5 after:w-1 after:-translate-y-1/2 after:bg-espresso',
  // A ring, with a darker edge so it stays visible on light surfaces.
  offline: 'border-2 border-status-offline bg-transparent ring-1 ring-neutral-600',
};

export interface StatusDotProps {
  readonly status: PresenceStatus;
  /** Translated, human-readable status, e.g. "Available". */
  readonly label: string;
  readonly className?: string;
}

export function StatusDot({ status, label, className }: StatusDotProps) {
  return (
    <span
      role="img"
      aria-label={label}
      data-status={status}
      className={classNames('relative inline-block size-3 shrink-0 rounded-full', SHAPES[status], className)}
    />
  );
}
