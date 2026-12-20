import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MonitorPlay } from "lucide-react";
import { commands } from "@/bindings";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { divisionsQuery } from "@/queries";

const intervals = { "10": "10 Sekunden", "20": "20 Sekunden", "30": "30 Sekunden", "60": "1 Minute" } as const;

/** Opens a display window per click, e.g. one per beamer, each with its own classes and pace. */
export function DisplayCard() {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const [interval, setPace] = useState<keyof typeof intervals>("20");
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  const shown = divisions.filter((d) => !hidden.has(d.id));

  const open = () => {
    const only = hidden.size ? `&divisions=${shown.map((d) => d.id).join(",")}` : "";
    void commands.createWindow(`/display?interval=${interval}${only}`, `display-${Date.now()}`, "Anzeige Turnier-TT");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Zweiter Bildschirm</CardTitle>
        <CardDescription>
          Gruppen und KO-Bäume im Wechsel, z. B. für einen Beamer in der Halle. Jeder Klick öffnet eine weitere Anzeige.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {divisions.length > 1 && (
          <FieldGroup className="gap-2">
            {divisions.map((division) => (
              <Field key={division.id} orientation="horizontal">
                <Checkbox
                  id={`display-${division.id}`}
                  checked={!hidden.has(division.id)}
                  onCheckedChange={(checked) =>
                    setHidden((current) => {
                      const next = new Set(current);
                      if (checked) next.delete(division.id);
                      else next.add(division.id);
                      return next;
                    })
                  }
                />
                <FieldLabel htmlFor={`display-${division.id}`} className="font-normal">
                  {division.name}
                </FieldLabel>
              </Field>
            ))}
          </FieldGroup>
        )}
        <div className="flex gap-2">
          <OptionSelect options={intervals} value={interval} onValueChange={setPace} aria-label="Wechsel alle" />
          <Button variant="outline" disabled={shown.length === 0} onClick={open}>
            <MonitorPlay />
            Anzeige öffnen
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
