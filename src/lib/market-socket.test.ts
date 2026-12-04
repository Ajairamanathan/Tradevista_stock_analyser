import { describe, expect, it } from "vitest";
import { initialStocks } from "@/lib/stock-generator";
import { parsePriceMessage } from "@/lib/market-socket";

describe("parsePriceMessage", () => {
  it("maps a configured WebSocket quote to a store price delta", () => {
    const stock = initialStocks[0];
    const ticks = parsePriceMessage(JSON.stringify([{ symbol: stock.symbol, price: stock.price + 2 }]), initialStocks);
    expect(ticks).toEqual([{ id: stock.id, delta: 2 }]);
  });

  it("rejects malformed or unsubscribed quote messages", () => {
    expect(() => parsePriceMessage("{}", initialStocks)).toThrow(TypeError);
    expect(() => parsePriceMessage('[{"symbol":"UNKNOWN","price":20}]', initialStocks)).toThrow(RangeError);
    expect(() => parsePriceMessage('[{"symbol":"AAPL","price":0}]', initialStocks)).toThrow(RangeError);
  });
});
