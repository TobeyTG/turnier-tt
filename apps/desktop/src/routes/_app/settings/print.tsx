import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { commands } from "@/bindings";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { useSheetFormat } from "@/features/print/hooks/useSheetFormat";
import { sheetFormatLabels } from "@/features/print/lib/sheetFormat";
import { PrinterSection } from "@/features/settings/components/PrinterSection";
import { SettingsSection } from "@/features/settings/components/SettingsSection";

export const Route = createFileRoute("/_app/settings/print")({
  staticData: { title: "Drucken" },
  component: PrintSettings,
});

function PrintSettings() {
  const [format, setFormat] = useSheetFormat();
  return (
    <div>
      <PrinterSection />
      <SettingsSection
        title="Zettelformat"
        description="Für Schiedsrichterzettel, die du über den Druckdialog druckst. Gilt nur für diesen Rechner."
      >
        <div>
          <OptionSelect
            options={sheetFormatLabels}
            value={format}
            onValueChange={setFormat}
            aria-label="Zettelformat"
          />
        </div>
      </SettingsSection>
      <SettingsSection title="Druckvorschau" description="Alles, was Turnier-TT druckt, mit Beispieldaten.">
        <div>
          <Button
            variant="outline"
            onClick={() => commands.createWindow("/print-preview", "print-preview", "Druckvorschau")}
          >
            <Printer />
            Druckvorschau
          </Button>
        </div>
      </SettingsSection>
    </div>
  );
}
