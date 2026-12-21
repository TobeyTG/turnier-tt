import { useId, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands, type NetworkStatus_Serialize } from "@/bindings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { networkQuery } from "@/queries";

/** Several computers on one tournament: this one is the host, or works on another one's data. */
export function NetworkCard() {
  const { data: network } = useSuspenseQuery(networkQuery);
  const queryClient = useQueryClient();
  const update = (status: NetworkStatus_Serialize) => queryClient.setQueryData(networkQuery.queryKey, status);
  const hostingId = useId();
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");

  const hosting = useMutation({ mutationFn: (on: boolean) => commands.setHosting(on), onSuccess: update });
  const connect = useMutation({
    mutationFn: () => commands.connectHost(address, code),
    onSuccess: (status) => {
      update(status);
      toast.success(`Verbunden mit ${status.host}`);
    },
  });
  const disconnect = useMutation({ mutationFn: () => commands.disconnectHost(), onSuccess: update });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Netzbetrieb</CardTitle>
        <CardDescription>
          Mehrere Rechner im selben Netz arbeiten an einem Turnier. Die Daten liegen auf dem Hauptrechner.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {network.host ? (
          <FieldGroup className="gap-3">
            <p className="text-sm">
              Dieser Rechner arbeitet am Turnier des Hauptrechners <strong>{network.host}</strong>
              {network.connected ? "." : " – die Verbindung ist gerade unterbrochen."}
            </p>
            <p className="text-sm text-muted-foreground">
              Prüfzeichen <span className="font-mono text-foreground">{network.fingerprint}</span> – muss am
              Hauptrechner genauso stehen.
            </p>
            <div>
              <Button variant="outline" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
                Verbindung trennen
              </Button>
            </div>
          </FieldGroup>
        ) : (
          <FieldGroup className="gap-6">
            <Field orientation="horizontal">
              <Switch
                id={hostingId}
                checked={network.hosting}
                onCheckedChange={(on) => hosting.mutate(on)}
                disabled={hosting.isPending}
              />
              <FieldLabel htmlFor={hostingId}>Andere Rechner verbinden lassen (Hauptrechner)</FieldLabel>
            </Field>
            {network.hosting && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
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
            )}
            {!network.hosting && (
              <form
                className="flex flex-col gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  connect.mutate();
                }}
              >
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
                  <FieldDescription>Adresse und Code stehen am Hauptrechner an dieser Stelle.</FieldDescription>
                </Field>
                <div>
                  <Button type="submit" disabled={!address.trim() || !code.trim() || connect.isPending}>
                    Verbinden
                  </Button>
                </div>
              </form>
            )}
          </FieldGroup>
        )}
      </CardContent>
    </Card>
  );
}

/** In the header: which tournament this computer works on, when that is not its own. */
export function NetworkBadge() {
  const { data: network } = useSuspenseQuery(networkQuery);
  if (network.host)
    return (
      <span className={`text-xs ${network.connected ? "text-muted-foreground" : "font-medium text-destructive"}`}>
        {network.connected ? `Verbunden mit ${network.host}` : `Keine Verbindung zu ${network.host}`}
      </span>
    );
  if (network.hosting) return <span className="text-xs text-muted-foreground">Hauptrechner · {network.address}</span>;
  return null;
}
