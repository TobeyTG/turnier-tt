import { createFileRoute } from "@tanstack/react-router";
import { AnnouncementSettings } from "@/features/hall/components/AnnouncementSettings";

export const Route = createFileRoute("/_app/settings/announcements")({
  staticData: { title: "Ansagen" },
  component: () => (
    <div>
      <AnnouncementSettings />
    </div>
  ),
});
