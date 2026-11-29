import { ExhibitSchema, type Exhibit, type ExhibitInput, type MissionInput } from "@/types/models";

/* EXHIBIT 005 — The Personal Computer Age (GUI on the framebuffer).
   Frame-pixel custom checks live in features/missions/mission-engine.ts. */

const setupScript = `set -e
mkdir -p "$HOME/gui"
`;

const missions: MissionInput[] = [
  {
    id: "gui-001",
    title: "Start the Display Server",
    description: "Bring up X.Org on the framebuffer and open a terminal window on the Screen tab.",
    difficulty: "beginner",
    estimatedMinutes: 8,
    instructions: [
      "The workstation has a Screen tab: it shows the guest's 800×600 framebuffer.",
      "In the Terminal tab start the display server: `sudo -n X :0 -nolisten tcp &` (Xorg.wrap only admits root or console users)",
      "Then open a client window: `DISPLAY=:0 xterm &`",
      "Switch to the Screen tab. A white xterm window appears on the black root background.",
      "X opened the keyboard and mouse devices, so the status line reads `input: grabbed by guest`.",
    ],
    learningObjectives: [
      "Understand the split between display server (Xorg) and clients (xterm).",
      "See a framebuffer client render on the host canvas.",
      "Know why input devices are held by the server, not the app.",
    ],
    hints: [
      { level: 1, content: "Both commands run in the Terminal tab; the Screen tab only displays what the guest draws." },
      { level: 2, content: "X prints its log to the shell that started it. If the screen stays black, look at that terminal for errors, and confirm with `pidof Xorg`." },
    ],
    validation: [
      {
        type: "custom",
        configuration: { check: "x-display" },
      },
    ],
    completionMessage:
      "Xorg drew a real window onto the guest framebuffer and the host canvas showed it. Display server and client are separate programs.",
  },
  {
    id: "gui-002",
    title: "Type into the Window",
    description: "Send keystrokes through the Screen tab into the GUI xterm.",
    difficulty: "beginner",
    estimatedMinutes: 6,
    instructions: [
      "Open the Screen tab and click the white xterm window (clicking focuses the canvas).",
      "Type into the window:",
      "`mkdir -p ~/gui && echo typed-in-the-window > ~/gui/typed.txt`",
      "Press Enter. The command runs as your user inside the GUI terminal.",
      "Keystrokes travel: DOM key event → evdev device → Xorg → xterm. The Terminal tab's shell is a different session.",
    ],
    learningObjectives: [
      "Route keyboard input to the display server instead of the console.",
      "Confirm the write by checking the file from the Terminal tab.",
    ],
    hints: [
      { level: 1, content: "The status line must read `input: grabbed by guest`; if it says idle, X is not running." },
      { level: 2, content: "If characters do not appear, click directly inside the white window first, then type." },
    ],
    validation: [
      {
        type: "file",
        configuration: { path: "/home/user/gui/typed.txt", contains: "typed-in-the-window" },
      },
    ],
    completionMessage:
      "A file written from inside a GUI window, with input routed through evdev. That path is how every desktop keystroke travels.",
  },
  {
    id: "gui-003",
    title: "The Window Manager",
    description: "Give the desktop window decorations and move logic: start twm.",
    difficulty: "intermediate",
    estimatedMinutes: 6,
    instructions: [
      "X draws windows but does not manage them. A window manager adds title bars, focus and move/resize.",
      "Start one: `DISPLAY=:0 twm &`",
      "On the Screen tab, the xterm gains a title bar. Drag it by the title bar; focus follows clicks.",
      "twm is the classic default window manager of X installations since 1987.",
    ],
    learningObjectives: [
      "Separate the display server from the window manager.",
      "See focus and decorations appear as a client-side effect.",
    ],
    hints: [
      { level: 1, content: "Run twm from the Terminal tab with DISPLAY set, exactly like xterm." },
      { level: 2, content: "Verify with `pidof twm`: a window manager is just another process." },
    ],
    validation: [
      {
        type: "command",
        configuration: { command: "sh", args: ["-c", "pidof twm"], exitCode: 0 },
      },
    ],
    completionMessage:
      "twm is running: decorations and focus now come from a separate process, not from X itself.",
  },
  {
    id: "gui-004",
    title: "A Second Window",
    description: "Open another X client and see two top-level windows at once.",
    difficulty: "intermediate",
    estimatedMinutes: 5,
    instructions: [
      "Launch a second terminal window: `DISPLAY=:0 xterm -T second &`",
      "The Screen tab now shows two windows. With twm running, each has its own title bar.",
      "Type in one and then the other: focus decides which window receives keys.",
      "Every window is an independent client process connected to the same server over a socket.",
    ],
    learningObjectives: [
      "Run multiple clients against one display server.",
      "Understand focus as routing for keyboard input.",
    ],
    hints: [
      { level: 1, content: "`-T second` sets the window title so you can tell the windows apart." },
      { level: 2, content: "`pidof xterm` should list at least two process ids." },
    ],
    validation: [
      {
        type: "command",
        configuration: {
          command: "sh",
          args: ["-c", "[ $(pidof xterm | wc -w) -ge 2 ]"],
          exitCode: 0,
        },
      },
    ],
    completionMessage:
      "Two xterm processes, two windows, one server. That is the client-server shape of every windowing system since X.",
  },
  {
    id: "gui-005",
    title: "Paint the Root",
    description: "Change the desktop background color and watch the pixels change.",
    difficulty: "intermediate",
    estimatedMinutes: 5,
    instructions: [
      "Set the root (background) window to navy: `DISPLAY=:0 xsetroot -solid navy`",
      "The Screen tab turns dark blue around the windows. `xsetroot` is itself just an X client.",
      "Try another color: `DISPLAY=:0 xsetroot -solid gray40`",
      "The framebuffer is shared: the server composites root color and windows into one bitmap you are watching.",
    ],
    learningObjectives: [
      "See the root window as a real drawable surface.",
      "Reinforce that every visible change comes from a client request.",
    ],
    hints: [
      { level: 1, content: "xsetroot must run with DISPLAY set, like every other client." },
      { level: 2, content: "If nothing changes, check the Screen tab is open and X is still running (`pidof Xorg`)." },
    ],
    validation: [
      {
        type: "custom",
        configuration: { check: "x-root-color" },
      },
    ],
    completionMessage:
      "You repainted the desktop with one client call. The framebuffer you watched is just a bitmap the server keeps updating.",
  },
];

