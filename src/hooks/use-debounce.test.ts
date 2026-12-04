import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebounce } from "@/hooks/use-debounce";

describe("useDebounce", () => {
  afterEach(() => vi.useRealTimers());

  it("only publishes the latest value after the configured delay", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 150), {
      initialProps: { value: "A" },
    });
    rerender({ value: "AA" });
    act(() => vi.advanceTimersByTime(149));
    expect(result.current).toBe("A");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("AA");
  });
});
