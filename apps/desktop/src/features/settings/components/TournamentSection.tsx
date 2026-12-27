import { useAutosave } from "../hooks/useAutosave";
import { AutosaveField } from "./AutosaveField";
import { SettingsSection } from "./SettingsSection";

export function TournamentSection() {
  const { field } = useAutosave(["name", "place", "table_number"]);
  return (
    <SettingsSection title="Turnier" description="Name und Ort stehen auf Ausdrucken, Urkunden und Turnier-TT Live.">
      <AutosaveField {...field("name")} />
      <div className="grid items-start gap-4 sm:grid-cols-[1fr_8rem]">
        <AutosaveField {...field("place")} />
        <AutosaveField type="number" {...field("table_number")} />
      </div>
    </SettingsSection>
  );
}
