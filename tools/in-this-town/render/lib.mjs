// lib.mjs: a small local server plus headless browsers that draw frames.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { once } from "node:events"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import { execSync } from "node:child_process";
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pw; try { pw = createRequire(import.meta.url)("playwright"); } catch { pw = createRequire(path.join(execSync("npm root -g").toString().trim(), "x.js"))("playwright"); }
const TYPE = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".woff2": "font/woff2" };
export async function serve() {
  const s = http.createServer((q, r) => { const f = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split("?")[0]))); if (!f.startsWith(ROOT + path.sep)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0, "127.0.0.1");
  await once(s, "listening"); return { url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() };
}
export async function openStage(base, story, scale = 1) {
  const even = (x) => Math.round((x * scale) / 2) * 2, W = even(1080), H = even(1920), b = await pw.chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: W, height: H } }), log = [];
  p.on("pageerror", (e) => log.push(e.stack || String(e))); p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GPU stall|GL Driver Message|favicon|404/.test(m.text())) log.push(m.text()); });
  await p.goto(`${base}/engine/index.html?story=${story}&w=${W}&h=${H}`);
  try { await p.waitForFunction("window.READY === true || (window.ERR && window.ERR.length)", null, { timeout: 180000 }); } catch { await b.close(); throw new Error("stage did not load\n" + log.join("\n")); }
  const st = await p.evaluate(() => ({ err: window.ERR, story: window.STORY })); if (st.err.length || !st.story) { await b.close(); throw new Error([...st.err, ...log].join("\n")); }
  return { story: st.story, log, frame: async (f, o) => Buffer.from((await p.evaluate(([f, o]) => window.renderFrame(f, o), [f, o])).split(",")[1], "base64"), close: () => b.close() };
}
export const pad = (f) => `f_${String(f).padStart(5, "0")}.jpg`;
