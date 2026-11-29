import { expect, test, type Page } from "@playwright/test";

/* Critical E2E flow (PRD §15): real Unkernel boot, real command execution,
   persistence across reload, mission validation against guest state, reset.
   No mocks — xterm renders to canvas, so output is read back through the
   terminal's own buffer (window.__azTerm test hook). */

const READY = "Environment ready";

async function termBuffer(page: Page): Promise<string> {
  return page.evaluate(() => {
    const t = (window as unknown as { __azTerm?: { buffer: { active: { length: number; getLine(i: number): { translateToString(trim?: boolean): string } | null } } } }).__azTerm;
    if (!t) return "";
    const b = t.buffer.active;
    let out = "";
    for (let i = 0; i < b.length; i++) {
      out += (b.getLine(i)?.translateToString(true) ?? "") + "\n";
    }
    return out;
  });
}

async function waitForTerm(page: Page, needle: string, timeout = 60_000): Promise<void> {
  await expect
    .poll(() => termBuffer(page), { timeout, intervals: [500] })
    .toContain(needle);
}

async function typeCommand(page: Page, cmd: string): Promise<void> {
  await page.locator('[data-testid="terminal"]').click();
  await page.keyboard.type(cmd, { delay: 5 });
  await page.keyboard.press("Enter");
}

async function launchAndWait(page: Page): Promise<void> {
  const status = page.locator('header [role="status"]');
  const launch = page.getByTestId("launch-environment");
  if (await launch.isVisible().catch(() => false)) {
    await launch.click();
  }
  await expect(status).toHaveText(READY, { timeout: 120_000 });
  // Wait for the guest shell prompt before typing — ready() only means the
  // environment finished setup, the console login is a beat behind.
  await waitForTerm(page, "⇒", 30_000);
}

test.describe("museum pages", () => {
  test("homepage loads with hero and featured exhibits", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ARCHIVE\.ZERO/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Explore the machines",
    );
    await expect(page.getByRole("link", { name: /Unix Machine/ })).toBeVisible();
    await expect(page.locator("footer")).toContainText("ARCHIVE");
  });

  test("archive lists three filterable exhibits", async ({ page }) => {
    await page.goto("/archive");
    await expect(page.getByRole("heading", { name: "The Archive" })).toBeVisible();
    await expect(page.getByTestId("exhibit-grid").locator("li")).toHaveCount(5);
    await page.getByPlaceholder("unix, cobol, http…").fill("cobol");
    await expect(page.getByTestId("exhibit-grid").locator("li")).toHaveCount(1);
    await expect(page.getByTestId("exhibit-grid").locator("li")).toContainText("Mainframe Ledger");
  });

  test("timeline shows milestones with sources and exhibit links", async ({ page }) => {
    await page.goto("/timeline");
    await expect(page.getByRole("heading", { name: "The Timeline" })).toBeVisible();
    await page.getByRole("button", { name: /COBOL development/ }).click();
    await expect(page.locator("aside")).toContainText("CODASYL");
    await expect(page.locator("aside a")).toContainText("related exhibit");
  });

  test("exhibit detail renders history, missions and launch CTA", async ({ page }) => {
    await page.goto("/exhibits/unix-machine");
    await expect(page.getByRole("heading", { name: "The Unix Machine" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Historical introduction" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Interactive missions" })).toBeVisible();
    await expect(page.locator("ol li")).toHaveCount(5);
    await expect(page.getByRole("link", { name: /Launch exhibit/ })).toBeVisible();
    // workstation route renders without booting Linux
    await page.goto("/exhibits/mainframe-ledger/workstation");
    await expect(page.getByTestId("launch-environment")).toBeVisible();
    await expect(page.locator('header [role="status"]')).toHaveText("Not started");
  });
});

