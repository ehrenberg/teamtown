import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** Joins names the way the language does: "Anna, Ben, and Cem" / "Anna, Ben und Cem" (instead of ", "). */
export function formatList(items: readonly string[], language: string): string {
  return new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(items);
}

/** `formatList` in the current UI language; stable until the language changes. */
export function useListFormat(): (items: readonly string[]) => string {
  const { i18n } = useTranslation();
  const language = i18n.language;
  return useCallback((items) => formatList(items, language), [language]);
}
