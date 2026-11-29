import { createKernel, fetchDistro, directBackend, nodeFs } from "unkernel";
import { writeFileSync, mkdirSync } from "node:fs";

/* Feasibility probe: can X.Org run on unkernel's framebuffer (kwfb) with
   Alpine, and does readFrame() show a real picture? */

const out = "/tmp/x11-apks";
mkdirSync(out, { recursive: true });
const vm = await createKernel({
  distro: await fetchDistro("alpine"),
  net: directBackend(),
  display: { width: 800, height: 600 },
  mounts: { "/mnt/x11": nodeFs(out) },
  log: () => {},
});
vm.onOutput((b) => process.stdout.write(b));

const sh = async (cmd, root = false) => {
  const { stdout, stderr, exitCode } = await vm.exec(
    "sh", ["-c", cmd], root ? { user: "root" } : {},
  );
  console.log(`$ ${cmd.slice(0, 90)} -> ${exitCode}`);
  if (exitCode !== 0) console.log((stdout + stderr).slice(0, 2000));
  return { stdout, stderr, exitCode };
};

await sh("/etc/kw-apk-enable");
const fetchRes = await vm.exec("sh", ["-c", "cat /etc/apk/repositories; echo ---; apk fetch --recursive --output /mnt/x11 xorg-server xf86-video-fbdev xf86-input-evdev xterm twm 2>&1; echo FETCH-EXIT=$?; ls /mnt/x11 | head -5"], { user: "root" });
console.log(fetchRes.stdout); console.log(fetchRes.stderr);
const ls = await vm.exec("ls", ["/mnt/x11"]);
console.log("apks fetched:", ls.stdout.trim().split("\n").filter(Boolean).length);
if (!ls.stdout.trim()) { console.log("FETCH EMPTY, abort"); vm.write("poweroff\n"); await vm.exited; process.exit(1); }
// Slim install: extract every package except llvm22-libs and spirv-tools
// (63 MB of mesa's shader compiler, never loaded without GL clients).
await sh(`for f in /mnt/x11/*.apk; do
  case "$f" in *llvm*|*spirv*) continue;; esac
  tar -xzf "$f" -C / --exclude '.*' || exit 1
done`, true);
await sh("ls /usr/lib/xorg/modules/drivers/ && ls /usr/bin/X", true);

await sh(`mkdir -p /etc/X11 && cat > /etc/X11/xorg.conf <<'EOF'
Section "ServerFlags"
    Option "DontVTSwitch" "true"
    Option "AutoAddDevices" "false"
EndSection
Section "Device"
    Identifier "fb0"
    Driver "fbdev"
    Option "fbdev" "/dev/fb0"
EndSection
Section "Monitor"
    Identifier "mon"
EndSection
Section "Screen"
    Identifier "scr"
    Device "fb0"
    Monitor "mon"
    DefaultDepth 24
EndSection
Section "InputDevice"
    Identifier "kbd"
    Driver "evdev"
    Option "Device" "/dev/input/event0"
EndSection
Section "InputDevice"
    Identifier "mouse"
    Driver "evdev"
    Option "Device" "/dev/input/event1"
EndSection
Section "ServerLayout"
    Identifier "lay"
    Screen "scr"
    InputDevice "kbd"
    InputDevice "mouse"
EndSection
EOF`, true);

// Xorg.wrap only lets console users (or root) start the server, so the
// server runs through sudo, as unkernel's own docs do (web.md, X on kwfb).
const xRes = await vm.exec("sh", ["-c", "sudo -n X :0 -nolisten tcp > /tmp/x.log 2>&1 & sleep 5; pidof Xorg >/dev/null && echo XORG-UP || { echo XORG-DOWN; cat /tmp/x.log; }"]);
console.log("[sudo]", xRes.stdout);
await sh("DISPLAY=:0 xterm > /tmp/xterm.log 2>&1 & sleep 4; echo '--- xterm ---'; cat /tmp/xterm.log; pidof X; pidof xterm");

let frame = null;
for (let i = 0; i < 20 && !frame; i++) {
  frame = await vm.readFrame();
  if (!frame) await new Promise((r) => setTimeout(r, 500));
}
if (!frame) {
  console.log("NO FRAME after 10s");
} else {
  console.log("frame:", frame.width, "x", frame.height, frame.data.length, "bytes");
  let lit = 0;
  const colors = new Set();
  for (let i = 0; i < frame.data.length; i += 4) {
    const r = frame.data[i], g = frame.data[i + 1], b = frame.data[i + 2];
    if (r + g + b > 60) lit++;
    if (colors.size < 20000) colors.add((r << 16) | (g << 8) | b);
  }
  console.log("lit pixels:", lit, "/", frame.width * frame.height, "unique colors:", colors.size);
  const header = Buffer.from(`P6\n${frame.width} ${frame.height}\n255\n`);
  const rgb = Buffer.alloc(frame.width * frame.height * 3);
  for (let i = 0, j = 0; i < frame.data.length; i += 4, j += 3) {
    rgb[j] = frame.data[i]; rgb[j + 1] = frame.data[i + 1]; rgb[j + 2] = frame.data[i + 2];
  }
  writeFileSync("/tmp/x11-frame.ppm", Buffer.concat([header, rgb]));
  console.log("wrote /tmp/x11-frame.ppm");
}

vm.write("poweroff\n");
await vm.exited;
console.log("probe done");