test.describe("unix workstation — real kernel", () => {
  test("boots, executes real commands, persists, validates a mission, resets", async ({
    page,
  }) => {
    test.setTimeout(300_000);

    // 1–4. Open exhibit workstation and launch a real Linux environment.
    await page.goto("/exhibits/unix-machine/workstation");
    await expect(page.getByTestId("launch-environment")).toBeVisible();
    await launchAndWait(page);

    // 5. uname -a prints real Linux output into the terminal buffer.
    await typeCommand(page, "uname -a");
    await waitForTerm(page, "Linux unkernel");
    await waitForTerm(page, "aarch64");

    // 6–7. Create a file through the shell.
    await typeCommand(page, "echo persistence-test > /home/user/az-e2e.txt");
    await typeCommand(page, "cat /home/user/az-e2e.txt");
    await waitForTerm(page, "persistence-test");

    // 8. Flush the data disk, reload, and boot again from the persisted disk.
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator('header [role="status"]')).toContainText("saved", {
      timeout: 15_000,
    });
    await page.reload();
    await expect(page.getByTestId("launch-environment")).toBeVisible();
    await launchAndWait(page);
    await typeCommand(page, "cat /home/user/az-e2e.txt");
    await waitForTerm(page, "persistence-test");

    // 9. Complete mission unix-001 with real commands, validate guest state.
    await typeCommand(page, "mkdir -p /home/user/exhibit-01");
    await typeCommand(page, "whoami > /home/user/exhibit-01/notes.txt");
    await typeCommand(page, "uname -n >> /home/user/exhibit-01/notes.txt");
    await typeCommand(page, "echo $HOME >> /home/user/exhibit-01/notes.txt");
    await page.getByTestId("check-mission").click();
    await expect(page.getByTestId("validation-result")).toContainText("Mission complete", {
      timeout: 60_000,
    });
    // Mission progress survives a reload (IndexedDB, separate from the disk).
    await page.reload();
    await expect(page.getByText("✓ done").first()).toBeVisible();

    // 10. Reset wipes the guest filesystem, then a fresh boot has no file.
    await launchAndWait(page);
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator('header [role="status"]')).toContainText("Environment reset", {
      timeout: 60_000,
    });
    await launchAndWait(page);
    await typeCommand(page, "cat /home/user/az-e2e.txt 2>&1 || true");
    await waitForTerm(page, "No such file or directory");
    // …while mission progress stays completed.
    await expect(page.getByText("✓ done").first()).toBeVisible();
  });
});

