import { commands } from "@/bindings";

/** Prints the score sheet on the tournament's printer without a dialog (Windows only; at the host in the network mode). */
export const printMatchSheet = (matchId: number, printer: string) => commands.printMatchSheet(matchId, printer);

export const printTestPage = (printer: string) => commands.printTestSheet(printer);
