import { goTo, invoke } from "../helpers.ts";

const host = "http://127.0.0.1:7373";
const call = (path: string, code: string, body?: unknown) =>
  fetch(`${host}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${code}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("network", () => {
  let code = "";

  it("lets other computers in with the code only", async () => {
    await goTo("/settings");
    await $("label=Andere Rechner verbinden lassen (Hauptrechner)").click();
    code = await $('[aria-label="Beitritts-Code"]').getText();
    expect(code).toMatch(/^\d{8}$/);

    expect((await call("/ping", "falsch")).status).toBe(401);
    expect((await call("/ping", code)).status).toBe(200);
  });

  it("runs another computer's commands and shows the change at once", async () => {
    const reply = await call("/cmd/create_division", code, {
      division: { name: "Netz Herren", win_sets: 3, date: "2026-12-20" },
    });
    expect(await reply.json()).toEqual({ ok: null });
    await goTo("/divisions");
    await expect($("td=Netz Herren")).toBeDisplayed();

    const refused = await (await call("/cmd/truncate_all_tables", code, {})).json();
    expect(refused.err.message).toBe("Das geht nur am Hauptrechner selbst.");
  });

  it("connects to a host and sends its commands there", async () => {
    await expect(invoke("connect_host", { address: "127.0.0.1", code: "falsch" })).rejects.toThrow(
      "Der Hauptrechner nimmt diesen Code nicht an.",
    );
    // This computer is its own host here: its commands go out over the network and come back.
    await invoke("connect_host", { address: "127.0.0.1", code });
    await expect($("span=Verbunden mit 127.0.0.1")).toBeDisplayed();
    await expect(invoke("truncate_all_tables")).rejects.toThrow("Das geht nur am Hauptrechner selbst.");
    await goTo("/divisions");
    await expect($("td=Netz Herren")).toBeDisplayed();

    await goTo("/settings");
    await $("button=Verbindung trennen").click();
    await expect($("span=Verbunden mit 127.0.0.1")).not.toBeDisplayed();
  });

  it("keeps the code when hosting is switched off and on", async () => {
    const hosting = $("label=Andere Rechner verbinden lassen (Hauptrechner)");
    await hosting.click();
    await expect($('[aria-label="Beitritts-Code"]')).not.toBeDisplayed();
    await expect(call("/ping", code)).rejects.toThrow();
    await hosting.click();
    await expect($('[aria-label="Beitritts-Code"]')).toHaveText(code);
    await hosting.click();
  });
});
