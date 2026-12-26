import { describe, expect, it } from "vitest";
import { shiftToPointer } from "@/utils/dragUnderPointer";

describe("the dragged card", () => {
  it("stays where it is when the pointer is on it", () => {
    expect(shiftToPointer(50, 100)).toBe(0);
  });

  it("moves under a pointer that grabbed the far end of a wide row", () => {
    expect(shiftToPointer(600, 100)).toBe(512);
    expect(shiftToPointer(2, 100)).toBe(-10);
  });

  it("centers a card smaller than the margins", () => {
    expect(shiftToPointer(40, 10)).toBe(35);
  });
});
