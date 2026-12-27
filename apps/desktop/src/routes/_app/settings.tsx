import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { version } from "@/features/changelog/lib/version";
import { SettingsTabs } from "@/features/settings/components/SettingsTabs";

export const Route = createFileRoute("/_app/settings")({
  staticData: { title: "Einstellungen" },
  component: SettingsLayout,
});

function SettingsLayout() {
  return (
    <div className="flex max-w-4xl flex-1 flex-col">
      <PageHeader title="Einstellungen" description="Änderungen speichert Turnier-TT von selbst." />
      <SettingsTabs />
      <Outlet />
      <p className="mt-auto border-t pt-4 text-xs text-muted-foreground">
        Turnier-TT {version} ·{" "}
        <Link to="/changelog" className="underline underline-offset-2 hover:text-foreground">
          Neuigkeiten
        </Link>
      </p>
    </div>
  );
}