test.describe("exhibit toolchains — real installs", () => {
  test("mainframe: offline packages install and GnuCOBOL compiles a program", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.goto("/exhibits/mainframe-ledger/workstation");
    // First boot installs gnucobol + gcc from the mounted .apk files (offline),
    // then runs the setup script as the exhibit user (fixtures in ~/cobol).
    await launchAndWait(page);
    await typeCommand(page, "ls ~/cobol");
    await waitForTerm(page, "transactions.csv", 30_000);
    await typeCommand(page, "cobc --version");
    await waitForTerm(page, "GnuCOBOL", 60_000);

    // Compile and run a real COBOL program typed through the shell. The
    // program prints 6*7*1001 — a value that appears nowhere in the typed
    // source, so the assertion can only pass on real program output.
    await typeCommand(
      page,
      "printf 'IDENTIFICATION DIVISION.\\nPROGRAM-ID. H.\\nDATA DIVISION.\\nWORKING-STORAGE SECTION.\\n01 W PIC 9(5).\\nPROCEDURE DIVISION.\\nCOMPUTE W = 6 * 7 * 1001.\\nDISPLAY W.\\nSTOP RUN.\\n' > /tmp/h.cbl",
    );
    await typeCommand(page, "cd /tmp && cobc -x -o h h.cbl && ./h");
    await waitForTerm(page, "42042", 60_000);
  });

  test("early web: python3 installs and the preview bridge serves the guest", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.goto("/exhibits/birth-of-the-web/workstation");
    await launchAndWait(page);
    await typeCommand(page, "python3 --version");
    await waitForTerm(page, "Python 3", 60_000);

    // Serve ~/web from the guest and complete mission web-003, whose custom
    // check fetches http://localhost:8000/ through vm.fetch() (vsock).
    await typeCommand(page, "echo '<!doctype html><html><body><h1>GUEST-SITE</h1></body></html>' > ~/web/index.html");
    await typeCommand(page, "cd ~/web && python3 -m http.server 8000 >/dev/null 2>&1 &");
    // Python's first import under the emulator takes a few seconds — retry the
    // probe until the server answers (this also proves the real curl works).
    await typeCommand(
      page,
      "for i in 1 2 3 4 5 6 7 8 9 10 11 12; do curl -sI -m 2 http://127.0.0.1:8000/ 2>/dev/null | head -1 | grep -q '200' && break; sleep 1; done; curl -sI http://127.0.0.1:8000/ | head -1",
    );
    await waitForTerm(page, "200 OK", 45_000);
    // The default active mission is the first unfinished one (web-001) — pick
    // web-003 explicitly from the sidebar.
    await page.getByRole("button", { name: /Your First Web Server/ }).click();
    await page.getByTestId("check-mission").click();
    await expect(page.getByTestId("validation-result")).toContainText("Mission complete", {
      timeout: 60_000,
    });

    // The Preview tab renders the guest's page through the service worker.
    await page.getByRole("button", { name: "Preview" }).click();
    const frame = page.frameLocator('[data-testid="preview-frame"]');
    await expect(frame.locator("h1")).toHaveText("GUEST-SITE", { timeout: 30_000 });
  });

  test("relational model: sqlite installs and the first mission validates", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.goto("/exhibits/relational-model/workstation");
    await launchAndWait(page);
    await typeCommand(page, "sqlite3 --version");
    await waitForTerm(page, "3.53", 30_000);

    // Mission db-001: create the table, import the CSV, then let the mission
    // engine query the visitor's database (expects exactly 5 rows).
    await typeCommand(page, "cd ~/db && sqlite3 store.db 'CREATE TABLE customers (id TEXT, name TEXT);'");
    await typeCommand(page, "sqlite3 store.db '.mode csv' '.import customers.csv customers'");
    await page.getByTestId("check-mission").click();
    await expect(page.getByTestId("validation-result")).toContainText("Mission complete", {
      timeout: 30_000,
    });
  });
});

test.describe("graphical desktop — real X server", () => {
  test("X runs on the framebuffer and the Screen tab renders it", async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto("/exhibits/graphical-desktop/workstation");
    await launchAndWait(page);

    // Start the display server and a client, then let the mission engine
    // verify actual framebuffer pixels (custom check x-display).
    await typeCommand(page, "sudo -n X :0 -nolisten tcp &");
    await typeCommand(page, "pidof Xorg >/dev/null && echo X-RUNNING");
    await waitForTerm(page, "X-RUNNING", 30_000);
    await typeCommand(page, "DISPLAY=:0 xterm &");
    await page.getByTestId("check-mission").click();
    await expect(page.getByTestId("validation-result")).toContainText("Mission complete", {
      timeout: 60_000,
    });

    // The Screen tab's canvas must show lit pixels (the white xterm window).
    await page.getByRole("button", { name: "Screen" }).click();
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const c = document.querySelector<HTMLCanvasElement>('[data-testid="guest-screen"]');
            if (!c) return -1;
            const ctx = c.getContext("2d");
            if (!ctx) return -1;
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            let lit = 0;
            for (let i = 0; i < d.length; i += 4) {
              if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
            }
            return lit;
          }),
        { timeout: 30_000, intervals: [500] },
      )
      .toBeGreaterThan(20000);

    // Input state reflects X holding the evdev devices.
    await expect(page.getByTestId("input-state")).toContainText("grabbed by guest");
  });
});
