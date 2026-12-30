function tell(p, data) {
  if (!p.dead) signal({ op: "rtc", to: p.id, data: data });
}
function fallback(p) {
  if (p.dead || p.relay) return;
  p.relay = true;
  targets();
  var t = p.out;
  if (t && t.file) syncTransfer(p);
}
function offerRTC(p, restart) {
  if (!p.initiator || p.dead || !p.conn) return;
  var pc = p.conn;
  pc.createOffer({ iceRestart: !!restart })
    .then(function (d) {
      return pc.setLocalDescription(d);
    })
    .then(function () {
      tell(p, { desc: pc.localDescription });
    })
    .catch(function () {
      fallback(p);
    });
}
function openDirect(p) {
  if (!window.RTCPeerConnection || $("relayOnly").checked) return;
  try {
    var pc = (p.conn = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }]
    }));
    p.ice = [];
    function ready() {
      if (
        p.dead ||
        !p.ctrl ||
        p.ctrl.readyState !== "open" ||
        !p.channels.every(function (c) {
          return c.readyState === "open";
        })
      )
        return;
      if (pc.sctp && pc.sctp.maxMessageSize && pc.sctp.maxMessageSize < p.unit + 8) return;
      p.relay = false;
      targets();
    }
    pc.onicecandidate = function (e) {
      if (e.candidate) tell(p, { candidate: e.candidate });
    };
    pc.oniceconnectionstatechange = function () {
      var state = pc.iceConnectionState;
      if (state === "failed" || state === "disconnected") {
        fallback(p);
        clearTimeout(p.iceRetry);
        p.iceRetry = setTimeout(function () {
          if (p.relay) offerRTC(p, true);
        }, 2000);
      } else if (state === "connected" || state === "completed") ready();
    };
    p.ctrl = pc.createDataChannel("control", { negotiated: true, id: 0 });
    p.ctrl.onmessage = function (e) {
      message(p, JSON.parse(e.data));
    };
    p.ctrl.onopen = ready;
    p.ctrl.onclose = function () {
      fallback(p);
    };
    for (var i = 1; i <= (p.small ? 2 : 6); i++) {
      var c = pc.createDataChannel("file" + i, { negotiated: true, id: i, ordered: false });
      c.binaryType = "arraybuffer";
      c.onmessage = function (e) {
        frame(p, e.data);
      };
      c.onopen = ready;
      c.onclose = function () {
        fallback(p);
      };
      p.channels.push(c);
    }
    offerRTC(p, false);
  } catch (e) {
    fallback(p);
  }
}
function rtc(p, d) {
  var pc = p.conn;
  if (!pc || !d) return;
  if (d.candidate) {
    if (!pc.remoteDescription) p.ice.push(d.candidate);
    else pc.addIceCandidate(d.candidate).catch(function () {});
  } else if (d.desc)
    pc.setRemoteDescription(d.desc)
      .then(function () {
        p.ice.splice(0).forEach(function (c) {
          pc.addIceCandidate(c).catch(function () {});
        });
        if (d.desc.type === "offer")
          return pc
            .createAnswer()
            .then(function (a) {
              return pc.setLocalDescription(a);
            })
            .then(function () {
              tell(p, { desc: pc.localDescription });
            });
      })
      .catch(function () {
        fallback(p);
      });
}
var lastPulse = 0;
function heartbeat() {
  var now = Date.now();
  if (now - lastPulse > 6000) {
    lastPulse = now;
    if (relayReady) signal({ op: "pulse" });
  }
  if (!polling && relayReady && now - lastSignal > 15000) abandonSocket(sock, false);
  if (relayReady && now - lastSignal > 32000) {
    foundDevices = [];
    listNearby();
  }
  Object.keys(connectedPeers).forEach(function (id) {
    var p = connectedPeers[id];
    if (now - p.seen > 60000) return disconnect(p);
    if (now - p.seen > 13000 && !p.queue.length) control(p, { type: "ping" });
    if (p.out && !p.out.paused && now - p.out.updated > 4000 && now - (p.out.lastProbe || 0) > 4000)
      syncTransfer(p);
    if (p.out && !p.out.timer) pump(p.out);
    [p.inc, p.out].forEach(function (t) {
      if (t && !t.paused && now - t.updated > (t.finalizing ? 600000 : 180000) && !t.prompt)
        failFlow(t, "Transfer stalled. Reconnect and resend to resume.");
    });
  });
}
function timer() {
  try {
    if (window.Worker && window.Blob && window.URL) {
      var u = URL.createObjectURL(
          new Blob(["setInterval(function(){ postMessage(1); }, 2000);"], {
            type: "text/javascript"
          })
        ),
        w = new Worker(u);
      w.onmessage = heartbeat;
      w.onerror = function () {
        w.terminate();
        setInterval(heartbeat, 2000);
      };
      window.carriageTimer = w;
      return;
    }
  } catch (e) {}
  setInterval(heartbeat, 2000);
}
