import { z } from "zod";
import { TimelineMilestoneSchema, type TimelineMilestone } from "@/types/models";

/* Historical timeline (PRD §4.3). Invention dates, release dates and eras are
   distinguished by `kind`. Every entry cites a traceable source. */

const raw: TimelineMilestone[] = [
  {
    id: "tl-1940s",
    year: "1940s",
    sortYear: 1945,
    title: "Early electronic computing",
    kind: "era",
    detail:
      "Colossus (1943–44) and ENIAC (1945) showed that electronics could compute at electronic speed. Alan Turing's 1936 definition of computation had already given the field its theoretical frame; the war built the machines.",
    source: "Computer History Museum — ENIAC",
  },
  {
    id: "tl-1950s",
    year: "1950s",
    sortYear: 1957,
    title: "Commercial computers and FORTRAN",
    kind: "era",
    detail:
      "IBM delivered mainframes to businesses, and FORTRAN (1957) made it practical to write programs in something closer to mathematics than machine code. Compilers — the idea that programs could be programs — became industry.",
    source: "Computer History Museum — FORTRAN",
  },
  {
    id: "tl-1959",
    year: "1959",
    sortYear: 1959,
    title: "COBOL development",
    kind: "invention",
    detail:
      "The CODASYL committee published the COBOL specification in 1960, born from the 1959 meeting of government users and manufacturers. Grace Hopper's influence on its English-like syntax was decisive. COBOL would carry most of the world's financial transactions for decades.",
    source: "Computer History Museum — COBOL",
    exhibitSlug: "mainframe-ledger",
  },
  {
    id: "tl-1969",
    year: "1969",
    sortYear: 1969,
    title: "Unix origins",
    kind: "invention",
    detail:
      "Ken Thompson and Dennis Ritchie at Bell Labs began Unix on a PDP-7. Multics had failed to deliver its ambitious time-sharing design; Unix answered with smallness — a filesystem, a shell, and programs that did one thing well.",
    source: "The Unix Heritage Society — Unix history",
    exhibitSlug: "unix-machine",
  },
  {
    id: "tl-1970s",
    year: "1970s",
    sortYear: 1973,
    title: "C, Unix and relational databases",
    kind: "era",
    detail:
      "C (1972) and Unix were written for each other; portable system software became possible. Edgar Codd's relational model (1970) became SQL-based products by the end of the decade, separating data from the programs that used it.",
    source: "Bell Labs — The C Programming Language history",
    exhibitSlug: "unix-machine",
  },
  {
    id: "tl-1980s-pc",
    year: "1980s",
    sortYear: 1984,
    title: "Personal computing revolution",
    kind: "era",
    detail:
      "The IBM PC (1981), the Macintosh (1984) and cheap Unix workstations moved computing from machine rooms to desks. The command line survived inside GUIs — terminals never really left.",
    source: "Computer History Museum — Personal computing",
  },
  {
    id: "tl-1980s-mfg",
    year: "1980s",
    sortYear: 1986,
    title: "Widespread commercial mainframe computing",
    kind: "era",
    detail:
      "By the mid-1980s banks, insurers and governments ran their core operations on mainframes with COBOL batch cycles and online transaction processing. The architecture — records, journals, overnight batch — still underpins core banking.",
    source: "IBM Archives — System/360 and successors",
    exhibitSlug: "mainframe-ledger",
  },
  {
    id: "tl-1991-linux",
    year: "1991",
    sortYear: 1991,
    title: "Linux kernel announced",
    kind: "invention",
    detail:
      "Linus Torvalds announced a free Unix-like kernel for hobbyist PCs. Paired with GNU tools it produced a complete, free operating system — the same family of ideas (and the same shell tools) this museum's Unix exhibit runs on.",
    source: "kernel.org — Linux kernel history",
    exhibitSlug: "unix-machine",
  },
  {
    id: "tl-1993-browser",
    year: "1993",
    sortYear: 1993,
    title: "Early graphical web browser era",
    kind: "release",
    detail:
      "Mosaic (1993) made the web graphical and easy to install; Netscape followed in 1994. View-source stayed. The browser became the first universal application platform.",
    source: "W3C — History of the Web",
    exhibitSlug: "birth-of-the-web",
  },
  {
    id: "tl-1990s-web",
    year: "1990s",
    sortYear: 1996,
    title: "World Wide Web expansion",
    kind: "era",
    detail:
      "HTTP/1.1 (RFC 2068, 1997), cookies, JavaScript (1995) and search engines turned a document space into an economy. The stateless request/response cycle at the core of the web has never changed.",
    source: "RFC Editor — RFC 2068",
    exhibitSlug: "birth-of-the-web",
  },
  {
    id: "tl-2000s-cloud",
    year: "2000s",
    sortYear: 2006,
    title: "Cloud computing",
    kind: "era",
    detail:
      "Elastic compute (EC2, 2006) turned servers into a utility. Development and operations converged; the machine you rented could be destroyed and recreated from code.",
    source: "Internet Society — cloud computing history",
  },
  {
    id: "tl-2010s-containers",
    year: "2010s",
    sortYear: 2013,
    title: "Containers and serverless",
    kind: "era",
    detail:
      "Docker (2013) packaged applications with their environments; Kubernetes orchestrated them. Serverless pushed the abstraction further — functions without visible machines at all.",
    source: "Linux Foundation — container history",
  },
  {
    id: "tl-2020s-wasm",
    year: "2020s",
    sortYear: 2024,
    title: "WebAssembly and browser-native computing",
    kind: "era",
    detail:
      "WebAssembly reached all major browsers (2017) and matured into a portable compilation target. JSPI (WebAssembly Promise Integration) lets blocking system code suspend and resume — which is how a real Linux kernel now boots inside a web page, including the one running this museum.",
    source: "WebAssembly — JSPI proposal",
  },
];

export const timeline: TimelineMilestone[] = z
  .array(TimelineMilestoneSchema)
  .parse(raw);

