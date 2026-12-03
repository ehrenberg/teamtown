import { CircleAlert, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOfficeNoticeStore } from '../../stores/office-notice-store.ts';

/**
 * Says in plain words why something in the office didn't work (a refused command, audit M6). The alert region is
 * always there, so screen readers pick up every new notice; each report gets a new `key` to announce repeats.
 */
export function OfficeNotice() {
  const { t } = useTranslation();
  const notice = useOfficeNoticeStore((state) => state.notice);
  const dismiss = useOfficeNoticeStore((state) => state.dismiss);

  return (
    <div role="alert" className="absolute bottom-20 left-1/2 z-10 -translate-x-1/2">
      {notice && (
        <p
          key={notice.id}
          className="flex items-center gap-3 rounded-md border border-ochre-500 bg-ochre-100 px-4 py-2.5 text-sm shadow-raised"
        >
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          <span>{t(notice.key)}</span>
          <button
            type="button"
            aria-label={t('room.dismiss')}
            onClick={dismiss}
            className="rounded-sm p-1 text-text-primary hover:bg-surface-raised"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </p>
      )}
    </div>
  );
}
