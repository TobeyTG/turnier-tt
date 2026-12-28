import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { commands, type NetworkStatus_Serialize } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { networkQuery } from "@/queries";
import { cn } from "@/utils/cn";
import { ConnectForm } from "./ConnectForm";
import { SettingsSection } from "./SettingsSection";

export function NetworkSection() {
  const { data: network } = useSuspenseQuery(networkQuery);
  const queryClient = useQueryClient();
  const update = (status: NetworkStatus_Serialize) => queryClient.setQueryData(networkQuery.queryKey, status);

  const hosting = useMutation({ mutationFn: (on: boolean) => commands.setHosting(on), onSuccess: update });
  const disconnect = useMutation({ mutationFn: () => commands.disconnectHost(), onSuccess: update });

  const description =
    "Mehrere Rechner im selben Netz arbeiten an einem Turnier. Die Daten liegen auf dem Hauptrechner.";
  if (network.host)
    return (
      <SettingsSection title="Netzbetrieb" description={description}>
        <p>
          Dieser Rechner arbeitet am Turnier des Hauptrechners <strong>{network.host}</strong>
          {network.connected ? "." : " – die Verbindung ist gerade unterbrochen."}
        </p>
        <p className="text-muted-foreground">
          Prüfzeichen <span className="font-mono text-foreground">{network.fingerprint}</span> – muss am Hauptrechner
          genauso stehen.
        </p>
        <div>
          <ConfirmButton
            variant="outline"
            title="Verbindung trennen?"
            description={`Dieser Rechner zeigt dann wieder seine eigenen Daten. Das Turnier auf ${network.host} bleibt, wie es ist. Über „Wieder verbinden“ kommst du zurück, solange er den Netzbetrieb geöffnet hat.`}
            confirmLabel="Trennen"
            onConfirm={() => disconnect.mutate()}
            disabled={disconnect.isPending}
          >
            Verbindung trennen
          </ConfirmButton>
        </div>
      </SettingsSection>
    );
  if (network.hosting)
    return (
      <SettingsSection title="Netzbetrieb" description={description}>
        <p>
          <strong>Dieser Rechner ist der Hauptrechner.</strong> Am anderen Rechner erscheint er an dieser Stelle in
          einer Liste. Vergleiche dort das Prüfzeichen und gib den Code ein. Erscheint er nicht, gib dort seine Adresse
          selbst ein.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          <dt className="text-muted-foreground">Adresse</dt>
          <dd className="font-mono">{network.address ?? "kein Netz gefunden"}</dd>
          <dt className="text-muted-foreground">Code</dt>
          <dd className="font-mono" aria-label="Beitritts-Code">
            {network.code}
          </dd>
          <dt className="text-muted-foreground">Prüfzeichen</dt>
          <dd className="font-mono" aria-label="Prüfzeichen">
            {network.fingerprint}
          </dd>
        </dl>
        <div>
          <ConfirmButton
            variant="outline"
            title="Netzbetrieb beenden?"
            description="Verbundene Rechner verlieren sofort den Zugriff auf dieses Turnier und zeigen wieder ihre eigenen Daten. Hier bleibt alles, wie es ist."
            confirmLabel="Beenden"
            onConfirm={() => hosting.mutate(false)}
            disabled={hosting.isPending}
          >
            Netzbetrieb beenden
          </ConfirmButton>
        </div>
      </SettingsSection>
    );
  return (
    <SettingsSection title="Netzbetrieb" description={description}>
      <div className="flex flex-col items-start gap-2">
        <p className="font-medium">Das Turnier liegt auf diesem Rechner</p>
        <Button variant="outline" onClick={() => hosting.mutate(true)} disabled={hosting.isPending}>
          Für andere Rechner öffnen
        </Button>
      </div>
      <ConnectForm last={network.last_host} />
    </SettingsSection>
  );
}

export function NetworkBadge() {
  const { data: network } = useSuspenseQuery(networkQuery);
  if (!network.host && !network.hosting) return null;
  const lost = network.host && !network.connected;
  return (
    <Link
      to="/settings/computer"
      className={cn(
        "text-xs underline-offset-2 hover:underline",
        lost ? "font-medium text-destructive" : "text-muted-foreground",
      )}
    >
      <span>
        {lost
          ? `Keine Verbindung zu ${network.host}`
          : network.host
            ? `Verbunden mit ${network.host}`
            : `Hauptrechner · ${network.address ?? "kein Netz"}`}
      </span>
    </Link>
  );
}
