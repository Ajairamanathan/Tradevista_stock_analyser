import { createServer } from "node:http";
import next from "next";
import { WebSocket, WebSocketServer } from "ws";

const dev = process.argv.includes("--dev");
const hostname = process.env.HOSTNAME || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
const websocketServer = new WebSocketServer({ noServer: true });

await app.prepare();

const server = createServer((request, response) => handle(request, response));

server.on("upgrade", async (request, socket, head) => {
  const requestUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  if (requestUrl.pathname !== "/market") {
    try {
      await app.getUpgradeHandler()(request, socket, head);
    } catch (error) {
      console.error("Unable to handle the Next.js WebSocket upgrade.", error);
      socket.destroy();
    }
    return;
  }

  const origin = request.headers.origin;
  if (origin && new URL(origin).host !== request.headers.host) {
    socket.destroy();
    return;
  }

  websocketServer.handleUpgrade(request, socket, head, (client) => {
    websocketServer.emit("connection", client, request);
  });
});

websocketServer.on("connection", (client) => {
  let subscriptionTimer;
  const prices = new Map();

  client.on("message", (rawMessage) => {
    try {
      const message = JSON.parse(rawMessage.toString());
      if (message.type !== "subscribe" || !Array.isArray(message.symbols) || message.symbols.length > 200) {
        throw new TypeError("Expected a subscription with no more than 200 symbols.");
      }

      const references = message.referencePrices;
      if (!references || typeof references !== "object") {
        throw new TypeError("Subscription is missing reference prices.");
      }

      prices.clear();
      for (const symbol of message.symbols) {
        const price = Number(references[symbol]);
        if (typeof symbol !== "string" || !/^[A-Z0-9.]+$/.test(symbol) || !Number.isFinite(price) || price <= 0) {
          throw new TypeError(`Invalid synthetic market subscription for ${String(symbol)}.`);
        }
        prices.set(symbol, price);
      }

      clearInterval(subscriptionTimer);
      const requestedFrequency = Number(message.frequencyMs);
      const frequencyMs = Number.isFinite(requestedFrequency)
        ? Math.max(250, Math.min(60_000, requestedFrequency))
        : 1_600;

      subscriptionTimer = setInterval(() => {
        if (client.readyState !== WebSocket.OPEN || prices.size === 0) return;
        const quotes = [];
        for (const [symbol, previousPrice] of prices) {
          const delta = (Math.random() - 0.5) * Math.max(previousPrice * 0.0012, 0.02);
          const price = Number(Math.max(0.01, previousPrice + delta).toFixed(2));
          prices.set(symbol, price);
          quotes.push({ symbol, price });
        }
        client.send(JSON.stringify(quotes));
      }, frequencyMs);
    } catch (error) {
      console.error("Rejected invalid synthetic market subscription.", error);
      client.close(1008, "Invalid market subscription");
    }
  });

  client.on("close", () => clearInterval(subscriptionTimer));
  client.on("error", (error) => console.error("Synthetic market WebSocket error.", error));
});

server.listen(port, hostname, () => {
  console.log(`NEXUS STOCKS ready at http://${hostname}:${port} (${dev ? "development" : "production"})`);
  console.log("Synthetic market WebSocket available at /market. It is not an exchange connection.");
});
