/* Guest-preview page relay (derived from unkernel web/src/preview.ts, MIT).
   Registers public/vm-sw.js at scope /vm/ and answers its relays with
   vm.fetch() against the guest's loopback. WebSocket shim omitted. */

const SW_URL = "/vm-sw.js";
const SCOPE = "/vm/";
const MAX_ACTIVE = 8;
const CREDITS = 4;
const SKIP = new Set([
  "host", "connection", "keep-alive", "transfer-encoding", "upgrade",
  "content-length", "accept-encoding",
]);

interface RelayRequest {
  t: "kw-vm-fetch";
  vmId: string;
  port: number;
  method: string;
  path: string;
  headers: [string, string][];
  body: ArrayBuffer | null;
}

export interface GuestFetcher {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

export const previewSupported = (): boolean =>
  typeof navigator !== "undefined" && "serviceWorker" in navigator && isSecureContext;

let vm: GuestFetcher | null = null;
let vmId = "";
let swPromise: Promise<void> | null = null;
let messageListenerAttached = false;
let active = 0;
const waiting: Array<() => void> = [];

/** The preview URL of a guest port on this kernel. */
export const previewUrl = (id: string, port: number, path = "/"): string =>
  `/vm/${id}/${port}${path}`;

export const currentVmId = (): string => vmId;

/** Serve previews for this runtime (null once stopped: requests get 503). */
export function attachPreview(handle: GuestFetcher | null): void {
  vm = handle;
  if (!handle || vmId) return;
  vmId = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  if (previewSupported()) {
    if (!messageListenerAttached) {
      messageListenerAttached = true;
      navigator.serviceWorker.addEventListener("message", onRelay);
      navigator.serviceWorker.startMessages();
    }
    swPromise ??= navigator.serviceWorker
      .register(SW_URL, { scope: SCOPE, updateViaCache: "none" })
      .then((r) => {
        if (r.active) r.update().catch(() => {});
      });
    swPromise.catch((e: Error) =>
      console.warn(`[preview] service worker failed: ${e.message}`),
    );
  }
}

/** Resolves once previews can load: the service worker is active. */
export async function previewReady(): Promise<void> {
  if (!previewSupported()) {
    throw new Error("The preview needs a secure context (https or localhost).");
  }
  await swPromise;
}

function onRelay(e: MessageEvent): void {
  const d = e.data as Partial<RelayRequest> | null;
  const port = e.ports[0];
  if (!port || d?.t !== "kw-vm-fetch" || !vmId || d.vmId !== vmId) return;
  port.postMessage({ t: "accept" });
  void serve(d as RelayRequest, port);
}

const slot = (): Promise<void> => {
  if (active < MAX_ACTIVE) {
    active++;
    return Promise.resolve();
  }
  return new Promise((r) => waiting.push(() => { active++; r(); }));
};
const release = () => {
  active--;
  waiting.shift()?.();
};

async function serve(r: RelayRequest, port: MessagePort): Promise<void> {
  const abort = new AbortController();
  let cancelled = false;
  let credits = CREDITS;
  let wake: (() => void) | null = null;
  port.onmessage = (e: MessageEvent<{ t?: string }>) => {
    if (e.data?.t === "more") credits++;
    else if (e.data?.t === "cancel") {
      cancelled = true;
      abort.abort();
    }
    const w = wake;
    wake = null;
    w?.();
  };
  await slot();
  try {
    if (cancelled) return;
    const handle = vm;
    if (!handle) {
      port.postMessage({
        t: "error",
        status: 503,
        message: "The kernel is not running: launch the exhibit again, then open the preview.",
      });
      return;
    }
    const headers = new Headers();
    for (const [k, v] of r.headers) {
      if (SKIP.has(k.toLowerCase())) continue;
      try { headers.append(k, v); } catch { /* refused value */ }
    }
    headers.set("accept-encoding", "identity");
    const guest = `http://localhost:${r.port}`;
    if (headers.has("origin")) headers.set("origin", guest);
    let res: Response;
    try {
      res = await handle.fetch(guest + r.path, {
        method: r.method,
        headers,
        body: r.body ?? undefined,
        redirect: "manual",
        signal: abort.signal,
      });
    } catch (e) {
      if (!cancelled) {
        port.postMessage({
          t: "error",
          status: 502,
          message: `Nothing answered on the guest's port ${r.port} (${(e as Error)?.message ?? e}). Is a server listening there?`,
        });
      }
      return;
    }
    port.postMessage({
      t: "head",
      status: res.status,
      statusText: res.statusText,
      headers: [...res.headers],
    });
    const reader = res.body?.getReader();
    if (reader) {
      for (;;) {
        while (credits <= 0 && !cancelled) {
          await new Promise<void>((w) => { wake = w; });
        }
        if (cancelled) {
          void reader.cancel().catch(() => {});
          return;
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (!value?.byteLength) continue;
        const copy = value.slice();
        credits--;
        port.postMessage({ t: "chunk", data: copy.buffer }, [copy.buffer]);
      }
    }
    if (!cancelled) port.postMessage({ t: "end" });
  } catch (e) {
    if (!cancelled) {
      port.postMessage({
        t: "error",
        status: 502,
        message: `The guest's response failed: ${(e as Error)?.message ?? e}`,
      });
    }
  } finally {
    release();
    port.close();
  }
}
