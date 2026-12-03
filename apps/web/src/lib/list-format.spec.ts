import { describe, expect, it } from 'vitest';
import { formatList } from './list-format.ts';

describe('formatList', () => {
  it('joins names the way each language does', () => {
    expect(formatList(['Anna', 'Ben', 'Cem'], 'en')).toBe('Anna, Ben, and Cem');
    expect(formatList(['Anna', 'Ben', 'Cem'], 'de')).toBe('Anna, Ben und Cem');
    expect(formatList(['Anna', 'Ben'], 'de')).toBe('Anna und Ben');
  });

  it('leaves a single name and an empty list as they are', () => {
    expect(formatList(['Anna'], 'en')).toBe('Anna');
    expect(formatList([], 'en')).toBe('');
  });
});
