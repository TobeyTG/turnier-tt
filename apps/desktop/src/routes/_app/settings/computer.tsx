import { createFileRoute } from "@tanstack/react-router";
import { OptionSelect } from "@/components/OptionSelect";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { NetworkSection } from "@/features/settings/components/NetworkSection";
import { SettingsSection } from "@/features/settings/components/SettingsSection";
import { useHiddenPages } from "@/features/settings/hooks/useHiddenPages";
import { hideablePages, type HideablePage } from "@/features/settings/lib/pages";
import { UpdateSettings } from "@/features/updates/components/UpdateSettings";
import { themeLabels, useThemeChoice } from "@/hooks/useTheme";

export const Route = createFileRoute("/_app/settings/computer")({
  staticData: { title: "Dieser Rechner" },
  component: ComputerSettings,
});

function ComputerSettings() {
  const [theme, setTheme] = useThemeChoice();
  const [hidden, toggle] = useHiddenPages();
  return (
    <div>
      <NetworkSection />
      <SettingsSection title="Aussehen" description="Gedrucktes und die Hallenanzeige bleiben hell.">
        <div>
          <OptionSelect options={themeLabels} value={theme} onValueChange={setTheme} aria-label="Aussehen" />
        </div>
      </SettingsSection>
      <SettingsSection
        title="Seiten in der Leiste"
        description="Was links steht, etwa an der Kasse nur Spieler und Kasse. Der Rest bleibt über die Suche (Strg+K) erreichbar."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(hideablePages).map(([page, label]) => (
            <Field key={page} orientation="horizontal">
              <Switch
                id={`page-${page}`}
                checked={!hidden.has(page)}
                onCheckedChange={(checked) => toggle(page as HideablePage, !checked)}
              />
              <FieldLabel htmlFor={`page-${page}`} className="font-normal">
                {label}
              </FieldLabel>
            </Field>
          ))}
        </div>
      </SettingsSection>
      <SettingsSection
        title="Updates"
        description="Dafür fragt Turnier-TT bei GitHub nach. Installiert wird nur, wenn du es willst."
      >
        <UpdateSettings />
      </SettingsSection>
    </div>
  );
}
