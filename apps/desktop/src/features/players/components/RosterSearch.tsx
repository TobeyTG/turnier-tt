import { useState } from "react";
import { keepPreviousData, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { commands, type RosterPlayer_Serialize as RosterPlayer } from "@/bindings";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroupClear } from "@/components/ui/input-group";
import { rosterSizeQuery } from "@/queries";

const label = (p: RosterPlayer) => `${p.last_name}, ${p.first_name}`;

/** Finds a player in the imported nuLiga/click-TT list by name or club; hidden without a list. */
export function RosterSearch({ onPick }: { onPick: (player: RosterPlayer) => void }) {
  const { data: size } = useSuspenseQuery(rosterSizeQuery);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<RosterPlayer | null>(null);
  const typed = query.trim();
  const { data: found = [] } = useQuery({
    queryKey: ["roster", "search", typed],
    queryFn: () => commands.searchRoster(typed),
    enabled: typed.length >= 2,
    placeholderData: keepPreviousData,
  });
  if (size === 0) return null;

  return (
    <Field className="mb-6">
      <FieldLabel htmlFor="roster-search">Aus der Spielerliste</FieldLabel>
      <Combobox
        items={typed.length >= 2 ? found : []}
        filter={null}
        itemToStringLabel={label}
        value={picked}
        onValueChange={(player: RosterPlayer | null) => {
          setPicked(player);
          if (player) onPick(player);
        }}
        inputValue={query}
        onInputValueChange={setQuery}
        autoHighlight
      >
        <ComboboxInput id="roster-search" placeholder="Name oder Verein" showTrigger={false}>
          {query && (
            <InputGroupClear
              // Tab closes the list, which empties the field and would take the button away under the cursor.
              tabIndex={-1}
              onClear={() => {
                setQuery("");
                // Or the name comes back as soon as the list closes.
                setPicked(null);
              }}
            />
          )}
        </ComboboxInput>
        <ComboboxContent>
          <ComboboxEmpty>{typed.length < 2 ? "Mindestens 2 Zeichen" : "Nichts gefunden"}</ComboboxEmpty>
          <ComboboxList>
            {(p: RosterPlayer) => (
              <ComboboxItem key={p.id} value={p}>
                <span>{label(p)}</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {[p.club, p.birth_year, p.ttr && `TTR ${p.ttr}`].filter(Boolean).join(" · ")}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription>{size.toLocaleString("de")} Spieler. Ein Treffer füllt das Formular aus.</FieldDescription>
    </Field>
  );
}
