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

export async function setQualifyingPlacesForDivision(divisionId: number, places: number): Promise<void> {
  await invokeWithErrorHandling<void>("set_qualifying_places", { divisionId, qualifyingPlaces: places });
}
