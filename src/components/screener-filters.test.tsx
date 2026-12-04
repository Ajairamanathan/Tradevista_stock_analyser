import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScreenerFilters } from "@/components/screener-filters";
import { useMarketStore } from "@/store/market-store";

describe("ScreenerFilters", () => {
  afterEach(() => useMarketStore.getState().setFilters({ conjunction: "AND", conditions: [] }));

  it("adds a filter condition", () => {
    render(<ScreenerFilters />);
    fireEvent.click(screen.getByRole("button", { name: /add condition/i }));
    expect(screen.getByRole("checkbox", { name: /enable condition/i })).toBeInTheDocument();
  });
});
