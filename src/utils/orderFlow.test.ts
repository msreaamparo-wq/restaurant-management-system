import { describe, expect, it } from "vitest";
import { nextStatuses, trackingSteps } from "./orderFlow";

describe("order flow", () => {
  it("pickup goes ready -> completed", () => {
    expect(nextStatuses("pickup", "ready")).toEqual(["completed"]);
  });
  it("delivery goes ready -> out_for_delivery", () => {
    expect(nextStatuses("delivery", "ready")).toEqual(["out_for_delivery"]);
  });
  it("final states have no actions", () => {
    expect(nextStatuses("pickup", "completed")).toEqual([]);
    expect(nextStatuses("delivery", "rejected")).toEqual([]);
  });
  it("delivery tracking includes out_for_delivery", () => {
    expect(trackingSteps("delivery")).toContain("out_for_delivery");
    expect(trackingSteps("pickup")).not.toContain("out_for_delivery");
  });
});
