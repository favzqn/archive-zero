# Historical sources

Every historical claim in ARCHIVE.ZERO traces to a source. The timeline
(`src/content/timeline.ts`) carries a `source` field per milestone; each
exhibit carries a `references[]` list rendered on its detail page.

## Primary / authoritative references used

| Claim area | Source |
| --- | --- |
| ENIAC, FORTRAN, COBOL, personal computing | Computer History Museum — collection records and articles (computerhistory.org) |
| COBOL origins (CODASYL 1959/1960, Grace Hopper's influence) | CODASYL report history; CHM COBOL article |
| Unix origins (Thompson & Ritchie, Bell Labs 1969) | The Unix Heritage Society (tuhs.org); Ritchie & Thompson, *The UNIX Time-Sharing System*, CACM 1974 (dl.acm.org/doi/10.1145/361011.361061) |
| Pipes (McIlroy, 1964) | Bell Labs memoranda as cited by TUHS |
| IBM System/360 mainframes | IBM Archives; CHM catalog record |
| COBOL's continued prevalence | Computer Weekly, "COBOL at 60" (2020); industry reporting |
| Linux kernel history (1991 announcement) | kernel.org project history |
| World Wide Web invention (Berners-Lee, CERN 1989–1991) | CERN — *Information Management: A Proposal*, cds.cern.ch/record/1467; W3C "A Little History of the World Wide Web" |
| HTTP/1.0 semantics | RFC 1945 (rfc-editor.org) — IETF informational |
| HTTP/1.1 | RFC 2068 / RFC 2616 (RFC Editor) |
| Mosaic (1993) / browser era | W3C history pages; CHM browser exhibits |
| WebAssembly + JSPI | WebAssembly spec & JSPI proposal (webassembly.org / GitHub WebAssembly/js-promise-integration) |
| Cloud (EC2 2006), Docker (2013), containers | Industry histories (Internet Society, Linux Foundation) — used only as broad era markers |

## Editorial rules applied

1. **Invention vs release vs era** are labeled distinctly (`kind` field on
   every timeline entry).
2. No fabricated quotes. Paraphrase only, with the source named.
3. Modern recreations are labeled as such on every exhibit page: the
   environment is *a modern Linux used to explore historically relevant
   concepts*, not an authentic historical machine.
4. Financial data in the mainframe exhibit is fictional and labeled an
   educational simulation.
5. Where a date is approximate ("1950s", "1980s"), the timeline entry describes
   a period rather than a single event.

## Content maintenance

- Sources were verified reachable at authoring time (2026-11).
- Adding a claim without a source violates the editorial rules above — add
  the reference to the exhibit's `references[]` or the timeline `source` in the
  same change.
