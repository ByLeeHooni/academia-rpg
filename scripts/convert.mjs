// Convert a consistent backup without changing it. Keep the output outside dist/ and git.
import fs from "node:fs";
import path from "node:path";
const folder = process.argv[2];
const manifest = JSON.parse(
  fs.readFileSync(path.join(folder, "manifest.json")),
);
const lines = fs
  .readFileSync(path.join(folder, "documents.ndjson"), "utf8")
  .trim()
  .split(/\r?\n/);
if (lines.length !== manifest.count) throw Error("Backup incompleto");
function fields(obj = {}) {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [k, convert(v)]),
  );
}
function convert(v) {
  if ("integerValue" in v) {
    const n = Number(v.integerValue);
    if (!Number.isSafeInteger(n)) throw Error("Inteiro inválido");
    return n;
  }
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(convert);
  if ("mapValue" in v) return fields(v.mapValue.fields);
  if ("timestampValue" in v) return { $ms: Date.parse(v.timestampValue) };
  for (const k of ["stringValue", "doubleValue", "booleanValue", "nullValue"])
    if (k in v) return v[k];
  throw Error("Tipo não suportado: " + Object.keys(v).join());
}
const seen = new Set();
const output = lines.map((line) => {
  const row = JSON.parse(line);
  const prefix =
    "projects/" + manifest.project + "/databases/(default)/documents/";
  if (!row.name.startsWith(prefix) || seen.has(row.name))
    throw Error("Caminho inválido ou repetido");
  seen.add(row.name);
  return JSON.stringify({
    path: row.name.slice(prefix.length),
    data: fields(row.fields),
  });
});
fs.writeFileSync(
  path.join(folder, "postgres.ndjson"),
  output.join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
console.log(output.length, "registros convertidos");
