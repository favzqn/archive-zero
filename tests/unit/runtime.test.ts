import { beforeEach, describe, expect, it, vi } from "vitest";

/* UnkernelRuntime lifecycle tests with the SDK mocked (unit scope; real
   kernel integration is covered by the Playwright e2e suite). */

const checkSupportMock = vi.fn();
const createKernelMock = vi.fn();
const resetDataDiskMock = vi.fn();

vi.mock("unkernel/web", () => ({
  checkSupport: () => checkSupportMock(),
  createKernel: (opts: unknown) => createKernelMock(opts),
  resetDataDisk: (opts: unknown) => resetDataDiskMock(opts),
}));

type StatusEvent = { state: string; message: string };

function makeFakeVm() {
  let resolveExited!: (v: unknown) => void;
  const exited = new Promise((r) => { resolveExited = r; });
  const text = new TextEncoder();
  const vm = {
    cmdline: "console=hvc0",
    distro: undefined,
    exited,
    output: new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(text.encode("Welcome to Alpine\r\n"));
        c.close();
      },
    }),
    onOutput: () => () => {},
    write: vi.fn((data: Uint8Array | string) => {
      if (String(data).includes("poweroff")) {
        resolveExited({ code: 0, reason: "halt", kind: "halt" });
      }
    }),
    resize: vi.fn(),
    sync: vi.fn(async () => true),
    stop: vi.fn(async () => {
      resolveExited({ code: 0, reason: "stopped", kind: "halt" });
      return { code: 0, reason: "stopped", kind: "halt" };
    }),
    stats: vi.fn(() => ({
      uptimeMs: 10,
      switches: 5,
      block: { reads: 1, writes: 2 },
    })),
    memoryMiB: 512,
    exec: vi.fn(async (file: string, args: string[] = [], opts?: { user?: string }) => {
      const script = args[1] ?? "";
      if (script.includes("test -f")) return { stdout: "", stderr: "", exitCode: 1, signal: null };
      if (opts?.user === "root") return { stdout: "", stderr: "", exitCode: 0, signal: null };
      return { stdout: "", stderr: "", exitCode: 0, signal: null };
    }),
    fetch: vi.fn(async () => new Response("ok", { status: 200 })),
  };
  return vm;
}

async function freshRuntime() {
  const { UnkernelRuntime } = await import("@/features/runtime/unkernel-runtime");
  return new UnkernelRuntime();
}

const config = {
  diskName: "az-test",
  memoryMb: 256,
  distroUrl: "/distros/alpine.erofs",
  setupScript: "echo setup",
  setupMarker: "/home/user/.az-setup-test",
};

beforeEach(() => {
  vi.clearAllMocks();
  checkSupportMock.mockResolvedValue({ ok: true, problems: [] });
  createKernelMock.mockImplementation(
    async (opts: { onProgress?: (p: { stage: string }) => void }) => {
      opts?.onProgress?.({ stage: "compile" });
      return makeFakeVm();
    },
  );
  resetDataDiskMock.mockResolvedValue(undefined);
});

describe("UnkernelRuntime", () => {
  it("boots through checking → ready and runs first-boot setup as root", async () => {
    const rt = await freshRuntime();
    const states: string[] = [];
    rt.onStatus((s: StatusEvent) => states.push(s.state));
    await rt.boot(config);
    expect(rt.getStatus().state).toBe("ready");
    expect(states).toContain("checking");
    expect(states).toContain("booting");
    expect(states).toContain("initializing");
    expect(states[states.length - 1]).toBe("ready");
    // marker check + root package install + user setup
    const vm = await createKernelMock.mock.results[0].value;
    expect(vm.exec).toHaveBeenCalledTimes(3);
    expect(vm.exec).toHaveBeenNthCalledWith(
      2,
      "sh",
      ["-c", expect.stringContaining("apk add --no-network")],
      { user: "root" },
    );
    expect(vm.exec).toHaveBeenLastCalledWith("sh", [
      "-c",
      expect.stringContaining("touch /home/user/.az-setup-test"),
    ]);
  });

  it("guards against duplicate boots (double-click launch)", async () => {
    const rt = await freshRuntime();
    await Promise.all([rt.boot(config), rt.boot(config)]);
    await rt.boot(config);
    expect(createKernelMock).toHaveBeenCalledTimes(1);
  });

  it("skips setup when the marker already exists", async () => {
    const rt = await freshRuntime();
    const vm = makeFakeVm();
    vm.exec = vi.fn(async () => ({ stdout: "", stderr: "", exitCode: 0, signal: null }));
    createKernelMock.mockResolvedValueOnce(vm);
    await rt.boot(config);
    expect(vm.exec).toHaveBeenCalledTimes(1); // only the marker check
    expect(rt.getStatus().state).toBe("ready");
  });

  it("flips ready → running → ready around execute()", async () => {
    const rt = await freshRuntime();
    await rt.boot(config);
    const states: string[] = [];
    rt.onStatus((s: StatusEvent) => states.push(s.state));
    const result = await rt.execute("echo", ["hi"]);
    expect(result.exitCode).toBe(0);
    expect(states).toEqual(["running", "ready"]);
  });

  it("replays console history to late output subscribers", async () => {
    const rt = await freshRuntime();
    await rt.boot(config);
    const chunks: string[] = [];
    rt.onOutput((b: Uint8Array) => chunks.push(new TextDecoder().decode(b)));
    expect(chunks.join("")).toContain("Welcome to Alpine");
  });

  it("stop() powers off and reports stopped", async () => {
    const rt = await freshRuntime();
    await rt.boot(config);
    await rt.stop();
    expect(rt.getStatus().state).toBe("stopped");
  });

  it("reset() stops the kernel and clears the exhibit's data disk", async () => {
    const rt = await freshRuntime();
    await rt.boot(config);
    await rt.reset();
    expect(resetDataDiskMock).toHaveBeenCalledWith({ name: "az-test" });
    expect(rt.getStatus().state).toBe("idle");
  });

  it("fails with a helpful error when JSPI is unsupported", async () => {
    checkSupportMock.mockResolvedValue({ ok: false, problems: ["no JSPI"] });
    const rt = await freshRuntime();
    await expect(rt.boot(config)).rejects.toThrow("no JSPI");
    expect(rt.getStatus().state).toBe("error");
    expect(rt.getStatus().error).toContain("no JSPI");
  });

  it("reports boot failure state when createKernel throws", async () => {
    createKernelMock.mockRejectedValue(new Error("wasm trap"));
    const rt = await freshRuntime();
    await expect(rt.boot(config)).rejects.toThrow("wasm trap");
    expect(rt.getStatus().state).toBe("error");
  });
});
