import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { commands } from "@/bindings";
import { InputField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/utils/cn";
import { errorMessage } from "@/utils/errorMessage";
import { DEFAULT_LIVE_HOST, tournamentSchema, type TournamentValues } from "../lib/tournamentSchema";

export function LiveCard() {
  const { control, getValues, setValue } = useFormContext<TournamentValues>();
  const [on, selfScoring] = useWatch({ control, name: ["sync_data", "self_scoring"] });
  const selfScoringId = useId();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Turnier-TT Live</CardTitle>
        <CardDescription>Gruppen, KO-Bäume und Ergebnisse für alle auf dem Handy.</CardDescription>
        <CardAction>
          <Switch
            aria-label="Ergebnisse live übertragen"
            checked={on}
            onCheckedChange={(checked) => {
              setValue("sync_data", checked, { shouldDirty: true });
              if (checked) return;
              setValue("self_scoring", false, { shouldDirty: true });
              // The fields disappear; an invalid one would block saving without a word.
              for (const name of ["live_url", "sync_token"] as const)
                if (!tournamentSchema.shape[name].safeParse(getValues(name)).success)
                  setValue(name, "", { shouldDirty: true, shouldValidate: true });
            }}
          />
        </CardAction>
      </CardHeader>
      {on && (
        <CardContent className="flex flex-col gap-5">
          <Server />
          <div className="flex items-start justify-between gap-6 border-t pt-5">
            <div className="flex flex-col gap-1">
              <label htmlFor={selfScoringId} className="font-medium">
                Spieler melden Ergebnisse selbst
              </label>
              <p className="text-muted-foreground">
                {selfScoring
                  ? "Teile die PIN-Zettel aus: Spieler → … → PIN-Zettel drucken."
                  : "Am Handy mit PIN, der Gegner bestätigt."}
              </p>
            </div>
            <Controller
              control={control}
              name="self_scoring"
              render={({ field }) => (
                <Switch id={selfScoringId} checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function Server() {
  const {
    control,
    register,
    setValue,
    trigger,
    formState: { errors },
  } = useFormContext<TournamentValues>();
  const [url, key] = useWatch({ control, name: ["live_url", "sync_token"] }).map((value) => value.trim());
  const [own, setOwn] = useState(url !== "" || key !== "");
  const [tested, setTested] = useState({ url, key });
  const connection = useQuery({
    queryKey: ["live-connection", tested],
    queryFn: () => commands.testConnection(tested.url, tested.key).then(() => "", errorMessage),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    networkMode: "always",
  });

  const test = async () => {
    if (!(await trigger(["live_url", "sync_token"]))) return;
    if (tested.url === url && tested.key === key) void connection.refetch();
    else setTested({ url, key });
  };
  // Closed means the default server, so a hidden address or key never stays in use.
  const toggle = () => {
    if (own) {
      setValue("live_url", "", { shouldDirty: true, shouldValidate: true });
      setValue("sync_token", "", { shouldDirty: true, shouldValidate: true });
      setTested({ url: "", key: "" });
    }
    setOwn(!own);
  };

  const host = url.replace(/^https?:\/\//, "").replace(/\/.*$/, "") || DEFAULT_LIVE_HOST;
  const changed = tested.url !== url || tested.key !== key;
  const status = changed
    ? { dot: "bg-muted-foreground/40", text: "Noch nicht geprüft" }
    : connection.isFetching || connection.data === undefined
      ? { dot: "animate-pulse bg-muted-foreground/40", text: "Verbindung wird geprüft …" }
      : connection.data
        ? { dot: "bg-destructive", text: connection.data }
        : { dot: "bg-primary", text: "Verbindung steht" };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate font-medium">{host}</span>
          <p role="status" className="flex items-baseline gap-2 text-muted-foreground">
            <span className={cn("size-2 shrink-0 rounded-full", status.dot)} />
            {status.text}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" aria-expanded={own} onClick={toggle}>
            Eigener Server
            <ChevronDown className={own ? "rotate-180" : undefined} />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void test()}
            disabled={connection.isFetching && !changed}
          >
            Verbindung testen
          </Button>
        </div>
      </div>
      {own && (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <InputField
            label="Adresse"
            type="url"
            autoComplete="off"
            placeholder="https://live.meinverein.de"
            error={errors.live_url}
            {...register("live_url")}
          />
          <InputField
            label="Zugangsschlüssel"
            type="password"
            autoComplete="off"
            placeholder="Nur falls der Server einen verlangt"
            error={errors.sync_token}
            {...register("sync_token")}
          />
        </div>
      )}
    </div>
  );
}
