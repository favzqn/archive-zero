"use client";

import { useEffect, useState } from "react";
import { currentVmId, previewReady, previewUrl } from "@/features/preview/preview-relay";

/* Guest web preview: an iframe under /vm/<id>/<port>/, relayed to vm.fetch()
   by public/vm-sw.js. The server must run inside the guest (mission web-003). */

const PORT = 8000;

export function PreviewPanel({ ready }: { ready: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!ready) return;
    let mounted = true;
    void (async () => {
      try {
        await previewReady();
        if (mounted) {
          setSrc(previewUrl(currentVmId(), PORT, "/"));
          setError(null);
        }
      } catch (e) {
        if (mounted) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      mounted = false;
    };
  }, [ready]);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center px-8 text-center">
        <p className="text-sm text-muted">
          Launch the environment first — then start a web server inside the
          guest on port {PORT} to see it here.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center px-8 text-center">
        <p className="max-w-md text-sm text-danger">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3">
        <span className="font-mono text-[11px] text-muted">
          http://localhost:{PORT}/ (guest, via vsock)
        </span>
        <button
          type="button"
          onClick={() => setNonce((n) => n + 1)}
          className="ml-auto border border-line px-2 py-0.5 font-mono text-[10px] text-foreground hover:border-gold hover:text-gold"
        >
          reload
        </button>
      </div>
      {src ? (
        <iframe
          key={nonce}
          src={`${src}?t=${nonce}`}
          title="Guest website preview"
          className="min-h-0 flex-1 bg-white"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          data-testid="preview-frame"
        />
      ) : (
        <div className="flex flex-1 items-center justify-center px-8 text-center">
          <p className="text-sm text-muted">
            Connecting to the preview bridge… If nothing appears, run{" "}
            <code className="font-mono text-gold">python3 -m http.server 8000</code> in the
            guest (from <code className="font-mono text-gold">~/web</code>).
          </p>
        </div>
      )}
    </div>
  );
}
