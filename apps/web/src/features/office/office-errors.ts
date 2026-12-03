import type { NackCode } from '@teamtown/contracts';
import type { CommandResult } from '../../realtime/realtime-client.ts';
import { useOfficeNoticeStore } from '../../stores/office-notice-store.ts';

/** Refusals the office explains in their own words (`office.error.<code>`); all others get `office.error.generic`. */
export const OFFICE_ERROR_CODES = [
  'timeout',
  'not-allowed',
  'door-mode-fixed',
  'room-not-found',
  'not-in-room',
  'knock-not-found',
  'knock-pending',
  'knock-not-needed',
  'conversation-not-found',
  'not-in-conversation',
  'no-room-call',
  'screen-share-not-here',
  'meeting-log-active',
  'not-meeting-host',
  'invalid-title',
  'media-unavailable',
] as const satisfies readonly (NackCode | 'timeout')[];

/** The i18n key of a refusal in plain words (brand guide §6), like the chat's `errorText`. */
export function officeErrorKey(code: string | null): string {
  return (OFFICE_ERROR_CODES as readonly (string | null)[]).includes(code)
    ? `office.error.${code}`
    : 'office.error.generic';
}

/** Starting or extending a direct call failed for another reason than the person being busy. */
export const callFailureKey = (code: NackCode | 'timeout'): string =>
  code === 'call-full' ? 'call.full' : 'call.failed';

/** Shows a refused realtime command in the office's alert region; successes pass silently. */
export function reportFailure(result: CommandResult): void {
  if (!result.ok) useOfficeNoticeStore.getState().report(officeErrorKey(result.code));
}
