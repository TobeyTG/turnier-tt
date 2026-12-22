import { commands } from "@/bindings";

export const printMatchSheet = (matchId: number, printer: string) => commands.printMatchSheet(matchId, printer);

export const printTestPage = (printer: string) => commands.printTestSheet(printer);
