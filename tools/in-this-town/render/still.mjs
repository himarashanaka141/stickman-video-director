// node render/still.mjs <story> <outdir> "0,120,300" [--scale 0.36] [--no-overlay] [--only shot] [--jobs 4]
// node render/still.mjs <story> <outdir> 0-1200:2      every 2nd frame of a range (quick preview)
import fs from "node:fs"; import path from "node:path"; import { serve, openStage, pad, ROOT } from "./lib.mjs";
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf("--" + n); return i < 0 ? d : a[i + 1]; }, [story, dir, list] = a, out = path.resolve(ROOT, dir); fs.mkdirSync(out, { recursive: true });
const F = list.split(",").flatMap((q) => { const m = q.match(/^(\d+)-(\d+)(?::(\d+))?$/); if (!m) return [+q]; const r = []; for (let i = +m[1]; i < +m[2]; i += +(m[3] || 1)) r.push(i); return r; });
const s = await serve(), o = { overlay: !a.includes("--no-overlay"), only: opt("only") }, t0 = Date.now(), log = new Set(); let i = 0;
try { await Promise.all(Array.from({ length: Math.min(+opt("jobs", 4), F.length) }, async () => { const g = await openStage(s.url, story, +opt("scale", 0.36)); try { while (i < F.length) { const f = F[i++]; fs.writeFileSync(path.join(out, pad(f)), await g.frame(f, o)); } } finally { g.log.forEach((l) => log.add(l)); await g.close(); } })); }
catch (e) { console.error(e.message); process.exitCode = 1; }
s.close(); console.log(`${i}/${F.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`); if (log.size) { console.log([...log].slice(0, 6).join("\n")); process.exitCode = 1; }
