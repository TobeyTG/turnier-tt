import { commands } from "@/bindings";

export const printMatchSheet = (matchId: number, printer: string) => commands.printMatchSheet(matchId, printer);

/** Without a printer set up, the sheet opens to print through the system dialog. */
export const printOrOpenSheet = (matchId: number, printer: string) =>
  printer
    ? printMatchSheet(matchId, printer)
    : commands.createWindow(`/sheets?match=${matchId}`, `sheet-${matchId}`, "Schiedsrichterzettel");

export const printTestPage = (printer: string) => commands.printTestSheet(printer);
