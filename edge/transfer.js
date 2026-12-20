import { Reverie as App } from "./api.js";
export class Reverie extends App {
  async restore(rows) {
    if (!Array.isArray(rows) || !rows.length) throw Error("Empty");
    return this.ctx.storage.transactionSync(() => {
      if (this.sql.exec("SELECT rev FROM clock").one().rev !== 0)
        throw Error("Already initialized");
      for (const { path, data, version } of rows) this.put(path, data, version);
      this.sql.exec("UPDATE clock SET rev=(SELECT MAX(version) FROM docs)");
      return [...this.sql.exec("SELECT * FROM docs ORDER BY path")].map(
        (r) => ({ ...r, data: JSON.parse(r.data) }),
      );
    });
  }
}
export default {
  async fetch(request, env) {
    const encode = (s) => new TextEncoder().encode(s);
    const expected = encode("Bearer " + env.TRANSFER);
    const actual = encode(request.headers.get("Authorization") || "");
    if (
      !env.TRANSFER ||
      request.method !== "POST" ||
      actual.length !== expected.length ||
      !crypto.subtle.timingSafeEqual(actual, expected)
    )
      return new Response(null, { status: 404 });
    const game = env.GAME.getByName("production");
    return Response.json(await game.restore(await request.json()), {
      headers: { "Cache-Control": "no-store" },
    });
  },
};
