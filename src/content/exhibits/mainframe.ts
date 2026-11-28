
import { ExhibitSchema, type Exhibit, type ExhibitInput, type MissionInput } from "@/types/models";

/* EXHIBIT 002 — The Mainframe Age (PRD §5). Fictional data only. */

const setupScript = `set -e
mkdir -p "$HOME/cobol"
cd "$HOME/cobol"
# Fixed-width customer records: 5-digit id + 15-char name + 9-digit balance (implied V99)
{
  printf '%s\\n' "10001ACME TRADING   000125000"
  printf '%s\\n' "10002ORBIT LOGISTICS009876543"
  printf '%s\\n' "10003ZENITH TEXTILES000043210"
  printf '%s\\n' "10004HARBOUR COFFEE 001000050"
  printf '%s\\n' "10005NIMBUS BOOKS   000009999"
} > customers.txt
# Transaction feed: valid rows plus two invalid records (bad type, bad amount)
cat > transactions.csv <<'CSV'
ACCOUNT_ID,TYPE,AMOUNT
10001,CREDIT,500000
10002,DEBIT,125000
10001,DEBIT,75000
10003,CREDIT,250000
10004,XFER,99999
10005,CREDIT,abc
10002,CREDIT,40000
CSV
# Overnight batch: 480 valid rows + 20 rows with an unsupported TYPE
{
  echo "ACCOUNT_ID,TYPE,AMOUNT"
  i=0
  while [ "$i" -lt 480 ]; do
    acct=$((10001 + i % 5))
    if [ $((i % 2)) -eq 0 ]; then typ=CREDIT; else typ=DEBIT; fi
    echo "$acct,$typ,$(( (i % 900 + 100) * 100 ))"
    i=$((i + 1))
  done
  i=0
  while [ "$i" -lt 20 ]; do
    echo "99999,XFER,50000"
    i=$((i + 1))
  done
} > batch.csv
# Corrupted feed: 60 records with five deliberately broken lines
{
  echo "ACCOUNT_ID,TYPE,AMOUNT"
  i=1
  while [ "$i" -le 60 ]; do
    echo "1000$((i % 5 + 1)),CREDIT,$((i * 1000))"
    i=$((i + 1))
  done
} > corrupt.csv
sed -i '7s/.*/10001,CREDIT/' corrupt.csv
sed -i '19s/.*/1000,XFER,abc/' corrupt.csv
sed -i '33s/.*/,,,,/' corrupt.csv
sed -i '44s/.*/10002,CREDIT,50000,EXTRA/' corrupt.csv
sed -i '61s/.*/NOT-A-CSV-LINE/' corrupt.csv
`;

