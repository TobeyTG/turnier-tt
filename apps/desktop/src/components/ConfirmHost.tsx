import { useSyncExternalStore } from "react";
import { useLastDefined } from "@/hooks/useLastDefined";
import { confirmStore } from "@/utils/confirm";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function ConfirmHost() {
  const request = useSyncExternalStore(confirmStore.subscribe, confirmStore.get);
  const shown = useLastDefined(request);
  const answer = (ok: boolean) => {
    request?.resolve(ok);
    confirmStore.set(undefined);
  };
  return (
    <AlertDialog open={!!request} onOpenChange={(open) => !open && answer(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{shown?.title}</AlertDialogTitle>
          <AlertDialogDescription>{shown?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => answer(false)}>{shown?.cancelLabel ?? "Abbrechen"}</AlertDialogCancel>
          <AlertDialogCancel
            variant={shown?.destructive === false ? "default" : "destructive"}
            onClick={() => answer(true)}
          >
            {shown?.confirmLabel}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
