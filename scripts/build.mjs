import { build } from "esbuild";
import { cp, mkdir } from "node:fs/promises";
await mkdir("dist", { recursive: true });
for (const name of ["js", "css", "assets", "index.html", "tribunal.html", "tabletop.html"])
  await cp(name, "dist/" + name, { recursive: true });
await build({
  entryPoints: { transport: "web/data.ts", "table-volume": "web/table-volume.js" },
  bundle: true,
  format: "esm",
  target: "es2022",
  outdir: "dist/js",
  minify: true,
});
// Never serve source files, local configuration or database dumps.

await build({
  entryPoints: ["web/interface.tsx"],
  bundle: true,
  format: "iife",
  target: "es2022",
  outdir: "dist/js",
  minify: true,
});
