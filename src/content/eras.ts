import { z } from "zod";
import { EraSchema, type Era } from "@/types/models";

/* Computing eras shown on the landing page and archive (PRD §4.1, §8.1). */

const rawEras: Era[] = [
  {
    id: "era-mainframe",
    slug: "mainframe",
    title: "The Mainframe Age",
    startYear: 1950,
    endYear: 1989,
    description:
      "Room-sized machines ran the world's payroll, ledgers and airline reservations. COBOL put programming in the hands of business.",
    introduction:
      "Commercial computing began when businesses stopped renting calculation and started renting computation. Batch jobs on leased mainframes processed payroll and accounting at a scale no department could match by hand. COBOL, designed in 1959 to be close to English prose, let a generation of analysts encode business rules directly. Fixed-format source, records, files and the discipline of batch processing still shape financial software today.",
    exhibitIds: ["exh-mainframe"],
  },
  {
    id: "era-unix",
    slug: "unix",
    title: "The Unix Era",
    startYear: 1969,
    endYear: 1989,
    description:
      "Small tools, pipes and a filesystem hierarchy at /: the design grammar of every modern operating system.",
    introduction:
      "Unix emerged from Bell Labs in 1969 with an idea that outlived its hardware: write programs that do one thing well, and let them compose. The filesystem hierarchy, the shell as a programmable interface, multiuser permissions, processes and signals: nearly every abstraction a modern developer touches was named here.",
    exhibitIds: ["exh-unix"],
  },
  {
    id: "era-data",
    slug: "data-age",
    title: "The Data Age",
    startYear: 1970,
    endYear: 1990,
    description:
      "Codd's relational model turned data into something you query instead of parse. SQL, tables and constraints ran the same idea for fifty years.",
    introduction:
      "In 1970 Edgar F. Codd published a model that separated what data meant from how it was stored: relations (tables), tuples (rows), attributes (columns) and a declarative query language. IBM built System R through the 1970s, SQL appeared in 1974, and by the 1980s relational databases ran inventories, ledgers and airline seats on machines worldwide. Constraints moved integrity checks into the schema itself, and the same tables could back a batch report today and an interactive session tomorrow.",
    exhibitIds: ["exh-relational"],
  },
  {
    id: "era-pc",
    slug: "personal-computing",
    title: "The Personal Computer Age",
    startYear: 1980,
    endYear: 1995,
    description:
      "Bitmapped screens, windows and the pointer moved computing from machine rooms to desks, then onto every desk.",
    introduction:
      "The graphical desktop grew out of research labs: Douglas Engelbart's 1968 demonstration of windows, hypertext and a mouse; Xerox's Alto and Star in the 1970s; the Macintosh in 1984 made the metaphor a product. The X Window System (1984) brought windows to Unix workstations, where they still run. The trade-off was cost: bitmap displays and window systems consumed resources a text console spent on work, and for decades terminals remained the faster interface for programmers. Both survived.",
    exhibitIds: ["exh-graphical"],
  },
  {
    id: "era-web",
    slug: "early-web",
    title: "The Early Internet",
    startYear: 1990,
    endYear: 1999,
    description:
      "HTTP, HTML and a browser you could view-source on. The web was a protocol before it was a platform.",
    introduction:
      "Tim Berners-Lee's World Wide Web (1990–1991) combined three old ideas (hypertext, DNS and TCP/IP) into something new: a universal document space with a view-source button. By 1995 anyone could publish a page from a personal machine. The early web's simplicity (plain text, status codes, stateless requests) is still the cleanest introduction to client–server architecture.",
    exhibitIds: ["exh-early-web"],
  },
];

export const eras: Era[] = z.array(EraSchema).parse(rawEras);

export const eraById = (id: string): Era | undefined => eras.find((e) => e.id === id);
