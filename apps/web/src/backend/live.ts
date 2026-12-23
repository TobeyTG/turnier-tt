/** Open browsers waiting for new results. On globalThis, so every route module sees the same set. */
type Listener = () => void;
const store = globalThis as typeof globalThis & {
  liveListeners?: Set<Listener>;
  liveTimer?: ReturnType<typeof setTimeout>;
  livePending?: boolean;
};
const listeners = (store.liveListeners ??= new Set());

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Tells every open browser to refetch: at once, then at most once a second during a burst. */
export function notifyClients() {
  if (store.liveTimer) {
    store.livePending = true;
    return;
  }
  listeners.forEach((listener) => listener());
  store.liveTimer = setTimeout(() => {
    store.liveTimer = undefined;
    if (store.livePending) {
      store.livePending = false;
      notifyClients();
    }
  }, 1000);
}
