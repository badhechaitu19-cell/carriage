// Carriage Pages Function. The target is a bound Worker, never a user URL.
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.slice(4);
  if (!/^\/(announce|discover|relay\/\d{4})$/.test(path))
    return new Response("Unknown endpoint", { status: 404 });
  if (!env.RELAY)
    return new Response("Relay service is not bound", { status: 503 });
  url.pathname = path;
  return env.RELAY.fetch(new Request(url, request));
}
