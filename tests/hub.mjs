import assert from "node:assert/strict";
import { CarriageHub } from "../relay/hub.mjs";
const hub = new CarriageHub({ getWebSockets: () => [] });
function join(n, group = n, net = "home", visible = true) {
  const session = { net, mail: [] };
  hub.process(session, {
    op: "hello",
    name: "Test " + n,
    secret: String(n).padStart(32, "0"),
    group: String(group).padStart(32, "0"),
    visible
  });
  return session;
}
function near(s) {
  hub.list(s);
  const devices = s.mail.at(-1).devices;
  assert(devices.every((d) => !d.code && !d.secret && !d.group && !d.net));
  return devices.map((d) => d.id);
}
const a = join(1),
  sibling = join(2, 1),
  b = join(3),
  hidden = join(4, 4, "home", false),
  remote = join(5, 5, "away");
assert.deepEqual(near(a), [b.id]);
assert.deepEqual(near(remote), []);
hub.process(a, { op: "chunk", to: b.id, data: "unapproved" });
assert(!b.mail.some((m) => m.op === "chunk"));
hub.process(remote, { op: "ask", code: a.code });
assert.equal(a.mail.at(-1).op, "request");
hub.process(a, { op: "answer", to: remote.id, ok: true });
hub.process(remote, { op: "control", to: a.id, data: "paired" });
assert.equal(a.mail.at(-1).data, "paired");
hub.process(a, { op: "leave", to: remote.id });
hub.process(remote, { op: "control", to: a.id, data: "ignored" });
assert.equal(a.mail.at(-1).data, "paired");
hub.process(b, { op: "ask", to: a.id });
hub.process(a, { op: "answer", to: b.id, block: true });
assert.deepEqual(near(a), []);
let code = a.code;
hub.process(a, { op: "hello", secret: a.secret, group: a.group, rotate: true, visible: true });
assert.notEqual(a.code, code);
console.log("PASS • browser filtering, privacy, remote approval, disconnect, block, rotate");
