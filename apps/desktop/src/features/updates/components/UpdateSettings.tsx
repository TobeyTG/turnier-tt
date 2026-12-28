import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { version } from "@/features/changelog/lib/version";
import { errorMessage } from "@/utils/errorMessage";
import { updateDownloadQuery } from "@/queries";
import { useUpdate } from "../hooks/useUpdate";

export function UpdateSettings() {
  const { data: update, error, isFetching, isSuccess, refetch, auto, setAuto } = useUpdate();
  const { data: download } = useQuery({ ...updateDownloadQuery, refetchOnMount: "always" });
  return (
    <>
      <Field orientation="horizontal">
        <Switch id="update-check" checked={auto} onCheckedChange={setAuto} />
        <FieldLabel htmlFor="update-check" className="font-normal">
          Beim Start nach Updates suchen
        </FieldLabel>
      </Field>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          variant="outline"
          disabled={isFetching || (!!update && typeof download?.progress === "number")}
          onClick={() => void refetch()}
        >
          Jetzt suchen
        </Button>
        <p role="status" className="text-muted-foreground">
          {isFetching ? (
            "Sucht…"
          ) : error ? (
            errorMessage(error)
          ) : update ? (
            <Link to="/changelog" className="text-foreground underline underline-offset-2">
              Version {update.version} ist da
            </Link>
          ) : (
            isSuccess && `Turnier-TT ${version} ist aktuell.`
          )}
        </p>
      </div>
    </>
  );
}
