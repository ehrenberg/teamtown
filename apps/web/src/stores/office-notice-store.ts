import { create } from 'zustand';

/** A refusal or failure in the office, as an i18n key; `id` changes on every report so a repeat is announced again. */
export interface OfficeNotice {
  readonly key: string;
  readonly id: number;
}

interface OfficeNoticeState {
  readonly notice: OfficeNotice | null;
  readonly report: (key: string) => void;
  readonly dismiss: () => void;
}

let nextId = 0;

export const useOfficeNoticeStore = create<OfficeNoticeState>()((set) => ({
  notice: null,
  report: (key) => {
    set({ notice: { key, id: ++nextId } });
  },
  dismiss: () => {
    set({ notice: null });
  },
}));
