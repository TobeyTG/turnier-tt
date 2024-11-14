import { DivisionFormData } from "@/routes/division/create";
import { Division } from "@/types/db";
import { invokeWithErrorHandling } from "./invoke";

export async function createDivision(division: DivisionFormData): Promise<void> {
  await invokeWithErrorHandling<void>("create_division", { division: { ...division } });
}

export async function getDivisions(): Promise<Division[]> {
  return invokeWithErrorHandling<Division[]>("get_divisions");
}

export async function getDivisionByID(id: number): Promise<Division> {
  return invokeWithErrorHandling<Division>("get_division_by_id", { id });
}

export async function deleteDivisionById(id: number): Promise<void> {
  await invokeWithErrorHandling<void>("delete_division_by_id", { id });
}

export async function updateDivision(division: Division): Promise<void> {
  await invokeWithErrorHandling<void>("update_division_by_id", { id: division.id, division });
}

export async function setQualifyingPlacesAndPhaseForDivision(
  divisionId: number,
  places: number,
  phase: string,
): Promise<void> {
  await Promise.all([
    invokeWithErrorHandling<void>("set_qualifying_places", {
      divisionId,
      qualifyingPlaces: places,
    }),
    invokeWithErrorHandling<void>("set_phase", { divisionId, phase }),
  ]);
}
