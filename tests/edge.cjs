// Local Miniflare only. No credentials or network bindings to the deployed database.
const { Miniflare } = require("miniflare"),
  fs = require("fs");
module.exports = async function start() {
  const file = "edge/target/wasm32-unknown-unknown/release/reverie_edge.wasm";
  const source = fs
    .readFileSync("edge/api.js", "utf8")
    .split("export default")[0];
  const mf = new Miniflare({
    host: "127.0.0.1",
    port: 18787,
    compatibilityDate: "2026-07-01",
    modules: [
      {
        type: "ESModule",
        path: "edge/test.js",
        contents:
          source +
          `
    export class Local extends Reverie {
      async identify(token){return ["master","player","visitor"].includes(token)?token:null}
      async seed(row){if(row.bindOwner)return this.bindOwner();this.put(row.path,row.data,1);this.sql.exec("UPDATE clock SET rev=1")}
    }
    export default {async fetch(r,e){
      let path=new URL(r.url).pathname
      if(!path.startsWith("/api/")){const url=new URL(r.url);if(path==="/")url.pathname="/index.html";const res=await e.STATIC.fetch(url);const type={html:"text/html",js:"application/javascript",css:"text/css",png:"image/png",svg:"image/svg+xml"}[url.pathname.split(".").pop()];return new Response(res.body,{status:res.status,headers:{"Content-Type":type||"application/octet-stream"}})}
      const game=e.GAME.getByName("test")
      if(path==="/api/seed"){await game.seed(await r.json());return new Response("ok")}
      return game.fetch(r)
    }}`,
      },
      { type:"ESModule",path:"edge/table.js",contents:fs.readFileSync("edge/table.js","utf8") },
      { type: "CompiledWasm", path: file, contents: fs.readFileSync(file) },
    ],
    durableObjects: { GAME: { className: "Local", useSQLite: true } },
    serviceBindings: { STATIC: { disk: { path: "dist" } } },
  });
  await mf.ready;
  return mf;
};
