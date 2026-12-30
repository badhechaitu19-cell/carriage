// Private service binding. Never accept a client-selected discovery network.
export default {
  fetch(req, env) {
    return env.HUB.get(env.HUB.idFromName("alpha-v2")).fetch(req);
  }
};
function network(ip) {
  if (!ip.includes(":")) return ip;
  const [left, right] = ip.split("::"),
    a = left ? left.split(":") : [],
    b = right ? right.split(":") : [];
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b]
    .slice(0, 4)
    .join(":");
}
const key = (x) => typeof x === "string" && /^[a-f0-9]{32}$/.test(x);
const send = (s, m) => {
  if (!s) return;
  try {
    if (s.ws) s.ws.send(JSON.stringify(m));
    else if (s.mail.length < 64) s.mail.push(m);
  } catch {}
};
function save(s) {
  if (s.ws) {
    const { ws, mail, ...data } = s;
    ws.serializeAttachment(data);
  }
}
function code() {
  return String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
}
export class CarriageHub {
  constructor(ctx) {
    this.ctx = ctx;
    this.users = new Map();
    this.sockets = new Map();
    this.rates = new Map();
    for (const ws of ctx.getWebSockets()) {
      const s = { ...ws.deserializeAttachment(), ws, mail: [] };
      this.sockets.set(ws, s);
      if (s.id) this.users.set(s.id, s);
    }
  }
  async fetch(req) {
    const ip = network(req.headers.get("X-Carriage-IP") || "");
    const net = ip
      ? Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip)))
        )
          .slice(0, 12)
          .join("-")
      : "";
    if (req.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const [a, b] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(b);
      const s = { net, ws: b };
      this.sockets.set(b, s);
      save(s);
      return new Response(null, { status: 101, webSocket: a });
    }
    if (req.method !== "POST" || Number(req.headers.get("Content-Length")) > 1048576)
      return new Response(null, { status: 400 });
    const { secret, items } = await req.json();
    if (!key(secret) || !Array.isArray(items) || items.length > 10)
      return new Response(null, { status: 400 });
    let s = [...this.users.values()].find((v) => v.secret === secret && !v.ws);
    if (!s) s = { mail: [], net };
    s.net = net;
    for (const item of items) this.process(s, { ...item, secret });
    if (s.id) s.last = Date.now();
    return Response.json(s.id ? s.mail.splice(0, 8) : [{ op: "reset" }], {
      headers: { "Cache-Control": "no-store" }
    });
  }
  webSocketMessage(ws, data) {
    const s = this.sockets.get(ws);
    if (!s || typeof data !== "string" || data.length > 262144)
      return ws.close(1008, "Invalid packet");
    try {
      this.process(s, JSON.parse(data));
    } catch {
      ws.close(1008, "Invalid request");
    }
  }
  webSocketClose(ws) {
    const s = this.sockets.get(ws);
    this.sockets.delete(ws);
    if (s && this.users.get(s.id) === s) {
      s.ws = null;
      s.last = Date.now() - 35000;
      this.refresh(s.net);
    }
    try {
      ws.close(1000);
    } catch {}
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
  visible(a, b) {
    return !!(
      a.net &&
      a.net === b.net &&
      a.group !== b.group &&
      b.visible &&
      !b.blocked.includes(a.group) &&
      !a.blocked.includes(b.group) &&
      Date.now() - b.last < 32000
    );
  }
  list(s) {
    const devices = [];
    for (const b of this.users.values())
      if (this.visible(s, b)) devices.push({ id: b.id, name: b.name, kind: b.kind, hint: b.hint });
    send(s, { op: "list", devices: devices.slice(0, 60) });
  }
  refresh(net) {
    for (const s of this.users.values())
      if (s.net === net && Date.now() - s.last < 32000) this.list(s);
  }
  process(s, m) {
    const now = Date.now(),
      users = this.users;
    if (m.op === "hello" || m.op === "pulse") {
      for (const v of users.values())
        if (now - v.last > 80000) {
          users.delete(v.id);
          try {
            v.ws?.close(1000);
          } catch {}
        }
      for (const [k, r] of this.rates) if (now - r.time > 60000) this.rates.delete(k);
    }
    if (m.op === "hello" && key(m.secret) && key(m.group)) {
      if (s.id && s.secret !== m.secret) return;
      const prev = [...users.values()].find((v) => v.secret === m.secret);
      if (prev && prev !== s) {
        if (prev.ws) {
          this.sockets.delete(prev.ws);
          try {
            prev.ws.close(1000);
          } catch {}
        }
        for (const k of ["id", "code", "peers", "blocked", "asks", "lastAsk"]) s[k] = prev[k];
      }
      if (!s.id)
        Object.assign(s, {
          id: crypto.randomUUID(),
          secret: m.secret,
          peers: [],
          blocked: [],
          asks: []
        });
      if (!s.code || m.rotate) {
        const taken = new Set([...users.values()].map((x) => x.code));
        if (taken.size >= 9000) return send(s, { op: "busy" });
        do {
          s.code = code();
        } while (taken.has(s.code));
      }
      Object.assign(s, {
        group: m.group,
        last: now,
        name: String(m.name || "Browser")
          .replace(/[\x00-\x1f\u202a-\u202e]/g, "")
          .slice(0, 50),
        kind: String(m.kind).slice(0, 12),
        hint: String(m.hint)
          .replace(/[^a-z0-9-]/gi, "")
          .slice(0, 36),
        visible: !!m.visible,
        small: !!m.small
      });
      users.set(s.id, s);
      save(s);
      send(s, { op: "hello", code: s.code, id: s.id });
      return this.refresh(s.net);
    }
    if (!s.id || users.get(s.id) !== s) return;
    s.last = now;
    if (m.op === "pulse") {
      s.peers = s.peers.filter((id) => users.has(id));
      save(s);
      send(s, { op: "alive" });
      return this.list(s);
    }
    const b = users.get(m.to);
    if (m.op === "ask") {
      const r = this.rates.get(s.net) || { time: now, n: 0 };
      this.rates.set(s.net, r);
      if (++r.n > 45 || now - (s.lastAsk || 0) < 500) return send(s, { op: "slow" });
      s.lastAsk = now;
      save(s);
      const t = m.code
        ? [...users.values()].find((v) => v.code === m.code)
        : b && this.visible(s, b)
          ? b
          : null;
      if (
        !t ||
        s.group === t.group ||
        now - t.last > 32000 ||
        t.blocked.includes(s.group) ||
        t.peers.includes(s.id)
      )
        return send(s, { op: "unavailable" });
      t.asks = t.asks.filter((x) => x.until > now && x.id !== s.id);
      if (t.asks.length >= 4) return send(s, { op: "busy" });
      t.asks.push({ id: s.id, until: now + 60000 });
      save(t);
      return send(t, { op: "request", from: s.id, name: s.name, code: s.code });
    }
    if (!b) return;
    if (m.op === "answer" && s.asks.some((x) => x.id === b.id && x.until > now)) {
      s.asks = s.asks.filter((x) => x.id !== b.id);
      if (m.block) s.blocked = [...s.blocked.slice(-4), b.group];
      if (!m.ok || m.block) {
        save(s);
        return send(b, { op: "declined" });
      }
      if (s.peers.length >= 10 || b.peers.length >= 10) return send(b, { op: "busy" });
      for (const [u, v] of [
        [s, b],
        [b, s]
      ]) {
        if (!u.peers.includes(v.id)) u.peers.push(v.id);
        save(u);
        send(u, {
          op: "paired",
          from: v.id,
          name: v.name,
          kind: v.kind,
          low: u.small || v.small,
          initiator: u === b
        });
      }
      return;
    }
    if (!s.peers.includes(b.id) || !b.peers.includes(s.id)) return;
    if (m.op === "leave") {
      s.peers = s.peers.filter((x) => x !== b.id);
      b.peers = b.peers.filter((x) => x !== s.id);
      save(s);
      save(b);
      return send(b, { op: "left", from: s.id });
    }
    if (["rtc", "control", "chunk"].includes(m.op)) send(b, { op: m.op, from: s.id, data: m.data });
  }
}
