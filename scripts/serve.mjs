import { createServer } from "node:http";
import agent from "../dist/server/index.js";
const port = Number(process.env.PORT || 4173);
const address = "http://127.0.0.1:" + port;
createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
      if (chunks.reduce((n, x) => n + x.length, 0) > 10000) throw Error();
    }
    const request = new Request(address + req.url, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const response = await agent.fetch(request, {
      ALUMNX_MCP_URL: process.env.ALUMNX_MCP_URL,
    });
    res.writeHead(
      response.status,
      Object.fromEntries(response.headers.entries()),
    );
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400);
    res.end("Request rejected");
  }
}).listen(port, "127.0.0.1", () => console.log("Local: " + address));
