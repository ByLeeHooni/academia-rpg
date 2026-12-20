export function onRequest({ request, env }) {
  return env.GAME.getByName("production").fetch(request);
}
