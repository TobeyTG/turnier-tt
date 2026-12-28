import type { Player } from "@/types/db";

const fold = (name: string) => name.normalize().trim().toLocaleLowerCase("de");

/** By player id, what tells players with the same last name apart: „T.“, or „To.“ and „Ti.“ where one letter is not enough. */
export function firstNameInitials(players: Player[]): ReadonlyMap<number, string> {
  const families = new Map<string, Player[]>();
  for (const player of players) {
    if (player.team) continue;
    const family = fold(player.last_name);
    families.set(family, [...(families.get(family) ?? []), player]);
  }
  const initials = new Map<number, string>();
  for (const family of families.values()) {
    if (family.length < 2) continue;
    for (const { id, first_name } of family) {
      const letters = [...first_name.normalize().trim()];
      if (letters.length === 0) continue;
      const start = (length: number) => letters.slice(0, length).join("");
      const others = family.map((p) => fold(p.first_name)).filter((name) => name !== fold(first_name));
      let length = 1;
      while (
        length < letters.length &&
        (!/\p{L}$/u.test(start(length)) || others.some((name) => name.startsWith(fold(start(length)))))
      )
        length++;
      initials.set(id, length < letters.length ? `${start(length)}.` : start(length));
    }
  }
  return initials;
}
