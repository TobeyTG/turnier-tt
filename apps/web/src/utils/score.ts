export type SetScore = [number, number];

/** The winning side (1 or 2) of a complete, valid match, or why it is not one. */
export function checkSets(sets: SetScore[], winSets = 3, points = 11): { winner: 1 | 2 } | { error: string } {
  const won = [0, 0];
  for (const [index, [a, b]] of sets.entries()) {
    const label = `Satz ${index + 1}`;
    if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 99)) return { error: `${label}: ungültige Zahl` };
    if (won[0] === winSets || won[1] === winSets) return { error: "Nach dem entscheidenden Satz kommt kein weiterer" };
    const [high, low] = a > b ? [a, b] : [b, a];
    if (high < points) return { error: `${label}: Ein Satz geht bis ${points}` };
    if (high === points ? low > points - 2 : low !== high - 2) {
      return { error: `${label}: ${a}:${b} gibt es nicht` };
    }
    won[a > b ? 0 : 1] += 1;
  }
  if (won[0] === winSets) return { winner: 1 };
  if (won[1] === winSets) return { winner: 2 };
  return { error: `Gespielt wird bis ${winSets} Gewinnsätze` };
}

export const formatSets = (sets: SetScore[]) => sets.map(([a, b]) => `${a}:${b}`).join(" ");

/** Sets needed to win, as the desktop app counts them: the setting `34` means 3 in groups and 4 in KO. */
export function winSets(setting: number | null, isKo: boolean) {
  if (setting === 34) return isKo ? 4 : 3;
  return setting && setting >= 1 && setting <= 7 ? setting : 3;
}
