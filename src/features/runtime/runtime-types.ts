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

export interface BootConfig {
  diskName: string;
  memoryMb: number;
  distroUrl: string;
  /** Guest path → object tree of files (setup script, .apk packages). */
  mounts?: Record<string, unknown>;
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
}
