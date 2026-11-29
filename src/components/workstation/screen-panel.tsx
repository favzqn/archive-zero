"use client";

import { useEffect, useRef, useState } from "react";
import type { ExhibitRuntime } from "@/features/runtime/runtime-types";

/* Guest framebuffer screen: renders vm.readFrame() into a canvas and routes
   DOM input to the guest's evdev devices while a program holds them (e.g.
   Xorg on kwfb). Coordinates for the pointer are normalized 0..1. */

export function ScreenPanel({ runtime, ready }: { runtime: ExhibitRuntime; ready: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [grabbed, setGrabbed] = useState(false);

  // Frame loop: readFrame waits for a fresh frame, so this paces itself.
  // While no client draws, poll slowly instead of every animation frame.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;
    const tick = async () => {
      if (!alive) return;
      let hadFrame = false;
      try {
        const frame = await runtime.readFrame();
        const canvas = canvasRef.current;
        if (alive && frame && canvas) {
          hadFrame = true;
          if (canvas.width !== frame.width || canvas.height !== frame.height) {
            canvas.width = frame.width;
            canvas.height = frame.height;
          }
          const ctx = canvas.getContext("2d");
          // SDK frames are plain Uint8ClampedArray; ImageData's lib type wants
          // the ArrayBuffer generic, hence the cast.
          ctx?.putImageData(
            new ImageData(frame.data as unknown as Uint8ClampedArray<ArrayBuffer>, frame.width, frame.height),
            0,
            0,
          );
        }
        if (alive) setGrabbed(runtime.inputOpen());
      } catch { /* runtime stopped mid-frame */ }
      if (!alive) return;
      if (hadFrame) raf = requestAnimationFrame(() => void tick());
      else timer = setTimeout(() => void tick(), 250);
    };
    void tick();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [runtime, ready]);

  // Keyboard: forwarded only while a guest program holds the input device.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (!runtime.inputOpen()) return;
      e.preventDefault();
      e.stopPropagation();
      runtime.sendDomKey(e.code, e.type === "keydown");
    };
    const onBlur = () => runtime.releaseInput();
    el.addEventListener("keydown", onKey);
    el.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, [runtime, ready]);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center px-8 text-center">
        <p className="text-sm text-muted">Launch the environment to use the screen.</p>
      </div>
    );
  }

  const pointer = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  return (
    <div ref={wrapRef} className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-line px-3">
        <span className="font-mono text-[11px] text-muted">guest display · 800×600</span>
        <span
          className={`font-mono text-[11px] ${grabbed ? "text-unix" : "text-muted/70"}`}
          data-testid="input-state"
        >
          {grabbed ? "input: grabbed by guest" : "input: idle"}
        </span>
        <span className="ml-auto font-mono text-[11px] text-muted/70">
          {grabbed ? "click the screen, then type" : "start a display client (X) to see it here"}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#0d0e0c] p-4">
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          tabIndex={0}
          data-testid="guest-screen"
          aria-label="Guest display output"
          className="max-h-full max-w-full border border-line bg-black outline-none focus-visible:border-gold"
          onMouseMove={(e) => {
            const p = pointer(e);
            runtime.sendPointerTo(p.x, p.y);
          }}
          onMouseDown={(e) => {
            e.currentTarget.focus();
            runtime.sendDomButton(e.button, true);
          }}
          onMouseUp={(e) => runtime.sendDomButton(e.button, false)}
          onWheel={(e) => runtime.sendWheel(e.deltaY < 0 ? 1 : -1)}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>
    </div>
  );
}
