import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StatusDot, type PresenceStatus } from './status-dot.tsx';

describe('StatusDot', () => {
  afterEach(cleanup);

  it('exposes the status to assistive technology', () => {
    render(<StatusDot status="focus" label="Focus" />);

    expect(screen.getByRole('img', { name: 'Focus' }).dataset.status).toBe('focus');
  });

  it.each<PresenceStatus>(['busy', 'away', 'offline'])('distinguishes "%s" by shape, not only by colour', (status) => {
    render(<StatusDot status={status} label={status} />);

    expect(screen.getByRole('img', { name: status }).className).toMatch(/after:|border-2/);
  });

  it('draws the away clock with two hands that stand out from the dot', () => {
    render(<StatusDot status="away" label="away" />);

    const { className } = screen.getByRole('img', { name: 'away' });
    expect(className).toMatch(/before:/);
    expect(className).toMatch(/after:/);
    expect(className).not.toMatch(/bg-white/);
  });

  // The token colours of "away" and "offline" are lighter than 3:1 on white; a darker edge gives the boundary.
  it.each<PresenceStatus>(['away', 'offline'])('gives the light "%s" dot a strong edge', (status) => {
    render(<StatusDot status={status} label={status} />);

    expect(screen.getByRole('img', { name: status }).className).toMatch(/ring-1 ring-(ochre-700|neutral-600)/);
  });
});
