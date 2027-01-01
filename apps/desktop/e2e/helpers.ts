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
    // A click would hit a dialog or menu that is still fading.
    const still = new CSSStyleSheet();
    still.replaceSync("*, ::before, ::after { animation: none !important; transition: none !important; }");
    document.adoptedStyleSheets = [still];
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

/** With text cut off by CSS: WebKit's `getText` leaves out everything that has `overflow: hidden`. */
export const textOf = async (element: ChainablePromiseElement) =>
  browser.execute((el) => (el as HTMLElement).textContent ?? "", await element);

export async function expectText(element: ChainablePromiseElement, text: string) {
  await browser.waitUntil(async () => (await element.isExisting()) && (await textOf(element)).includes(text), {
    timeoutMsg: `"${text}" never showed up`,
  });
}

/** Without a mouse: Space picks up,the arrow keys choose the target, Space drops. */
export async function dragByKeys(source: ChainablePromiseElement, ...arrows: string[]) {
  await browser.execute((element) => (element as HTMLElement).focus(), await source);
  for (const key of [" ", ...arrows, " "]) {
    await browser.keys(key);
    // The next key counts from where this one has moved the card, once it is drawn there.
    await browser.pause(80);
  }
}

export async function seedDivisionWithPlayers(
  name: string,
  players: number,
  {
    type = "single",
    gender = () => "men",
    settings = {},
  }: { type?: string; gender?: (i: number) => string; settings?: Record<string, unknown> } = {},
) {
  await invoke("create_division", {
    division: { name, division_type: type, win_sets: 3, date: new Date().toISOString(), ...settings },
  });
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
        gender: gender(i),
      },
      divisionIds: [division.id],
    });
  }
  return division.id;
}

type Player = { id: number; first_name: string; last_name: string };

export type MatchDetails = {
  match: {
    id: number;
    done: boolean;
    winner: number | null;
    parent_match_id: number | null;
    planned_at: string | null;
    planned_table: number | null;
  };
  player1: Player | null;
  player2: Player | null;
};

export async function openMatches(divisionId: number) {
  return (await invoke<MatchDetails[]>("get_matches_by_division_id_not_done", { divisionId })).filter(
    (m) => !m.match.done,
  );
}

/** Plays `count` matches in the hall: drag each to table 1, click the table, type the score. */
export async function play(count: number) {
  await goTo("/hall");
  await expect($('[data-testid="table-1"]')).toBeDisplayed();
  for (let i = 0; i < count; i++) {
    await browser.waitUntil(async () => (await $$('[data-testid^="match-"]').length) > 0, {
      timeoutMsg: `match ${i + 1} of ${count} never showed up`,
    });
    const row = $$('[data-testid^="match-"]')[0];
    const id = (await row.getAttribute("data-testid")).replace("match-", "");
    await dragTo(row, $('[data-testid="table-1"]'));
    // Under load the call takes a moment to arrive.
    await $('[aria-label="Ergebnis Tisch 1 eintragen"]').waitForClickable();
    await $('[aria-label="Ergebnis Tisch 1 eintragen"]').click();
    await $("#result-input").setValue(i % 2 ? "5,7,9" : "5 7 9");
    await browser.keys("Enter");
    await expect($('[role="dialog"]')).not.toBeDisplayed();
    await expect($(`[data-testid="match-${id}"]`)).not.toBeExisting();
    await expect($('[aria-label="Tisch 1 frei"]')).toBeExisting();
  }
  await expect($$('[data-testid^="match-"]')).toBeElementsArrayOfSize(0);
}

/** The driver never lets go of the right button again, and then the next clicks go wrong. */
export async function rightClick(element: ChainablePromiseElement) {
  await element.scrollIntoView({ block: "center" });
  await browser.execute(
    (target: HTMLElement) => {
      const { left, top, width, height } = target.getBoundingClientRect();
      const at = { clientX: left + width / 2, clientY: top + height / 2 };
      target.dispatchEvent(new MouseEvent("contextmenu", { ...at, button: 2, bubbles: true, cancelable: true }));
    },
    (await element) as unknown as HTMLElement,
  );
}
