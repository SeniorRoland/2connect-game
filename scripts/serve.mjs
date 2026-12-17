import { createServer } from "node:http";
import { bundle } from "./build.mjs";
const port = Number(process.env.PORT || 5173);
createServer((req, res) => {
  if (!["/", "/index.html"].includes(req.url.split("?")[0]))
    return res.writeHead(404).end();
  try {
    const html = bundle();
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(html);
  } catch (err) {
    console.error(err);
    res.writeHead(500).end("Build error");
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
