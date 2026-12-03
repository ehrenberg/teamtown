import { useEffect, useReducer, useRef } from 'react';

/** Long enough for screen readers to take the DOM change while the live region is off. */
export const QUIET_MS = 500;

/**
 * Whether the message log should stay silent: messages that arrive at the top (the first page, older pages) are
 * history, not news, so they must not be read aloud. Only new messages at the bottom are announced.
 */
export function useQuietHistory(oldestMessageId: string | undefined): boolean {
  const heard = useRef(oldestMessageId);
  const [, settle] = useReducer((count: number) => count + 1, 0);
  const quiet = oldestMessageId !== heard.current;

  useEffect(() => {
    if (!quiet) return;
    const timer = setTimeout(() => {
      heard.current = oldestMessageId;
      settle();
    }, QUIET_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [quiet, oldestMessageId]);

  return quiet;
}
