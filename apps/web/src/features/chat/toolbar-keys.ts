import type { KeyboardEvent } from 'react';

/** The action a key moves to in a horizontal toolbar (WAI-ARIA toolbar pattern), or `null` for other keys. */
export function toolbarTarget(key: string, current: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case 'ArrowRight':
      return (current + 1) % count;
    case 'ArrowLeft':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

const actionsOf = (toolbar: HTMLElement) => [...toolbar.querySelectorAll<HTMLElement>(':scope > button')];

/**
 * A roving tab stop: only one action of the toolbar is in the tab order (the last one used, else the first),
 * the arrow keys, Home and End move between them. Call `syncToolbar` after every render.
 */
export function syncToolbar(toolbar: HTMLElement | null): void {
  if (!toolbar) return;
  const actions = actionsOf(toolbar);
  const current = actions.find((action) => action.tabIndex === 0) ?? actions[0];
  for (const action of actions) action.tabIndex = action === current ? 0 : -1;
}

export function onToolbarKeyDown(event: KeyboardEvent<HTMLElement>): void {
  const actions = actionsOf(event.currentTarget);
  const current = actions.findIndex((action) => action === document.activeElement);
  if (current === -1) return;
  const target = toolbarTarget(event.key, current, actions.length);
  if (target === null) return;
  event.preventDefault();
  for (const [index, action] of actions.entries()) action.tabIndex = index === target ? 0 : -1;
  actions[target]?.focus();
}
