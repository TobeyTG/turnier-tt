/** Calls a backend command directly, to set up data the test is not about. */
type Internals = { invoke: (command: string, args: unknown) => Promise<unknown> };

export async function invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  return browser.execute(
    (c: string, a: Record<string, unknown>) =>
      (window as unknown as Record<string, Internals>)["__TAURI_INTERNALS__"].invoke(c, a),
    command,
    args,
  ) as Promise<T>;
}

export async function goTo(path: string) {
  await browser.execute((p: string) => {
    history.pushState({}, "", p);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

/** The form control a visible `<label>` points to. */
export async function byLabel(label: string) {
  const id = await $(`label=${label}`).getAttribute("for");
  return $(`[id="${id}"]`);
}

/** Picks an option of a Base UI select; `trigger` finds the select's button. */
export async function choose(trigger: ChainablePromiseElement, option: string) {
  await trigger.click();
  await $(`[role="option"]*=${option}`).click();
}

export async function dragTo(source: ChainablePromiseElement, target: ChainablePromiseElement) {
  await browser
    .action("pointer")
    .move({ origin: await source })
    .down()
    .move({ origin: await source, x: 10, y: 10, duration: 100 })
    .move({ origin: await target, duration: 300 })
    .up()
    .perform();
}

export async function seedDivisionWithPlayers(name: string, players: number) {
  await invoke("create_division", { division: { name, win_sets: 3, date: new Date().toISOString() } });
  const divisions = await invoke<{ id: number; name: string }[]>("get_divisions");
  const division = divisions.find((d) => d.name === name)!;
  for (let i = 1; i <= players; i++) {
    await invoke("save_player", {
      id: null,
      player: {
        first_name: `Spieler`,
        last_name: `Nr${i}`,
        club: `Verein ${i}`,
        birth_year: 1990,
        ttr: 2000 - i * 10,
        gender: "men",
      },
      divisionIds: [division.id],
    });
  }
  return division.id;
}
