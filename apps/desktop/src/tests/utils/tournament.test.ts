import { describe, it, expect } from "vitest";
import { calculateGroupSizes } from "@/utils/tournament";

describe("Test Tournament Utility Functions", () => {
  describe("calculateGroupSizes", () => {
    it("should return correct group sizes for 10 players and 3 groups", () => {
      const result = calculateGroupSizes(10, 3);
      expect(result).toBe("2x 3er 1x 4er");
    });

    it("should return correct group sizes for 7 players and 2 groups", () => {
      const result = calculateGroupSizes(7, 2);
      expect(result).toBe("1x 3er 1x 4er");
    });

    it("should handle case with equal players and groups", () => {
      const result = calculateGroupSizes(6, 6);
      expect(result).toBe("6x 1er");
    });

    it("should handle edge case with zero players", () => {
      const result = calculateGroupSizes(0, 3);
      expect(result).toBe("0x 0er");
    });

    it("should handle edge case with zero players", () => {
      const result = calculateGroupSizes(3, 0);
      expect(result).toBe("0x 0er");
    });
  });
});
