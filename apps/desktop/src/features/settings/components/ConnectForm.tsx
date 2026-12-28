import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { commands, type FoundHost, type LastHost, type NetworkStatus_Serialize } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useLastDefined } from "@/hooks/useLastDefined";
import { hostsQuery, networkQuery } from "@/queries";
import { errorMessage } from "@/utils/errorMessage";

interface Target {
  address: string;
  code: string;
  pin?: string;
}

const nameOf = (host: FoundHost) => host.tournament || "Turnier ohne Namen";

export function ConnectForm({ last }: { last: LastHost | null }) {
  const queryClient = useQueryClient();
  const update = (status: NetworkStatus_Serialize) => queryClient.setQueryData(networkQuery.queryKey, status);
  const { data, error } = useQuery(hostsQuery);
  const found = error ? [] : data;
  const [chosen, setChosen] = useState<FoundHost>();
  const [address, setAddress] = useState("");
  const [typedCode, setCode] = useState<string>();

  const connect = useMutation({
    mutationFn: (host: Target) => commands.connectHost(host.address, host.code, host.pin ?? null),
    onSuccess: (status) => {
      update(status);
      toast.success(`Verbunden mit ${status.host}`);
    },
  });
  const forget = useMutation({
    mutationFn: () => commands.forgetLastHost(),
    onSuccess: update,
  });

  const lastFound =
    last &&
    (found?.find((host) => host.is_last && host.address === last.address) ?? found?.find((host) => host.is_last));
  const lastAddress = lastFound?.address ?? last?.address;
  const others = found?.filter((host) => host !== lastFound);
  const code = typedCode ?? last?.code ?? "";

  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium">Das Turnier liegt auf einem anderen Rechner</p>
      {last && lastAddress && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => connect.mutate({ address: lastAddress, code: last.code })}
            disabled={connect.isPending}
          >
            Wieder verbinden mit {lastAddress}
          </Button>
          <ConfirmButton
            variant="ghost"
            title="Hauptrechner vergessen?"
            description={`Dieser Rechner merkt sich Adresse und Code von ${lastAddress} nicht mehr. Den Code musst du zum Verbinden wieder am Hauptrechner ablesen.`}
            confirmLabel="Vergessen"
            onConfirm={() => forget.mutate()}
            disabled={forget.isPending || connect.isPending}
          >
            Vergessen
          </ConfirmButton>
        </div>
      )}
      {others && others.length > 0 && (
        <ul aria-label="Gefundene Hauptrechner" className="divide-y border-y">
          {others.map((host) => (
            <li key={host.address} className="flex items-center justify-between gap-4 py-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{nameOf(host)}</span>
                <span className="text-muted-foreground">{host.address}</span>
              </span>
              <Button
                variant="outline"
                aria-label={`Verbinden mit ${nameOf(host)}, ${host.address}`}
                onClick={() => setChosen(host)}
              >
                Verbinden
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-muted-foreground empty:hidden">
        {error
          ? errorMessage(error)
          : !found
            ? "Sucht Hauptrechner im Netz…"
            : found.length === 0 &&
              "Noch kein Hauptrechner gefunden, die Suche läuft weiter. Klicke am Hauptrechner in den Einstellungen unter „Dieser Rechner“ auf „Für andere Rechner öffnen“. Ist er schon geöffnet, gib seine Adresse selbst ein."}
      </p>

      <Collapsible>
        <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group -ml-2 text-muted-foreground" />}>
          <ChevronRight className="transition-transform group-data-panel-open:rotate-90" />
          Adresse selbst eingeben
        </CollapsibleTrigger>
        <CollapsibleContent>
          <form
            className="flex flex-col gap-3 pt-2"
            onSubmit={(event) => {
              event.preventDefault();
              connect.mutate({ address, code });
            }}
          >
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
        </CollapsibleContent>
      </Collapsible>
      <CodeDialog
        host={chosen}
        pending={connect.isPending}
        onConnect={(target) => connect.mutate(target)}
        onClose={() => setChosen(undefined)}
      />
    </div>
  );
}

interface CodeDialogProps {
  host: FoundHost | undefined;
  pending: boolean;
  onConnect: (target: Target) => void;
  onClose: () => void;
}

function CodeDialog({ host, pending, onConnect, onClose }: CodeDialogProps) {
  const shown = useLastDefined(host);
  const [code, setCode] = useState("");
  const close = () => {
    setCode("");
    onClose();
  };
  return (
    <Dialog open={!!host} onOpenChange={(open) => !open && !pending && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mit „{shown && nameOf(shown)}“ verbinden</DialogTitle>
          <DialogDescription>
            Vergleiche zuerst das Prüfzeichen mit dem am Hauptrechner. Ist es ein anderes, gib den Code nicht ein: Dann
            meldet sich ein fremdes Gerät.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (host) onConnect({ address: host.address, code, pin: host.pin });
          }}
        >
          <p id="host-fingerprint">
            Prüfzeichen <span className="font-mono">{shown?.fingerprint}</span>
          </p>
          <Field>
            <FieldLabel htmlFor="host-code">Code vom Hauptrechner</FieldLabel>
            <Input
              id="host-code"
              aria-describedby="host-fingerprint"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
            />
          </Field>
          <Button type="submit" disabled={!code.trim() || pending}>
            {pending ? "Verbindet…" : "Verbinden"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
