"use client";

import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { ExhibitRuntime } from "@/features/runtime/runtime-types";

/* xterm.js bound to the runtime console (PRD §11.4: real terminal rendering). */

const THEME = {
  background: "#0d0e0c",
  foreground: "#e8e5dc",
  cursor: "#c7a66a",
  selectionBackground: "#3a3b34",
  black: "#1a1b18",
  red: "#c97b6a",
  green: "#9fb58a",
  yellow: "#d5a65d",
  blue: "#8dafc8",
  magenta: "#b39ddb",
  cyan: "#8fd0c4",
  white: "#e8e5dc",
  brightBlack: "#55564f",
  brightRed: "#e0a193",
  brightGreen: "#b8cba6",
  brightYellow: "#e8c288",
  brightBlue: "#a9c8dc",
  brightMagenta: "#c9b8e8",
  brightCyan: "#aee3da",
  brightWhite: "#ffffff",
};

export function TerminalPanel({ runtime }: { runtime: ExhibitRuntime }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const term = new Terminal({
      theme: THEME,
      fontSize: 14,
      fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(container);
    // Test hook: lets Playwright read the real terminal buffer (xterm renders
    // to canvas, so output is not in the DOM).
    (window as unknown as { __azTerm?: Terminal }).__azTerm = term;
    try {
      fit.fit();
    } catch { /* zero-size during mount */ }

    const unsubOutput = runtime.onOutput((bytes) => term.write(bytes));
    const subInput = term.onData((data) => runtime.writeInput(data));
    runtime.resize(term.cols, term.rows);

    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
        runtime.resize(term.cols, term.rows);
      } catch { /* detached */ }
    });
    ro.observe(container);

    const focus = () => term.focus();
    container.addEventListener("click", focus);
    term.focus();

    return () => {
      ro.disconnect();
      container.removeEventListener("click", focus);
      subInput.dispose();
      unsubOutput();
      term.dispose();
    };
  }, [runtime]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full bg-[#0d0e0c] p-2"
      data-testid="terminal"
      aria-label="Exhibit terminal"
    />
  );
}
