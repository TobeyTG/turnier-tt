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

/** How long leaving the page waits for a field to save before it asks. */
const PATIENCE = 4000;

/**
 * Text fields of the tournament that save when they are left. Asks before the page goes with one that cannot be.
 * `onShow` brings the fields back on the page if they can be hidden.
 */
export function useAutosave(names: readonly TextName[], onShow?: () => void) {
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

  const running = useRef(new Map<TextName, { typed: unknown; done: Promise<boolean> }>());
  /** False if the field stays unsaved. */
  const commit = (name: TextName) => {
    const typed = form.getValues(name);
    const before = running.current.get(name);
    // Enter, leaving the field and leaving the page come right after each other.
    if (before && Object.is(before.typed, typed)) return before.done;
    const done = (before?.done ?? Promise.resolve(true)).then(() => saveField(name));
    running.current.set(name, { typed, done });
    void done.finally(() => {
      if (running.current.get(name)?.done === done) running.current.delete(name);
    });
    return done;
  };

  const focus = (name: TextName) => {
    onShow?.();
    // Once a dialog has given the focus back.
    setTimeout(() => form.setFocus(name), 200);
  };

  /** Why each field that is still unsaved could not be saved. */
  const saveAll = async () => {
    const problems = new Map<TextName, string>();
    const isUnsaved = (name: TextName) => form.getFieldState(name).isDirty && !problems.has(name);
    // Again until nothing is left: one can go on typing while it saves.
    for (let name = names.find(isUnsaved); name; name = names.find(isUnsaved)) {
      const result = await Promise.race([commit(name), new Promise<"slow">((r) => setTimeout(r, PATIENCE, "slow"))]);
      if (result === "slow") problems.set(name, "Der Hauptrechner antwortet nicht");
      else if (!result) problems.set(name, form.getFieldState(name).error?.message ?? "Unbekannter Fehler");
    }
    return problems;
  };

  const mayLeave = async () => {
    const problems = await saveAll();
    const [first] = problems.keys();
    if (!first) return true;
    const leave = await confirm({
      title: "Änderung verwerfen?",
      description: [...problems]
        .map(([name, problem]) => `„${textLabels[name]}“ ist nicht gespeichert: ${problem.replace(/\.$/, "")}.`)
        .join(" "),
      confirmLabel: "Änderung verwerfen",
      cancelLabel: "Zurück zum Feld",
    });
    if (!leave) focus(first);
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

  return { form, commit, field, focus };
}
