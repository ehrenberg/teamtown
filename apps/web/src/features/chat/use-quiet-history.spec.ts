import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUIET_MS, useQuietHistory } from './use-quiet-history.ts';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe('useQuietHistory', () => {
  let root: Root;
  let quiet: boolean | undefined;
  const Probe = ({ oldest }: { readonly oldest: string | undefined }) => {
    quiet = useQuietHistory(oldest);
    return null;
  };
  const show = (oldest: string | undefined) => {
    act(() => {
      root.render(createElement(Probe, { oldest }));
    });
  };

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    root = createRoot(document.createElement('div'));
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    vi.useRealTimers();
  });

  it('stays live for new messages at the bottom', () => {
    show('m1');

    show('m1');

    expect(quiet).toBe(false);
  });

  it('keeps the first page and older pages from being read aloud, then goes live again', () => {
    show(undefined);

    show('m5');
    expect(quiet).toBe(true);
    act(() => {
      vi.advanceTimersByTime(QUIET_MS);
    });
    expect(quiet).toBe(false);

    show('m1');
    expect(quiet).toBe(true);
  });
});
