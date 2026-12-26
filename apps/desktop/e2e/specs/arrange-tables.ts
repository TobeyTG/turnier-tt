import { dragByKeys, dragTo, goTo, invoke } from "../helpers.ts";

// In a session of its own: after a right click, WebKitGTK's driver sends no more `pointerdown`, so nothing can be dragged.
describe("arranging the hall", () => {
  it("arranges the tables like the hall and goes back to the order of the numbers", async () => {
    await invoke("set_table_locked", { number: 1, locked: true });
    await goTo("/hall");
    await $("button=Anordnen").click();
    await dragTo($('[data-testid="place-1"]'), $('[data-testid="cell-6-2"]'));
    await expect($('[data-testid="cell-6-2"] [data-testid="place-1"]')).toBeExisting();
    // Onto a taken cell: the two tables swap.
    await dragTo($('[data-testid="place-2"]'), $('[data-testid="cell-2-0"]'));
    await expect($('[data-testid="cell-1-0"] [data-testid="place-3"]')).toBeExisting();
    // By keyboard, down and back up again.
    await dragByKeys($('[data-testid="place-4"]'), "ArrowDown");
    await expect($('[data-testid="cell-3-1"] [data-testid="place-4"]')).toBeExisting();
    await dragByKeys($('[data-testid="place-4"]'), "ArrowUp");
    await expect($('[data-testid="cell-3-0"] [data-testid="place-4"]')).toBeExisting();
    await $("button=Fertig").click();

    await expect($('[data-testid="hall-layout"]')).toBeExisting();
    const tables = await invoke<{ number: number }[]>("get_hall_tables");
    expect(tables.find((t) => t.number === 1)).toEqual({ number: 1, locked: true, grid_column: 6, grid_row: 2 });

    await $("button=Anordnen").click();
    await $("button=Nach Nummern ordnen").click();
    await $('[role="alertdialog"]').$("button=Ordnen").click();
    await expect($('[data-testid="table-1"]')).toBeDisplayed();
    await expect($('[data-testid="hall-layout"]')).not.toBeExisting();
    await expect($('[data-testid="table-1"] svg.lucide-lock')).toBeExisting();
  });
});
