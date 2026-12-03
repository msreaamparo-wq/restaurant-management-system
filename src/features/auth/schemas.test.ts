import { describe, expect, it } from "vitest";
import { registerSchema } from "./schemas";

describe("registerSchema", () => {
  const base = { full_name: "Ana Cruz", phone: "0917 123 4567", email: "ana@example.com", password: "longpassword", confirm: "longpassword" };
  it("accepts a valid registration", () => expect(registerSchema.safeParse(base).success).toBe(true));
  it("rejects mismatched passwords", () => expect(registerSchema.safeParse({ ...base, confirm: "x" }).success).toBe(false));
  it("has no role field to submit", () => {
    const parsed = registerSchema.parse({ ...base, role: "admin" } as typeof base);
    expect("role" in parsed).toBe(false);
  });
});
