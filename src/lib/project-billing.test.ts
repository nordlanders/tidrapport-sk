import { describe, expect, it } from "vitest";
import { allowedTimeTypeId, isValidPobNumber, timeTypesForProject } from "./project-billing";

const timeTypes = [
  { id: "n-no", code: "normal", billable: false },
  { id: "n-yes", code: "normal", billable: true },
  { id: "ot", code: "overtime_simple", billable: true },
];

describe("isValidPobNumber", () => {
  it("accepts 7 or more digits", () => {
    expect(isValidPobNumber("1234567")).toBe(true);
    expect(isValidPobNumber("123456789012")).toBe(true);
  });
  it("rejects fewer than 7 digits", () => {
    expect(isValidPobNumber("123456")).toBe(false);
    expect(isValidPobNumber("")).toBe(false);
  });
  it("rejects anything but digits", () => {
    expect(isValidPobNumber("12345a7")).toBe(false);
    expect(isValidPobNumber("1234 567")).toBe(false);
    expect(isValidPobNumber("POB1234567")).toBe(false);
  });
});

describe("timeTypesForProject", () => {
  it("offers only billable time types on a project with a POB number", () => {
    expect(timeTypesForProject({ pob_number: "1234567" }, timeTypes).map((t) => t.id)).toEqual(["n-yes", "ot"]);
  });
  it("offers all time types on a project without a POB number", () => {
    expect(timeTypesForProject({ pob_number: null }, timeTypes)).toHaveLength(3);
  });
});

describe("allowedTimeTypeId", () => {
  it("swaps a non-billable type for the billable one with the same code", () => {
    expect(allowedTimeTypeId({ pob_number: "1234567" }, timeTypes, "n-no")).toBe("n-yes");
  });
  it("keeps the type when it is allowed", () => {
    expect(allowedTimeTypeId({ pob_number: "1234567" }, timeTypes, "ot")).toBe("ot");
    expect(allowedTimeTypeId({ pob_number: null }, timeTypes, "n-no")).toBe("n-no");
  });
});
