import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/lib/supabase/redirect";

describe("safeInternalPath", () => {
  it("preserves valid same-site paths and query strings", () => {
    expect(safeInternalPath("/screener?view=saved")).toBe("/screener?view=saved");
  });

  it("rejects absolute, protocol-relative and backslash-based redirects", () => {
    expect(safeInternalPath("https://attacker.example")).toBe("/");
    expect(safeInternalPath("//attacker.example")).toBe("/");
    expect(safeInternalPath("/\\\\attacker.example")).toBe("/");
  });
});
