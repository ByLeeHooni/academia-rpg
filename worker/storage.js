export default {
  async fetch(request, env) {
    const key = new URL(request.url).pathname.slice(1)
    const fail = () => new Response(null, { status: 404 })
    if (!env.STORAGE_TOKEN || !/^[0-9a-f-]{36}\.webp$/.test(key)) return fail()
    const encode = value => new TextEncoder().encode(value)
    const provided = encode(request.headers.get("Authorization") || "")
    const expected = encode("Bearer " + env.STORAGE_TOKEN)
    if (provided.length !== expected.length || !crypto.subtle.timingSafeEqual(provided, expected)) return fail()
    switch (request.method) {
      case "GET": {
        const file = await env.SPRITES.get(key)
        return file ? new Response(file.body, {headers: {"Content-Type": "image/webp", "Cache-Control": "private, no-store"}}) : fail()
      }
      case "PUT":
        if (!request.body || !(Number(request.headers.get("Content-Length")) <= 510000) || !request.headers.has("Content-Length")) return fail()
        await env.SPRITES.put(key, request.body, {httpMetadata: {contentType: "image/webp"}})
        break
      case "DELETE":
        await env.SPRITES.delete(key)
        break
      default:
        return fail()
    }
    return new Response(null, {status: 204})
  }
}
