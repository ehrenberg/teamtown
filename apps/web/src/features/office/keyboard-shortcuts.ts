/**
 * Single-key shortcuts (walking, M for the microphone) only act when nothing else wants the key (WCAG 2.1.4):
 * not when another handler used it, not while a dialog or popover is open, and only while the focus rests on the
 * page itself (clicking the world leaves it there). A settings switch or modifier is open question P-98.
 */
export function shortcutAllowed(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
  const target = event.target;
  if (target !== document.body && target !== document.documentElement) return false;
  return document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]') === null;
}
