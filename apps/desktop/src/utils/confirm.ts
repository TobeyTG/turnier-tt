export type ConfirmRequest = {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** False for an action that destroys nothing. */
  destructive?: boolean;
  resolve: (ok: boolean) => void;
};

let current: ConfirmRequest | undefined;
const listeners = new Set<() => void>();

export const confirmStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => current,
  set(request: ConfirmRequest | undefined) {
    current = request;
    for (const listener of listeners) listener();
  },
};

/** Asks before an action without a button of its own (a drop, a save) destroys data. */
export function confirm(options: Omit<ConfirmRequest, "resolve">): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => confirmStore.set({ ...options, resolve }));
}
