import { describe, expect, it } from "vitest";
import { formatNumber } from "./format-number";

describe("formatNumber", () => {
  it("uses a decimal comma with two decimals", () => {
    expect(formatNumber(0)).toBe("0,00");
    expect(formatNumber(7.5)).toBe("7,50");
  });
  it("supports one decimal", () => {
    expect(formatNumber(12.34, 1)).toBe("12,3");
  });
  it("separates thousands with a space", () => {
    expect(formatNumber(12300).replace(/\s/g, " ")).toBe("12 300,00");
  });
});