const missions: MissionInput[] = [
  {
    id: "mainframe-001",
    title: "Your First COBOL Program",
    description:
      "Write, compile and run a complete COBOL program — four divisions and a DISPLAY.",
    difficulty: "beginner",
    estimatedMinutes: 8,
    instructions: [
      "Open the editor: `vi ~/cobol/hello.cbl` (or `cat > ~/cobol/hello.cbl` and paste).",
      "Structure every COBOL program: `IDENTIFICATION DIVISION.` (with `PROGRAM-ID.`), `DATA DIVISION.` (with `WORKING-STORAGE SECTION.`), and `PROCEDURE DIVISION.`.",
      "In WORKING-STORAGE, declare a message: `01 WS-MSG PIC X(20) VALUE \"HELLO FROM COBOL\".`",
      "In PROCEDURE, print it: `DISPLAY WS-MSG.` then `STOP RUN.`",
      "Compile: `cobc -x -o hello hello.cbl` — `-x` builds an executable.",
      "Run it: `./hello`. Every period matters: COBOL sentences end with `.`",
    ],
    learningObjectives: [
      "Recognize the four-division skeleton of every COBOL program.",
      "Declare data with PIC clauses in WORKING-STORAGE.",
      "Compile with GnuCOBOL's cobc and run the produced binary.",
    ],
    hints: [
      { level: 1, content: "Divisions are fixed words ending in a period: IDENTIFICATION, DATA, PROCEDURE. Level numbers (01, 05) start data declarations." },
      { level: 2, content: "Minimal program: IDENTIFICATION DIVISION. / PROGRAM-ID. HELLO. / DATA DIVISION. / WORKING-STORAGE SECTION. / 01 WS-MSG PIC X(20) VALUE \"HELLO FROM COBOL\". / PROCEDURE DIVISION. / DISPLAY WS-MSG. / STOP RUN." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/cobol/hello.cbl", contains: "DISPLAY" } },
      { type: "file", configuration: { path: "/home/user/cobol/hello.cbl", contains: "PROCEDURE DIVISION" } },
      { type: "output", configuration: { command: "sh", args: ["-c", "cd /home/user/cobol && cobc -x -o hello hello.cbl && ./hello"], pattern: "HELLO FROM COBOL" } },
    ],
    completionMessage:
      "You wrote, compiled and executed a real COBOL program — the same language that still settles most credit-card transactions.",
  },
  {
    id: "mainframe-002",
    title: "Processing Records",
    description:
      "Read a fixed-width customer file record by record and display its fields.",
    difficulty: "intermediate",
    estimatedMinutes: 10,
    instructions: [
      "Look at the data: `cat ~/cobol/customers.txt`. Each line is 29 characters: account id (5), name (15), balance (9, implied two decimals).",
      "Declare the record in WORKING-STORAGE: `01 WS-REC.` then `05 WS-ACCT PIC 9(5).`, `05 WS-NAME PIC X(15).`, `05 WS-BAL PIC 9(7)V99.`",
      "Open the file in PROCEDURE: `OPEN INPUT CUSTOMER-FILE.` with `FD CUSTOMER-FILE.` and `01 WS-LINE PIC X(29).` under it in the FILE SECTION.",
      "Loop: `READ CUSTOMER-FILE AT END MOVE \"Y\" TO WS-EOF END-READ.` and `DISPLAY WS-NAME` for each record.",
      "Close with `CLOSE CUSTOMER-FILE.` then `STOP RUN.`",
      "Compile and run: `cobc -x -o customers customers.cbl && ./customers` — all five customer names must print.",
    ],
    learningObjectives: [
      "Model fixed-width records with level numbers and PIC clauses.",
      "Open, read sequentially and close a file.",
      "Iterate with a flag until AT END.",
    ],
    hints: [
      { level: 1, content: "FD goes in FILE SECTION inside DATA DIVISION; the record under FD is what READ fills." },
      { level: 2, content: "Use `01 WS-EOF PIC X VALUE \"N\".` — set it to \"Y\" in AT END, loop `UNTIL WS-EOF = \"Y\"`." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/cobol/customers.cbl", contains: "READ CUSTOMER-FILE" } },
      { type: "output", configuration: { command: "sh", args: ["-c", "cd /home/user/cobol && cobc -x -o customers customers.cbl && ./customers"], pattern: "ACME TRADING" } },
      { type: "output", configuration: { command: "sh", args: ["-c", "cd /home/user/cobol && ./customers"], pattern: "ZENITH TEXTILES" } },
    ],
    completionMessage:
      "You processed records the way batch programs did for decades: declare the layout, read sequentially, act on each row.",
  },
  {
    id: "mainframe-003",
    title: "The Banking Ledger",
    description:
      "Build a transaction processor: validate types, compute balances, detect invalid records, produce a ledger report.",
    difficulty: "intermediate",
    estimatedMinutes: 15,
    instructions: [
      "Study `~/cobol/transactions.csv` (fictional data): columns ACCOUNT_ID, TYPE, AMOUNT. Two rows are deliberately invalid: an unsupported TYPE (`XFER`) and a non-numeric AMOUNT (`abc`).",
      "Write `ledger.cbl`: read the CSV (skip the header line), parse each row, and accept only TYPE `CREDIT` or `DEBIT` with a numeric AMOUNT.",
      "Accumulate a balance per account: CREDIT adds, DEBIT subtracts. Balances from this feed start at zero: 10001 = 500000 − 75000 = 425000; 10003 = 250000.",
      "Count invalid rows in a counter (WS-INVALID).",
      "Print each account balance, then the line `INVALID 2`.",
      "Compile and run: `cobc -x -o ledger ledger.cbl && ./ledger`, then save the report: `./ledger > ledger-report.txt`.",
    ],
    learningObjectives: [
      "Validate input records before trusting them — the core discipline of financial code.",
      "Accumulate state across records with numeric fields.",
      "Separate accepted work from rejected work in a report.",
    ],
    hints: [
      { level: 1, content: "PIC 9(7)V99 holds whole units and cents. Compare TYPE with `IF WS-TYPE = \"CREDIT\"` — COBOL compares alphanumeric literally." },
      { level: 2, content: "Read each line into PIC X(40) and unstring on commas, or use fixed positions since every valid row has the same shape. Test numeric with `IF WS-AMT IS NUMERIC`." },
    ],
    validation: [
      { type: "output", configuration: { command: "sh", args: ["-c", "cd /home/user/cobol && cobc -x -o ledger ledger.cbl && ./ledger"], pattern: "425000" } },
      { type: "output", configuration: { command: "sh", args: ["-c", "cd /home/user/cobol && ./ledger"], pattern: "INVALID 2" } },
      { type: "file", configuration: { path: "/home/user/cobol/ledger-report.txt", contains: "250000" } },
    ],
    completionMessage:
      "You built a validating ledger: balances computed, bad records rejected, report produced. This is the shape of every batch settlement ever written.",
  },
  {
    id: "mainframe-004",
    title: "The Overnight Batch",
    description:
      "Process 500 transactions in one run and emit the summary line the operations team wants.",
    difficulty: "intermediate",
    estimatedMinutes: 12,
    instructions: [
      "`~/cobol/batch.csv` holds 500 rows: 480 valid CREDIT/DEBIT rows and 20 rows with TYPE `XFER` that must fail validation.",
      "Write `batch.cbl` that streams the whole file, validates each row, counts OK and FAIL, and sums CREDIT and DEBIT amounts separately.",
      "Print exactly one summary line: `SUMMARY OK=480 FAIL=20 CREDIT=8136000 DEBIT=8160000`",
      "Compile and run: `cobc -x -o batch batch.cbl && ./batch` — the counts are fixed by the data; the sums are the arithmetic of the 480 accepted rows.",
      "This is the overnight cycle: work queued during the day, processed while the bank sleeps, exceptions reported in the morning.",
    ],
    learningObjectives: [
      "Drive a full-file batch loop with counters and accumulators.",
      "Keep accepted and rejected totals separate.",
      "Produce a machine-readable summary for downstream systems.",
    ],
    hints: [
      { level: 1, content: "Four counters in WORKING-STORAGE: WS-OK, WS-FAIL, WS-CREDIT-TOTAL, WS-DEBIT-TOTAL. Add with `ADD AMOUNT TO WS-CREDIT-TOTAL`." },
      { level: 2, content: "Skip the header row once. Invalid rows: `IF WS-TYPE = \"CREDIT\" OR WS-TYPE = \"DEBIT\"` else ADD 1 TO WS-FAIL." },
    ],
    validation: [
      { type: "output", configuration: { command: "sh", args: ["-c", "cd /home/user/cobol && cobc -x -o batch batch.cbl && ./batch"], pattern: "SUMMARY OK=480 FAIL=20 CREDIT=8136000 DEBIT=8160000" } },
    ],
    completionMessage:
      "You ran an overnight batch: 500 records in, a single summary line out — the heartbeat of commercial computing since the 1960s.",
  },
  {
    id: "mainframe-005",
    title: "Find the Corruption",
    description:
      "A transaction feed arrived damaged. Locate the five broken lines and file a forensic report.",
    difficulty: "advanced",
    estimatedMinutes: 12,
    instructions: [
      "`~/cobol/corrupt.csv` contains 60 data rows plus a header — but five lines were corrupted in transit (missing fields, bad values, an extra column, a line that is not CSV at all).",
      "Scan it: `cat -n ~/cobol/corrupt.csv | head -40`, or write a checker with awk: each valid row must have exactly 3 comma-separated fields, TYPE in {CREDIT, DEBIT}, and a numeric AMOUNT.",
      "Identify the broken line numbers. They are 7, 19, 33, 44 and 61 (counting the header as line 1) — verify each one yourself before reporting.",
      "Write `~/cobol/corruption-report.txt` with exactly five lines, one token each: `L07`, `L19`, `L33`, `L44`, `L61`.",
      "Fix forward: your validation logic from the ledger mission would have rejected every one of these rows — that is the point of validating at the boundary.",
    ],
    learningObjectives: [
      "Audit data quality with field-level validation rules.",
      "Report findings in a stable, machine-checkable format.",
      "Understand why mainframe systems validate before they post.",
    ],
    hints: [
      { level: 1, content: "`awk -F, 'NF != 3 {print NR}' file` finds rows with the wrong field count in one pass." },
      { level: 2, content: "Numeric check: `awk -F, '$3 !~ /^[0-9]+$/ {print NR}'`. Combine the tests, sort the results, format each as L plus a two-digit line number." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/cobol/corruption-report.txt", contains: "L07" } },
      { type: "file", configuration: { path: "/home/user/cobol/corruption-report.txt", contains: "L19" } },
      { type: "file", configuration: { path: "/home/user/cobol/corruption-report.txt", contains: "L33" } },
      { type: "file", configuration: { path: "/home/user/cobol/corruption-report.txt", contains: "L44" } },
      { type: "file", configuration: { path: "/home/user/cobol/corruption-report.txt", contains: "L61" } },
    ],
    completionMessage:
      "You audited a damaged feed and reported it precisely — data quality is a programming discipline, not an afterthought.",
  },
];

const raw: ExhibitInput[] = [
  {
    id: "exh-mainframe",
    slug: "mainframe-ledger",
    title: "The Mainframe Ledger",
    subtitle: "COBOL, records and the overnight batch that kept the economy running.",
    eraId: "era-mainframe",
    period: "1959–1987-inspired commercial computing",
    difficulty: "intermediate",
    estimatedMinutes: 50,
    description:
      "Compile and run real COBOL inside the browser: process customer records, build a validating banking ledger, run a 500-row overnight batch, and audit a corrupted feed.",
    historicalContext:
      "In 1959, a committee of government users and manufacturers met under CODASYL to solve a practical problem: every vendor's programming language was different, and institutions needed to write business software once. The result, first published in 1960, was COBOL — designed to read like English business prose, with divisions, paragraphs and clauses mapped onto records and files.\n\nMainframes turned that language into infrastructure. Banks, insurers and airlines ran COBOL in batch cycles: transactions accumulated during the day, were validated and posted overnight, and produced reports before morning. Fixed-format source, record layouts, input validation and summary totals were not academic exercises — they were how money stayed balanced.\n\nThis exhibit is a modern recreation: a Linux environment running GnuCOBOL, with fictional data and an educational workflow. It is not an IBM mainframe and not z/OS. But the language compiles for real, the record discipline is real, and the batch patterns you learn still run beneath most of the world's financial systems.",
    whyItMattered: [
      "COBOL decoupled programming language from hardware — write once, run on any vendor's machine.",
      "Record-oriented processing and validation at the boundary became the template for reliable financial systems.",
      "Batch windows and settlement cycles still structure how banks, card networks and tax agencies operate.",
      "COBOL outlived every prediction of its death; core banking and government systems still depend on it.",
    ],
    learningObjectives: [
      "Write, compile and execute COBOL with GnuCOBOL's cobc.",
      "Model fixed-width records and sequential file processing.",
      "Validate input records and handle invalid data explicitly.",
      "Accumulate balances and totals across a batch of transactions.",
      "Audit data quality with field-level validation rules.",
    ],
    availableTools: [
      "cobc (GnuCOBOL compiler), cobcrun",
      "vi, cat, less",
      "sh, awk, sed, grep, sort",
      "make, gcc (installed offline at first boot)",
    ],
    technologies: ["COBOL", "GnuCOBOL", "Batch processing", "Fixed-width records"],
    category: "Programming Languages",
    environmentNotes:
      "Alpine Linux with GnuCOBOL installed offline from pinned packages on first boot (no network needed afterwards). All datasets are fictional and generated locally in your environment — educational simulations only, no real financial data.",
    runtime: {
      distro: "alpine",
      memoryMb: 768,
      networkEnabled: false,
      persistent: true,
      diskName: "az-mainframe-ledger",
      packages: ["gnucobol", "gcc"],
      setupScript,
    },
    missions,
    references: [
      {
        id: "ref-cobol-spec",
        title: "CODASYL COBOL Report (1960)",
        organization: "CODASYL / Computer History Museum",
        url: "https://computerhistory.org/blog/cobol/",
        publicationYear: 1960,
        referenceType: "primary-source",
      },
      {
        id: "ref-gnucobol",
        title: "GnuCOBOL Programmer's Guide",
        organization: "GNU Project",
        url: "https://gnucobol.sourceforge.io/",
        referenceType: "documentation",
      },
      {
        id: "ref-ibm-360",
        title: "IBM System/360 — Computer History Museum",
        organization: "Computer History Museum",
        url: "https://computerhistory.org/collections/catalog/102734866",
        referenceType: "archive",
      },
      {
        id: "ref-cobol-60",
        title: "COBOL at 60: still powering the world's economy",
        organization: "Computer Weekly",
        url: "https://www.computerweekly.com/news/252534090/COBOL-at-60-still-powering-the-worlds-economy",
        publicationYear: 2020,
        referenceType: "article",
      },
    ],
    status: "available",
    accent: "mainframe",
  },
];

export const mainframeExhibit: Exhibit = ExhibitSchema.parse(raw[0]);
