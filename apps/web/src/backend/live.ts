/** Open browsers waiting for new results. On globalThis, so every route module sees the same set. */
type Listener = () => void;
const store = globalThis as typeof globalThis & {
  liveListeners?: Set<Listener>;
  liveTimer?: ReturnType<typeof setTimeout>;
};
const listeners = (store.liveListeners ??= new Set());

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Tells every open browser to refetch. A burst of syncs within 300 ms ends in one message. */
export function notifyClients() {
  clearTimeout(store.liveTimer);
  store.liveTimer = setTimeout(() => listeners.forEach((listener) => listener()), 300);
}
