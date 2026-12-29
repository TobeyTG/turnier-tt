import { describe, expect, it } from "vitest";
import { shiftToPointer } from "@/utils/dragUnderPointer";

describe("the dragged card", () => {
  it("has its middle under the pointer, wherever the row was grabbed", () => {
    expect(shiftToPointer(50, 100)).toBe(0);
    expect(shiftToPointer(600, 100)).toBe(550);
    expect(shiftToPointer(2, 100)).toBe(-48);
  });
});
