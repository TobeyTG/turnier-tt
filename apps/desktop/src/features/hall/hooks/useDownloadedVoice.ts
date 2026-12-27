import { useEffect } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { commands, events } from "@/bindings";
import { downloadedVoiceQuery } from "@/queries";
import { downloadedVoice } from "../lib/announcementSettings";
import { useAnnouncementSettings } from "./useAnnouncementSettings";

/** The optional voice: whether it is here, and how to get or remove it. */
export function useDownloadedVoice() {
  const queryClient = useQueryClient();
  // Asks again whenever the page opens: an installation goes on while nobody listens to its progress.
  const { data } = useSuspenseQuery({ ...downloadedVoiceQuery, refetchOnMount: "always" });
  const [settings, update] = useAnnouncementSettings();

  useEffect(() => {
    const listening = events.voiceProgress.listen(({ payload: progress }) =>
      queryClient.setQueryData(downloadedVoiceQuery.queryKey, (voice) => voice && { ...voice, progress }),
    );
    return () => void listening.then((stop) => stop());
  }, [queryClient]);

  const install = useMutation({
    mutationFn: () => commands.installVoice(),
    onSuccess: (installed) => {
      if (!installed) return;
      queryClient.setQueryData(downloadedVoiceQuery.queryKey, { installed: true, progress: null });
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

  const cancel = useMutation({ mutationFn: () => commands.cancelVoice() });

  return { ...data, install, cancel, remove };
}
