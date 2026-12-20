// Exporte para fora do repositório. Não exporta contas nem credenciais do Firebase Auth.
import fs from "node:fs";
import path from "node:path";
const out = path.resolve(process.argv[2]);
if (out.startsWith(process.cwd() + path.sep) || fs.existsSync(out))
  throw Error("Use uma pasta nova fora do projeto");
const project = "academia-rpg";
const base =
  "https://firestore.googleapis.com/v1/projects/" +
  project +
  "/databases/(default)/documents";
async function call(suffix, body) {
  const r = await fetch(base + suffix, {
    headers: {
      Authorization: "Bearer " + process.env.FIRESTORE_ACCESS_TOKEN,
      "Content-Type": "application/json",
    },
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
  });
  if (!r.ok)
    throw Error("Firestore " + r.status + " " + (await r.json()).error.status);
  return r.json();
}
const [{ readTime }] = await call(":batchGet", {
  documents: [base.split("/v1/")[1] + "/shared/meta"],
  mask: { fieldPaths: ["lib.version"] },
});
fs.mkdirSync(out);
const fd = fs.openSync(out + "/documents.ndjson", "wx", 0o600);
let count = 0;
async function walk(parent) {
  let pageToken;
  do {
    const page = await call(parent + ":listCollectionIds", {
      pageToken,
      readTime,
      pageSize: 100,
    });
    for (const name of page.collectionIds || []) {
      const route = parent + "/" + encodeURIComponent(name);
      let token = "";
      do {
        const data = await call(
          route +
            "?" +
            new URLSearchParams({
              readTime,
              pageSize: "100",
              showMissing: "true",
              pageToken: token,
            }),
        );
        for (const row of data.documents || []) {
          if (row.updateTime) {
            fs.writeSync(fd, JSON.stringify(row) + "\n");
            count++;
          }
          await walk(
            route + "/" + encodeURIComponent(row.name.split("/").pop()),
          );
        }
        token = data.nextPageToken;
      } while (token);
    }
    pageToken = page.nextPageToken;
  } while (pageToken);
}
await walk("");
fs.closeSync(fd);
fs.writeFileSync(
  out + "/manifest.json",
  JSON.stringify({ readTime, count, project }),
);
console.log("Firestore:", count, "documentos", readTime);
