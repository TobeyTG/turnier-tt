import { useEffect, useEffectEvent, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useForm } from "react-hook-form";
import { tournamentQuery } from "@/queries";
import { confirm } from "@/utils/confirm";
import { errorMessage } from "@/utils/errorMessage";
import { textLabels, type TextName, textsOf, textsSchema, type TournamentTexts } from "../lib/tournamentSchema";
import { useSaveTournament } from "./useSaveTournament";

/** Text fields of the tournament that save when they are left. Asks before the page goes with one that cannot be. */
export function useAutosave(names: readonly TextName[]) {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const save = useSaveTournament({ shownAtField: true });
  const [saved, setSaved] = useState<{ name: TextName }>();
  const form = useForm<TournamentTexts>({
    resolver: zodResolver(textsSchema),
    mode: "onTouched",
    values: textsOf(tournament),
    // A change from another computer must not take away what is being typed here, nor why it was not saved.
    resetOptions: { keepDirtyValues: true, keepErrors: true },
  });
  // Without reading `dirtyFields` here, the form would not keep track of it.
  const { errors, dirtyFields } = form.formState;
  const unsaved = names.some((name) => dirtyFields[name]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(undefined), 2500);
    return () => clearTimeout(timer);
  }, [saved]);

  const saveField = async (name: TextName) => {
    if (!form.getFieldState(name).isDirty) return true;
    if (!(await form.trigger(name))) return false;
    const typed = form.getValues(name);
    const value = textsSchema.shape[name].parse(typed);
    try {
      await save.mutateAsync({ [name]: value });
    } catch (error) {
      form.setError(name, { type: "server", message: errorMessage(error) });
      return false;
    }
    const now = form.getValues(name);
    form.resetField(name, { defaultValue: value });
    if (!Object.is(now, typed)) form.setValue(name, now, { shouldDirty: true });
    setSaved({ name });
    return true;
  };

  // Enter and leaving the field come right after each other; the second finds nothing left to save.
  const last = useRef<Promise<unknown>>(Promise.resolve());
  /** False if the field stays unsaved. */
  const commit = (name: TextName) => {
    const done = last.current.then(() => saveField(name));
    last.current = done;
    return done;
  };

  const mayLeave = async () => {
    const failed: TextName[] = [];
    for (const name of names) if (!(await commit(name))) failed.push(name);
    if (failed.length === 0) return true;
    const leave = await confirm({
      title: "Änderung verwerfen?",
      description: failed
        .map((name) => {
          const { error } = form.getFieldState(name);
          return `„${textLabels[name]}“ ist nicht gespeichert${error?.message ? `: ${error.message}` : ""}.`;
        })
        .join(" "),
      confirmLabel: "Änderung verwerfen",
      cancelLabel: "Zurück zum Feld",
    });
    // Once the dialog has given the focus back.
    if (!leave) setTimeout(() => form.setFocus(failed[0]), 200);
    return leave;
  };

  useBlocker({ enableBeforeUnload: false, shouldBlockFn: async () => !(await mayLeave()) });

  const beforeClose = useEffectEvent(mayLeave);
  // Listening only while something is unsaved: otherwise the window closes without asking the page.
  useEffect(() => {
    if (!unsaved) return;
    const unlisten = getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await beforeClose())) event.preventDefault();
    });
    return () => void unlisten.then((stop) => stop());
  }, [unsaved]);

  const field = (name: TextName) => ({
    ...form.register(name, { onBlur: () => void commit(name), valueAsNumber: name === "table_number" }),
    label: textLabels[name],
    error: errors[name],
    saved: saved?.name === name,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter") void commit(name);
    },
  });

  return { form, commit, field };
}
