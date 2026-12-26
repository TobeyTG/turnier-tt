import { useEffect, useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands, events, type VoiceProgress } from "@/bindings";
import { downloadedVoiceQuery } from "@/queries";
import { downloadedVoice } from "../lib/announcementSettings";
import { useAnnouncementSettings } from "./useAnnouncementSettings";

/** The optional Piper voice: whether it is here, and how to get or remove it. */
export function useDownloadedVoice() {
  const { data } = useSuspenseQuery(downloadedVoiceQuery);
  const [settings, update] = useAnnouncementSettings();
  const [reported, setReported] = useState<VoiceProgress>();

  // Also shows an installation that was started before this page was opened again.
  useEffect(() => {
    const listening = events.voiceProgress.listen(({ payload }) =>
      setReported(payload.step === "Ended" ? undefined : payload),
    );
    return () => void listening.then((stop) => stop());
  }, []);

  const install = useMutation({
    mutationFn: () => commands.installVoice(),
    onSuccess: () => {
      update({ voice: downloadedVoice });
      toast.success("Die Stimme ist bereit");
    },
  });
  const remove = useMutation({
    mutationFn: () => commands.removeVoice(),
    onSuccess: () => {
      if (settings.voice === downloadedVoice) update({ voice: null });
      toast.success("Die Stimme wurde entfernt");
    },
  });

  const progress = reported ?? (install.isPending ? { step: "SettingUp" as const } : undefined);
  return { ...data, progress, install, remove };
}
