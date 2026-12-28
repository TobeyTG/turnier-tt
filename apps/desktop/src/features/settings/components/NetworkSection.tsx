import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { commands, type NetworkStatus_Serialize } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { networkQuery } from "@/queries";
import { cn } from "@/utils/cn";
import { SettingsSection } from "./SettingsSection";

export function NetworkSection() {
  const { data: network } = useSuspenseQuery(networkQuery);
  const queryClient = useQueryClient();
  const update = (status: NetworkStatus_Serialize) => queryClient.setQueryData(networkQuery.queryKey, status);
  const [address, setAddress] = useState("");
  const [typedCode, setCode] = useState<string>();
  const last = network.last_host;
  const code = typedCode ?? last?.code ?? "";

  const hosting = useMutation({ mutationFn: (on: boolean) => commands.setHosting(on), onSuccess: update });
  const connect = useMutation({
    mutationFn: (host: { address: string; code: string }) => commands.connectHost(host.address, host.code),
    onSuccess: (status) => {
      update(status);
      setAddress("");
      setCode(undefined);
      toast.success(`Verbunden mit ${status.host}`);
    },
  });
  const disconnect = useMutation({ mutationFn: () => commands.disconnectHost(), onSuccess: update });
  const forget = useMutation({ mutationFn: () => commands.forgetLastHost(), onSuccess: update });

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
          <strong>Dieser Rechner ist der Hauptrechner.</strong> Gib Adresse und Code am anderen Rechner an dieser Stelle
          ein und vergleiche das Prüfzeichen.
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
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          connect.mutate({ address, code });
        }}
      >
        <p className="font-medium">Das Turnier liegt auf einem anderen Rechner</p>
        {last && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => connect.mutate(last)} disabled={connect.isPending}>
              Wieder verbinden mit {last.address}
            </Button>
            <ConfirmButton
              variant="ghost"
              title="Hauptrechner vergessen?"
              description={`Dieser Rechner merkt sich Adresse und Code von ${last.address} nicht mehr. Zum Verbinden musst du beides wieder am Hauptrechner ablesen.`}
              confirmLabel="Vergessen"
              onConfirm={() => forget.mutate()}
              disabled={forget.isPending || connect.isPending}
            >
              Vergessen
            </ConfirmButton>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="network-address">Adresse des Hauptrechners</FieldLabel>
            <Input
              id="network-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="192.168.1.20"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="network-code">Code</FieldLabel>
            <Input id="network-code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <FieldDescription>
          {last
            ? "Hat der Hauptrechner eine neue Adresse, gib nur sie ein. Der Code ist noch der vom letzten Mal."
            : "Adresse und Code stehen am Hauptrechner an dieser Stelle."}
        </FieldDescription>
        <div>
          <Button type="submit" variant="outline" disabled={!address.trim() || !code.trim() || connect.isPending}>
            Verbinden
          </Button>
        </div>
      </form>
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
