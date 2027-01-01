"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { button } from "@/components/ui/button";
import { isSubscribed, subscribe, unsubscribe } from "@/backend/subscriptions";

type Props = {
  playerId: string;
  /** Undefined on a server without push: then only the open page tells of a call. */
  pushKey?: string;
  /** Matches the player is called to right now. */
  calls: { id: string; table: string; division: string }[];
};

const noSubscription = () => () => {};

/** The permission is changed in the settings, so look again on return. */
const onReturn = (changed: () => void) => {
  document.addEventListener("visibilitychange", changed);
  return () => document.removeEventListener("visibilitychange", changed);
};

function support(pushKey?: string) {
  const worker = "serviceWorker" in navigator;
  if (pushKey && worker && "PushManager" in window) return "push";
  // iPads call themselves Macs. In a tab, iOS has neither push nor notifications.
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (pushKey && ios) return "ios";
  return worker && "Notification" in window ? "page" : "none";
}

/** This browser's subscription, if it belongs to the server's current key. */
async function currentSubscription(pushKey: string) {
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  const key = new Uint8Array(subscription?.options.applicationServerKey ?? new ArrayBuffer());
  const base64url = btoa(String.fromCharCode(...key))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return { subscription, valid: base64url === pushKey };
}

async function register() {
  await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

/** Tells the player of a call: by push even when the phone is locked, else while the page is open. */
export default function CallNotice({ playerId, pushKey, calls }: Props) {
  const mode = useSyncExternalStore(
    noSubscription,
    () => support(pushKey),
    () => "none",
  );
  const permission = useSyncExternalStore(
    onReturn,
    () => ("Notification" in window ? Notification.permission : "default"),
    () => "default",
  );
  const subscribed = useQuery({
    queryKey: ["push", playerId, pushKey],
    enabled: mode === "push",
    throwOnError: false,
    queryFn: async () => {
      const { subscription, valid } = await currentSubscription(pushKey!);
      return !!subscription && valid && isSubscribed(subscription.endpoint, playerId);
    },
  });
  const active = mode === "push" ? permission === "granted" && !!subscribed.data : permission === "granted";

  const toggle = useMutation({
    // Offline it should fail and say so, not wait for the internet.
    networkMode: "always",
    /** Returns why the server refused, if it did. */
    mutationFn: async (): Promise<string | undefined> => {
      if (mode === "push" && active) {
        const { subscription } = await currentSubscription(pushKey!);
        // Only this player: the same phone may follow others.
        if (subscription) await unsubscribe(subscription.endpoint, playerId);
        return undefined;
      }
      // First, or Safari no longer counts it as an answer to the tap.
      if ((await Notification.requestPermission()) !== "granted") return undefined;
      const registration = await register();
      if (mode !== "push") return undefined;
      const { subscription: old, valid } = await currentSubscription(pushKey!);
      if (old && !valid) await old.unsubscribe();
      const signUp = async () => {
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: pushKey,
        });
        return { subscription, answer: await subscribe(playerId, subscription.toJSON()) };
      };
      let { subscription, answer } = await signUp();
      if (answer.gone) {
        // The browser would hand out the dead address again and again until it is told to forget it.
        await subscription.unsubscribe();
        ({ answer } = await signUp());
      }
      return answer.error;
    },
    onSuccess: () => mode === "push" && subscribed.refetch(),
  });

  const called = useRef<Set<string> | undefined>(undefined);
  useEffect(() => {
    // The first load only remembers; a call after that is news.
    const key = (call: Props["calls"][number]) => `${call.id} ${call.table}`;
    const news = called.current ? calls.filter((call) => !called.current!.has(key(call))) : [];
    called.current = new Set(calls.map(key));
    if (mode !== "page" || permission !== "granted" || news.length === 0) return;
    // Through the service worker: Android throws on `new Notification`.
    register()
      .then((registration) =>
        Promise.all(
          news.map((call) =>
            registration.showNotification(`Tisch ${call.table}: du bist dran`, {
              body: call.division,
              tag: call.id,
              renotify: true,
              icon: "/icon-192.png",
              data: { url: window.location.pathname },
              // TypeScript does not know renotify.
            } as NotificationOptions),
          ),
        ),
      )
      .catch((error) => console.warn("Notification not shown:", error));
  }, [calls, mode, permission]);

  if (mode === "none" || (mode === "push" && subscribed.isPending)) return null;
  if (mode === "ios")
    return (
      <p className="mb-8 text-sm text-muted-foreground">
        So gibt dir dein iPhone oder iPad Bescheid, wenn du aufgerufen wirst (ab iOS 16.4): Tippe auf „Teilen“ (manchmal
        hinter „…“), dann auf „Zum Home-Bildschirm“, und öffne Turnier-TT von dort.
      </p>
    );
  if (permission === "denied")
    return (
      <p role="status" className="mb-8 text-sm text-muted-foreground">
        Benachrichtigungen sind für diese Seite gesperrt. Erlaube sie in den Einstellungen deines Browsers, auf iPhone
        und iPad unter Einstellungen → Mitteilungen → Turnier-TT.
      </p>
    );
  const showButton = mode === "push" || !active;
  return (
    <div className="mb-8 text-sm text-muted-foreground">
      {showButton && (
        <button
          type="button"
          disabled={toggle.isPending}
          onClick={() => toggle.mutate()}
          className={button({ variant: "outline", className: "mb-2 w-full text-base text-foreground" })}
        >
          {toggle.isPending
            ? "Einen Moment …"
            : active
              ? "Nicht mehr benachrichtigen"
              : "Benachrichtigen, wenn ich aufgerufen werde"}
        </button>
      )}
      <p role="status">
        {active &&
          (mode === "push"
            ? "Du bekommst eine Nachricht, sobald du an einen Tisch gerufen wirst, auch bei gesperrtem Handy. Sie kann sich verspäten: Achte weiter auf die Ansage."
            : "Du bekommst eine Nachricht, sobald du an einen Tisch gerufen wirst. Lass die Seite dafür geöffnet.")}
        {!active &&
          mode === "push" &&
          "Auch bei gesperrtem Handy. Die Nachricht läuft verschlüsselt über den Push-Dienst deines Browsers, z. B. von Google oder Apple. Nach dem Turnier wird deine Anmeldung gelöscht."}
      </p>
      {(toggle.isError || toggle.data) && (
        <p role="alert" className="mt-2 text-destructive">
          {toggle.data ?? "Das hat nicht geklappt. Prüfe dein Internet, oder versuch es mit einem anderen Browser."}
        </p>
      )}
    </div>
  );
}
