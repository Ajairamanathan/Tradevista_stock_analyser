import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMarketFeed } from "@/hooks/use-market-feed";
import { useMarketStore } from "@/store/market-store";

class FakeWebSocket extends EventTarget implements WebSocket {
  static instances: FakeWebSocket[] = [];
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;
  binaryType: BinaryType = "blob";
  bufferedAmount = 0;
  extensions = "";
  protocol = "";
  readyState = this.CONNECTING;
  onclose: ((this: WebSocket, ev: CloseEvent) => void) | null = null;
  onerror: ((this: WebSocket, ev: Event) => void) | null = null;
  onmessage: ((this: WebSocket, ev: MessageEvent) => void) | null = null;
  onopen: ((this: WebSocket, ev: Event) => void) | null = null;
  sent: string[] = [];
  close = vi.fn(() => { this.readyState = this.CLOSED; });

  constructor(readonly url: string) {
    super();
    FakeWebSocket.instances.push(this);
  }

  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
    if (typeof data === "string") this.sent.push(data);
  }
}

describe("useMarketFeed", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MARKET_WS_URL;
    FakeWebSocket.instances = [];
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("connects to the local simulator, applies quotes, and cleans up", () => {
    delete process.env.NEXT_PUBLIC_MARKET_WS_URL;
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const before = useMarketStore.getState().stocks[0].price;
    const { unmount } = renderHook(() => useMarketFeed());
    expect(useMarketStore.getState().status).toBe("simulated");
    const socket = FakeWebSocket.instances[0];
    expect(socket.url).toMatch(/^ws:\/\/.*\/market$/);
    act(() => {
      socket.readyState = socket.OPEN;
      socket.onopen?.call(socket, new Event("open"));
    });
    expect(useMarketStore.getState().status).toBe("simulated-connected");
    const subscription = JSON.parse(socket.sent[0]) as { type: string; symbols: string[]; frequencyMs: number };
    expect(subscription.type).toBe("subscribe");
    expect(subscription.symbols.length).toBeGreaterThan(1);
    expect(subscription.frequencyMs).toBe(1600);
    act(() => {
      socket.onmessage?.call(socket, new MessageEvent("message", {
        data: JSON.stringify([{ symbol: "AAPL", price: before + 1 }]),
      }));
    });
    expect(useMarketStore.getState().stocks[0].price).toBeCloseTo(before + 1);
    unmount();
    expect(socket.close).toHaveBeenCalledOnce();
  });
});
