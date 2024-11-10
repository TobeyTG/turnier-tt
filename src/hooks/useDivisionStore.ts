import { create } from "zustand";
import { Division } from "../types/db";

interface DivisionSotre {
  division: Division | undefined;
}

export const useDivisionStore = create<DivisionSotre>((set) => ({
  division: undefined,
  setDivision: (division: Division) => set({ division: division }),
}));
