import type { Participant_Serialize as Participant } from "@/bindings";

/** Federation rules for a Cup draw that the desk should know about; not enforced (HTTV and TTVN differ). */
export function cupWarnings(participants: Participant[]): string[] {
  const clubs = new Map<string, number>();
  for (const p of participants) {
    const club = p.player.club ?? "";
    clubs.set(club, (clubs.get(club) ?? 0) + 1);
  }
  const warnings: string[] = [];
  if (participants.length >= 5 && participants.length <= 8)
    warnings.push("Bei 5–8 Spielern sieht der Cup jeder gegen jeden vor: lieber eine Gruppe spielen.");
  if (participants.length > 0 && clubs.size < 2)
    warnings.push("Alle Spieler kommen aus einem Verein (HTTV: mindestens 2).");
  const [club, count] = [...clubs].toSorted((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (clubs.size >= 2 && count * 2 >= participants.length)
    warnings.push(
      `${count} von ${participants.length} Spielern kommen aus ${club || "einem Verein"} (TTVN: weniger als die Hälfte).`,
    );
  return warnings;
}
