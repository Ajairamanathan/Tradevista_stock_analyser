import { describe, expect, it } from "vitest";
import { formatMarketCap } from "@/lib/format";

describe("formatMarketCap", () => {
  it("uses readable monetary magnitudes", () => {
    expect(formatMarketCap(1_250_000_000_000)).toBe("$1.3T");
    expect(formatMarketCap(34_500_000_000)).toBe("$34.5B");
    expect(formatMarketCap(500_000_000)).toBe("$500M");
    expect(formatMarketCap(34_500_000_000, "INR")).toBe("₹34.5B");
  });
});
