
import { ExhibitSchema, type Exhibit, type ExhibitInput, type MissionInput } from "@/types/models";

/* EXHIBIT 001 — The Unix Era (PRD §5). */

const setupScript = `set -e
mkdir -p "$HOME/exhibit-04"
log="$HOME/exhibit-04/app.log"
: > "$log"
emit() {
  kind=$1; n=$2; i=0
  while [ "$i" -lt "$n" ]; do
    echo "2026-01-15T10:00:$((i % 60))Z $kind service=ledger seq=$i msg=\\"transaction batch $i\\""
    i=$((i + 1))
  done
}
emit ERROR-DISK-FULL 50
emit ERROR-TIMEOUT 40
emit ERROR-CONN-REFUSED 30
emit ERROR-AUTH-FAIL 25
emit ERROR-OUT-OF-MEMORY 20
emit WARN-RETRY 15
emit INFO-HEARTBEAT 45
mkdir -p "$HOME/exhibit-01" "$HOME/exhibit-02" "$HOME/exhibit-03" "$HOME/exhibit-05"
`;

const missions: MissionInput[] = [
  {
    id: "unix-001",
    title: "Welcome to the Machine",
    description:
      "Find out where you are, who you are, and what this machine is — then record your findings in a file.",
    difficulty: "beginner",
    estimatedMinutes: 5,
    instructions: [
      "Run `pwd` to print the directory you start in.",
      "Run `ls -la` to list its contents, then `uname -a` and `uname -n` to identify the system and hostname.",
      "Run `whoami` and `echo $HOME` to find your user and home directory.",
      "Create the directory `mkdir -p ~/exhibit-01`, then write three lines into `~/exhibit-01/notes.txt`: your username, the hostname, and your home path (use `>` redirection, e.g. `uname -n > ~/exhibit-01/notes.txt`).",
    ],
    learningObjectives: [
      "Distinguish the current directory from the home directory.",
      "Use redirection to capture command output in a file.",
      "Identify a system with uname and a session with whoami.",
    ],
    hints: [
      { level: 1, content: "`echo $HOME` prints your home directory; `uname -n` prints the hostname." },
      { level: 2, content: "Three commands, three redirections: `whoami > ~/exhibit-01/notes.txt`, then append with `>>` for the other two lines." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/exhibit-01/notes.txt", contains: "user" } },
      { type: "file", configuration: { path: "/home/user/exhibit-01/notes.txt", contains: "unkernel" } },
      { type: "file", configuration: { path: "/home/user/exhibit-01/notes.txt", contains: "/home/user" } },
    ],
    completionMessage:
      "You oriented yourself in a live filesystem and captured command output into a file — the two instincts every Unix session starts with.",
  },
  {
    id: "unix-002",
    title: "The Filesystem",
    description:
      "Build a small directory tree and move a file through it, using absolute and relative paths.",
    difficulty: "beginner",
    estimatedMinutes: 7,
    instructions: [
      "Create your workspace: `mkdir -p ~/exhibit-02` and `cd` into it.",
      "Create a file with some content, e.g. `echo \"quarterly report\" > report.txt`.",
      "Create a subdirectory `mkdir projects`.",
      "Copy the file: `cp report.txt projects/report-copy.txt`.",
      "Move the original: `mv report.txt projects/final.txt` — the original must no longer exist at the top level.",
      "Verify with `find ~/exhibit-02 -type f`.",
    ],
    learningObjectives: [
      "Create and remove directories and files deliberately.",
      "Understand that `cp` copies while `mv` renames/moves.",
      "Read absolute (~ and /) versus relative paths.",
    ],
    hints: [
      { level: 1, content: "`~` expands to your home directory; paths without a leading `/` are relative to the current directory." },
      { level: 2, content: "After `mv report.txt projects/final.txt`, `ls` at the top level should show only `projects/`." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/exhibit-02/projects/final.txt" } },
      { type: "file", configuration: { path: "/home/user/exhibit-02/projects/report-copy.txt" } },
      { type: "file", configuration: { path: "/home/user/exhibit-02/report.txt", absent: true } },
    ],
    completionMessage:
      "You manipulated the filesystem with intent — copy, move, and the difference between them is now muscle memory.",
  },
  {
    id: "unix-003",
    title: "Permissions",
    description:
      "Write a shell script, make it executable with chmod, and run it directly.",
    difficulty: "beginner",
    estimatedMinutes: 7,
    instructions: [
      "Create `~/exhibit-03/greet.sh` containing a shebang and a print, e.g.: `#!/bin/sh` then `echo \"GREETINGS FROM UNIX\"`.",
      "Inspect its permissions with `ls -l` — note the missing `x` bits.",
      "Make it executable: `chmod +x ~/exhibit-03/greet.sh`.",
      "Run it by path: `~/exhibit-03/greet.sh` (no `sh` prefix — the kernel uses the shebang).",
      "Compare `ls -l` before and after; the `x` bit is what lets the kernel execute a file.",
    ],
    learningObjectives: [
      "Read rwx permission triplets for owner, group and other.",
      "Use chmod to grant execute permission.",
      "Understand the shebang line and direct script execution.",
    ],
    hints: [
      { level: 1, content: "A file needs the execute bit for *someone* to run it as a program. `chmod +x` adds it for all." },
      { level: 2, content: "The first line must be `#!/bin/sh` — without it the kernel refuses to execute your script directly." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/exhibit-03/greet.sh", contains: "GREETINGS FROM UNIX" } },
      { type: "output", configuration: { command: "/home/user/exhibit-03/greet.sh", args: [], pattern: "GREETINGS FROM UNIX" } },
    ],
    completionMessage:
      "Permission bits stopped being abstract: you granted one and the kernel honored it.",
  },
  {
    id: "unix-004",
    title: "The Unix Philosophy",
    description:
      "Answer a real question from a 200-line log file by chaining grep, awk, sort, uniq and head through pipes.",
    difficulty: "intermediate",
    estimatedMinutes: 10,
    instructions: [
      "A log file was generated for you at `~/exhibit-04/app.log`. Look at it: `head ~/exhibit-04/app.log`, then `wc -l`.",
      "It mixes ERROR, WARN and INFO lines. Your question: **which five ERROR types occur most often?**",
      "Extract just the ERROR types: `grep ERROR ~/exhibit-04/app.log | awk '{print $2}'`.",
      "Count and sort them: pipe into `sort | uniq -c | sort -rn`.",
      "Keep the top five with `head -5`, strip the counts with `awk '{print $2}'`, and write the result to `~/exhibit-04/top-errors.txt` — exactly five lines, one type per line, no header.",
      "Verify: `sort -u ~/exhibit-04/top-errors.txt | wc -l` must print 5.",
    ],
    learningObjectives: [
      "Chain single-purpose tools with pipes to build a data pipeline.",
      "Filter with grep, transform with awk, aggregate with sort/uniq.",
      "Use sort -rn and head to take top-N results.",
    ],
    hints: [
      { level: 1, content: "One pipeline can do it all: `grep … | awk … | sort | uniq -c | sort -rn | head -5 | awk … > file`." },
      { level: 2, content: "`uniq -c` needs its input sorted first, or it only counts adjacent duplicates. `sort -rn` sorts numerically descending." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/exhibit-04/top-errors.txt", contains: "ERROR-DISK-FULL" } },
      { type: "file", configuration: { path: "/home/user/exhibit-04/top-errors.txt", contains: "ERROR-TIMEOUT" } },
      { type: "file", configuration: { path: "/home/user/exhibit-04/top-errors.txt", contains: "ERROR-CONN-REFUSED" } },
      { type: "file", configuration: { path: "/home/user/exhibit-04/top-errors.txt", contains: "ERROR-AUTH-FAIL" } },
      { type: "file", configuration: { path: "/home/user/exhibit-04/top-errors.txt", contains: "ERROR-OUT-OF-MEMORY" } },
      { type: "output", configuration: { command: "sh", args: ["-c", "sort -u /home/user/exhibit-04/top-errors.txt | wc -l"], pattern: "5" } },
    ],
    completionMessage:
      "You built a pipeline — five tools, one question, zero custom code. That is the Unix philosophy operating on real data.",
  },
  {
    id: "unix-005",
    title: "Processes",
    description:
      "Start a long-running process in the background, record its PID, verify it, and terminate it safely.",
    difficulty: "intermediate",
    estimatedMinutes: 8,
    instructions: [
      "Start a long-running process in the background: `sleep 300 &` — the shell prints its job and PID.",
      "Capture the PID: `sleep 300 & echo $! > ~/exhibit-05/pid.txt` (if you already started one, record that PID with `pgrep sleep`).",
      "Inspect it: `ps` — find your sleep in the process table. Note the PID column.",
      "Confirm the PID is numeric: `cat ~/exhibit-05/pid.txt`.",
      "Terminate it safely: `kill $(cat ~/exhibit-05/pid.txt)` — the default SIGTERM asks the process to exit.",
      "Verify it is gone: `ps` again, or `kill -0 $(cat ~/exhibit-05/pid.txt)` which fails once the process is dead.",
    ],
    learningObjectives: [
      "Start processes in the background and capture $!.",
      "Read the process table with ps.",
      "Send signals with kill and verify with kill -0.",
    ],
    hints: [
      { level: 1, content: "`$!` is the PID of the most recent background job. `kill -0 PID` tests existence without sending a real signal." },
      { level: 2, content: "After a successful kill, `kill -0 $(cat ~/exhibit-05/pid.txt)` returns non-zero — no such process." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/exhibit-05/pid.txt" } },
      { type: "output", configuration: { command: "sh", args: ["-c", "grep -Eq '^[0-9]+$' /home/user/exhibit-05/pid.txt && cat /home/user/exhibit-05/pid.txt"], pattern: "[0-9]+" } },
      { type: "command", configuration: { command: "sh", args: ["-c", "pid=$(cat /home/user/exhibit-05/pid.txt); [ -n \"$pid\" ] && ! kill -0 \"$pid\" 2>/dev/null"], exitCode: 0 } },
    ],
    completionMessage:
      "You drove a process from birth to signal — PID, process table, SIGTERM. Nothing on a Unix system happens without a process behind it.",
  },
];

const raw: ExhibitInput[] = [
  {
    id: "exh-unix",
    slug: "unix-machine",
    title: "The Unix Machine",
    subtitle: "Small tools, pipes, and the philosophy that still runs the world.",
    eraId: "era-unix",
    period: "1969–1989 (historical context)",
    difficulty: "beginner",
    estimatedMinutes: 40,
    description:
      "Navigate a real Linux filesystem, master the standard command-line tools, chain them with pipes, and drive processes with signals — the way Unix was designed to be used.",
    historicalContext:
      "Unix was created at Bell Labs in 1969 by Ken Thompson and Dennis Ritchie, out of the ashes of the Multics project. Where Multics had aimed for an all-encompassing time-sharing system, Unix succeeded by being small: a filesystem with a hierarchical namespace, a shell that was itself a program, and a set of utilities that each did one job well.\n\nThe ideas were radical in 1969 and are now universal. Everything is a file — including devices and, later, network sockets. Programs communicate through pipes, first proposed by Doug McIlroy in 1964. Permissions are triplets of bits applied to owner, group and other. The shell makes the operating system programmable: composition beats feature count.\n\nThis exhibit runs a modern Linux kernel (Linux 7.x compiled to WebAssembly, with unmodified aarch64 userland binaries) so that the tools behave exactly as they do on a server today. It is a modern recreation for learning historically relevant Unix concepts — not an authentic 1989 Unix installation. The commands you learn here work unchanged on the Linux machines that power most of the internet.",
    whyItMattered: [
      "Unix made the command line programmable: the shell is a language, not just a prompt.",
      "Pipes and small tools established composition over monoliths — a design principle that outlived every framework.",
      "The filesystem hierarchy, permission bits and process model defined the mental model every server OS still uses.",
      "C (written for Unix) made portable systems programming possible; nearly every modern OS kernel descends from this lineage.",
    ],
    learningObjectives: [
      "Orient yourself in a filesystem with pwd, ls and cd, and move between absolute and relative paths.",
      "Create, copy, move and remove files and directories deliberately.",
      "Read and interpret permission bits; make a script executable and run it.",
      "Combine utilities with pipes and redirection to answer real questions from data.",
      "Inspect running processes, start them in the background and terminate them with signals.",
    ],
    availableTools: [
      "ls, cd, pwd, cat, less, head, tail",
      "grep, find, sort, uniq, wc, cut",
      "awk, sed, tar",
      "chmod, chown, mkdir, touch, cp, mv, rm",
      "ps, kill, sleep, uname, whoami",
    ],
    technologies: ["Unix", "Bourne shell", "POSIX utilities", "Linux (modern recreation)"],
    category: "Operating Systems",
    environmentNotes:
      "A modern Alpine Linux environment (Linux 7.3.4 kernel, aarch64 userland) boots through Unkernel. Every command you run is a real Linux binary — nothing is simulated. The filesystem persists across reloads on a per-exhibit disk; reset the environment to start clean.",
    runtime: {
      distro: "alpine",
      memoryMb: 512,
      networkEnabled: false,
      persistent: true,
      diskName: "az-unix-machine",
      packages: [],
      setupScript,
    },
    missions,
    references: [
      {
        id: "ref-tuhs",
        title: "The Unix Heritage Society — Unix History",
        organization: "The Unix Heritage Society",
        url: "https://www.tuhs.org/",
        referenceType: "archive",
      },
      {
        id: "ref-ritchie",
        title: "The UNIX Time-Sharing System (CACM, 1974)",
        organization: "Communications of the ACM",
        url: "https://dl.acm.org/doi/10.1145/361011.361061",
        publicationYear: 1974,
        referenceType: "primary-source",
      },
      {
        id: "ref-mcilroy",
        title: "A Research UNIX Reader: Annotated Excerpts from the Programmer's Manual, 1971–1986",
        organization: "Bell Labs / Computer Science Technical Report",
        url: "https://www.tuhs.org/Archive/Distributions/Research/Dennis_v7/v1vol1.pdf",
        publicationYear: 1986,
        referenceType: "primary-source",
      },
      {
        id: "ref-chm-unix",
        title: "Unix at 50 — Computer History Museum",
        organization: "Computer History Museum",
        url: "https://computerhistory.org/blog/unix-turning-50/",
        publicationYear: 2019,
        referenceType: "article",
      },
    ],
    status: "available",
    accent: "unix",
  },
];

export const unixExhibit: Exhibit = ExhibitSchema.parse(raw[0]);
