import { resources } from '@teamtown/i18n';
import { afterEach, describe, expect, it } from 'vitest';
import { useOfficeNoticeStore } from '../../stores/office-notice-store.ts';
import { callFailureKey, OFFICE_ERROR_CODES, officeErrorKey, reportFailure } from './office-errors.ts';

const lookup = (messages: object, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);

describe('officeErrorKey', () => {
  it('turns a known refusal into its own message', () => {
    expect(officeErrorKey('door-mode-fixed')).toBe('office.error.door-mode-fixed');
    expect(officeErrorKey('timeout')).toBe('office.error.timeout');
  });

  it('falls back to a general message for codes without one', () => {
    expect(officeErrorKey('internal-error')).toBe('office.error.generic');
    expect(officeErrorKey(null)).toBe('office.error.generic');
  });

  it.each(['en', 'de'] as const)('has a "%s" message for every code it maps', (language) => {
    for (const code of [...OFFICE_ERROR_CODES, 'generic']) {
      expect(lookup(resources[language].translation, `office.error.${code}`), code).toEqual(expect.any(String));
    }
  });
});

describe('callFailureKey', () => {
  it('says the call is full, or that it could not be started (instead of "cancelled")', () => {
    expect(callFailureKey('call-full')).toBe('call.full');
    expect(callFailureKey('already-in-call')).toBe('call.failed');
    expect(callFailureKey('timeout')).toBe('call.failed');
  });
});

describe('reportFailure', () => {
  afterEach(() => {
    useOfficeNoticeStore.getState().dismiss();
  });

  it('shows a refusal and ignores successes', () => {
    reportFailure({ ok: true });
    expect(useOfficeNoticeStore.getState().notice).toBeNull();
    reportFailure({ ok: false, code: 'not-allowed' });
    expect(useOfficeNoticeStore.getState().notice?.key).toBe('office.error.not-allowed');
  });

  it('announces the same refusal again when it happens twice', () => {
    reportFailure({ ok: false, code: 'not-allowed' });
    const first = useOfficeNoticeStore.getState().notice?.id;
    reportFailure({ ok: false, code: 'not-allowed' });
    expect(useOfficeNoticeStore.getState().notice?.id).not.toBe(first);
  });
});