const raw: ExhibitInput[] = [
  {
    id: "exh-graphical",
    slug: "graphical-desktop",
    title: "The Graphical Desktop",
    subtitle: "Windows, a pointer and a bitmap screen: the interface that ate computing, then shared it with the terminal.",
    eraId: "era-pc",
    period: "1973–1995-inspired",
    difficulty: "intermediate",
    estimatedMinutes: 45,
    description:
      "Run X.Org on the guest framebuffer, open windows, type into them through the Screen tab, add a window manager, and repaint the desktop.",
    historicalContext:
      "In December 1968 Douglas Engelbart demonstrated windows, hypertext, collaborative editing and a mouse in San Francisco — the \"mother of all demos.\" Xerox built the Alto (1973) and the Star (1981), which made the desktop metaphor (icons, folders, windows) a product. The Macintosh (1984) put that metaphor on a mass-market machine. Parallel to it, the X Window System (MIT, 1984) brought windows to Unix: a display server over a socket, clients that draw, and a window manager as an ordinary program. X still runs on workstations and embedded devices four decades later.\n\nThis exhibit runs a modern X.Org server on unkernel's framebuffer device, with xterm and twm from Alpine's repositories. It is a modern recreation of the X workstation experience, not a Xerox Alto or a Macintosh: same architecture (server, clients, window manager), current software.",
    whyItMattered: [
      "The desktop metaphor made computing approachable: direct manipulation replaced memorized command syntax for most users.",
      "X's client-server split let display servers and applications evolve separately, and let remote windows work over a network.",
      "Bitmap screens created the entire industry of GUI toolkits, graphics formats and pointer-driven interaction.",
      "Terminals survived alongside: the workstation split between graphical apps and text workflows still defines how developers work.",
    ],
    learningObjectives: [
      "Explain the split between display server, window manager and clients.",
      "Run and interact with a real X session on a framebuffer device.",
      "Route host keyboard and mouse input through evdev to the guest.",
      "Observe multiple windows as separate client processes.",
    ],
    availableTools: ["Xorg (xterm, twm, xsetroot)", "sh", "pidof, ps", "cat, ls"],
    technologies: ["X Window System", "Framebuffer display", "evdev input", "twm"],
    category: "Personal Computing",
    environmentNotes:
      "Alpine Linux with X.Org, xterm, twm and xsetroot installed offline from pinned packages (extract mode: the closure's unused LLVM shader compiler is dropped to save space). The Screen tab renders the guest's 800×600 framebuffer and forwards pointer and keyboard input while X holds the devices.",
    runtime: {
      distro: "alpine",
      memoryMb: 768,
      networkEnabled: false,
      persistent: true,
      diskName: "az-graphical-desktop",
      packages: ["xorg-server", "xf86-video-fbdev", "xf86-input-evdev", "xterm", "twm", "xsetroot"],
      installMode: "extract",
      setupScript,
    },
    missions,
    references: [
      {
        id: "ref-engelbart-1968",
        title: "The 1968 Mother of All Demos",
        organization: "Doug Engelbart Institute / SRI",
        url: "https://www.dougengelbart.org/",
        publicationYear: 1968,
        referenceType: "archive",
      },
      {
        id: "ref-xorg",
        title: "X Window System documentation",
        organization: "X.Org Foundation",
        url: "https://www.x.org/wiki/",
        referenceType: "documentation",
      },
      {
        id: "ref-mac-1984",
        title: "The Macintosh introduction",
        organization: "Apple Newsroom archive",
        url: "https://www.apple.com/newsroom/1984/01/24The-Macintosh-Introduction/",
        publicationYear: 1984,
        referenceType: "primary-source",
      },
    ],
    status: "available",
    accent: "desk",
  },
];

export const graphicalExhibit: Exhibit = ExhibitSchema.parse(raw[0]);


