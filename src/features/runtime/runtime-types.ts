/* ARCHIVE.ZERO runtime abstraction (PRD §6.3–6.5). The UI speaks only these
   types; unkernel specifics stay inside UnkernelRuntime. */

export type RuntimeState =
  | "idle"
  | "checking"
  | "downloading"
  | "booting"
  | "initializing"
  | "ready"
  | "running"
  | "syncing"
  | "stopping"
  | "stopped"
  | "error";

export interface RuntimeStatus {
  state: RuntimeState;
  /** Human-readable current stage (real progress, never fake percentages). */
  message: string;
  /** Bytes downloaded when known: { loaded, total } from the SDK. */
  download?: { what: string; loaded: number; total?: number };
  error?: string;
}

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface RuntimeStats {
  memoryMiB: number;
  uptimeMs: number;
  switches: number;
  blockReads: number;
  blockWrites: number;
}

/** A framebuffer frame from the guest display (RGBA). */
export interface RuntimeFrame {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface BootConfig {
  diskName: string;
  memoryMb: number;
  distroUrl: string;
  /** Guest path → object tree of files (setup script, .apk packages). */
  mounts?: Record<string, unknown>;
  /** How mounted .apk packages are installed on first boot. */
  installMode?: "apk" | "extract";
  /** Shell snippet run once on first boot (after package install). */
  setupScript?: string;
  setupMarker: string;
}

export interface ExhibitRuntime {
  boot(config: BootConfig): Promise<void>;
  execute(command: string, args?: string[], opts?: { input?: string }): Promise<CommandResult>;
  writeInput(input: string): void;
  onOutput(listener: (bytes: Uint8Array) => void): () => void;
  resize(columns: number, rows: number): void;
  sync(): Promise<void>;
  getStats(): RuntimeStats | null;
  stop(): Promise<void>;
  reset(): Promise<void>;
  getStatus(): RuntimeStatus;
  onStatus(listener: (status: RuntimeStatus) => void): () => void;
  /** HTTP to the guest's loopback through vsock (preview + custom checks). */
  fetchGuest(url: string, init?: RequestInit): Promise<Response>;
  /** Latest guest framebuffer frame, or null while no program draws. */
  readFrame(): Promise<RuntimeFrame | null>;
  /** True while a guest program (e.g. Xorg) holds the keyboard/mouse devices. */
  inputOpen(): boolean;
  /** Forward a DOM keyboard event; no-op until a program grabs the input. */
  sendDomKey(domCode: string, down: boolean): void;
  /** Forward a DOM mouse button (0 = left, 1 = middle, 2 = right). */
  sendDomButton(domButton: number, down: boolean): void;
  /** Move the guest pointer to normalized display coordinates (0..1). */
  sendPointerTo(x: number, y: number): void;
  /** Wheel clicks: positive = up, negative = down. */
  sendWheel(clicks: number): void;
  /** Release every key the guest believes is held (panel blur). */
  releaseInput(): void;
}
