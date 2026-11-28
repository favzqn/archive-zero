
import { ExhibitSchema, type Exhibit, type ExhibitInput, type MissionInput } from "@/types/models";

/* EXHIBIT 003 — The Early Web (PRD §5). Preview runs through vm.fetch(). */

const setupScript = `set -e
mkdir -p "$HOME/web/site"
`;

const missions: MissionInput[] = [
  {
    id: "web-001",
    title: "The First Web Page",
    description:
      "Write raw HTML by hand — doctype, head, body, headings, a paragraph and a link.",
    difficulty: "beginner",
    estimatedMinutes: 7,
    instructions: [
      "Create `~/web/index.html` with `cat > ~/web/index.html` and type (finish with Ctrl-D):",
      "`<!doctype html>` then `<html><head><meta charset=\"utf-8\"><title>My First Page</title></head><body>`",
      "Add an `<h1>` heading, a `<p>` paragraph, and an `<a href=\"https://info.cern.ch\">a link to the first web server</a>`.",
      "Close with `</body></html>`.",
      "Verify the structure: `grep -c '<h1>' ~/web/index.html` and `tail ~/web/index.html`.",
      "This is what view-source saw in 1991: plain text, no build step, no framework.",
    ],
    learningObjectives: [
      "Understand the minimal structure of an HTML document.",
      "Use elements, attributes and nesting deliberately.",
      "Appreciate that early web pages were hand-written text files.",
    ],
    hints: [
      { level: 1, content: "Every page needs: doctype, html, head (with title), body (with content). The browser is remarkably forgiving — the validator is not." },
      { level: 2, content: "A complete skeleton: `<!doctype html><html><head><title>X</title></head><body><h1>X</h1><p>Y</p><a href=\"https://info.cern.ch\">link</a></body></html>`" },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/web/index.html", contains: "</html>" } },
      { type: "file", configuration: { path: "/home/user/web/index.html", contains: "<h1>" } },
      { type: "file", configuration: { path: "/home/user/web/index.html", contains: "<title>" } },
    ],
    completionMessage:
      "You wrote a web page the original way: as a text file with tags. Nineteen ninety-one, recreated.",
  },
  {
    id: "web-002",
    title: "The HTTP Request",
    description:
      "Serve your page locally, request it with curl, and read the status line and response headers.",
    difficulty: "beginner",
    estimatedMinutes: 8,
    instructions: [
      "Start a real web server in the guest: `cd ~/web && python3 -m http.server 8000 &`",
      "Ask it for headers: `curl -sI http://127.0.0.1:8000/` — note the status line (`HTTP/1.0 200 OK`), `Content-type`, and `Date`.",
      "Save them: `curl -sI http://127.0.0.1:8000/ > ~/web/headers.txt`",
      "Fetch the body too: `curl -s http://127.0.0.1:8000/ | head -5`",
      "Request something missing: `curl -sI http://127.0.0.1:8000/nope.html` — the `404 Not Found` status is the contract between client and server.",
    ],
    learningObjectives: [
      "Run a local HTTP server as a background process.",
      "Read a status line and response headers with curl.",
      "Understand that HTTP is a text protocol over TCP.",
    ],
    hints: [
      { level: 1, content: "`curl -I` fetches headers only; `-s` silences the progress bar. Redirect stderr with `2>/dev/null` if the shell complains." },
      { level: 2, content: "Keep the server running in the background (`&`), and remember its PID — you will reuse it in the next missions." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/web/headers.txt", contains: "HTTP/1.0 200" } },
      { type: "file", configuration: { path: "/home/user/web/headers.txt", contains: "Content-type" } },
    ],
    completionMessage:
      "You completed a real HTTP round trip against a real server process — status line, headers, body, all read by hand.",
  },
  {
    id: "web-003",
    title: "Your First Web Server",
    description:
      "Keep python3 serving on port 8000 and open your site inside ARCHIVE.ZERO's preview panel.",
    difficulty: "beginner",
    estimatedMinutes: 6,
    instructions: [
      "Make sure your server is up: `curl -sI http://127.0.0.1:8000/` returns 200. If not: `cd ~/web && python3 -m http.server 8000 &`",
      "Open the **Preview** panel in the workstation (right side). It reaches the guest's loopback through the kernel's vsock bridge — no guest network, no public internet.",
      "You should see your `index.html` rendered exactly as a 1991 browser would fetch it: one GET, one response.",
      "Click your link to `info.cern.ch` — external links open in a new tab of the museum, not inside the guest.",
      "Edit the page (`vi ~/web/index.html`), save, and refresh the preview — static serving, no rebuild.",
    ],
    learningObjectives: [
      "Run a web server as a long-lived background process.",
      "Understand the client–server model from both sides.",
      "See how a preview bridge proxies guest HTTP into the host page.",
    ],
    hints: [
      { level: 1, content: "The preview needs the server listening on port 8000 inside the guest. `jobs` shows your background jobs; restart it if needed." },
      { level: 2, content: "If the preview shows an error, verify with `curl -sI http://127.0.0.1:8000/` first — the panel is only a window onto the same server." },
    ],
    validation: [
      { type: "custom", configuration: { check: "preview-8000" } },
    ],
    completionMessage:
      "Your website, served by a Linux process inside WebAssembly, rendered through a live HTTP bridge — the full client–server loop, end to end.",
  },
  {
    id: "web-004",
    title: "Inspect the Protocol",
    description:
      "Interrogate HTTP: methods, status codes, content types — and write down what you learn.",
    difficulty: "intermediate",
    estimatedMinutes: 8,
    instructions: [
      "Capture a 404: `curl -s -o /dev/null -w \"%{http_code}\\n\" http://127.0.0.1:8000/missing.html > ~/web/status404.txt` — it must contain `404`.",
      "Compare methods: `curl -sI -X GET http://127.0.0.1:8000/` and `curl -sI -X POST http://127.0.0.1:8000/` — the static server answers both; real applications distinguish them (GET reads, POST writes).",
      "Read the Content-Type the server sends: `curl -sI http://127.0.0.1:8000/index.html | grep -i content-type` — it tells the browser how to interpret bytes.",
      "Write `~/web/protocol-notes.md` answering, in your own words: what a status code is; what GET and POST are for; what Content-Type does; what 404 means. The notes must mention `GET`, `Content-Type` and `404`.",
    ],
    learningObjectives: [
      "Read and record HTTP status codes.",
      "Distinguish safe/idempotent GET from state-changing POST.",
      "Understand media types (Content-Type) as the byte-format contract.",
    ],
    hints: [
      { level: 1, content: "`curl -w \"%{http_code}\"` prints the status code after the request; `-o /dev/null` discards the body." },
      { level: 2, content: "Notes format is free — but grep them yourself before validating: `grep -E 'GET|Content-Type|404' ~/web/protocol-notes.md`." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/web/status404.txt", contains: "404" } },
      { type: "file", configuration: { path: "/home/user/web/protocol-notes.md", contains: "GET" } },
      { type: "file", configuration: { path: "/home/user/web/protocol-notes.md", contains: "Content-Type" } },
      { type: "file", configuration: { path: "/home/user/web/protocol-notes.md", contains: "404" } },
    ],
    completionMessage:
      "You can now read HTTP the way it was designed to be read: a status line, a few headers, and a body — with intent.",
  },
  {
    id: "web-005",
    title: "Build Your Own Mini Website",
    description:
      "Create a multi-page site in a subdirectory, link the pages, and serve both through the preview.",
    difficulty: "intermediate",
    estimatedMinutes: 10,
    instructions: [
      "Create `~/web/site/index.html` and `~/web/site/about.html` (a starter directory already exists).",
      "Link them: from index, `<a href=\"about.html\">About</a>`; from about, `<a href=\"index.html\">Home</a>` — relative URLs resolve against the current path.",
      "Give each page an `<h1>` so they are visibly different.",
      "With the server still on port 8000 (rooted at `~/web`), open the Preview and navigate to `/site/`.",
      "Click between the pages — two requests, two responses, one server. That is a website.",
    ],
    learningObjectives: [
      "Structure a site as multiple documents with relative links.",
      "Navigate a directory-served site (/site/ → index.html by convention).",
      "Reason about URL resolution from the browser's perspective.",
    ],
    hints: [
      { level: 1, content: "The server root is `~/web`, so files in `site/` are at URL `/site/`. Directory URLs serve `index.html` automatically." },
      { level: 2, content: "Relative links resolve against the *directory* of the current URL: from `/site/`, `about.html` → `/site/about.html`." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/web/site/about.html", contains: "</html>" } },
      { type: "custom", configuration: { check: "mini-site" } },
    ],
    completionMessage:
      "You built and navigated a multi-page website over HTTP, served from inside a browser-resident Linux machine. The early web, working.",
  },
];

const raw: ExhibitInput[] = [
  {
    id: "exh-early-web",
    slug: "birth-of-the-web",
    title: "The Birth of the Web",
    subtitle: "HTTP, HTML and a server you can watch answering requests.",
    eraId: "era-web",
    period: "1990–1995-inspired",
    difficulty: "beginner",
    estimatedMinutes: 40,
    description:
      "Hand-write HTML, run a real HTTP server inside the guest, inspect the protocol with curl, and preview your live site through a vsock bridge — the web from first principles.",
    historicalContext:
      "In 1989 Tim Berners-Lee, a physicist at CERN, proposed a hypertext system for the laboratory's information: the Information Management: A Proposal. By 1990 he had written the three pieces that made it real — HTML (documents), HTTP (the request/response protocol) and the first web server, running on a NeXT workstation. The first page went live in 1991.\n\nThe design was deliberately small. HTTP is a text protocol: a request line, headers, a body. HTML is a text format: elements in a tree, forgiving of errors. URLs name things persistently. The server is stateless — every request stands alone, which is why the web scaled the way it did. NCSA Mosaic (1993) added images and polish; Netscape (1994) made the browser a product; by 1995 the web was an industry.\n\nThis exhibit runs a modern Linux environment with Python's HTTP server — a modern recreation of the early web's architecture, not a 1990s machine. But the protocol you inspect with curl is the same protocol your browser uses today, and the page you build is served by the same kind of process.",
    whyItMattered: [
      "The web's three-part design (URL, HTTP, HTML) proved that openness and smallness beat platform lock-in.",
      "View-source made every page a lesson — the web taught its own technology.",
      "Stateless request/response let static hosting scale to global size before anyone built complex infrastructure.",
      "The client–server model you practice here is still the backbone of every application on the internet.",
    ],
    learningObjectives: [
      "Write structurally valid HTML by hand.",
      "Run a local HTTP server and probe it with curl.",
      "Read status lines, headers and content types as protocol artifacts.",
      "Distinguish GET and POST and understand statelessness.",
      "Build and navigate a multi-page site with relative URLs.",
    ],
    availableTools: [
      "python3 (http.server)",
      "curl, wget",
      "vi, cat, grep, sed",
      "sh",
    ],
    technologies: ["HTTP", "HTML", "DNS", "URL", "Python http.server"],
    category: "Internet History",
    environmentNotes:
      "Alpine Linux with Python installed offline from pinned packages at first boot. Guest networking is disabled: the server runs on the guest's loopback and reaches the museum through the kernel's vsock bridge (vm.fetch) — no internet access is required or used.",
    runtime: {
      distro: "alpine",
      memoryMb: 512,
      networkEnabled: false,
      persistent: true,
      diskName: "az-birth-of-the-web",
      packages: ["python3", "curl"],
      setupScript,
    },
    missions,
    references: [
      {
        id: "ref-blt-proposal",
        title: "Information Management: A Proposal (Berners-Lee, 1989)",
        organization: "CERN",
        url: "https://cds.cern.ch/record/1467",
        publicationYear: 1989,
        referenceType: "primary-source",
      },
      {
        id: "ref-rfc1945",
        title: "RFC 1945 — Hypertext Transfer Protocol/1.0",
        organization: "IETF / RFC Editor",
        url: "https://www.rfc-editor.org/rfc/rfc1945",
        publicationYear: 1996,
        referenceType: "primary-source",
      },
      {
        id: "ref-w3c-history",
        title: "A Little History of the World Wide Web",
        organization: "W3C",
        url: "https://www.w3.org/History/1989/hypertext/WWW/TheProject.html",
        referenceType: "archive",
      },
      {
        id: "ref-first-web-server",
        title: "The first web server (info.cern.ch)",
        organization: "CERN",
        url: "https://info.cern.ch/",
        referenceType: "archive",
      },
    ],
    status: "available",
    accent: "web",
  },
];

export const earlyWebExhibit: Exhibit = ExhibitSchema.parse(raw[0]);
