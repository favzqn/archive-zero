"use client";

/* Unkernel adapter: the only module that imports the SDK. The kernel runs in a
   Web Worker (fallback: inline) — see docs/unkernel-integration-research.md. */

import type {
  BootConfig,
  CommandResult,
  ExhibitRuntime,
  RuntimeStats,
  RuntimeStatus,
} from "./runtime-types";
import type { CreateKernelOptions, KernelHandle } from "unkernel/web";

type UnkernelModule = typeof import("unkernel/web");

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const STATUS_IDLE: RuntimeStatus = { state: "idle", message: "Not started" };

export class UnkernelRuntime implements ExhibitRuntime {
  #vm: KernelHandle | null = null;
  #status: RuntimeStatus = STATUS_IDLE;
  #listeners = new Set<(s: RuntimeStatus) => void>();
  #outputListeners = new Set<(b: Uint8Array) => void>();
  #history: Uint8Array[] = [];
  #historyBytes = 0;
  #pump: Promise<void> | null = null;
  #bootPromise: Promise<void> | null = null;
  #config: BootConfig | null = null;
  #sdk: UnkernelModule | null = null;

  getStatus(): RuntimeStatus {
    return this.#status;
  }

  onStatus(listener: (s: RuntimeStatus) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Console output; late subscribers first receive the replayed history. */
  onOutput(listener: (bytes: Uint8Array) => void): () => void {
    for (const chunk of this.#history) listener(chunk);
    this.#outputListeners.add(listener);
    return () => this.#outputListeners.delete(listener);
  }

  #emitOutput(bytes: Uint8Array): void {
    this.#history.push(bytes);
    this.#historyBytes += bytes.byteLength;
    while (this.#historyBytes > 1048576 && this.#history.length > 1) {
      this.#historyBytes -= this.#history.shift()!.byteLength;
    }
    for (const l of this.#outputListeners) l(bytes);
  }

  #setStatus(status: RuntimeStatus): void {
    this.#status = status;
    for (const l of this.#listeners) l(status);
  }

  async boot(config: BootConfig): Promise<void> {
    // Double-boot guard: concurrent launch clicks share one boot.
    if (this.#bootPromise) return this.#bootPromise;
    if (this.#vm) return;
    this.#config = config;
    this.#bootPromise = this.#doBoot(config).finally(() => {
      this.#bootPromise = null;
    });
    return this.#bootPromise;
  }

  async #doBoot(config: BootConfig): Promise<void> {
    try {
      this.#history = [];
      this.#historyBytes = 0;
      this.#setStatus({ state: "checking", message: "Checking browser support…" });
      const sdk = await import("unkernel/web");
      this.#sdk = sdk;
      const support = await sdk.checkSupport();
      if (!support.ok) {
        throw new Error(
          `This browser cannot run the exhibit environment: ${support.problems.join("; ")}`,
        );
      }

      this.#setStatus({ state: "downloading", message: "Loading kernel…" });
      const opts: CreateKernelOptions = {
        distro: config.distroUrl,
        memoryMiB: config.memoryMb,
        // Framebuffer screen for the Screen tab: any exhibit can run GUI
        // programs (Xorg on kwfb); idle while no client opens /dev/fb0.
        display: { width: 800, height: 600 },
        disks: [{ kind: "data", template: "bundled", name: config.diskName }],
        onProgress: (p) => this.#onProgress(p),
        ...(config.mounts ? { mounts: config.mounts as CreateKernelOptions["mounts"] } : {}),
      };

      let vm: KernelHandle;
      try {
        vm = await sdk.createKernel({ ...opts, worker: true });
      } catch (workerErr) {
        // Worker mode is experimental in the SDK; fall back to inline.
        console.warn("[archive-zero] worker boot failed, falling back to inline:", workerErr);
        vm = await sdk.createKernel(opts);
      }
      this.#vm = vm;
      // vm.output replays everything since boot (last 1 MiB); pump it so a
      // terminal attached after boot still sees the login prompt.
      this.#pump = (async () => {
        const reader = vm.output.getReader();
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value?.byteLength) this.#emitOutput(value);
          }
        } catch { /* stream closed */ }
      })();

      this.#setStatus({ state: "initializing", message: "Preparing exhibit environment…" });
      await this.#runSetup(config);

      this.#setStatus({ state: "ready", message: "Environment ready" });
      void vm.exited.then(() => {
        if (this.#vm === vm) {
          this.#cleanup();
          this.#setStatus({ state: "stopped", message: "Environment stopped" });
        }
      });
    } catch (e) {
      this.#cleanup();
      const message = e instanceof Error ? e.message : String(e);
      this.#setStatus({ state: "error", message, error: message });
      throw e;
    }
  }

  #onProgress(p: { stage: string; what?: string; loaded?: number; total?: number }): void {
    if (p.stage === "download" && p.what) {
      this.#setStatus({
        state: "downloading",
        message: p.total
          ? `Downloading ${p.what} (${((p.loaded ?? 0) / 1048576).toFixed(1)} / ${((p.total) / 1048576).toFixed(1)} MB)`
          : `Downloading ${p.what}…`,
        download: { what: p.what, loaded: p.loaded ?? 0, total: p.total },
      });
    } else if (p.stage === "start") {
      this.#setStatus({ state: "initializing", message: "Starting Linux…" });
    } else {
      const label: Record<string, string> = {
        worker: "Starting kernel worker…",
        compile: "Compiling kernel module…",
        compiled: "Kernel compiled",
        memory: "Allocating memory…",
        instantiate: "Instantiating kernel…",
      };
      this.#setStatus({ state: "booting", message: label[p.stage] ?? `Booting (${p.stage})…` });
    }
  }

  /** Install offline packages (root) + run the exhibit's first-boot script (user), once. */
  async #runSetup(config: BootConfig): Promise<void> {
    const vm = this.#requireVm();
    const marker = config.setupMarker;
    const check = await vm.exec("sh", ["-c", `test -f ${marker}`]);
    if (check.exitCode === 0) return;

    // Packages install into system paths → root.
    const install =
      config.installMode === "extract"
        ? // Untar every package straight into /; skips apk's dependency solver
          // (and the closure's optional heavies, which fetch-apks drops).
          "for f in /mnt/exhibit/apks/*.apk; do " +
          "tar -xzf \"$f\" -C / --exclude '.*' || exit 1; done"
        : "if ls /mnt/exhibit/apks/*.apk >/dev/null 2>&1; then " +
          "apk add --no-network --allow-untrusted /mnt/exhibit/apks/*.apk; fi";
    const apk = await vm.exec("sh", ["-c", install], { user: "root" });
    if (apk.exitCode !== 0) {
      throw new Error(
        `Offline package install failed (exit ${apk.exitCode}): ${apk.stderr.slice(0, 500)}`,
      );
    }

    // Setup runs as the exhibit user so $HOME is /home/user (fixtures live there).
    const setup = await vm.exec("sh", [
      "-c",
      `if [ -f /mnt/exhibit/setup.sh ]; then sh /mnt/exhibit/setup.sh || exit 1; fi; touch ${marker}`,
    ]);
    if (setup.exitCode !== 0) {
      throw new Error(
        `Exhibit setup failed (exit ${setup.exitCode}): ${(setup.stderr || setup.stdout).slice(0, 500)}`,
      );
    }
  }

  #requireVm(): KernelHandle {
    if (!this.#vm) throw new Error("Environment is not running");
    return this.#vm;
  }

  async execute(
    command: string,
    args: string[] = [],
    opts?: { input?: string },
  ): Promise<CommandResult> {
    const vm = this.#requireVm();
    const wasReady = this.#status.state === "ready";
    if (wasReady) this.#setStatus({ ...this.#status, state: "running" });
    try {
      const r = await vm.exec(command, args, opts?.input !== undefined ? { input: opts.input } : {});
      // exitCode is null when a signal killed the process; report it as -1.
      return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode ?? -1 };
    } finally {
      if (this.#status.state === "running") {
        this.#setStatus({ ...this.#status, state: "ready" });
      }
    }
  }

  writeInput(input: string): void {
    this.#requireVm().write(input);
  }

  resize(columns: number, rows: number): void {
    this.#vm?.resize(columns, rows);
  }

  async sync(): Promise<void> {
    const vm = this.#vm;
    if (!vm) return;
    this.#setStatus({ state: "syncing", message: "Saving environment…" });
    try {
      await vm.sync();
      this.#setStatus({ state: "ready", message: "Environment saved" });
    } catch (e) {
      this.#setStatus({
        state: "error",
        message: "Save failed",
        error: e instanceof Error ? e.message : String(e),
      });
      throw e;
    }
  }

  getStats(): RuntimeStats | null {
    const vm = this.#vm;
    if (!vm) return null;
    const s = vm.stats();
    return {
      memoryMiB: vm.memoryMiB,
      uptimeMs: s.uptimeMs,
      switches: s.switches,
      blockReads: s.block.reads,
      blockWrites: s.block.writes,
    };
  }

  async stop(): Promise<void> {
    const vm = this.#vm;
    if (!vm) return;
    this.#setStatus({ state: "stopping", message: "Shutting down…" });
    try {
      vm.write("poweroff\n");
      await Promise.race([vm.exited, sleep(4000)]);
    } catch { /* fall through to stop() */ }
    try {
      await vm.stop({ reason: "exhibit stopped" });
    } catch { /* already exited */ }
    this.#cleanup();
    this.#setStatus({ state: "stopped", message: "Environment stopped" });
  }

  async reset(): Promise<void> {
    const config = this.#config;
    await this.stop();
    const sdk = this.#sdk ?? (await import("unkernel/web"));
    if (config) await sdk.resetDataDisk({ name: config.diskName });
    this.#setStatus({
      state: "idle",
      message: "Environment reset. Launch again for a clean machine",
    });
  }

  async fetchGuest(url: string, init?: RequestInit): Promise<Response> {
    return this.#requireVm().fetch(url, init);
  }

  async readFrame() {
    const vm = this.#vm;
    if (!vm) return null;
    const f = await vm.readFrame();
    return f ? { width: f.width, height: f.height, data: f.data } : null;
  }

  inputOpen(): boolean {
    return this.#vm?.evdev?.keyboardOpen ?? false;
  }

  sendDomKey(domCode: string, down: boolean): void {
    const ev = this.#vm?.evdev;
    if (!ev?.keyboardOpen || !this.#sdk) return;
    const code = this.#sdk.domCodeToLinux(domCode);
    if (code !== undefined) ev.key(code, down);
  }

  sendDomButton(domButton: number, down: boolean): void {
    const ev = this.#vm?.evdev;
    if (!ev || !this.#sdk) return;
    const code = this.#sdk.domButtonToLinux(domButton);
    if (code !== undefined) ev.button(code, down);
  }

  sendPointerTo(x: number, y: number): void {
    this.#vm?.evdev?.moveTo(
      Math.min(1, Math.max(0, x)),
      Math.min(1, Math.max(0, y)),
    );
  }

  sendWheel(clicks: number): void {
    this.#vm?.evdev?.wheel(clicks);
  }

  releaseInput(): void {
    this.#vm?.evdev?.releaseAll();
  }

  #cleanup(): void {
    this.#pump = null;
    this.#vm = null;
  }
}

