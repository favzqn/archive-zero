// ARCHIVE.ZERO guest-preview service worker.
// Derived from unkernel's web/public/vm-sw.js (MIT, Copyright (C) 2026 Pooya
// Parsa <pooya@pi0.io> — https://github.com/pithings/unkernel), simplified for
// static previews: no WebSocket shim, no legacy caches.
//
// One job: answer /vm/<vmId>/<port>/<path> and root-relative requests of
// preview documents, by relaying the request to the page that runs that
// kernel; the page calls vm.fetch() on the guest's 127.0.0.1:<port> and
// streams the response back. Stateless: every fetch asks open windows again.
// Over the accepted MessagePort (no transferable streams: Safari lacks them):
//   page -> here: {t:"accept"}, then {t:"head", status, statusText, headers},
//                 {t:"chunk", data: ArrayBuffer}..., {t:"end"} or {t:"error"}
//   here -> page: {t:"more"}, {t:"cancel"}
"use strict";

/** /vm/<vmId>/<port>[/<path>] */
const PREVIEW_RE = /^\/vm\/([A-Za-z0-9_-]{1,64})\/(\d{1,5})(\/.*)?$/;
/** A page must accept within this, else 502. */
const ACCEPT_MS = 5000;
/** The guest must send status line and headers within this, else 504. */
const HEAD_MS = 60000;
/** The page is cross-origin isolated, so preview documents must declare COEP too. */
const COEP = "require-corp";
/** Hop-by-hop and browser-computed headers, not passed on from the guest. */
const DROP = new Set([
  "connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection",
  "set-cookie", "set-cookie2", "cross-origin-embedder-policy",
  "cross-origin-resource-policy", "cross-origin-opener-policy",
]);
const NULL_BODY = new Set([101, 103, 204, 205, 304]);

self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  const m = PREVIEW_RE.exec(url.pathname);
  if (!m) {
    // A preview document's root-relative request: to its guest port.
    if (event.clientId && event.request.mode !== "navigate") {
      event.respondWith(fromPreview(event, url));
    }
    return;
  }
  if (m[3] === undefined) {
    event.respondWith(Response.redirect(new URL(`${url.pathname}/${url.search}`, url).href, 308));
  } else {
    event.respondWith(relay(event, m[1], Number(m[2]), m[3] + url.search));
  }
});

/** A request of a document this worker controls: relayed if that document is a preview, else from the network. */
async function fromPreview(event, url) {
  const client = await self.clients.get(event.clientId);
  const m = client && PREVIEW_RE.exec(new URL(client.url).pathname);
  if (!m || m[3] === undefined) return fetch(event.request);
  return relay(event, m[1], Number(m[2]), url.pathname + url.search);
}

function text(status, msg) {
  return new Response(`${msg}\n`, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "cross-origin-embedder-policy": COEP,
      "cross-origin-resource-policy": "same-origin",
    },
  });
}

/** A redirect to the guest itself (http://localhost:<port>/x) or to /x, kept under the prefix. */
function relocate(v, prefix, port) {
  if (v.startsWith("/") && !v.startsWith("//")) return prefix + v;
  if (!/^https?:\/\//i.test(v)) return v;
  try {
    const u = new URL(v);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
    if (local && u.protocol === "http:" && (u.port || "80") === String(port)) {
      return prefix + u.pathname + u.search + u.hash;
    }
  } catch { /* not a URL: as it is */ }
  return v;
}

async function relay(event, vmId, port, path) {
  const req = event.request;
  const prefix = `/vm/${vmId}/${port}`;
  if (port < 1 || port > 65535) return text(400, `Bad port in ${prefix}/`);
  const body = req.method === "GET" || req.method === "HEAD" ? null : await req.arrayBuffer();
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const pages = all.filter((c) => !new URL(c.url).pathname.startsWith("/vm/"));
  const gone =
    `No open ARCHIVE.ZERO page runs VM ${vmId}: the preview needs the page that started it, ` +
    "in this browser. Each boot gets a new id, so after a reload open the preview again.";
  if (!pages.length) return text(502, gone);

  let finish;
  const done = new Promise((r) => { finish = r; });
  event.waitUntil(done);
  return new Promise((resolve) => {
    let owner = null, timer = 0, ctrl = null, wake = null;
    const ports = [];
    const settle = (res) => { clearTimeout(timer); resolve(res); };
    const end = () => { clearTimeout(timer); for (const p of ports) p.close(); finish(); };
    const msg = { t: "kw-vm-fetch", vmId, port, method: req.method, path, headers: [...req.headers], body };
    for (const c of pages) {
      const ch = new MessageChannel();
      ports.push(ch.port1);
      ch.port1.onmessage = (e) => onMessage(ch.port1, e.data);
      c.postMessage(msg, [ch.port2]);
    }
    timer = setTimeout(() => { settle(text(502, gone)); end(); }, ACCEPT_MS);

    function onMessage(p, d) {
      if (!d || typeof d.t !== "string") return;
      if (!owner) {
        if (d.t !== "accept") return;
        owner = p;
        for (const q of ports) if (q !== p) q.close();
        ports.length = 0;
        ports.push(p);
        clearTimeout(timer);
        timer = setTimeout(() => {
          p.postMessage({ t: "cancel" });
          settle(text(504, `The guest's port ${port} did not answer within ${HEAD_MS / 1000} s.`));
          end();
        }, HEAD_MS);
        return;
      }
      if (p !== owner) return;
      if (d.t === "head") head(d);
      else if (d.t === "chunk" && ctrl) ctrl.enqueue(new Uint8Array(d.data));
      else if (d.t === "end") { ctrl?.close(); ctrl = null; end(); }
      else if (d.t === "error") {
        if (ctrl) { ctrl.error(new Error(d.message)); ctrl = null; }
        else settle(text(d.status || 502, d.message || "The relay failed."));
        end();
      }
      if (wake) { const w = wake; wake = null; w(); }
    }

    function head(d) {
      if (d.status < 200 || d.status > 599) {
        settle(text(502, `The guest sent status ${d.status}.`));
        end();
        return;
      }
      const headers = new Headers();
      for (const [k, v] of d.headers) {
        const n = k.toLowerCase();
        if (DROP.has(n)) continue;
        try { headers.append(k, n === "location" ? relocate(v, prefix, port) : v); } catch { /* refused value */ }
      }
      headers.set("cross-origin-embedder-policy", COEP);
      headers.set("cross-origin-resource-policy", "same-origin");
      let stream = null;
      if (!NULL_BODY.has(d.status) && req.method !== "HEAD") {
        stream = new ReadableStream({
          start(c) { ctrl = c; },
          pull() { owner.postMessage({ t: "more" }); return new Promise((r) => { wake = r; }); },
          cancel() { owner.postMessage({ t: "cancel" }); ctrl = null; end(); },
        });
      }
      let res;
      try { res = new Response(stream, { status: d.status, statusText: d.statusText, headers }); }
      catch { res = new Response(stream, { status: d.status, headers }); }
      settle(res);
      if (!stream) { owner.postMessage({ t: "cancel" }); end(); }
    }
  });
}

