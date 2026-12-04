import { describe, expect, it } from "vitest";
import { filterStocks } from "@/lib/filter-engine";
import { initialStocks } from "@/lib/stock-generator";

describe("6,000-record filter benchmark", () => {
  it("measures repeated multi-condition filter evaluation", () => {
    const filters = {
      conjunction: "AND" as const,
      conditions: [
        { id: "cap", field: "marketCap" as const, operator: "gt" as const, value: 10_000_000_000, enabled: true },
        { id: "pe", field: "peRatio" as const, operator: "lt" as const, value: 35, enabled: true },
        { id: "rsi", field: "rsi" as const, operator: "lt" as const, value: 65, enabled: true },
        { id: "sector", field: "sector" as const, operator: "equals" as const, value: "Technology", enabled: true },
      ],
    };
    filterStocks(initialStocks, filters);
    const runs = Array.from({ length: 30 }, () => {
      const start = performance.now();
      const result = filterStocks(initialStocks, filters);
      return { duration: performance.now() - start, count: result.length };
    });
    const times = runs.map((run) => run.duration).sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    console.info(`NEXUS_FILTER_BENCHMARK ${JSON.stringify({
      datasetSize: initialStocks.length,
      conditionCount: filters.conditions.length,
      medianMs: Number(median.toFixed(3)),
      p95Ms: Number(times[Math.floor(times.length * 0.95)].toFixed(3)),
      resultCount: runs[0].count,
      repetitions: runs.length,
    })}`);
    expect(initialStocks).toHaveLength(6000);
    expect(median).toBeLessThan(200);
  });
});
