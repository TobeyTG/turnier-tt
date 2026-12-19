import { commands, Division_Deserialize } from "@/bindings";
import { DivisionFormData } from "@/routes/division/create";
import { Division } from "@/types/db";

export async function createDivision(division: DivisionFormData): Promise<void> {
  await commands.createDivision({ ...division, date: division.date.toISOString() });
}

export async function getDivisions(): Promise<Division[]> {
  return commands.getDivisions();
}

export async function getDivisionByID(id: number): Promise<Division | null> {
  return commands.getDivisionById(id);
}

export async function deleteDivisionById(id: number): Promise<void> {
  await commands.deleteDivisionById(id);
}

export async function updateDivision(id: number, division: Division_Deserialize): Promise<void> {
  await commands.updateDivisionById(id, division);
}

export async function setQualifyingPlacesAndPhaseForDivision(
  divisionId: number,
  places: number,
  phase: string,
): Promise<void> {
  await Promise.all([commands.setQualifyingPlaces(divisionId, places), commands.setPhase(divisionId, phase)]);
}
