import { invokeWithErrorHandling } from "./invoke";
import { Printer, PrintFileOptions, PrintSettings } from "@/types/print";

export async function getPrinters(): Promise<Printer[]> {
  return await JSON.parse(await invokeWithErrorHandling<string>("get_printers"));
}

export async function printfile(options: PrintFileOptions): Promise<void> {
  if (options.id == undefined && options.name == undefined) throw new Error("print_file require id | name as string");
  if (options.path == undefined && options.file == undefined)
    throw new Error("print_file require parameter path as string | file as Buffer");
  let id: string | undefined = "";
  if (options.id != undefined) id = options.id;
  const printerSettings: PrintSettings = {
    paper: "A4",
    method: "simplex",
    scale: "noscale",
    orientation: "portrait",
    repeat: 1,
  };

  if (typeof options?.print_setting?.paper != "undefined") printerSettings.paper = options.print_setting.paper;
  if (typeof options?.print_setting?.method != "undefined") printerSettings.method = options.print_setting.method;
  if (typeof options?.print_setting?.scale != "undefined") printerSettings.scale = options.print_setting.scale;
  if (typeof options?.print_setting?.orientation != "undefined")
    printerSettings.orientation = options.print_setting.orientation;
  if (typeof options?.print_setting?.repeat != "undefined") printerSettings.repeat = options.print_setting.repeat;
  if (typeof options?.print_setting?.range != "undefined") printerSettings.range = options.print_setting.range;
  if (typeof options.path != "undefined") {
    if (options.path.split(".").length <= 1) throw new Error("File not supported");
    if (options.path.split(".").pop() != "pdf") throw new Error("File not supported");
  }
  let rangeStr = "";
  if (printerSettings.range) {
    if (typeof printerSettings.range == "string") {
      if (!new RegExp(/^[0-9,]+$/).test(printerSettings.range)) throw new Error("Invalid range value ");
      rangeStr =
        printerSettings.range[printerSettings.range.length - 1] != ","
          ? printerSettings.range
          : printerSettings.range.substring(0, printerSettings.range.length - 1);
    } else if (printerSettings.range.from) {
      rangeStr = `${printerSettings.range.from}-${printerSettings.range.to}`;
    }
  }

  const printerSettingStr = `-print-settings ${rangeStr},${printerSettings.paper},${printerSettings.method},${printerSettings.scale},${printerSettings.orientation},${printerSettings.repeat}x`;

  const optionsParams: unknown = {
    id: `"${id}"`,
    path: options.path,
    print_setting: printerSettingStr,
    remove_after_print: options.remove_temp,
  };
  return await invokeWithErrorHandling<void>("print_pdf", { options: optionsParams });
}

export async function generateMatchSheet(id: number) {
  return await invokeWithErrorHandling<string>("generate_match_sheet", { id: id });
}

export async function generateTestSheet() {
  return await invokeWithErrorHandling<string>("generate_test_sheet");
}
