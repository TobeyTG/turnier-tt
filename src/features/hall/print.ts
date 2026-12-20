import { commands } from "@/bindings";

/** Prints the first page of a generated PDF on the tournament's printer (Windows only). */
async function printPdf(path: string, printer: string, paper: "A4" | "A5") {
  await commands.printPdf({
    id: `"${printer}"`,
    path,
    print_setting: `-print-settings 1-1,${paper},simplex,noscale,portrait,1x`,
    remove_after_print: true,
  });
}

export async function printMatchSheet(matchId: number, printer: string) {
  await printPdf(await commands.generateMatchSheet(matchId), printer, "A5");
}

export async function printTestPage(printer: string) {
  await printPdf(await commands.generateTestSheet(), printer, "A4");
}
