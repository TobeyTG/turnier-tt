import { goTo, invoke } from "../helpers.ts";

// The host's certificate is its own, not signed by an authority.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const host = "https://127.0.0.1:7373";
const call = (path: string, code: string, body?: unknown) =>
  fetch(`${host}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${code}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("network", () => {
  let code = "";

  it("lets other computers in with the code only", async () => {
    await goTo("/settings/computer");
    await $("button=Für andere Rechner öffnen").click();
    code = await $('[aria-label="Beitritts-Code"]').getText();
    expect(code).toMatch(/^\d{8}$/);

    expect((await call("/ping", "falsch")).status).toBe(401);
    expect((await call("/ping", code)).status).toBe(200);
    // Nothing travels unencrypted.
    await expect(fetch("http://127.0.0.1:7373/ping")).rejects.toThrow();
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
    type Tournament = { uuid: string; sync_token: string };
    const own = await invoke<Tournament>("get_tournament");
    await invoke("change_tournament", { uuid: own.uuid, change: { sync_token: "geheim-123" } });
    await goTo("/settings/computer");
    const fingerprint = await $('[aria-label="Prüfzeichen"]').getText();
    expect(fingerprint).toMatch(/^[0-9A-F]{4}( [0-9A-F]{4}){3}$/);

    // This computer is its own host here: its commands go out over the network and come back.
    await invoke("connect_host", { address: "127.0.0.1", code });
    await expect($("span=Verbunden mit 127.0.0.1")).toBeDisplayed();
    await expect($(`span=${fingerprint}`)).toBeDisplayed();

    // The live sync key stays at the host, and saving the settings there keeps it.
    const seen = await invoke<Tournament>("get_tournament");
    expect(seen.sync_token).toBe("••••••••");
    await invoke("change_tournament", { uuid: seen.uuid, change: seen });
    await expect(invoke("truncate_all_tables")).rejects.toThrow("Das geht nur am Hauptrechner selbst.");
    await goTo("/divisions");
    await expect($("td=Netz Herren")).toBeDisplayed();

    await goTo("/settings/computer");
    await $('[role="tab"]=Daten').click();
    await expect($("p*=Die Daten liegen auf dem Hauptrechner 127.0.0.1")).toBeDisplayed();
    await expect($("button=Alle Daten löschen")).not.toBeExisting();
    await $("a=Verbunden mit 127.0.0.1").click();
    await $("button=Verbindung trennen").click();
    await $('[role="alertdialog"]').$("button=Trennen").click();
    // Not "no longer displayed": the same element stays and only gets this new text.
    await expect($("span*=Hauptrechner ·")).toBeDisplayed();
    expect((await invoke<Tournament>("get_tournament")).sync_token).toBe("geheim-123");
  });

  it("connects to the last host again until it is told to forget it", async () => {
    // Only a computer that is not a host itself offers it.
    await invoke("set_hosting", { hosting: false });
    await goTo("/settings/computer");
    await $("button=Wieder verbinden mit 127.0.0.1").click();
    await expect($("div*=ist nicht erreichbar")).toBeDisplayed();

    await $("button=Vergessen").click();
    await $('[role="alertdialog"]').$("button=Vergessen").click();
    await expect($("button=Wieder verbinden mit 127.0.0.1")).not.toBeExisting();
    await expect($("#network-code")).toHaveValue("");
    await invoke("set_hosting", { hosting: true });

    await invoke("connect_host", { address: "127.0.0.1", code });
    await invoke("disconnect_host");
    // The remembered code and certificate still fit.
    await invoke("connect_host", { address: "127.0.0.1", code });
    await expect($("span=Verbunden mit 127.0.0.1")).toBeDisplayed();
    await invoke("disconnect_host");
    await expect($("span*=Hauptrechner ·")).toBeDisplayed();
  });

  it("goes back to its own data when the host stops", async () => {
    await invoke("connect_host", { address: "127.0.0.1", code });
    await expect($("span=Verbunden mit 127.0.0.1")).toBeDisplayed();
    await goTo("/divisions");

    await invoke("set_hosting", { hosting: false });
    await expect($("div*=hat den Netzbetrieb beendet")).toBeDisplayed();
    await expect(browser).toHaveUrl(expect.stringMatching(/\/$/));
    await expect($("span=Verbunden mit 127.0.0.1")).not.toBeDisplayed();

    await invoke("set_hosting", { hosting: true });
    await goTo("/settings/computer");
    await expect($('[aria-label="Beitritts-Code"]')).toHaveText(code);
  });

  it("keeps the code when hosting is switched off and on", async () => {
    await $("button=Netzbetrieb beenden").click();
    await $('[role="alertdialog"]').$("button=Beenden").click();
    await expect($('[aria-label="Beitritts-Code"]')).not.toBeDisplayed();
    await expect(call("/ping", code)).rejects.toThrow();
    await $("button=Für andere Rechner öffnen").click();
    await expect($('[aria-label="Beitritts-Code"]')).toHaveText(code);
  });

  it("locks an address out after five wrong codes", async () => {
    for (let i = 0; i < 5; i++) expect((await call("/ping", `falsch-${i}`)).status).toBe(401);
    expect((await call("/ping", code)).status).toBe(429);
  });
});
