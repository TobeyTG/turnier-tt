import { describe, expect, it, vi } from "vitest";
import { errorMessage } from "@/utils/errorMessage";

describe("errorMessage", () => {
  it("passes ordinary messages through", () => {
    expect(errorMessage(new Error("Gruppe fehlt"))).toBe("Gruppe fehlt");
    expect(errorMessage("kaputt")).toBe("kaputt");
  });

  it("explains a refused Tauri permission instead of quoting it", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const raw =
      'event.listen not allowed on window "sheets-blank", webview "sheets-blank", URL: local allowed on: [windows: "main", URL: local]';
    expect(errorMessage(raw)).toBe(
      "Dieses Fenster („sheets-blank“) darf „event.listen“ nicht ausführen. Das ist ein Fehler in Turnier-TT – bitte melden.",
    );
  });
});
