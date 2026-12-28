import { useEffect } from "react";
import { useMutation, useMutationState, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { commands, events } from "@/bindings";
import { networkQuery, openMatchesQuery, updateDownloadQuery } from "@/queries";
import { confirm } from "@/utils/confirm";
import { beforeInstalling } from "../lib/beforeInstalling";

const mutationKey = ["update-step"];

/** Downloads the update, and installs it after asking. Both go on while another page is open. */
export function useUpdateSteps(version: string) {
  const queryClient = useQueryClient();
  const { data: openMatches } = useSuspenseQuery(openMatchesQuery);
  const { data: network } = useSuspenseQuery(networkQuery);
  // Asks again whenever the page opens: a download goes on while nobody listens to its progress.
  const { data: state } = useSuspenseQuery({ ...updateDownloadQuery, refetchOnMount: "always" });
  const refresh = () => queryClient.invalidateQueries({ queryKey: updateDownloadQuery.queryKey });
  const download = useMutation({ mutationKey, mutationFn: () => commands.downloadUpdate(), onSettled: refresh });
  const install = useMutation({ mutationKey, mutationFn: () => commands.installUpdate(), onSettled: refresh });
  const cancel = useMutation({ mutationFn: () => commands.cancelUpdate() });
  const last = useMutationState({ filters: { mutationKey }, select: (mutation) => mutation.state.status }).at(-1);

  useEffect(() => {
    const listening = events.updateProgress.listen(({ payload: progress }) =>
      queryClient.setQueryData(updateDownloadQuery.queryKey, (old) => old && { ...old, progress }),
    );
    return () => void listening.then((stop) => stop());
  }, [queryClient]);

  const ready = state.ready === version;
  const pending = last === "pending";

  const askToInstall = async () => {
    const sure = await confirm({
      title: `Turnier-TT ${version} installieren?`,
      description: beforeInstalling(
        openMatches.filter((m) => m.match.table_name).length,
        network.hosting || network.host !== null,
      ),
      confirmLabel: "Installieren",
      cancelLabel: "Später",
      destructive: false,
    });
    if (sure) install.mutate();
  };

  return {
    ready,
    // The mutation is forgotten when the window reloads, the download is not.
    downloading: (pending && !ready) || state.progress !== null,
    installing: state.installing || (pending && ready),
    failed: last === "error",
    progress: state.progress ?? 0,
    download: () => download.mutate(),
    cancel: () => cancel.mutate(),
    askToInstall,
  };
}
