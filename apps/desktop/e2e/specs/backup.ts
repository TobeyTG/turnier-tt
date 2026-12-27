import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { goTo, invoke, seedDivisionWithPlayers } from "../helpers.ts";

describe("backup", () => {
  const file = join(tmpdir(), `turnier-tt-e2e-${process.pid}.sqlite`);

  it("restores the whole tournament from a backup file", async () => {
    await seedDivisionWithPlayers("Senioren", 3);
    await invoke("backup_database", { path: file });
    await invoke("truncate_all_tables");

    await goTo("/players");
    await expect($("td=Nr1")).not.toBeExisting();

    await invoke("restore_database", { path: file, withoutBackup: false });
    await expect($("td=Nr1")).toBeDisplayed();
    await expect($("td=Nr3")).toBeDisplayed();
    await goTo("/divisions");
    await expect($("td=Senioren")).toBeDisplayed();
  });

  it("refuses a file that is not a backup", async () => {
    const junk = join(tmpdir(), `turnier-tt-e2e-junk-${process.pid}.sqlite`);
    writeFileSync(junk, "no database");
    const error = await invoke("restore_database", { path: junk, withoutBackup: false }).catch((e: Error) => e.message);
    expect(error).toContain("keine Turnier-TT-Sicherung");
    await goTo("/players");
    await expect($("td=Nr1")).toBeDisplayed();
  });
});
