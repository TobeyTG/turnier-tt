import { commands } from "@/bindings";
import type { Division } from "@/types/db";

type Named = Pick<Division, "id" | "name">;

export const printDivision = ({ id, name }: Named) =>
  commands.createWindow(`/print/${id}`, `print-${id}`, `Druck – ${name}`);

export const printDivisionSheets = ({ id, name }: Named) =>
  commands.createWindow(`/sheets?division=${id}`, `sheets-${id}`, `Zettel – ${name}`);
